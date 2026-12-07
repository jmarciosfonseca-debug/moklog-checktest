import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { montarNovas, concluir, abertas, textoWhats, paraOMapa } from "./pendenciasLivres";
import PendenciasLivres from "./PendenciasLivres";
import { emAbertoDosItens, emAbertoDoMapa, linhaEmAberto } from "../mapaDiario/emAberto";
import { montarTextoWhatsApp } from "../mapaDiario/texto";
const { validate } = require("../../api/ai/lib/equipamentosSave");

const P = { id: "P311A", name: "Mega CL Curitiba" };
let n = 0; const id = () => `pl${++n}`;

test("monta a listinha: mesma data para todos; linha em branco fica de fora; linha pela metade é erro", () => {
  const r = montarNovas([{ equipamento: "Moto", problema: "banco rasgado" }, { equipamento: "", problema: "" }, { equipamento: "Giroflex da moto", problema: " apagado " }], "2026-12-07", "Líder", id);
  expect(r.erros).toEqual([]);
  expect(r.novas.map((p) => [p.equipamento, p.problema, p.desde])).toEqual([["Moto", "banco rasgado", "2026-12-07"], ["Giroflex da moto", "apagado", "2026-12-07"]]);
  expect(montarNovas([{ equipamento: "Moto", problema: "" }], "2026-12-07").erros).toEqual(["Item 1: diga qual é o problema."]);
  expect(montarNovas([{ equipamento: "", problema: "" }], "2026-12-07").erros).toEqual(["Escreva pelo menos uma pendência."]);
});

test("concluir tira da lista em aberto e guarda no histórico", () => {
  const ps = [{ id: "a", equipamento: "Moto", problema: "banco rasgado", desde: "2026-12-05" }, { id: "b", equipamento: "Moto", problema: "pneu careca", desde: "2026-12-07" }];
  const depois = concluir(ps, "a", "2026-12-09", "Gerencial");
  expect(abertas(depois).map((p) => p.id)).toEqual(["b"]);
  expect(depois.find((p) => p.id === "a")).toMatchObject({ concluidaEm: "2026-12-09", concluidaPor: "Gerencial" });
});

test("mensagem do WhatsApp: item 1, item 2, com a data", () => {
  const t = textoWhats(P, [{ equipamento: "Moto", problema: "banco rasgado", desde: "2026-12-07" }, { equipamento: "Giroflex da moto", problema: "apagado", desde: "2026-12-07" }]);
  expect(t).toContain("*[P311A] Pendência de equipamento*");
  expect(t).toContain("📅 07/12/2026");
  expect(t).toContain("*Item 1 · Moto*\nbanco rasgado");
  expect(t).toContain("*Item 2 · Giroflex da moto*\napagado");
});

test("no Mapa de Equipe: entra sozinha, com os dias, até concluir — na tela, no mapa gravado e no texto", () => {
  const cad = { pendenciasLivres: [{ id: "a", equipamento: "Moto", problema: "banco rasgado", desde: "2026-12-05" }, { id: "z", equipamento: "Moto", problema: "retrovisor", desde: "2026-12-01", concluidaEm: "2026-12-03" }] };
  const livres = paraOMapa(cad, "2026-12-07");
  expect(livres).toHaveLength(1);
  const itens = [{ id: "radiosHT:1", categoria: "radiosHT", nome: "HT 02", cadastro: "inop", desde: "2026-12-06", motivo: "sem áudio" }];
  const aberto = emAbertoDosItens(itens, new Date("2026-12-07T12:00:00"), livres);
  expect(aberto.map(linhaEmAberto)).toEqual(["HT 02 — inoperante há 1 dia · sem áudio", "Moto — banco rasgado · há 2 dias"]);
  const mapa = { projetoId: "P311A", data: "2026-12-07", turno: "N", status: "enviado", postos: [], veiculos: [], material: { semAlteracao: true, emAberto: aberto } };
  expect(emAbertoDoMapa(mapa)).toHaveLength(2);
  expect(montarTextoWhatsApp(mapa, { nomeProjeto: "Mega" })).toContain("• Moto — banco rasgado · há 2 dias");
});

test("servidor: aceita a lista certa e recusa item sem problema ou data", () => {
  const ok = [{ id: "pl1", equipamento: "Moto", problema: "banco rasgado", desde: "2026-12-07" }];
  expect(() => validate("pendenciasLivres", [], ok, { nivel: "lider" })).not.toThrow();
  expect(() => validate("pendenciasLivres", [], [{ ...ok[0], problema: " " }], { nivel: "lider" })).toThrow("Diga qual é o problema.");
  expect(() => validate("pendenciasLivres", [], [{ ...ok[0], desde: "07/12" }], { nivel: "lider" })).toThrow("Data inválida.");
  expect(() => validate("pendenciasLivres", [], [ok[0], ok[0]], { nivel: "lider" })).toThrow();
});

test("tela: mais um, salvar abre o WhatsApp, lista em aberto e concluir", async () => {
  const box = document.createElement("div"); document.body.appendChild(box); const root = createRoot(box);
  let data = { pendenciasLivres: [] };
  const abrir = jest.fn();
  const onSalvar = jest.fn(async (v) => { data = { pendenciasLivres: v }; return true; });
  const render = () => act(async () => root.render(<PendenciasLivres data={data} project={P} onSalvar={onSalvar} abrir={abrir} hoje="2026-12-07" />));
  const digitar = (el, v) => act(async () => { const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); });
  const q = (a) => box.querySelector(`[aria-label="${a}"]`);
  const botao = (t) => [...box.querySelectorAll("button")].find((b) => b.textContent.includes(t));
  await render();
  await digitar(q("Qual o equipamento? (item 1)"), "Moto");
  await digitar(q("Qual o problema? (item 1)"), "banco rasgado");
  await act(async () => botao("+ Mais um").click());
  await digitar(q("Qual o equipamento? (item 2)"), "Giroflex da moto");
  await digitar(q("Qual o problema? (item 2)"), "apagado");
  await act(async () => box.querySelector('[data-testid="salvar-pendencias"]').click());
  expect(onSalvar.mock.calls[0][0].map((p) => [p.equipamento, p.desde])).toEqual([["Moto", "2026-12-07"], ["Giroflex da moto", "2026-12-07"]]);
  expect(decodeURIComponent(abrir.mock.calls[0][0])).toContain("*Item 2 · Giroflex da moto*");
  await render();
  expect(box.querySelectorAll('[data-testid="pendencia-aberta"]')).toHaveLength(2);
  expect(box.querySelector('[data-testid="pendencias-salvas"]').textContent).toContain("2 pendências salvas");
  const confirmar = jest.spyOn(window, "confirm").mockReturnValue(true);
  await act(async () => q("Concluir pendência 1").click());
  confirmar.mockRestore();
  await render();
  expect(box.querySelectorAll('[data-testid="pendencia-aberta"]')).toHaveLength(1);
  expect(box.textContent).toContain("1. Giroflex da moto");
  act(() => root.unmount()); box.remove();
});
