import fs from "fs";
import path from "path";
import { analisarProjeto, analisarEquipamentos, analisarPresenca, analisarRisco, dia } from "./analisar";
import { montarCalc, ROTULOS_PLANO } from "./sisMais";
import { montarApresentacao, numeroDeTelas, quadroDaCapa, caixa } from "./apresentacao";
import { montarPdfGeral } from "./pdf";
import { desenharUltimoMapa } from "./coletar";

jest.mock("firebase/app", () => ({ initializeApp: () => ({}), getApps: () => [{}] }));
jest.mock("firebase/firestore", () => ({ getFirestore: () => ({}), doc: () => ({}), collection: () => ({}), query: (r) => r, orderBy: () => ({}), limit: () => ({}), where: () => ({}), getDoc: async () => ({ exists: () => false }), getDocs: async () => ({ docs: [] }), setDoc: async () => {}, onSnapshot: () => () => {} }));

// Projeto e histórico de exemplo (fictícios).
const PROJ = { id: "P605", name: "Golgi Dutra", categories: [
  { id: "alarme", label: "01 - ALARME PERIMETRAL", type: "items", itemLabels: ["Zona 01", "Zona 02", "Zona 03", "Zona 04"] },
  { id: "cftv", label: "06 - CFTV", type: "count", total: 54 },
  { id: "cancela", label: "04 - CANCELAS", type: "items", itemLabels: ["Entrada 1", "Saída 1", "Saída 2"] },
  { id: "panico", label: "20 - PÂNICO FIXO", type: "single" },
  { id: "tel", label: "23 - TELEFONES", type: "items", itemLabels: ["CCO Ramal", "CCO Emergencial"] },
] };
const ok = { status: "ok" }, inop = (n) => ({ status: "inop", note: n || "" });
const HOJE = "2026-12-04";
const mais = (iso, q) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + q); return d.toISOString().slice(0, 10); };
// 12 semanas: CF 05 sempre inoperante; Saída 2 falha, volta e falha de novo (3 episódios); queda forte na semana 5.
const HIST = Array.from({ length: 12 }, (_, i) => {
  const cams = [{ id: "CF 05", note: "Perda de imagem" }];
  if (i === 5) cams.push({ id: "CF 11" }, { id: "CF 12" }, { id: "CF 13" }, { id: "CF 14" }, { id: "CF 15" }, { id: "CF 16" });
  if (i < 3) cams.push({ id: "CF 30" }, { id: "CF 31" });
  return { meta: { date: mais("2026-09-13", i * 7) }, state: { alarme: [ok, ok, i === 5 ? inop() : ok, ok], cftv: { total: 54, inoperative: cams },
    cancela: [ok, ok, [1, 2, 5, 6, 10, 11].includes(i) ? inop("Braço não sobe") : ok], panico: ok, tel: [ok, i < 8 ? { status: "partial" } : ok] } };
});
const computeHealth = (p, st) => {
  let total = 0, inopN = 0, partial = 0;
  for (const c of p.categories) { const s = st[c.id]; if (!s) continue;
    if (c.type === "single") { total++; if (s.status === "inop") inopN++; if (s.status === "partial") partial++; }
    else if (c.type === "items") s.forEach((v) => { total++; if (v.status === "inop") inopN++; if (v.status === "partial") partial++; });
    else if (c.type === "count") { total += s.total; inopN += s.inoperative.length; } }
  return { total, inop: inopN, partial, ok: total - inopN - partial, pct: Math.round(((total - inopN - partial * 0.5) / total) * 100) };
};
const pessoa = (id, nome, cargo, desde, extra = {}) => ({ id, nome, cargo, status: "ativo", dataContratacao: desde, historico: [{ tipo: "Treinamento", data: "2026-08-10", label: "Reciclagem interna" }], ...extra });
const EQUIPE = { colaboradores: [pessoa("c1", "Ana Lima", "VSPP Líder", "2022-03-01", { turno: "Diurno" }), pessoa("c2", "Bruno Reis", "VSPP Líder", "2021-05-10", { turno: "Noturno" }), pessoa("c3", "Carla Souza", "Vig. Monitoramento (CCO)", "2023-01-15", { turno: "Diurno", equipeLiderId: "c1" }),
  pessoa("c4", "Diego Alves", "VSPP Apoio", "2024-02-01", { turno: "Diurno", equipeLiderId: "c1" }), pessoa("c5", "Elisa Prado", "Controlador de Acesso (CDA)", "2025-06-01", { historico: [], turno: "Diurno" }), pessoa("c6", "Fábio Nunes", "VSPP Apoio", "2020-09-09", { turno: "Noturno", equipeLiderId: "c2" })],
  desligados: [{ id: "d1", nome: "Gil Costa", cargo: "VSPP Apoio", desligadoEm: "2026-05-02", dataContratacao: "2024-01-01" }],
  ferias: [{ colabId: "c3", dataInicio: "2026-12-20", dataRetorno: "2027-01-18", cobertura: "" }] };
const posto = (rotulo, pessoaId, pessoaNome, situacao = "presente") => ({ rotulo, pessoaId, pessoaNome, situacao });
const MAPAS = [];
for (let d = 1; d <= 60; d++) for (const turno of ["D", "N"]) {
  if (d === 7 && turno === "N") continue; // um mapa não enviado
  const data = mais(HOJE, -d);
  MAPAS.push({ projetoId: "P605", data, turno, status: "enviado", postos: [posto("Líder", "c1", "Ana Lima"), posto("CCO", "c3", "Carla Souza"),
    posto("VSPP Apoio", "c4", "Diego Alves", d % 15 === 0 && turno === "D" ? "falta" : "presente"), posto("CDA", "c5", "Elisa Prado", d === 20 && turno === "D" ? "falta" : d === 33 && turno === "D" ? "atraso" : "presente"),
    ...(d % 15 === 0 && turno === "D" ? [posto("VSPP Apoio (FT)", "c6", "Fábio Nunes", "ft")] : [])] });
}
const DOCS = { equipeDoc: EQUIPE, mapas: MAPAS,
  acessoDoc: { registros: [{ data: mais(HOJE, -3), nome: "Téc. João", empresa: "Seventh" }, { data: mais(HOJE, -10), nome: "Téc. Rui", empresa: "Seventh" }, { data: mais(HOJE, -40), nome: "Maria", empresa: "Administração" }, { data: "2026-03-10", nome: "Antigo", empresa: "Fora" }, { data: "2026-05-20", nome: "Maio", empresa: "Elevadores" }] },
  intervaloDoc: { registros: [{ data: mais(HOJE, -1), turno: "diurno", colaboradores: [{ id: "c3", nome: "Carla", intervalos: { almoco: { saida: "12:05", retorno: "13:00" } } }] }, { data: mais(HOJE, -2), turno: "diurno", colaboradores: [{ id: "c3", nome: "Carla", intervalos: { almoco: { saida: "12:10", retorno: "13:05" } } }] }] },
  supervisaoDoc: { registros: [{ data: mais(HOJE, -5), supervisor: "Paulo", turno: "noturno", equipamentos: [] }, { data: mais(HOJE, -25), supervisor: "Paulo", turno: "diurno", equipamentos: [{ acao: "trocado" }] }, { data: mais(HOJE, -50), supervisor: "Rita", turno: "diurno" }] },
  manutencaoDoc: { registros: [{ data: mais(HOJE, -4), empresa: "Seventh", sistema: "CFTV", status: "concluida" }, { data: mais(HOJE, -9), empresa: "Seventh", sistema: "Cancelas", status: "pendente" }] },
  energiaDoc: { eventos: [{ inicioQueda: mais(HOJE, -12) + "T14:00:00", fimQueda: mais(HOJE, -12) + "T15:30:00", gerador: "sim", concluido: true }, { inicioQueda: mais(HOJE, -70) + "T02:00:00", fimQueda: mais(HOJE, -70) + "T02:20:00", concluido: true }] },
  keyDoc: { registros: [{ data: mais(HOJE, -6), horaInicio: "10:00", horaFim: "10:40" }, { data: mais(HOJE, -2), horaInicio: "08:00" }] },
  sinistroDoc: { houve: false }, followupsDoc: { registros: [] }, ambulancias: [] };
const RISCO_SERIE = HIST.map((r, i) => ({ data: r.meta.date, nivel: i === 5 ? 3 : 2, label: i === 5 ? "ELEVADO" : "MODERADO" }));
const RISCO = { nivel: 2, label: "MODERADO", motivo: "", determinante: "CFTV — câmera inoperante há mais de 30 dias", vetores: [{ label: "CFTV", nivel: 2 }, { label: "Cancelas", nivel: 2 }], faltantes: [] };

const rg = analisarProjeto({ pid: "P605", project: PROJ, history: HIST, computeHealth, docs: DOCS, ctmk: { status: "online" }, risco: RISCO, riscoSerie: RISCO_SERIE, hojeISO: HOJE, agoraMs: Date.parse(HOJE + "T15:00:00Z") });
const calc = montarCalc(rg.sis);
const raiz = path.resolve(__dirname, "../../public/relatorio-geral");
const molde = fs.readFileSync(path.join(raiz, "molde.html"), "utf8");
const lerImg = (rel) => `data:image/jpeg;base64,${fs.readFileSync(path.resolve(__dirname, "../../public", rel)).toString("base64")}`;
const FOTOS = () => ({ empresa: "Vigilância Exemplo", mapaDesenho: desenharUltimoMapa(MAPAS, {}), fotos: { capa: lerImg("relatorio-geral/capas/P605.jpg"), capaProp: 399 / 501, aerea: lerImg("mapas/P605.jpg"), aereaProp: 2210 / 1920, ronda: lerImg("mapas/P605-ronda.jpg"), rondaProp: 2000 / 1737 } });
const montar = (extra = {}) => montarApresentacao({ rg, calc, molde, fontesCss: Array.from({ length: 6 }, (_, i) => `@font-face{font-family:'${i < 4 ? "Barlow" : "Barlow Condensed"}';src:url(data:font/woff2;base64,AAAA)}`).join(""), logo: "data:image/png;base64,AAAA", fotos: {}, local: "Arujá/SP", emitidoEm: new Date(HOJE + "T15:00:00"), ...extra });

describe("Relatório Geral — análise", () => {
  test("datas aceitas nos dois formatos", () => { expect(dia("2026-12-04T10:00")).toBe("2026-12-04"); expect(dia("04/12/2026")).toBe("2026-12-04"); expect(dia("")).toBeNull(); });

  test("equipamentos: início, hoje, item que mais falha e defeito que volta", () => {
    const e = rg.equip;
    expect(e.testes).toBe(12);
    expect(e.inicio.data).toBe("2026-09-13"); expect(e.hoje.data).toBe("2026-11-29");
    expect(e.piores[0].nome).toBe("CFTV · CF 05"); expect(e.piores[0].vezes).toBe(12); expect(e.piores[0].seguidos).toBe(12); expect(e.piores[0].desde).toBe("2026-09-13");
    const saida = e.intermitentes.find((x) => x.item === "Saída 2"); expect(saida.episodios).toBe(3);
    expect(e.queda.data).toBe("2026-10-18"); expect(e.queda.itens.length).toBeGreaterThanOrEqual(7);
    expect(e.frases.join(" ")).toContain("CFTV · CF 05");
  });

  test("sem histórico, diz que não há teste e não quebra", () => {
    const e = analisarEquipamentos({ project: PROJ, history: [], computeHealth });
    expect(e.temDado).toBe(false); expect(e.frases[0]).toMatch(/Sem teste semanal/);
  });

  test("presença: mapas, faltas, FT e ranking batem com os mapas", () => {
    const p = rg.presenca;
    expect(p.mapas).toBe(119); expect(p.esperados).toBe(120);
    expect(p.faltas).toBe(5); expect(p.ft).toBe(4); expect(p.atrasos).toBe(1);
    expect(p.quemFalta[0]).toMatchObject({ nome: "Diego Alves", n: 4 }); expect(p.quemFT[0]).toMatchObject({ nome: "Fábio Nunes", n: 4 });
    expect(analisarPresenca({ pid: "P605", mapas: [], hojeISO: HOJE }).temDado).toBe(false);
  });

  test("presença pela ficha: conta desde maio mesmo sem mapa, inclui desligado e não conta duas vezes o que está no mapa", () => {
    const h = (tipo, data) => ({ tipo, data });
    const eq = { colaboradores: [{ id: "a", nome: "Ana Lima", status: "ativo", historico: [h("Falta", "2026-05-12"), h("Falta", "2026-07-03"), h("FT", "2026-07-04"), h("Treinamento", "2026-06-01"), h("Falta", "2026-03-01")] },
      { id: "b", nome: "Bruno Reis", status: "ativo", historico: [h("FT", "12/05/2026"), h("Atraso", "2026-09-09")] }], desligados: [{ id: "z", nome: "Zeca Dias", historico: [h("Falta", "2026-06-20")] }] };
    const so = analisarPresenca({ pid: "P602", mapas: [], equipeDoc: eq, hojeISO: HOJE, inicioISO: "2026-05-01" });
    expect(so).toMatchObject({ temDado: true, temMapas: false, faltas: 3, ft: 2, atrasos: 1, desde: "2026-05-01", envioPct: null }); // a ficha tem lançamento desde março: maio já está coberto
    expect(so.porMes.map((m) => m.rotulo)).toEqual(["mai/26", "jun/26", "jul/26", "ago/26", "set/26", "out/26", "nov/26", "dez/26"]);
    expect(so.porMes.map((m) => m.falta)).toEqual([1, 1, 1, 0, 0, 0, 0, 0]); expect(so.porMes[0].ft).toBe(1);
    expect(so.quemFalta[0]).toMatchObject({ nome: "Ana Lima", n: 2 }); expect(so.quemFalta.map((x) => x.nome)).toContain("Zeca Dias");
    // o mesmo dia lançado na ficha e no mapa (com id ou só com o nome) é uma falta só; falta nova do mapa soma
    const posto = (id, nome, situacao) => ({ rotulo: "Apoio", pessoaId: id, pessoaNome: nome, situacao });
    const mapas = [{ data: "2026-07-03", turno: "D", status: "enviado", postos: [posto("a", "Ana Lima", "falta")] }, { data: "2026-05-12", turno: "D", status: "enviado", postos: [posto("", "ANA LIMA", "falta")] }, { data: "2026-11-10", turno: "N", status: "enviado", postos: [posto("b", "Bruno Reis", "falta")] }];
    const junto = analisarPresenca({ pid: "P602", mapas, equipeDoc: eq, hojeISO: HOJE, inicioISO: "2026-05-01" });
    expect(junto.faltas).toBe(4); expect(junto.temMapas).toBe(true); expect(junto.quemFalta[0]).toMatchObject({ nome: "Ana Lima", n: 2 });
    // id do mapa que não existe mais no cadastro: vale o nome, para a mesma pessoa não aparecer duas vezes no ranking
    const antigo = analisarPresenca({ pid: "P602", mapas: [{ data: "2026-10-01", turno: "D", status: "enviado", postos: [posto("id-antigo", "Ana Lima", "falta")] }], equipeDoc: eq, hojeISO: HOJE, inicioISO: "2026-05-01" });
    expect(antigo.quemFalta.filter((x) => x.nome === "Ana Lima")).toHaveLength(1); expect(antigo.quemFalta[0].n).toBe(3);
    expect(analisarPresenca({ pid: "P602", mapas: [], equipeDoc: { colaboradores: [] }, hojeISO: HOJE, inicioISO: "2026-05-01" })).toMatchObject({ temDado: false, faltas: 0 });
  });

  test("equipe atual: líder → membros pelo vínculo do app, com tempo de empresa; sem vínculo, por turno", () => {
    const t = rg.equipe.times;
    expect(t.map((x) => x.lider && x.lider.nome)).toEqual(["Ana Lima", "Bruno Reis", null]);
    expect(t[0].membros.map((m) => m.nome)).toEqual(["Carla Souza", "Diego Alves"]); expect(t[1].membros.map((m) => m.nome)).toEqual(["Fábio Nunes"]);
    expect(t[2]).toMatchObject({ titulo: "Demais funções" }); expect(t[2].membros[0].nome).toBe("Elisa Prado");
    expect(t[0].lider.meses).toBe(57); expect(rg.equipe.maiorTempo).toBe(75); expect(rg.equipe.comVinculo).toBe(true);
    const semV = analisarProjeto({ pid: "P605", project: PROJ, history: HIST, computeHealth, docs: { equipeDoc: { colaboradores: EQUIPE.colaboradores.map(({ equipeLiderId, ...c }) => c) } }, hojeISO: HOJE, agoraMs: Date.parse(HOJE + "T15:00:00Z") });
    expect(semV.equipe.comVinculo).toBe(false); expect(semV.equipe.times.map((x) => x.turno)).toEqual(["Diurno", "Noturno"]); expect(semV.equipe.times[0].lider.nome).toBe("Ana Lima");
  });

  test("CCO: conta só o período e nomeia quem mais acessou", () => {
    expect(rg.cco.acessos.n).toBe(4); // conta desde maio/2026; o registro de março fica fora
    expect(rg.inicioISO).toBe("2026-05-01"); expect(rg.cco.frases.join(" ")).toContain("desde 01/05/2026"); expect(rg.cco.acessos.empresas[0]).toEqual({ nome: "Seventh", n: 2 });
    expect(rg.cco.supervisao.n).toBe(3); expect(rg.cco.supervisao.ultima).toBe("2026-11-29"); expect(rg.cco.supervisao.noturnas).toBe(1);
    expect(rg.cco.intervalos.faixaHora).toBe("12h"); expect(rg.cco.manutencao.pendentes).toBe(1);
  });

  test("ocorrências: energia do período, KeyAccess em aberto e sinistro", () => {
    expect(rg.ocorr.energia.n).toBe(2); expect(rg.ocorr.energia.minutos).toBe(110);
    expect(rg.ocorr.sistemas.key.abertas).toBe(1); expect(rg.ocorr.sinistro.noPeriodo).toBe(false);
  });

  test("risco: conta a mudança de nível e aponta o motivo", () => {
    expect(rg.risco.mudancas).toHaveLength(2);
    expect(rg.risco.frases.join(" ")).toMatch(/começou moderado/);
    expect(rg.risco.frases.join(" ")).toContain("CFTV — câmera inoperante");
    const fixo = analisarRisco({ risco: { nivel: 4, label: "CRÍTICO" }, serie: RISCO_SERIE.map((s) => ({ ...s, nivel: 4, label: "CRÍTICO" })), equip: rg.equip });
    expect(fixo.frases[0]).toMatch(/ficou em crítico em todos os 12 testes/);
    expect(fixo.frases.join(" ")).toMatch(/CFTV · CF 05 está fora de operação há 12 testes seguidos/);
    expect(analisarRisco({ risco: null, serie: [] }).temDado).toBe(false);
  });
});

describe("Relatório Geral — SIS⁺ no formato do kit", () => {
  test("cada camada e o geral saem da fórmula, a partir das linhas", () => {
    expect(calc).not.toBeNull();
    for (const l of calc.layers) expect(l.v).toBe(Math.round((100 * l.rows.reduce((s, r) => s + r.w * r.s, 0)) / l.rows.reduce((s, r) => s + r.w, 0)));
    const todas = calc.layers.flatMap((l) => l.rows);
    expect(calc.geral).toBe(Math.round((100 * todas.reduce((s, r) => s + r.w * r.s, 0)) / todas.reduce((s, r) => s + r.w, 0)));
    expect(Math.abs(calc.geral - rg.sis.geral)).toBeLessThanOrEqual(1); // mesma base do SIS⁺ da Área do Cliente
    expect(Math.round(calc.max)).toBe(100);
  });
  test("a projeção só sobe e nunca chega a 100%", () => {
    expect(calc.plan).toHaveLength(ROTULOS_PLANO.length);
    for (let i = 1; i < calc.plan.length; i++) expect(calc.plan[i]).toBeGreaterThanOrEqual(calc.plan[i - 1]);
    expect(Math.max(...calc.plan)).toBeLessThan(100);
  });
  test("sem indicador com valor, não inventa índice", () => { expect(montarCalc(null)).toBeNull(); expect(montarCalc({ itens: [], pilares: {} })).toBeNull(); });
});

describe("Relatório Geral — apresentação no padrão do kit", () => {
  const html = montar();
  test("usa o molde: palco, motor, fechamento, fontes e nenhum marcador sobrando", () => {
    expect(html).toContain('id="stage"'); expect(html).toContain("window.__deck"); expect(html).toContain('class="orb'); expect(html).not.toMatch(/\{\{/);
    expect((html.match(/@font-face/g) || []).length).toBeGreaterThanOrEqual(6);
    expect(numeroDeTelas(html)).toBeGreaterThanOrEqual(8); expect(numeroDeTelas(html)).toBeLessThanOrEqual(20);
    expect(html).not.toContain("P-MG01"); expect(html).not.toContain("Sindi Contagem");
  });
  test("o CSS do molde vai inteiro, sem alteração", () => {
    const cssMolde = /<style>([\s\S]*?)<\/style>/.exec(molde.replace(/<!--[\s\S]*?-->/g, ""))[1].replace("{{FONTS}}", "");
    expect(html.replace(/@font-face\{[^}]*\}/g, "")).toContain(cssMolde);
  });
  test("SIS⁺ da capa, da memória de cálculo e do fechamento são o mesmo cálculo", () => {
    const c = JSON.parse(/const CALC=(\{.*\});\n/.exec(html)[1]);
    expect(c.geral).toBe(calc.geral);
    expect(html).toContain(`data-sis-v="${calc.geral}" data-sis-label="Hoje"`);
    expect(JSON.parse(/const SISMAP=(\{.*\});\n/.exec(html)[1]).Capa[0]).toEqual([calc.geral]);
    expect(html).toContain(`<b>${calc.plan[calc.plan.length - 1]}%</b><small>meta integrada</small>`);
  });
  test("traz os fatos do projeto e escapa texto vindo do banco", () => {
    expect(html).toContain("Golgi Dutra"); expect(html).toContain("CFTV · CF 05"); expect(html).toContain("Diego Alves"); expect(html).toContain("Seventh");
    const sujo = montarApresentacao({ rg: { ...rg, nome: '<img src=x onerror="alert(1)">' }, calc, molde, fontesCss: "", logo: "x", fotos: {} });
    expect(sujo).not.toContain("<img src=x"); expect(sujo).toContain("&lt;img src=x");
  });
  test("capa: a moldura segue a proporção da imagem do projeto, sem cortar", () => {
    expect(quadroDaCapa(2.31)).toEqual({ w: 860, h: 372 });   // P607, deitada
    expect(quadroDaCapa(0.55)).toEqual({ w: 330, h: 600 });   // P601, em pé
    expect(quadroDaCapa(2210 / 1920)).toEqual({ w: 691, h: 600 }); // P605
    expect(quadroDaCapa(null)).toBeNull();
    const h = montar({ fotos: { capa: "data:image/jpeg;base64,AAAA", capaProp: 0.55 } });
    expect(h).toContain('class="tilt rg-capa" id="coverTilt" style="width:330px;height:600px;--cp:330/600"');
    expect(montar({ fotos: { capa: "data:image/jpeg;base64,AAAA" } })).toContain('object-fit:contain;background:#0F1115');
  });
  test("tela do condomínio: entra com a vista aérea, traz o inventário e não fura a numeração", () => {
    const com = montar({ fotos: { aerea: "data:image/jpeg;base64,AAAA", aereaProp: 0.55 }, empresa: "Vigilância Exemplo" });
    expect(com).toContain('data-title="O condomínio" data-chap="01 · O condomínio"'); expect(com).toContain("Vigilância Exemplo"); expect(com).toContain("Itens verificados toda semana");
    expect(com).toContain('data-chap="02 · O que a Moked coleta"'); expect(com).toContain("width:358px;height:650px");
    expect(html).not.toContain('data-title="O condomínio"'); expect(html).toContain('data-chap="01 · O que a Moked coleta"'); // sem foto, a tela não entra
    expect(caixa(2.31, 1000, 650)).toEqual({ w: 1000, h: 433 }); expect(caixa(0, 1000, 650)).toBeNull();
  });
  test("presença mês a mês: do primeiro mapa até hoje, somando as mesmas faltas e FT", () => {
    const m = rg.presenca.porMes;
    expect(m.map((x) => x.rotulo)).toEqual(["out/26", "nov/26", "dez/26"]);
    expect(m.reduce((t, x) => t + x.falta, 0)).toBe(rg.presenca.faltas); expect(m.reduce((t, x) => t + x.ft, 0)).toBe(rg.presenca.ft);
    expect(html).toContain("Mês a mês"); expect(html).toContain("out/26");
    expect(rg.equip.inventario).toMatchObject({ itens: 64, cameras: 54, sistemas: 5 });
  });
  test("tela Equipe atual: um cartão por equipe, líder em destaque e iniciais quando não há foto", () => {
    expect(html).toContain('data-title="Equipe atual"'); expect((html.match(/class="rg-time"/g) || []).length).toBe(3);
    expect(html).toContain('<div class="rg-p lid"><div class="rg-f">AL</div>'); expect(html).toContain("4 anos e 9 meses"); expect(html).toContain("Demais funções");
    const comFoto = montarApresentacao({ rg: { ...rg, equipe: { ...rg.equipe, times: rg.equipe.times.map((t) => ({ ...t, lider: t.lider && { ...t.lider, foto: "data:image/jpeg;base64,ROSTO" } })) } }, calc, molde, fontesCss: "", logo: "x" });
    expect(comFoto).toContain('<img class="rg-f" src="data:image/jpeg;base64,ROSTO" alt="Ana Lima">');
  });
  test("rotina registrada: desenho do último mapa, calendário de envio e cadência do teste semanal", () => {
    expect(rg.presenca.calendario).toHaveLength(30); expect(rg.presenca.calendario.filter((d) => !d.N)).toHaveLength(1); // o plantão noturno de 27/11 ficou sem mapa
    expect(rg.presenca.ultimoMapa).toMatchObject({ data: "2026-12-03", turno: "Noturno" });
    expect(rg.equip.cadencia).toMatchObject({ esperadas: 12, feitas: 12, desde: "2026-09-13" });
    const desenho = desenharUltimoMapa(MAPAS, {});
    expect(desenho.html).toContain('data-testid="mapa-visual"'); expect(desenho.html).toContain("Ana Lima"); expect(desenho).toMatchObject({ data: "2026-12-03", turno: "Noturno" });
    const h = montar({ mapaDesenho: desenho });
    expect(h).toContain('data-title="Rotina registrada"'); expect(h).toContain("Último mapa enviado · 03/12 · Noturno"); expect(h).toContain('data-encaixe="650"');
    expect(html).toContain('data-title="Rotina registrada"'); expect(html).not.toContain("Último mapa enviado"); // sem desenho, a tela sai só com a cadência
    expect(desenharUltimoMapa([], {})).toBeNull();
  });
  test("energia: quedas mês a mês do período, com o mês de pico e os meses sem queda", () => {
    const e = rg.ocorr.energia;
    expect(e.porMes.map((m) => m.rotulo)).toEqual(["set/26", "out/26", "nov/26", "dez/26"]); expect(e.porMes.map((m) => m.n)).toEqual([1, 0, 1, 0]);
    expect(e.pico).toMatchObject({ rotulo: "nov/26", n: 1, min: 90 }); expect(e.mesesSemQueda).toBe(2); expect(e.maior).toMatchObject({ min: 90, data: "2026-11-22" }); expect(e.intervaloMedio).toBe(58);
    expect(html).toContain('data-title="Energia"'); expect(html).toContain("2 quedas de energia desde set/26"); expect(html).toContain("1h50 sem fornecimento");
    const sem = montarApresentacao({ rg: { ...rg, ocorr: { ...rg.ocorr, energia: { ...e, n: 0, porMes: [] } } }, calc, molde, fontesCss: "", logo: "x" });
    expect(sem).not.toContain('data-title="Energia"');
  });
  test("camada interativa: teclas R, M e U, dicas nos gráficos, equipe em foco e regra do celular", () => {
    for (const id of ["rg-r", "rg-m", "rg-u", "rg-tip"]) expect(html).toContain(`id="${id}"`);
    expect(html).toContain('data-abrir="teste-semanal"'); expect(html).toContain('data-abrir="analise-risco"'); expect(html).not.toMatch(/(?:src|href)=["']https?:/); // arquivo offline: o link do app é montado pelo script
    const nomes = [...html.matchAll(/<a data-abrir="[^"]*"[^>]*><i>.<\/i><div><b>([^<]+)<\/b>/g)].map((m) => m[1]);
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"))); expect(nomes.length).toBe(7); // ordem alfabética; P605 não tem o módulo perimetral
    const dados = JSON.parse(/window\.__RG=(\{.*\});<\/script>/.exec(html)[1]);
    expect(dados.sis).toBe(calc.geral); expect(dados).toMatchObject({ app: "https://moked-checktest.vercel.app", pid: "P605" }); expect(dados.mapa.modulos.length).toBeGreaterThan(8);
    expect(dados.universo.find((u) => u.nome === "Teste semanal")).toMatchObject({ g: "pr", valor: "97%", st: "ok" }); expect(dados.universo.map((u) => u.g)).toEqual(expect.arrayContaining(["pr", "pe", "op"]));
    expect(html).toContain('class="rg-hit" data-tip="13/09/2026|95% dos itens operantes'); expect(html).toContain("▼ -13 pontos sobre o anterior"); // dica do gráfico com a variação
    expect((html.match(/class="rg-foco" data-step=/g) || []).length).toBe(3); expect(html).not.toMatch(/class="rg-time" data-step/); // equipes: foco por passo, visão geral sempre à vista
    expect(html).toContain('var q="(max-width: 900px) and (orientation: portrait)"'); expect(html).toContain('class="rg-teclas"');
    // texto do banco não vira marcação dentro do script de dados
    const sujo = montarApresentacao({ rg: { ...rg, equip: { ...rg.equip, frases: ["</script><img src=x>"] } }, calc, molde, fontesCss: "", logo: "x" });
    expect(sujo).not.toContain("</script><img src=x>");
  });
  test("molde diferente do esperado dá erro claro, não arquivo quebrado", () => {
    expect(() => montarApresentacao({ rg, calc, molde: molde.split("const SISMAP=").join("const OUTRO="), fontesCss: "", logo: "x" })).toThrow(/SISMAP/);
    expect(() => montarApresentacao({ rg, calc, molde: molde.split("const CALC={").join("const CALCX={"), fontesCss: "", logo: "x" })).toThrow(/CALC/);
    expect(() => montarApresentacao({ rg, calc: null, molde, fontesCss: "", logo: "x" })).toThrow(/SIS/);
  });
  test("grava o exemplo para conferência visual (só quando pedido)", () => {
    if (!process.env.RG_SAIDA) return;
    const fontes = [["Barlow", 400, "barlow-latin-400-normal.woff2"], ["Barlow", 500, "barlow-latin-500-normal.woff2"], ["Barlow", 600, "barlow-latin-600-normal.woff2"], ["Barlow", 700, "barlow-latin-700-normal.woff2"], ["Barlow Condensed", 600, "barlow-condensed-latin-600-normal.woff2"], ["Barlow Condensed", 700, "barlow-condensed-latin-700-normal.woff2"]]
      .map(([f, w, a]) => `@font-face{font-family:'${f}';font-weight:${w};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(raiz, "fontes", a)).toString("base64")}) format('woff2')}`).join("");
        if (fs.existsSync(path.join(process.env.RG_SAIDA, "rostos"))) {
      const rosto = (n) => `data:image/jpeg;base64,${fs.readFileSync(path.join(process.env.RG_SAIDA, "rostos", `r${n}.jpg`)).toString("base64")}`;
      const gente = [["v1", "Ana Paula Lima", "VSPP Líder", "2022-03-01", "Diurno", null], ["v2", "Bruno Reis", "VSPP Líder", "2021-05-10", "Diurno", null], ["v3", "Cláudio Menezes", "VSPP Líder", "2019-08-20", "Noturno", null], ["v4", "Débora Antunes", "VSPP Líder", "2024-01-08", "Noturno", null],
        ["v5", "Carla Souza", "Vig. Monitoramento (CCO)", "2023-01-15", "Diurno", "v1"], ["v6", "Diego Alves", "VSPP Apoio", "2024-02-01", "Diurno", "v1"], ["v7", "Elisa Prado", "Controlador de Acesso (CDA)", "2025-06-01", "Diurno", "v1"],
        ["v8", "Fábio Nunes", "Vig. Monitoramento (CCO)", "2020-09-09", "Diurno", "v2"], ["v9", "Gustavo Rocha", "VSPP Apoio", "2026-02-10", "Diurno", "v2"], ["v10", "Helena Martins", "Controlador de Acesso (CDA)", "2022-11-03", "Diurno", "v2"],
        ["v11", "Ivan Teixeira", "Vig. Monitoramento (CCO)", "2021-01-25", "Noturno", "v3"], ["v12", "Joana Freitas", "VSPP Apoio", "2023-07-17", "Noturno", "v3"], ["v13", "Karina Lopes", "Vig. Monitoramento (CCO)", "2025-03-30", "Noturno", "v4"], ["v14", "Leandro Pires", "VSPP Apoio", "2026-09-01", "Noturno", "v4"],
        ["v15", "Marta Oliveira", "Recepcionista", "2023-04-12", "Diurno", null]];
      const eqVis = { ...EQUIPE, colaboradores: gente.map(([id, nome, cargo, desde, turno, lid], i) => pessoa(id, nome, cargo, desde, { turno, equipeLiderId: lid || undefined, historico: [{ tipo: "Treinamento", data: "2026-08-10", label: "Reciclagem interna" }, ...(i % 4 === 1 ? [{ tipo: "Falta", data: `2026-0${5 + (i % 5)}-1${i % 9}` }, { tipo: "Falta", data: "2026-08-21" }] : []), ...(i % 5 === 2 ? [{ tipo: "FT", data: `2026-0${6 + (i % 4)}-0${1 + (i % 8)}` }, { tipo: "FT", data: "2026-08-21" }, { tipo: "FT", data: "2026-10-02" }] : [])] })) };
      const fotosVis = Object.fromEntries(gente.map(([id], i) => [id, rosto(i + 1)]));
      const pv = (rotulo, id, situacao = "presente", extra = {}) => ({ id: rotulo, rotulo, pessoaId: id, pessoaNome: gente.find((g) => g[0] === id)[1], situacao, ...extra });
      const mapasVis = [...MAPAS, { projetoId: "P605", id: "P605_2026-12-04_D", data: "2026-12-04", turno: "D", status: "enviado", enviadoEm: "2026-12-04T07:12:00-03:00", postos: [pv("Líder", "v3"), pv("CCO", "v11"), pv("VSPP Apoio", "v12", "falta"), pv("VSPP Apoio (FT)", "v14", "ft"), pv("CDA", "v10", "atraso", { detalhe: { minutos: 20 } })], material: { semAlteracao: true }, veiculos: [{ id: "m1", rotulo: "Moto 1", kmInicial: 18230, kmFinal: 18262 }], visita: { houve: true, supervisor: "Paulo" }, resumo: "Plantão sem alteração. Cancela da Saída 2 segue inoperante." }];
      // Ronda diária com o perímetro percorrido: 18 zonas, a Z-07 com problema recorrente e a Z-12 em aberto hoje.
      const rondasVis = { deletedIds: [], plantoes: Array.from({ length: 150 }, (_, i) => { const d = new Date(Date.parse("2026-12-04T12:00:00Z") - Math.floor(i / 2) * 86400000).toISOString().slice(0, 10); if (i % 11 === 5) return null;
        return { id: `pl${i}`, dataPlantao: d, turno: i % 2 ? "N" : "D", lider: "Ana", nRondas: 2 + (i % 3), enviado: true, temPerimetral: i % 2 === 0, perimetralResumo: i % 2 === 0 ? { feito: true, data: d, zonas: Array.from({ length: 18 }, (_, z) => ({ nome: `Zona ${String(z + 1).padStart(2, "0")}`, status: (z === 6 && i % 8 === 0) || (z === 11 && i < 6) || (z === 2 && i === 40) ? "inoperante" : "ok" })) } : undefined }; }).filter(Boolean) };
      const rgVis = analisarProjeto({ pid: "P605", project: PROJ, history: HIST, computeHealth, docs: { ...DOCS, equipeDoc: eqVis, mapas: mapasVis, fotosEquipe: fotosVis, rondasDoc: rondasVis }, ctmk: { status: "online" }, risco: RISCO, riscoSerie: RISCO_SERIE, hojeISO: HOJE, agoraMs: Date.parse(HOJE + "T15:00:00Z") });
      fs.writeFileSync(path.join(process.env.RG_SAIDA, "exemplo-equipe.html"), montarApresentacao({ universo3d: fs.readFileSync(path.join(__dirname, "../../public/relatorio-geral/universo3d.js"), "utf8"), rg: rgVis, calc: montarCalc(rgVis.sis), molde, fontesCss: fontes, logo: `data:image/png;base64,${fs.readFileSync(path.join(raiz, "logo_h.png")).toString("base64")}`, ...FOTOS(), mapaDesenho: desenharUltimoMapa(mapasVis, fotosVis), local: "Arujá/SP", emitidoEm: new Date(HOJE + "T15:00:00") }));
    }
    fs.writeFileSync(path.join(process.env.RG_SAIDA, "exemplo.html"), montar({ fontesCss: fontes, logo: `data:image/png;base64,${fs.readFileSync(path.join(raiz, "logo_h.png")).toString("base64")}`, ...FOTOS() }));
    // variante com textos longos: confere o ajuste automático de altura
    const longo = (l) => l.map((f) => `${f} ${f}`);
    const rgLongo = { ...rg, equip: { ...rg.equip, frases: longo(rg.equip.frases) }, equipe: { ...rg.equipe, frases: longo(rg.equipe.frases) }, cco: { ...rg.cco, frases: longo(rg.cco.frases) }, ocorr: { ...rg.ocorr, frases: longo(rg.ocorr.frases) } };
    fs.writeFileSync(path.join(process.env.RG_SAIDA, "exemplo-longo.html"), montarApresentacao({ rg: rgLongo, calc, molde, fontesCss: fontes, logo: "data:image/png;base64,AAAA", ...FOTOS(), local: "Arujá/SP" }));
    fs.writeFileSync(path.join(process.env.RG_SAIDA, "exemplo-pdf.html"), montarPdfGeral({ rg, calc, project: PROJ, local: "Arujá/SP", hoje: new Date(HOJE + "T15:00:00") }));
  });
});

describe("Relatório Geral — PDF irmão", () => {
  const pdf = montarPdfGeral({ rg, calc, project: PROJ, local: "Arujá/SP", hoje: new Date(HOJE + "T15:00:00") });
  test("mesmos números da apresentação e índice com link para cada seção", () => {
    expect(pdf).toContain(`${calc.geral}%`); expect(pdf).toContain("CFTV · CF 05"); expect(pdf).toContain("Diego Alves");
    for (const id of ["resumo", "coleta", "equip", "sis", "equipe", "presenca", "cco", "ocorr", "risco", "plano"]) { expect(pdf).toContain(`href="#${id}"`); expect(pdf).toContain(`id="${id}"`); }
    expect(pdf).toContain("Relatório Geral do Projeto");
  });
});

// 06/12/2026 (Marcio): reincidência — o que sai, volta e sai de novo — na apresentação e no PDF, com legenda.
test("reincidência: Saída 2 caiu 2 vezes e voltou 1 nos últimos 8 testes; aparece na apresentação e no PDF sem criar tela nova", () => {
  const r = rg.equip.reincidencia;
  expect(r.testes).toBe(8);
  expect(r.itens.map((x) => [x.item, x.quedas, x.voltas])).toEqual([["Saída 2", 2, 1]]);
  const html = montar();
  expect(html).toContain("Os que mais saem e voltam");
  expect(html).toContain("▼ 2");
  expect(html).toContain("vezes que caiu");
  expect(numeroDeTelas(html)).toBeLessThanOrEqual(20);
  if (process.env.SAIDA_RG) fs.writeFileSync(process.env.SAIDA_RG, montarApresentacao({ rg, calc, molde, fontesCss: "", logo: "data:image/png;base64,AAAA", fotos: {}, local: "Arujá/SP", emitidoEm: new Date(HOJE + "T15:00:00Z") }));
  const pdf = montarPdfGeral({ rg, calc, hoje: new Date(HOJE + "T15:00:00Z") });
  expect(pdf).toContain("o que mais sai e volta");
});
