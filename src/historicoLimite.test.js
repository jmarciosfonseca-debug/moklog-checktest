import { limitarHistorico, MAX_HISTORY } from "./historicoLimite";

const teste = (i, kb = 5) => ({ meta: { date: `d${String(i).padStart(3, "0")}` }, state: { x: "a".repeat(kb * 1024) } });

test("guarda um ano de testes: o 53º empurra o mais antigo", () => {
  expect(MAX_HISTORY).toBe(52);
  const h = limitarHistorico(Array.from({ length: 53 }, (_, i) => teste(i)));
  expect(h).toHaveLength(52);
  expect([h[0].meta.date, h[51].meta.date]).toEqual(["d001", "d052"]);
  expect(limitarHistorico(Array.from({ length: 30 }, (_, i) => teste(i)))).toHaveLength(30); // os 26 de antes já não cortam
});

test("trava de tamanho: se passar do limite seguro do banco, saem os mais antigos e o teste novo fica", () => {
  const h = limitarHistorico(Array.from({ length: 52 }, (_, i) => teste(i, 30))); // 52 × 30 KB = 1,5 MB
  expect(h.length).toBeLessThan(52);
  expect(h[h.length - 1].meta.date).toBe("d051");
  expect(Buffer.byteLength(JSON.stringify(h))).toBeLessThanOrEqual(700 * 1024);
  expect(limitarHistorico([teste(0, 900)])).toHaveLength(1); // nunca descarta o único teste
  expect(limitarHistorico(null)).toEqual([]);
});
