
test("visita da supervisão entra no WhatsApp e não vira alteração", () => {
  const { textoWhats, conclusao, PLANTOES, ITENS } = require("./regras");
  const itens = Object.fromEntries(ITENS.map((i) => [i.key, { v: "nao", txt: "" }]));
  const plantoes = Object.fromEntries(PLANTOES.map((p) => [p.key, { concluidoEm: "x", rs: 0, itens: { ...itens } }]));
  plantoes.sabN.itens.supervisao = { v: "sim", txt: "Christian, 22:40" };
  const r = { projetoId: "P601", sexta: "2026-12-11", plantoes };
  expect(conclusao(r).every((c) => c.tipo === "ok")).toBe(true);
  const t = textoWhats(r);
  expect(t).toContain("✅ Fim de semana sem alteração.");
  expect(t).toContain("🧭 Visita da supervisão: sábado noite (Christian, 22:40)");
});
