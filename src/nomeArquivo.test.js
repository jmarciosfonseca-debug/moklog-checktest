import { tituloPadrao, htmlComTituloPadrao } from "./nomeArquivo";
test.each([
  ["Relatório Semanal de Operacionalidade — P601", "P601 Golgi Cajamar - Relatório Semanal de Operacionalidade"],
  ["Relatório Consolidado — P602 — 24/05 a 06/12", "P602 Golgi Mauá - Relatório Consolidado — 24/05 a 06/12"],
  ["Análise de Risco — P311A Mega CL Curitiba", "P311A Mega Curitiba - Análise de Risco"],
  ["Relatório geral · P606 Golgi Duque de Caxias · Moked", "P606 Golgi Duque de Caxias - Relatório geral"],
  ["Queda de Energia P260B", "P260B Jatinox Unidade B - Queda de Energia"],
  ["Relatório Executivo — Golgi", "Relatório Executivo — Golgi"],
  ["P601 Golgi Cajamar - Teste", "P601 Golgi Cajamar - Teste"],
])("%s", (a, b) => expect(tituloPadrao(a)).toBe(b));
test("html", () => expect(htmlComTituloPadrao("<head><title>Bodycam P505</title></head>")).toBe("<head><title>P505 Klog Guarulhos - Bodycam</title></head>"));
