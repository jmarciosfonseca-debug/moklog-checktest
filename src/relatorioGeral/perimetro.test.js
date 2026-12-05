// Perímetro e rondas no Relatório Geral: testes do perímetro zona a zona (Teste Perimetral e Ronda Diária) e rondas registradas.
import fs from "fs";
import path from "path";
import { analisarPerimetro, analisarProjeto } from "./analisar";
import { montarApresentacao, montarUniverso, projetoUniverso3D, numeroDeTelas } from "./apresentacao";
import { montarPdfGeral } from "./pdf";
import { montarCalc } from "./sisMais";

const molde = fs.readFileSync(path.join(__dirname, "../../public/relatorio-geral/molde.html"), "utf8");
const HOJE = "2026-12-04";
const zonas = (ruins = []) => Object.fromEntries(["Zona 01", "Zona 02", "Zona 03", "Zona 04"].map((z, i) => [z, { status: ruins.includes(i + 1) ? "falha" : "ok", obs: ruins.includes(i + 1) ? "Cabo rompido" : "" }]));
const PERI = { testes: [
  { data: "2026-04-20", zonas: zonas([1]) }, // antes do período: fica de fora
  { data: "2026-11-30", zonas: zonas() }, { data: "2026-12-01", zonas: zonas([3]) }, { data: "2026-12-02", zonas: zonas([3]) }, { data: "2026-12-04", zonas: zonas([3, 4]) },
] };
const RONDAS = { deletedIds: ["x9"], plantoes: [
  { id: "a1", dataPlantao: "2026-12-03", turno: "D", nRondas: 3, enviado: true, perimetralResumo: { feito: true, data: "2026-12-03", zonas: [{ nome: "Z-01", status: "ok" }, { nome: "zona 3", status: "parcial" }] } },
  { id: "a2", dataPlantao: "2026-12-03", turno: "N", nRondas: 2, enviado: false },
  { id: "x9", dataPlantao: "2026-12-02", turno: "D", nRondas: 9, perimetralResumo: { feito: true, zonas: [{ nome: "Z-01", status: "inoperante" }] } }, // apagado
  { id: "a0", dataPlantao: "2026-03-01", turno: "D", nRondas: 5 }, // fora do período
] };

test("sem registro: não inventa dado", () => {
  const p = analisarPerimetro({ pid: "P1", periDoc: null, rondasDoc: null, hojeISO: HOJE });
  expect(p).toMatchObject({ temDado: false, temTeste: false, temRonda: false, testes: 0, plantoes: 0 });
  expect(analisarPerimetro({ pid: "P1", periDoc: { testes: "x" }, rondasDoc: { plantoes: [null, 3] }, hojeISO: HOJE }).temDado).toBe(false);
});

test("Teste Perimetral: último teste, zona que mais falha, sequência e cobertura diária", () => {
  const p = analisarPerimetro({ pid: "P505", periDoc: PERI, rondasDoc: null, hojeISO: HOJE });
  expect(p).toMatchObject({ temDado: true, temTeste: true, temRonda: false, testes: 4, diasTeste: 4, primeiro: "2026-11-30", semProblema: 1 });
  expect(p.cobertura).toBe(80); // 4 dias com teste em 5 dias (30/11 a 04/12)
  expect(p.ultimo).toEqual({ data: "2026-12-04", total: 4, ruins: 2, ok: 2 });
  expect(p.ruinsHoje.map((z) => z.nome)).toEqual(["Z-03", "Z-04"]);
  expect(p.recorrentes[0]).toMatchObject({ nome: "Z-03", falhas: 3, testes: 4, pctFalha: 75, seguidos: 3, ultimoRuim: "2026-12-04", ultimaObs: "Cabo rompido", ruimHoje: true });
  expect(p.zonas.find((z) => z.nome === "Z-01")).toMatchObject({ falhas: 0, ruimHoje: false }); // a falha de abril não entra
  expect(p.porMes.map((m) => [m.mes, m.testes, m.comProblema])).toEqual([["2026-11", 1, 0], ["2026-12", 3, 3]]);
  expect(p.frases.join(" ")).toMatch(/No último teste \(04\/12\/2026\), 2 de 4 zonas com problema: Z-03, Z-04\./);
  expect(p.frases.join(" ")).toMatch(/A zona que mais falhou foi Z-03: 3 falhas em 4 testes \(75%\), com problema há 3 testes seguidos\./);
});

test("Ronda Diária: plantões, rondas adicionais e o perímetro percorrido; apagados e fora do período não contam", () => {
  const p = analisarPerimetro({ pid: "P605", periDoc: null, rondasDoc: RONDAS, hojeISO: HOJE });
  expect(p).toMatchObject({ temTeste: true, temRonda: true, testes: 1, plantoes: 2, diasPlantao: 1, rondas: 5, enviados: 1, fontes: ["ronda"] });
  expect(p.ultimo).toEqual({ data: "2026-12-03", total: 2, ruins: 1, ok: 1 });
  expect(p.ruinsHoje[0]).toMatchObject({ nome: "Z-03", ultimoStatus: "parcial" }); // "zona 3" vira Z-03
  expect(p.frases.join(" ")).toContain("Ronda diária: 2 plantões registrados em 1 dia, com 5 rondas adicionais.");
});

test("as duas origens somam e a Ronda VSPP entra na contagem de rondas", () => {
  const p = analisarPerimetro({ pid: "P601", periDoc: PERI, rondasDoc: RONDAS, rondaVsppDoc: { registros: [{ data: "2026-12-01" }, { data: "2026-12-02" }, { data: "2026-01-02" }] }, hojeISO: HOJE });
  expect(p.testes).toBe(5); expect(p.fontes.sort()).toEqual(["ronda", "teste"]); expect(p.rondasVspp).toBe(2);
  expect(p.cobertura).toBe(100); // 30/11 a 04/12, todos os dias com teste
  expect(p.frases.join(" ")).toContain("Ronda VSPP: 2 dias com a ronda registrada.");
  const soRonda = analisarPerimetro({ pid: "P601", periDoc: null, rondasDoc: { plantoes: [{ id: "k", dataPlantao: "2026-12-01", nRondas: 1 }] }, hojeISO: HOJE });
  expect(soRonda).toMatchObject({ temDado: true, temTeste: false, temRonda: true, ultimo: null });
  expect(soRonda.frases[0]).toMatch(/nenhum teste do perímetro/);
});

const projeto = (docs) => analisarProjeto({ pid: "P505", project: { id: "P505", name: "Klog Guarulhos", categories: [] }, history: [], computeHealth: () => ({ pct: 0 }), docs: { equipeDoc: { colaboradores: [{ id: "1", nome: "A", funcao: "VSPP Líder", status: "ativo", admissao: "2024-01-01" }] }, ...docs }, hojeISO: HOJE });

test("a apresentação ganha a tela Perímetro e rondas, com zona a zona e link no sumário", () => {
  const rg = projeto({ periDoc: PERI, rondasDoc: RONDAS }), calc = montarCalc(rg.sis);
  expect(rg.perimetro.temDado).toBe(true);
  expect(rg.coleta.find((c) => c.nome === "Testes do perímetro").n).toBe(5);
  const html = montarApresentacao({ rg, calc, molde, fontesCss: "", logo: "x" });
  expect(html).toContain('data-title="Perímetro e rondas"');
  expect(html).toMatch(/2 de 4 zonas do perímetro <em>pedem correção\.<\/em>/);
  expect(html).toContain('data-go-title="Perímetro e rondas"');
  expect(html).toMatch(/<i class="r" data-tip="Z-03\|com problema há 4 testes seguidos\|4 falhas em 5 testes\|Cabo rompido">Z-03<\/i>/);
  expect(html).toMatch(/<i class="" data-tip="Z-02\|em ordem no último teste\|0 falhas em 4 testes">Z-02<\/i>/);
  expect(html).toContain("Zonas que mais falharam"); expect(html).toContain("Teste Perimetral → Consolidado · Ronda Diária → Consolidado dos plantões");
  expect(numeroDeTelas(html)).toBeLessThanOrEqual(20);
  // sem dado de perímetro a tela não aparece e o sumário volta a apontar para a Operação
  const sem = montarApresentacao({ rg: projeto({}), calc: montarCalc(projeto({}).sis), molde, fontesCss: "", logo: "x" });
  expect(sem).not.toContain('data-title="Perímetro e rondas"'); expect(sem).toContain('data-go-title="Operação"');
});

test("texto digitado na zona não vira marcação", () => {
  const rg = projeto({ periDoc: { testes: [{ data: "2026-12-04", zonas: { '<img src=x onerror="a">': { status: "falha", obs: '"><script>x</script>' } } }] } });
  const html = montarApresentacao({ rg, calc: montarCalc(rg.sis), molde, fontesCss: "", logo: "x" });
  expect(html).not.toContain("<img src=x"); expect(html).not.toContain("<script>x</script>");
});

test("o perímetro entra no universo do projeto e no PDF", () => {
  const rg = projeto({ periDoc: PERI, rondasDoc: RONDAS }), calc = montarCalc(rg.sis), U = montarUniverso(rg, calc);
  expect(U.find((u) => u.id === "perimetro")).toMatchObject({ pilar: "eq", valor: "2/4", st: "cr" });
  expect(U.find((u) => u.id === "rondad")).toMatchObject({ pilar: "pr", valor: "2" });
  expect(projetoUniverso3D(rg, calc, U).lig).toEqual(expect.arrayContaining([["rondad", "perimetro"]]));
  const pdf = montarPdfGeral({ rg, calc, project: { id: "P505", name: "Klog Guarulhos" }, local: "", hoje: new Date("2026-12-04T15:00:00Z") });
  expect(pdf).toContain("Perímetro e rondas"); expect(pdf).toContain("Zona a zona, no período"); expect(pdf).toMatch(/<b>Z-03<\/b>/);
});
