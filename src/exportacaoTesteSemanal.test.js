import { montarExportacaoTesteSemanal, exportacaoEmCSV, SCHEMA_EXPORTACAO } from "./exportacaoTesteSemanal";

const resolveStatus = (o) => (o?.status === "partial" || o?.status === "inop" ? o.status : o?.ok === false ? "inop" : "ok");
const computeHealth = (p, st) => {
  let total = 0, ok = 0, partial = 0, inop = 0;
  for (const c of p.categories) { const s = st[c.id]; if (!s) continue;
    if (c.type === "items") s.forEach((v) => { total++; const r = resolveStatus(v); if (r === "ok") ok++; else if (r === "partial") { ok += 0.5; partial++; } else inop++; });
    if (c.type === "count") { total += s.total; ok += s.total - s.inoperative.length; inop += s.inoperative.length; } }
  return { total, ok: Math.round(ok), partial, inop, pct: total ? Math.round((Math.round(ok) / total) * 100) : 100 };
};
const projeto = { id: "P601", name: "Golgi Cajamar", short: "Cajamar", categories: [
  { id: "fire", label: "01 - ALARME", type: "items", itemLabels: ["CCO", "Portaria"] },
  { id: "cftv", label: "02 - CFTV", type: "count", total: 10 },
  { id: "velha", label: "03 - RETIRADA", type: "single", ate: "2026-11-22" },
  { id: "manut", label: "04 - VISITA", type: "maintenance" },
] };
const rel = (data, portaria) => ({ meta: { date: data, leader: "Ana; \"Líder\"", cco: "Beto", signature: "Ana", start: "08:00", end: "08:30", tempoPreenchimentoSeg: 1800 }, savedAt: data + "T12:00:00Z",
  state: { fire: [{ status: "ok" }, portaria], cftv: { total: 10, inoperative: [{ id: "CAM-07", note: "sem imagem", since: "2026-10-01" }] }, manut: { visits: [{ date: data, empresa: "X", tec1: "Y" }] } } });

test("exporta a lista de itens e o histórico em ordem de data, com a saúde calculada pela conta do app", () => {
  const stored = { P601: { history: [rel("2026-11-08", { status: "inop", note: "sirene muda", since: "2026-11-01" }), rel("2026-11-01", { status: "ok" })] } };
  const exp = montarExportacaoTesteSemanal({ projetos: [projeto], stored, computeHealth, getWeekLabel: (d) => "S" + d.slice(8), resolveStatus, maxHistorico: 26, agora: new Date("2026-11-30T12:00:00Z") });
  expect(exp.schema).toBe(SCHEMA_EXPORTACAO);
  const p = exp.projetos[0];
  expect(p.categorias.map((c) => [c.id, c.tipo, c.quantidade])).toEqual([["fire", "items", 2], ["cftv", "count", 10], ["velha", "single", 1], ["manut", "maintenance", undefined]]);
  expect(p.categorias[2].retiradaApos).toBe("2026-11-22");
  expect(p.historico.map((r) => r.data)).toEqual(["2026-11-01", "2026-11-08"]);
  expect(p.historico[0].saude).toEqual({ pct: 92, total: 12, ok: 11, parcial: 0, inoperante: 1 });
  expect(p.historico[1].saude.pct).toBe(83);
  expect(p.historico[1].pendencias).toEqual([
    { categoriaId: "fire", categoria: "01 - ALARME", item: "Portaria", status: "inop", desde: "2026-11-01", descricao: "sirene muda" },
    { categoriaId: "cftv", categoria: "02 - CFTV", item: "CAM-07", status: "inop", desde: "2026-10-01", descricao: "sem imagem" },
  ]);
  expect(p.historico[0].visitasTecnicas).toHaveLength(1);
  expect(p.historico[0].estadoOriginal.cftv.total).toBe(10);
  expect(exp.observacoes[0]).toContain("26");
});

test("CSV: uma linha por teste, separador ponto e vírgula, aspas escapadas e projeto sem histórico não quebra", () => {
  const stored = { P601: { history: [rel("2026-11-01", { status: "ok" })] } };
  const exp = montarExportacaoTesteSemanal({ projetos: [projeto, { id: "P602", name: "Vazio", categories: [] }], stored, computeHealth, getWeekLabel: () => "S1 Nov", resolveStatus });
  const linhas = exportacaoEmCSV(exp).replace("﻿", "").trim().split("\r\n");
  expect(linhas).toHaveLength(2);
  expect(linhas[1]).toBe('P601;Golgi Cajamar;2026-11-01;S1 Nov;92;12;11;0;1;"Ana; ""Líder""";Beto;Ana;08:00;08:30;30');
  expect(exp.projetos[1].historico).toEqual([]);
});
