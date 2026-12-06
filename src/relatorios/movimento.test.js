import { movimentoSemanal, itensPorSistema, fraseDoSalto, linhasMovimentoHTML } from "./movimento";

const P = { id: "P602", categories: [
  { id: "cftv", label: "05 - CFTV", type: "count", total: 20 },
  { id: "port", label: "12 - PORTÕES ECLUSA", type: "items", itemLabels: ["Entrada 01", "Entrada 02", "Saída 01", "Saída 02"] },
  { id: "totem", label: "17 - TOTEM ATM", type: "items", itemLabels: ["Entrada", "Saída"] },
] };
const ok = { status: "ok" }, inop = { status: "inop" };
const sem = (date, cams, port = [ok, ok, ok, ok], totem = [ok, ok]) => ({ meta: { date }, state: { cftv: { total: 20, inoperative: cams.map((id) => ({ id })) }, port, totem } });
// 05/11: 1 câmera. Raio em 12/11 → teste de 15/11 com 3 câmeras novas, 4 portões e 2 totens. 22/11: uma câmera volta.
const H = [
  sem("2026-10-29", ["Cam 25", "Cam 31"]),
  sem("2026-11-05", ["Cam 25"]),
  sem("2026-11-15", ["Cam 25", "Cam 38", "Cam 39", "cam 49 "], [inop, inop, inop, inop], [inop, inop]),
  sem("2026-11-22", ["Cam 25", "Cam 38", "Cam 49"], [inop, inop, inop, inop], [inop, inop]),
];

test("de um teste para o outro: o que entrou em falha e o que voltou a operar", () => {
  const m = movimentoSemanal(P, H);
  expect(m.testes).toBe(4);
  expect(m.linhas.map((l) => [l.data, l.entraram.length, l.voltaram.length, l.emFalha])).toEqual([["2026-10-29", 0, 0, 2], ["2026-11-05", 0, 1, 1], ["2026-11-15", 9, 0, 10], ["2026-11-22", 0, 1, 9]]);
  expect(m.linhas[1].voltaram[0].item).toBe("Cam 31");
  expect(m.linhas[3].voltaram[0].item).toBe("Cam 39");
  expect([m.totalEntradas, m.totalSaidas]).toEqual([9, 2]);
  expect(m.linhas[2].delta).toBeLessThan(0);
});

test("salto brusco: a semana do raio se destaca das outras", () => {
  const m = movimentoSemanal(P, H);
  expect(m.salto).toMatchObject({ data: "2026-11-15", anterior: "2026-11-05" });
  expect(m.salto.entraram).toHaveLength(9);
  const f = fraseDoSalto(m);
  expect(f).toContain("entre 05/11 e 15/11 entraram <b>9 itens</b>");
  expect(f).toContain("PORTÕES ECLUSA");
  // série parecida (1 item por semana) não tem salto
  const calmo = [sem("2026-11-01", []), sem("2026-11-08", ["a"]), sem("2026-11-15", ["a", "b"]), sem("2026-11-22", ["a", "b", "c"])];
  expect(movimentoSemanal(P, calmo).salto).toBeNull();
  expect(fraseDoSalto(movimentoSemanal(P, calmo))).toBe("");
});

test("recorte por data, histórico curto e lista por sistema com limite", () => {
  expect(movimentoSemanal(P, H, { desde: "2026-11-05", ateData: "2026-11-15" }).linhas.map((l) => l.data)).toEqual(["2026-11-05", "2026-11-15"]);
  expect(movimentoSemanal(P, H.slice(0, 1)).suficiente).toBe(false);
  expect(movimentoSemanal(P, null).linhas).toEqual([]);
  const m = movimentoSemanal(P, H);
  expect(itensPorSistema(m.salto.entraram, { negrito: false })).toBe("PORTÕES ECLUSA: Entrada 01, Entrada 02, Saída 01, Saída 02 · CFTV: Cam 38, Cam 39, cam 49 · TOTEM ATM: Entrada, Saída");
  expect(itensPorSistema(m.salto.entraram, { negrito: false, max: 5 })).toBe("PORTÕES ECLUSA: Entrada 01, Entrada 02, Saída 01, Saída 02 · CFTV: Cam 38 +2 · e mais 1 sistema(s)");
});

test("tabela: mais recente primeiro, setas e a marca do salto", () => {
  const h = linhasMovimentoHTML(movimentoSemanal(P, H), { esc: (s) => s });
  expect(h.indexOf("22/11/2026")).toBeLessThan(h.indexOf("15/11/2026"));
  expect(h).toContain("▼ 9");
  expect(h).toContain("▲ 1");
  expect(h).toContain("salto de falhas");
  expect(h).toContain("1º teste");
});
