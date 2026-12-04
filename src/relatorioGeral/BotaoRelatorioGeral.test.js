// Botão do Relatório Geral — um clique por projeto.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import BotaoRelatorioGeral from "./BotaoRelatorioGeral";
import { baixarHtml, abrirParaImpressao } from "../relatorios/padraoMoked";
import { gerarRelatorioGeral } from "./coletar";

jest.mock("./coletar", () => ({ gerarRelatorioGeral: jest.fn() }));
jest.mock("../relatorios/padraoMoked", () => ({ baixarHtml: jest.fn(), abrirParaImpressao: jest.fn() }));
beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => jest.clearAllMocks());

const PROJETOS = [{ id: "P601", name: "Golgi Cajamar", short: "Cajamar", categories: [{ id: "a" }] }, { id: "P604", name: "Golgi Jundiaí", short: "Jundiaí", categories: [{ id: "a" }] }, { id: "P260B", name: "Sem checklist", categories: [] }];
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function abrir() {
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
  await act(async () => root.render(<BotaoRelatorioGeral projetos={PROJETOS} stored={{}} computeHealth={() => ({})} ctmkData={{ P604: { status: "online" } }} />));
  const q = (id) => host.querySelector(`[data-testid='${id}']`);
  const clicar = async (id) => { await act(async () => q(id).dispatchEvent(new MouseEvent("click", { bubbles: true }))); await esperar(); await esperar(); };
  return { q, clicar, fim: () => { act(() => root.unmount()); host.remove(); } };
}

test("um botão por projeto com teste semanal; projeto sem checklist fica de fora", async () => {
  const t = await abrir();
  expect(t.q("rg-P601")).not.toBeNull(); expect(t.q("rg-P604")).not.toBeNull(); expect(t.q("rg-P260B")).toBeNull();
  t.fim();
});

test("um clique gera, baixa a apresentação e oferece o PDF com os mesmos dados", async () => {
  gerarRelatorioGeral.mockResolvedValue({ apresentacao: "<html>A</html>", pdf: "<html>P</html>", nomeBase: "relatorio-geral_P604_2026-12-04", calc: { geral: 88 }, rg: { registros: 1234 } });
  const t = await abrir();
  await t.clicar("rg-P604");
  expect(baixarHtml).toHaveBeenCalledWith("<html>A</html>", "relatorio-geral_P604_2026-12-04_apresentacao.html");
  expect(gerarRelatorioGeral.mock.calls[0][0].project.id).toBe("P604");
  expect(gerarRelatorioGeral.mock.calls[0][0].ctmk).toEqual({ status: "online" });
  expect(t.q("rg-status").textContent).toMatch(/SIS⁺ 88%/);
  await t.clicar("rg-pdf");
  expect(abrirParaImpressao).toHaveBeenCalledWith("<html>P</html>", "relatorio-geral_P604_2026-12-04.html");
  t.fim();
});

test("falha na leitura aparece na tela e nada é baixado", async () => {
  gerarRelatorioGeral.mockRejectedValue(new Error("Este projeto ainda não tem dados suficientes para o relatório geral (falta teste semanal ou equipe)."));
  const t = await abrir();
  await t.clicar("rg-P601");
  expect(t.q("rg-status").textContent).toMatch(/não tem dados suficientes/);
  expect(baixarHtml).not.toHaveBeenCalled();
  t.fim();
});
