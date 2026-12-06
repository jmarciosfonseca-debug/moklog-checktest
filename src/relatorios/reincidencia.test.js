import { indiceReincidencia } from "./reincidencia";

const P = { id: "X", categories: [
  { id: "torn", label: "16 - TORNIQUETES", type: "items", itemLabels: ["Torniquete 01", "Torniquete 02"] },
  { id: "cftv", label: "05 - CFTV", type: "count", total: 10 },
  { id: "net", label: "08 - INTERNET", type: "single" },
] };
const ok = { status: "ok" }, inop = { status: "inop" }, parc = { status: "partial" };
const sem = (date, t1, t2, cams = [], net = ok) => ({ meta: { date }, state: { torn: [t1, t2], cftv: { total: 10, inoperative: cams.map((id) => ({ id })) }, net } });
// Torniquete 01: sai, volta, sai, volta, sai  → ▼3 ▲2.  Torniquete 02: sempre em falha → ▼1 ▲0 (crônico, não reincidente).
const H = [
  sem("2026-11-01", inop, inop, ["CF-1"]),
  sem("2026-11-08", ok, inop, []),
  sem("2026-11-15", parc, inop, ["cf-1 "]),
  sem("2026-11-22", ok, inop, [], inop),
  sem("2026-11-29", inop, inop, ["CF-1", "CF-9"]),
];

test("conta quedas e voltas; quem sai e volta mais vezes fica em primeiro", () => {
  const r = indiceReincidencia(P, H);
  expect(r.suficiente).toBe(true);
  expect(r.testes).toBe(5);
  expect(r.itens.map((x) => [x.item, x.quedas, x.voltas])).toEqual([["CF-1", 3, 2], ["Torniquete 01", 3, 2]]);
  const t = r.itens[1];
  expect(t.seq).toEqual(["inop", "ok", "partial", "ok", "inop"]);
  expect(t.hoje).toBe("inop");
  expect(t.semanasFalha).toBe(3);
});

test("falha contínua não é reincidência; uma queda só também não", () => {
  const r = indiceReincidencia(P, H);
  expect(r.itens.some((x) => x.item === "Torniquete 02")).toBe(false); // crônico
  expect(r.itens.some((x) => x.item === "CF-9")).toBe(false); // caiu uma vez
  expect(r.itens.some((x) => x.catId === "net")).toBe(false);
});

test("câmera: mesma identificação com maiúscula/espaço diferente é o mesmo equipamento", () => {
  const cf = indiceReincidencia(P, H).itens.find((x) => x.catId === "cftv");
  expect(cf.seq).toEqual(["inop", "ok", "inop", "ok", "inop"]);
});

test("respeita a data do laudo, a janela e o mínimo de testes", () => {
  expect(indiceReincidencia(P, H, { ateData: "2026-11-15" }).itens.map((x) => x.quedas)).toEqual([2, 2]);
  expect(indiceReincidencia(P, H, { ateData: "2026-11-08" }).suficiente).toBe(false);
  expect(indiceReincidencia(P, H, { janela: 3 }).itens.map((x) => [x.item, x.quedas])).toEqual([["CF-1", 2], ["Torniquete 01", 2]]);
  expect(indiceReincidencia(P, null).itens).toEqual([]);
  expect(indiceReincidencia(P, H, { max: 1 }).total).toBe(2);
});
