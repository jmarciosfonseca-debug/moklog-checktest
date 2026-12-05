import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { situacaoFerias, ordenarSequencia } from "./feriasSequencia";
import { ProjecaoFerias } from "../Equipe";

const HOJE = "2026-12-05";
const F = (colabId, dataInicio, dataRetorno) => ({ colabId, nome: colabId, dataInicio, dataRetorno });

test("situação pelas datas: em férias, previsto, concluído e sem data", () => {
  expect(situacaoFerias(F("a", "2026-11-20", "2026-12-20"), HOJE)).toEqual({ chave: "emferias", detalhe: "volta em 20/12" });
  expect(situacaoFerias(F("a", "2026-12-05", "2027-01-04"), HOJE).chave).toBe("emferias");           // sai hoje: já está de férias
  expect(situacaoFerias(F("a", "2026-12-23", "2027-01-22"), HOJE)).toEqual({ chave: "previsto", detalhe: "sai em 18 dias (23/12)" });
  expect(situacaoFerias(F("a", "2026-12-06", "2027-01-05"), HOJE).detalhe).toBe("sai amanhã (06/12)");
  expect(situacaoFerias(F("a", "2026-10-23", "2026-11-22"), HOJE)).toEqual({ chave: "concluido", detalhe: "voltou em 22/11" });
  expect(situacaoFerias(F("a", "2026-11-05", "2026-12-05"), HOJE).chave).toBe("concluido");          // o retorno é hoje: voltou
  expect(situacaoFerias(F("a", "", ""), HOJE)).toEqual({ chave: "semdata", detalhe: "" });
});

test("sequência: em férias → próximo a sair → previstos → sem data → concluídos no fim (o mais recente primeiro)", () => {
  const lista = [F("bruno", "2026-10-23", "2026-11-22"), F("hillory", "2027-01-23", "2027-02-22"), F("semdata", "", ""), F("wesley", "2026-09-18", "2026-10-18"), F("marize", "2026-12-23", "2027-01-22"), F("ana", "2026-11-25", "2026-12-25"), F("dupla", "2026-12-23", "2027-01-12")];
  const s = ordenarSequencia(lista, HOJE);
  expect(s.map((x) => [x.colabId, x.sit.chave])).toEqual([["ana", "emferias"], ["marize", "proximo"], ["dupla", "proximo"], ["hillory", "previsto"], ["semdata", "semdata"], ["bruno", "concluido"], ["wesley", "concluido"]]);
  expect(s.map((x) => x.grupo).filter(Boolean)).toEqual(["Em férias agora · 1", "Próximo a sair · 2", "Previstos, na sequência · 1", "Sem data definida · 1", "Já saíram (concluído) · 2"]);
  expect(s[1].sit).toMatchObject({ rotulo: "Próximo a sair", detalhe: "sai em 18 dias (23/12)" });
  expect(lista[0].sit).toBeUndefined();   // não altera a lista original
  expect(ordenarSequencia([], HOJE)).toEqual([]);
});

test("tela: tarja em cada pessoa, grupos na ordem e as setas só na ordem da equipe", async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const RealDate = Date; global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super("2026-12-05T15:00:00-03:00"); } static now() { return new RealDate("2026-12-05T15:00:00-03:00").getTime(); } };
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
  const colabs = [["bruno", "Bruno"], ["marize", "Marize"], ["hillory", "Hillory"]].map(([id, nome]) => ({ id, nome, cargo: "Vig CCO", turno: "Diurno" }));
  const ferias = [{ colabId: "bruno", dataInicio: "2026-10-23", dataRetorno: "2026-11-22", ordem: 0 }, { colabId: "marize", dataInicio: "2026-12-23", dataRetorno: "2027-01-22", ordem: 1 }, { colabId: "hillory", dataInicio: "2027-01-23", dataRetorno: "2027-02-22", ordem: 2 }];
  try {
    await act(async () => root.render(<ProjecaoFerias project={{ id: "P604", name: "Golgi Jundiaí" }} colaboradores={colabs} ferias={ferias} adminAuth liderAuth onBack={() => {}} onSave={async () => {}} dark onToggleTheme={() => {}} />));
    const txt = host.textContent;
    expect(txt.indexOf("Marize")).toBeLessThan(txt.indexOf("Hillory")); expect(txt.indexOf("Hillory")).toBeLessThan(txt.indexOf("Bruno"));   // quem já saiu vai para o fim
    expect(host.querySelector('[data-testid="tarja-marize"]').textContent).toBe("Próximo a sairsai em 18 dias (23/12)");
    expect(host.querySelector('[data-testid="tarja-hillory"]').textContent).toContain("Previsto");
    expect(host.querySelector('[data-testid="tarja-bruno"]').textContent).toBe("✓ Concluídovoltou em 22/11");
    expect(txt).toContain("Próximo a sair · 1"); expect(txt).toContain("Já saíram (concluído) · 1");
    expect([...host.querySelectorAll("button")].some((b) => b.textContent === "↑")).toBe(false);
    const equipe = [...host.querySelectorAll("button")].find((b) => b.textContent === "Ordem da equipe");
    await act(async () => equipe.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const t2 = host.textContent;
    expect(t2.indexOf("Bruno")).toBeLessThan(t2.indexOf("Marize"));                       // ordem montada à mão
    expect(host.querySelector('[data-testid="tarja-bruno"]')).not.toBeNull();             // a tarja continua
    expect(t2).not.toContain("Já saíram (concluído) · 1");
  } finally { await act(async () => root.unmount()); host.remove(); global.Date = RealDate; }
});
