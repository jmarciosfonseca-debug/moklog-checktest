import { fmtNumeroRS, buscarRS, rsVencidas } from "./rsNumero";
const regs = [
  { id: "a", numero: 1, resumo: "Lacre de hidrante violado", local: "G200", envolvidos: [{ nome: "João Silva" }] },
  { id: "b", numero: 23, resumo: "Colisão na doca 12", veiculos: [{ placa: "ABC1D23" }], dataHora: "2025-10-01T10:00" },
  { id: "c", numero: 150, resumo: "Furto de carga", natureza: "PATRIMONIO", dataHora: "2026-12-01T10:00" },
];
test("formato do número", () => { expect(fmtNumeroRS(7)).toBe("RS-00007"); expect(fmtNumeroRS(12345)).toBe("RS-12345"); expect(fmtNumeroRS(null)).toBe(""); });
test("busca por número, título, placa, envolvido e natureza", () => {
  expect(buscarRS(regs, "23").map((r) => r.id)).toEqual(["b"]);
  expect(buscarRS(regs, "RS-00001").map((r) => r.id)).toEqual(["a"]);
  expect(buscarRS(regs, "hidrante").map((r) => r.id)).toEqual(["a"]);
  expect(buscarRS(regs, "abc1d23").map((r) => r.id)).toEqual(["b"]);
  expect(buscarRS(regs, "joao").map((r) => r.id)).toEqual(["a"]);
  expect(buscarRS(regs, "patrimônio", { natureza: (k) => (k === "PATRIMONIO" ? "Patrimônio" : k) }).map((r) => r.id)).toEqual(["c"]);
  expect(buscarRS(regs, "")).toHaveLength(3);
});
test("retenção de 12 meses", () => {
  expect(rsVencidas(regs, new Date("2026-12-15")).map((r) => r.id)).toEqual(["b"]);
});
