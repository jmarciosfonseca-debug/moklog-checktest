// 06/12/2026 (Marcio): o movimento semana a semana (▼ entrou em falha · ▲ voltou) no Consolidado e na Visão 360.
// Cenário: P602 real (teste de 29/11) reconstruído semana a semana pelas datas "desde" — o raio de 12/11 aparece
// como salto entre os testes de 08/11 e 15/11.
import { montarConsolidado } from "../generatePDF";
import { gerarVisao360HTML } from "./visao360Relatorio";
import { movimentoSemanal } from "./movimento";
import { projetoP602, estadoP602, followupsP602 } from "./laudoEvolucao.fixture";

jest.mock("firebase/app", () => ({ initializeApp: () => ({}), getApps: () => [{}] }));
jest.mock("firebase/firestore", () => ({ getFirestore: () => ({}), doc: () => ({}), getDoc: async () => ({ exists: () => false }), setDoc: async () => {}, collection: () => ({}), getDocs: async () => ({ docs: [] }) }));

const naData = (data) => Object.fromEntries(Object.entries(estadoP602).map(([k, v]) => [k, Array.isArray(v)
  ? v.map((x) => (x.status !== "ok" && x.since > data ? { status: "ok" } : x))
  : { ...v, inoperative: v.inoperative.filter((c) => c.since <= data) }]));
const DATAS = ["2026-10-25", "2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22", "2026-11-29"];
export const HIST = DATAS.map((d) => ({ meta: { date: d, leader: "Mário", cco: "J", moked: "T" }, state: naData(d) }));

test("P602: o raio de 12/11 aparece como salto entre 08/11 e 15/11", () => {
  const m = movimentoSemanal(projetoP602, HIST);
  expect(m.salto).toMatchObject({ anterior: "2026-11-08", data: "2026-11-15" });
  expect(m.salto.entraram.length).toBeGreaterThanOrEqual(15);
});

test("Consolidado: seção de movimento com TODO o histórico, mesmo escolhendo só as duas últimas semanas", () => {
  const { html } = montarConsolidado(projetoP602, HIST.slice(-2), { followups: followupsP602, historico: HIST, hoje: new Date("2026-12-06T12:00:00Z") });
  expect(html).toContain("Movimento semana a semana");
  expect(html).toContain("6 testes guardados, de 25/10/2026 a 29/11/2026");
  expect(html).toContain("salto de falhas");
  expect(html).toContain("Maior entrada de falhas: entre 08/11 e 15/11");
  expect(html).toContain("Como ler:");
  expect(html).toContain("Reincidência");
  if (process.env.SAIDA_CONS) require("fs").writeFileSync(process.env.SAIDA_CONS, html);
  // sem histórico extra, usa as semanas escolhidas (uma semana só = sem seção)
  expect(montarConsolidado(projetoP602, HIST.slice(-1), {}).html).not.toContain("Movimento semana a semana");
});

test("Visão 360 em PDF: movimento do último teste como informação, com legenda", () => {
  const rows = [{ id: "P602", name: "Golgi Mauá", score: 64, base: 64, penalidades: [], mov: { data: "2026-11-29", entraram: 13, voltaram: 0, salto: { n: 16, de: "2026-11-08", ate: "2026-11-15" } } },
    { id: "P601", name: "Golgi Cajamar", score: 80, base: 80, penalidades: [], mov: null }];
  const html = gerarVisao360HTML({ rows, media: 72, grupoLabel: "Golgi", cfg: {}, hoje: new Date("2026-12-06T12:00:00Z") });
  expect(html).toContain("Movimento do último teste semanal");
  expect(html).toContain("informativo, não altera a nota");
  expect(html).toContain("▼ 13");
  expect(html).toContain("16 itens entre 08/11 e 15/11");
  expect(gerarVisao360HTML({ rows: rows.slice(1), media: 80, grupoLabel: "Golgi", cfg: {}, hoje: new Date() })).not.toContain("Movimento do último teste semanal");
});
