import { puxarEquipe, projetoPuxaEquipe, defDoPosto, postosDoProjeto } from "./postos";
import { novoMapa } from "./modelo";

const colabs = [
  { id: "l1", nome: "Matheus L.", cargo: "VSPP Líder", equipeLiderId: null },
  { id: "c1", nome: "Monica C.", cargo: "Vig CCO", equipeLiderId: "l1" },
  { id: "d1", nome: "Davi D.", cargo: "CDA", equipeLiderId: "l1" },
  { id: "a1", nome: "Ana A.", cargo: "VSPP Apoio", equipeLiderId: "l1" },
  { id: "a2", nome: "Aline B.", cargo: "VSPP Apoio", equipeLiderId: "l1", emFerias: true },
  { id: "l2", nome: "Jorge L.", cargo: "VSPP Líder", equipeLiderId: null },
  { id: "c2", nome: "Carla C.", cargo: "Vig CCO", equipeLiderId: "l2" },
  { id: "x1", nome: "Sem Equipe", cargo: "CDA", equipeLiderId: null },
];
const mapa601 = () => novoMapa({ projetoId: "P601", data: "2026-10-12", turno: "D" });

test("só os projetos 12x36 puxam a equipe; P505 e P260A/B/C não", () => {
  ["P601", "P602", "P604", "P605", "P606", "P607", "P311A", "P311B"].forEach((p) => expect(projetoPuxaEquipe(p)).toBe(true));
  ["P505", "P260A", "P260B", "P260C"].forEach((p) => expect(projetoPuxaEquipe(p)).toBe(false));
});
test("escolher o líder puxa quem ele montou, por cargo, sem repetir e sem quem está de férias", () => {
  const m = mapa601();
  const r = puxarEquipe({ postos: m.postos, lider: colabs[0], colabs, pid: "P601", turno: "D" });
  const por = Object.fromEntries(r.postos.map((p) => [p.rotulo, p.pessoaNome]));
  expect(por["CCO"]).toBe("Monica C.");
  expect(por["CDA"]).toBe("Davi D.");
  expect(por["VSPP Apoio"]).toBe("Ana A.");
  expect(por["VSPP Ronda"]).toBe(""); // Aline está de férias: não entra
  expect(r.puxados).toBe(3);
  expect(r.semEquipe).toBe(false);
});
test("trocar de líder troca a equipe; exceção e nome digitado não são mexidos", () => {
  const m = mapa601();
  const com = puxarEquipe({ postos: m.postos, lider: colabs[0], colabs, pid: "P601", turno: "D" }).postos;
  const edit = com.map((p) => (p.rotulo === "CDA" ? { ...p, situacao: "falta" } : p.rotulo === "VSPP Apoio" ? { ...p, pessoaNome: "Fulano da Base", detalhe: { livre: true } } : p));
  const r = puxarEquipe({ postos: edit, lider: colabs[5], colabs, pid: "P601", turno: "D" });
  const por = Object.fromEntries(r.postos.map((p) => [p.rotulo, p]));
  expect(por["CCO"].pessoaNome).toBe("Carla C.");
  expect(por["CDA"].pessoaNome).toBe("Davi D."); // em falta: preservado
  expect(por["VSPP Apoio"].pessoaNome).toBe("Fulano da Base");
});
test("líder sem equipe montada: não mexe ao abrir; ao trocar manualmente limpa a equipe do líder anterior", () => {
  const m = mapa601();
  const base = puxarEquipe({ postos: m.postos, lider: colabs[0], colabs, pid: "P601", turno: "D" }).postos;
  const semAbrir = puxarEquipe({ postos: base, lider: colabs[7], colabs, pid: "P601", turno: "D" });
  expect(semAbrir.semEquipe).toBe(true);
  expect(semAbrir.postos).toBe(base);
  const limpo = puxarEquipe({ postos: base, lider: colabs[7], colabs, pid: "P601", turno: "D", limparSeSemEquipe: true });
  expect(limpo.postos.filter((p) => !p.lider).every((p) => !p.pessoaNome)).toBe(true);
});
test("P607: sem posto de líder; a Ronda é quem encabeça", () => {
  const d = postosDoProjeto("P607", "D");
  expect(d.map((p) => p.rotulo)).toEqual(["Vigilante Ronda", "AGP CCO", "Vigilante Pista", "AGP Portaria"]);
  expect(d.filter((p) => p.lider).map((p) => p.rotulo)).toEqual(["Vigilante Ronda"]);
  expect(defDoPosto("P311B", "D", "P2").rotulo).toBe("P2 · Vigilante Ronda"); // rótulo antigo ainda é reconhecido
});
test("12x36: o mapa novo aproveita as pessoas do mapa base; 4x2 não repete ninguém", () => {
  const base = { data: "2026-10-10", turno: "D", postos: [{ rotulo: "Líder", pessoaId: "l1", pessoaNome: "Matheus L." }, { rotulo: "CCO", pessoaId: "c1", pessoaNome: "Monica C." }] };
  const m = novoMapa({ projetoId: "P601", data: "2026-10-12", turno: "D", base });
  expect(m.postos.find((p) => p.rotulo === "Líder").pessoaNome).toBe("Matheus L.");
  expect(m.preenchidoDe).toEqual({ data: "2026-10-10", turno: "D" });
  const b505 = { data: "2026-10-10", turno: "D", postos: [{ rotulo: "VSPP Líder", pessoaId: "l1", pessoaNome: "Matheus L." }] };
  const n = novoMapa({ projetoId: "P505", data: "2026-10-12", turno: "D", base: b505 });
  expect(n.postos.every((p) => !p.pessoaNome)).toBe(true);
  expect(n.preenchidoDe).toBeNull();
});

test("recepção duplicada entra na equipe dos DOIS líderes", () => {
  const cs = [
    { id: "l1", nome: "Líder 1", cargo: "VSPP Líder" }, { id: "l2", nome: "Líder 2", cargo: "VSPP Líder" },
    { id: "r1", nome: "Rita R.", cargo: "Recepção", equipeLiderId: "l1", equipeLideresExtra: ["l2"] },
  ];
  const m = novoMapa({ projetoId: "P604", data: "2026-10-12", turno: "D" }); // segunda: recepção existe
  expect(m.postos.map((p) => p.rotulo)).toContain("Recepção");
  [cs[0], cs[1]].forEach((l) => {
    const r = puxarEquipe({ postos: m.postos, lider: l, colabs: cs, pid: "P604", turno: "D" });
    expect(r.postos.find((p) => p.rotulo === "Recepção").pessoaNome).toBe("Rita R.");
  });
});
test("recepção 5x2: só segunda a sexta", () => {
  expect(postosDoProjeto("P604", "D", "2026-10-12").map((p) => p.rotulo)).toContain("Recepção");
  expect(postosDoProjeto("P604", "D", "2026-10-11").map((p) => p.rotulo)).not.toContain("Recepção"); // domingo
  expect(postosDoProjeto("P605", "D", "2026-10-10").map((p) => p.rotulo)).not.toContain("Recepção"); // sábado
});
test("soVazios (rascunho reaberto): só preenche posto vazio e não repete quem já foi escolhido", () => {
  const cs = [{ id: "l1", nome: "L", cargo: "VSPP Líder" }, { id: "c1", nome: "Cadu", cargo: "Vig CCO", equipeLiderId: "l1" }, { id: "d1", nome: "Davi", cargo: "CDA", equipeLiderId: "l1" }];
  const m = novoMapa({ projetoId: "P601", data: "2026-10-12", turno: "D" });
  const manual = m.postos.map((p) => (p.rotulo === "CCO" ? { ...p, pessoaId: "x9", pessoaNome: "Escolha manual" } : p));
  const r = puxarEquipe({ postos: manual, lider: cs[0], colabs: cs, pid: "P601", turno: "D", soVazios: true });
  const por = Object.fromEntries(r.postos.map((p) => [p.rotulo, p.pessoaNome]));
  expect(por["CCO"]).toBe("Escolha manual");
  expect(por["CDA"]).toBe("Davi");
});

// ── o mapa tem que bater com o dimensionamento do Marcio (escopo.js) ─────────────────────────────
import { ESCOPO, totaisDoProjeto } from "./escopo";
import { postosDoProjeto as postosDe } from "./postos";
describe("postos × dimensionamento", () => {
  test.each(Object.keys(ESCOPO))("%s: nº de postos de dia = postos do escopo; de noite = postos 24h", (pid) => {
    const dia = postosDe(pid, "D", "2026-10-07"); // quarta: inclui os postos só de dias úteis
    const noite = postosDe(pid, "N", "2026-10-07");
    expect(dia.length).toBe(ESCOPO[pid].length);
    expect(noite.length).toBe(ESCOPO[pid].filter(([, horas]) => horas === 24).length);
  });
  test("totais do documento (com P260A corrigido: 45 postos); 79 diurnos, 61 noturnos, 7 folguistas (147)", () => {
    const t = Object.keys(ESCOPO).reduce((a, pid) => { const x = totaisDoProjeto(pid); return { postos: a.postos + x.postos, diurnos: a.diurnos + x.diurnos, noturnos: a.noturnos + x.noturnos, folguistas: a.folguistas + x.folguistas }; }, { postos: 0, diurnos: 0, noturnos: 0, folguistas: 0 });
    expect(t).toEqual({ postos: 45, diurnos: 79, noturnos: 61, folguistas: 7 });
    expect(totaisDoProjeto("P601")).toEqual({ postos: 5, diurnos: 10, noturnos: 6, folguistas: 0 });
    expect(totaisDoProjeto("P260A")).toEqual({ postos: 4, diurnos: 4, noturnos: 2, folguistas: 2 });
  });
});

// 06/12/2026 (Marcio): "Posto extra" sem ninguém não é posto vago nem ocorrência — some da leitura do mapa.
describe("posto extra sem ninguém", () => {
  const { semPostosEncerrados, extraSemNinguem } = require("./postos");
  const { ocorrenciasDoMapa } = require("./consolidado");
  const { validarParaConcluir } = require("./modelo");
  const p = (rotulo, pessoaNome, situacao = "presente") => ({ id: rotulo + pessoaNome, rotulo, pessoaNome, pessoaId: "", situacao, detalhe: {} });
  const mapa = (status, extras) => ({ projetoId: "P311A", data: "2026-12-06", turno: "D", status, postos: [p("Vigilante Líder", "Tatiana"), ...extras] });
  test("marcado 'Sem ninguém' sai sempre; em branco sai no mapa concluído e fica no rascunho", () => {
    expect(semPostosEncerrados(mapa("enviado", [p("Posto extra", "", "vago")])).postos.map((x) => x.rotulo)).toEqual(["Vigilante Líder"]);
    expect(semPostosEncerrados(mapa("rascunho", [p("Posto extra", "", "vago")])).postos).toHaveLength(1);
    expect(semPostosEncerrados(mapa("enviado", [p("Posto extra", "")])).postos).toHaveLength(1);
    expect(semPostosEncerrados(mapa("rascunho", [p("Posto extra", "")])).postos).toHaveLength(2); // líder ainda vai escolher a pessoa
  });
  test("posto extra COM pessoa (FT, cobertura) continua; posto fixo vago continua sendo posto vago", () => {
    expect(semPostosEncerrados(mapa("enviado", [p("Posto extra", "Carla", "ft")])).postos).toHaveLength(2);
    expect(extraSemNinguem(p("Vigilante Apoio", "", "vago"), { status: "enviado" })).toBe(false);
    const m = semPostosEncerrados(mapa("enviado", [p("Posto extra", "", "vago"), p("Vigilante Apoio", "", "vago")]));
    expect(ocorrenciasDoMapa(m).map((o) => o.posto)).toEqual(["Vigilante Apoio"]);
  });
  test("extra em branco não trava o Concluir", () => {
    const erros = validarParaConcluir({ ...mapa("rascunho", [p("Posto extra", "")]), material: { semAlteracao: true } });
    expect(erros.some((e) => /Posto extra/.test(e))).toBe(false);
  });
});
