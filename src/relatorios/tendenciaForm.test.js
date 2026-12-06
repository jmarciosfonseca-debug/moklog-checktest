import { pctSistema, deltaSistema, situacaoItem, etiquetaItem, tendenciaContagem, resumoTendencia } from "./tendenciaForm";

const itens = { id: "c", type: "items", itemLabels: ["A", "B", "C", "D"] };
const ok = { status: "ok" }, inop = { status: "inop" }, parc = { status: "partial" };

test("% do sistema igual ao da tela e variação contra o teste anterior", () => {
  expect(pctSistema(itens, [ok, ok, inop, inop])).toBe(50);
  expect(pctSistema({ id: "s", type: "single" }, parc)).toBe(50);
  expect(pctSistema({ id: "k", type: "count", total: 10 }, { total: 10, inoperative: [{ id: "a" }, { id: "b" }] })).toBe(80);
  expect(pctSistema({ id: "n", type: "notes" }, { items: [] })).toBeNull();
  expect(deltaSistema(itens, [ok, ok, ok, inop], [ok, ok, inop, inop])).toBe(25);
  expect(deltaSistema(itens, [inop, inop, inop, inop], [ok, ok, ok, ok])).toBe(-100);
  expect(deltaSistema(itens, [ok, ok, ok, ok], undefined)).toBeNull();
});

test("situação do item: nova, persiste, agravou, atenuou, voltou", () => {
  expect(situacaoItem(inop, ok)).toBe("nova");
  expect(situacaoItem(inop, inop)).toBe("persiste");
  expect(situacaoItem(inop, parc)).toBe("agravou");
  expect(situacaoItem(parc, inop)).toBe("atenuou");
  expect(situacaoItem(ok, inop)).toBe("voltou");
  expect(situacaoItem(ok, ok)).toBeNull();
  expect(situacaoItem(inop, undefined, false)).toBe("persiste"); // primeiro teste: sem "nova"
  expect(situacaoItem({ ok: false }, ok)).toBe("nova"); // campo legado
});

test("etiqueta: falha antiga mostra desde quando e há quantos dias; nova e voltou têm seta", () => {
  const hoje = new Date("2026-12-06T12:00:00");
  expect(etiquetaItem("persiste", "2026-11-12", hoje).texto).toBe("desde 12/11 · 24 d");
  expect(etiquetaItem("persiste", "", hoje).texto).toBe("já vinha do teste anterior");
  expect(etiquetaItem("nova", "2026-12-06", hoje).texto).toBe("▼ nova");
  expect(etiquetaItem("voltou", "", hoje).texto).toBe("▲ voltou a operar");
  expect(etiquetaItem(null, "2026-11-12", hoje)).toBeNull();
});

test("câmeras: quem já estava na lista persiste, quem entrou é nova, quem saiu voltou a operar", () => {
  const t = tendenciaContagem({ inoperative: [{ id: "CF-41" }, { id: "cf-50" }, { id: "" }] }, { inoperative: [{ id: "CF-41" }, { id: "CF-43" }] });
  expect(t.situacoes).toEqual(["persiste", "nova", null]);
  expect(t.voltaram).toEqual(["CF-43"]);
});

test("resumo do formulário", () => {
  const cats = [itens, { id: "k", type: "count", total: 10 }, { id: "s", type: "single" }];
  const r = resumoTendencia(cats, { c: [ok, inop, inop, parc], k: { inoperative: [{ id: "x" }] }, s: ok }, { c: [inop, ok, inop, parc], k: { inoperative: [{ id: "y" }] }, s: inop });
  expect(r).toEqual({ voltaram: 3, novas: 2, seguem: 2 });
  expect(resumoTendencia(cats, {}, null)).toBeNull();
});
