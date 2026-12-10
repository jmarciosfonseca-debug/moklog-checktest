import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { carteiras, serieMensal, gargalo, compararCarteira, montarCarteira } from "./carteira";
import BotaoRelatorioGeral from "./BotaoRelatorioGeral";
import { baixarHtml, abrirParaImpressao } from "../relatorios/padraoMoked";
import { gerarRelatorioGeral } from "./coletar";

jest.mock("./coletar", () => ({ gerarRelatorioGeral: jest.fn() }));
jest.mock("../relatorios/padraoMoked", () => ({ ...jest.requireActual("../relatorios/padraoMoked"), baixarHtml: jest.fn(), abrirParaImpressao: jest.fn() }));
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });

const cat = [{ id: "a" }];
const PROJ = [{ id: "P601", name: "Golgi Cajamar", short: "Cajamar", categories: cat }, { id: "P602", name: "Golgi Mauá", short: "Mauá", categories: cat }, { id: "P311A", name: "Mega Curitiba", categories: cat }, { id: "P311B", name: "Mega Itajaí", categories: cat }, { id: "P505", name: "Klog Guarulhos", categories: cat }, { id: "P260B", name: "Jatinox B", categories: [] }, { id: "P260A", name: "Jatinox A", categories: cat }];
const rg = (serie, categorias = [], evolucoes = []) => ({ equip: { serie, categorias }, evolucoes });
const s = (data, pct) => ({ data, pct });

test("carteiras: cliente com 2+ projetos com teste; Klog (projeto único) e Jatinox com um só ficam de fora", () => {
  expect(carteiras(PROJ).map((g) => [g.rotulo, g.projetos.map((p) => p.id)])).toEqual([["Golgi", ["P601", "P602"]], ["Mega", ["P311A", "P311B"]]]);
});

test("série mensal = média dos testes do mês; gargalo = sistema que mais falhou", () => {
  expect(serieMensal(rg([s("2026-10-04", 90), s("2026-10-11", 94), s("2026-11-01", 80)]))).toEqual([{ mes: "2026-10", pct: 92, testes: 2 }, { mes: "2026-11", pct: 80, testes: 1 }]);
  expect(gargalo(rg([], [{ cat: "CFTV", falhas: 30, itens: 12, abertos: 4 }]))).toEqual({ titulo: "CFTV", texto: "12 itens falharam no período; 4 seguem em aberto" });
  expect(gargalo(rg([], [], [{ titulo: "Quadro incompleto", texto: "1 posição em aberto." }])).titulo).toBe("Quadro incompleto");
  expect(gargalo(rg([])).titulo).toBe("Sem gargalo no período");
});

test("comparativo: uma linha por projeto, com o quanto subiu ou desceu desde o primeiro mês", () => {
  const c = compararCarteira([{ pid: "P601", nome: "Golgi Cajamar", rg: rg([s("2026-10-04", 90), s("2026-11-01", 96)]), calc: { geral: 88 } }, { pid: "P602", nome: "Golgi Mauá", rg: rg([s("2026-11-08", 85), s("2026-12-06", 70)]) }]);
  expect(c.meses).toEqual(["2026-10", "2026-11", "2026-12"]);
  expect(c.linhas.map((l) => [l.pid, l.atual, l.delta, l.sis])).toEqual([["P601", 96, 6, 88], ["P602", 70, -15, null]]);
});

test("arquivo da carteira: uma aba por projeto, a apresentação de cada um intacta e o comparativo no fim", () => {
  const doc = "<!doctype html><html><body><script>var a='</scr'+'ipt>';</script><h1>P601 <b>ok</b></h1></body></html>";
  const html = montarCarteira({ rotulo: "Golgi", emitidoEm: new Date("2026-12-10T12:00:00"), pulados: ["P607"], itens: [
    { pid: "P601", nome: "Golgi Cajamar", curto: "Cajamar", html: doc, rg: rg([s("2026-10-04", 90), s("2026-11-01", 96)], [{ cat: "CFTV", falhas: 9, itens: 3, abertos: 0 }]), calc: { geral: 88 } },
    { pid: "P602", nome: "Golgi Mauá", curto: "Mauá", html: "<html>P602</html>", rg: rg([s("2026-11-08", 85)]), calc: { geral: 70 } }] });
  expect(html).toContain("Carteira Golgi");
  expect((html.match(/<button class="aba/g) || []).length).toBe(3);
  expect(html).toContain('data-i="cmp">Comparativo');
  expect(html).toContain("Principal gargalo</u> <b>CFTV</b>");
  expect(html).toContain("Sem dados suficientes para entrar: P607.");
  // os documentos vão dentro de um JSON sem "<" literal e voltam idênticos
  const bruto = /<script id="dados" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1];
  expect(bruto).not.toContain("<");
  const D = JSON.parse(bruto);
  expect(D.docs[0]).toBe(doc);
  expect(D.cmp.meses.map((m) => m.rotulo)).toEqual(["out/26", "nov/26"]);
  // o script da página roda: abre a 1ª aba e, no comparativo, desenha as linhas
  document.documentElement.innerHTML = /<body>([\s\S]*)<\/body>/.exec(html)[1];
  global.URL.createObjectURL = jest.fn(() => "blob:x");
  jest.useFakeTimers();
  // eslint-disable-next-line no-new-func
  new Function([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1])();
  expect(document.querySelector('iframe[data-i="0"]').getAttribute("src")).toBe("blob:x");
  expect(document.querySelector('iframe[data-i="1"]').getAttribute("src")).toBeNull();
  document.querySelector(".aba.cmp").click();
  expect(document.getElementById("cmp").classList.contains("on")).toBe(true);
  expect(document.getElementById("mesAtual").textContent).toBe("out/26");
  jest.advanceTimersByTime(1000);
  expect(document.getElementById("mesAtual").textContent).toBe("nov/26");
  expect(document.querySelectorAll("#graf polyline").length).toBe(2);
  jest.useRealTimers();
});

test("botão da carteira: gera projeto a projeto, pula o que não tem dado e baixa um arquivo só", async () => {
  gerarRelatorioGeral.mockImplementation(async ({ project }) => { if (project.id === "P602") throw new Error("sem dados"); return { apresentacao: `<html>${project.id}</html>`, rg: rg([s("2026-11-01", 90)]), calc: { geral: 80 } }; });
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
  const tres = [...PROJ, { id: "P604", name: "Golgi Jundiaí", categories: cat }];
  await act(async () => root.render(<BotaoRelatorioGeral projetos={tres} stored={{}} computeHealth={() => ({})} ctmkData={{}} />));
  await act(async () => { host.querySelector("[data-testid='rg-carteira-golgi']").click(); await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(gerarRelatorioGeral).toHaveBeenCalledTimes(3);
  expect(baixarHtml.mock.calls[0][1]).toMatch(/^relatorio-geral_carteira-golgi_\d{4}-\d{2}-\d{2}\.html$/);
  expect(baixarHtml.mock.calls[0][0]).toContain("Carteira Golgi");
  expect(host.querySelector("[data-testid='rg-status']").textContent).toContain("2 projetos e o comparativo. Sem dados suficientes: P602.");
  // o PDF de equipamentos sai dos mesmos dados, sem ler de novo
  await act(async () => host.querySelector("[data-testid='rg-carteira-pdf']").click());
  expect(abrirParaImpressao.mock.calls[0][0]).toContain("Relatório de Equipamentos — Carteira");
  expect(abrirParaImpressao.mock.calls[0][1]).toMatch(/^equipamentos_carteira-golgi_/);
  act(() => root.unmount()); host.remove();
});
