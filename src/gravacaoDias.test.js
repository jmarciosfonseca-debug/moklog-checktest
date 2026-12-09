import { diasDeGravacao, checagemDaCamera, dataCurta, faixaDias } from "./gravacaoDias";

test("conta os dias da gravação mais antiga até a checagem", () => {
  expect(diasDeGravacao("2026-09-04", "2026-12-09")).toBe(96);
  expect(diasDeGravacao("2026-12-09", "2026-12-09")).toBe(0);
  expect(diasDeGravacao("2026-11-10", "2026-12-09")).toBe(29);
  expect(diasDeGravacao("2026-12-10", "2026-12-09")).toBeNull();
  expect(diasDeGravacao("", "2026-12-09")).toBeNull();
});

test("registro da checagem: com data inicial o app conta; sem ela vale o número digitado", () => {
  expect(checagemDaCamera({ desde: "2026-09-04", ate: "2026-12-09", diasDigitados: "10" })).toEqual({ diasGravacao: 96, gravacaoDesde: "2026-09-04", gravacaoAte: "2026-12-09" });
  expect(checagemDaCamera({ desde: "", ate: "2026-12-09", diasDigitados: "25" })).toEqual({ diasGravacao: 25, gravacaoDesde: null, gravacaoAte: "2026-12-09" });
  expect(checagemDaCamera({ desde: "2026-12-20", ate: "2026-12-09" }).erro).toMatch(/não pode ser depois/);
  expect(checagemDaCamera({ desde: "", ate: "2026-12-09", diasDigitados: "" }).erro).toMatch(/Informe a data/);
});

test("rótulos", () => {
  expect(dataCurta("2026-09-04")).toBe("04/09/26");
  expect([faixaDias(10), faixaDias(29), faixaDias(30), faixaDias(null)]).toEqual(["Crítico", "Atenção", "OK", null]);
});
