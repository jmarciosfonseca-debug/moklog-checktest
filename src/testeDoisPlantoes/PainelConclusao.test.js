import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import PainelConclusao from "./PainelConclusao";
import { situacaoConclusao } from "./regras";

const DOM = "2026-12-13";
let box, root;
beforeEach(() => { box = document.createElement("div"); document.body.appendChild(box); root = createRoot(box); });
afterEach(() => { act(() => root.unmount()); box.remove(); });
const q = (id) => box.querySelector(`[data-testid="${id}"]`);

test("diurno: mostra o que trava o concluir e deixa salvar e arquivar", () => {
  const sit = situacaoConclusao({ pid: "P601", data: DOM, agora: new Date("2026-12-13T10:00:00") });
  const onArquivar = jest.fn();
  act(() => root.render(<PainelConclusao sit={sit} turno="D" onArquivar={onArquivar} />));
  expect(q("passo-mapa").dataset.ok).toBe("0");
  expect(q("passo-hora").dataset.ok).toBe("0");
  expect(q("btn-arquivar").textContent).toMatch(/Salvar e arquivar \(plantão diurno\)/);
  act(() => q("btn-arquivar").click());
  expect(onArquivar).toHaveBeenCalledTimes(1);
});

test("sem nome/assinatura não arquiva; confirmação e erro aparecem", () => {
  const sit = situacaoConclusao({ pid: "P601", data: DOM, agora: new Date("2026-12-13T10:00:00") });
  act(() => root.render(<PainelConclusao sit={sit} turno="D" faltaArquivar={["Assinatura"]} onArquivar={() => {}} />));
  expect(q("btn-arquivar").disabled).toBe(true);
  act(() => root.render(<PainelConclusao sit={sit} turno="D" onArquivar={() => {}} arquivado={{ turno: "D", lider: "Ana", em: "2026-12-13T14:32:00" }} />));
  expect(q("arquivo-ok").textContent).toMatch(/Salvo e arquivado no servidor · Ana · dom 14:32.*líder da noite continua/);
  act(() => root.render(<PainelConclusao sit={sit} turno="D" onArquivar={() => {}} erro="sem conexão" />));
  expect(q("arquivo-erro").textContent).toMatch(/Não foi salvo no servidor/);
});


test("fora do domingo: só o salvar e arquivar, sem trava", () => {
  const sit = situacaoConclusao({ pid: "P601", data: "2026-12-12" });
  act(() => root.render(<PainelConclusao sit={sit} turno="D" onArquivar={() => {}} />));
  expect(q("arquivar-fora-domingo")).not.toBeNull();
  expect(q("btn-arquivar").textContent).toMatch(/Salvar e arquivar/);
  expect(q("passo-mapa")).toBeNull();
});
