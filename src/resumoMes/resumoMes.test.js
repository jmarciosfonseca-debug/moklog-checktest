import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { resumoDoMes, dia, mesVizinho, eventosDeEquipamento } from "./calcular";
import ResumoMes from "./ResumoMes";

jest.mock("firebase/app", () => ({ getApps: () => [] }));
jest.mock("firebase/firestore", () => ({ getFirestore: () => ({}), doc: jest.fn(), getDoc: jest.fn() }));
global.IS_REACT_ACT_ENVIRONMENT = true;

const h = (tipo, data, extra = {}) => ({ tipo, data, ...extra });
const DOCS = {
  equipeDoc: { colaboradores: [
    { id: "1", nome: "Diego Alves", cargo: "VSPP Apoio", historico: [h("Falta", "2026-12-01"), h("Falta", "2026-12-03"), h("Falta", "2026-11-20"), h("FT", "2026-12-02")] },
    { id: "2", nome: "Carla Souza", cargo: "CCO", historico: [h("FT", "2026-12-01"), h("FT", "2026-12-04"), h("Falta", "05/12/2026"), h("Treinamento", "2026-12-02")] },
  ], desligados: [{ id: "9", nome: "Gil", cargo: "VSPP", historico: [h("Falta", "2026-11-02")] }] },
  supervisaoDoc: { registros: [{ data: "2026-12-02", supervisor: "Paulo", turno: "noturno", equipamentos: [{ acao: "trocado" }] }, { data: "2026-11-10", supervisor: "Rita" }, { data: "2026-11-25", supervisor: "Rita" }] },
  manutencaoDoc: { registros: [{ data: "2026-12-03", empresa: "FM Security", sistema: "CFTV", status: "concluida" }] },
  acessoDoc: { registros: [{ data: "2026-12-01", nome: "Téc. João", empresa: "Seventh" }, { data: "2026-12-04", nome: "Maria", empresa: "Administração" }, { data: "2026-10-04", nome: "x" }] },
  equipamentosDoc: { radio: [{ id: "r1", identificacao: "HT-03", status: "ok", ocorrencias: [{ abertaEm: "2026-11-28", status: "inop", justificativa: "Não liga", fechadaEm: "2026-12-02", fechadaPor: "Visita da supervisão" }] },
    { id: "r2", identificacao: "HT-05", status: "parcial", dataProblem: "2026-12-04", justificativa: "Bateria fraca", ocorrencias: [{ abertaEm: "2026-12-04", status: "parcial", justificativa: "Bateria fraca" }] }],
    lanterna: [{ id: "l1", identificacao: "L-01", status: "inop", dataProblem: "2026-12-05", justificativa: "Quebrada" }], moto: { placa: "ABC1D23", status: "ok", ocorrencias: [] }, atualizadoEm: "x" },
};
const n = (r, id) => r.blocos.find((b) => b.id === id);

test("datas ISO e brasileiras; mês vizinho vira o ano", () => {
  expect([dia("2026-12-05T10:00:00Z"), dia("05/12/2026"), dia(""), dia("ontem")]).toEqual(["2026-12-05", "2026-12-05", "", ""]);
  expect([mesVizinho("2026-01", -1), mesVizinho("2026-12", 1)]).toEqual(["2025-12", "2027-01"]);
});

test("contagem do mês e do mês anterior em cada bloco", () => {
  const r = resumoDoMes({ mes: "2026-12", ...DOCS });
  expect(r.blocos.map((b) => [b.id, b.n, b.ant])).toEqual([["faltas", 3, 2], ["ft", 3, 0], ["quebrou", 2, 1], ["consertou", 1, 0], ["supervisao", 1, 2], ["manutencao", 1, 0], ["acessos", 2, 0]]);
  expect(r.maisFaltas).toEqual([{ nome: "Diego Alves", n: 2 }, { nome: "Carla Souza", n: 1 }]);
  expect(r.maisFt[0]).toEqual({ nome: "Carla Souza", n: 2 });
  expect(n(r, "faltas").linhas[0]).toMatchObject({ quando: "05/12", texto: "Carla Souza" }); // mais recente primeiro
  expect(n(r, "consertou").linhas[0].sub).toContain("ficou 4 d em aberto");
  expect(resumoDoMes({ mes: "2026-11", ...DOCS }).blocos.find((b) => b.id === "faltas").n).toBe(2);
});

test("equipamento: abertura e fechamento viram eventos; item em aberto sem histórico usa a data do problema", () => {
  const e = eventosDeEquipamento(DOCS.equipamentosDoc);
  expect(e.quebrou.map((x) => x.texto).sort()).toEqual(["Lanterna · L-01", "Rádio HT · HT-03", "Rádio HT · HT-05"]);
  expect(e.consertou).toHaveLength(1);
  expect(eventosDeEquipamento(null)).toEqual({ quebrou: [], consertou: [] });
});

test("sem nomes: faltas e FT por função, sem ranking", () => {
  const r = resumoDoMes({ mes: "2026-12", ...DOCS, comNomes: false });
  expect(n(r, "faltas").linhas.map((l) => l.texto)).toEqual(["CCO", "VSPP Apoio", "VSPP Apoio"]);
  expect(r.maisFaltas).toEqual([]);
  expect(JSON.stringify(r)).not.toContain("Diego");
});

test("tela: quadros com a contagem, detalhe em cascata ao tocar e troca de mês", async () => {
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
  await act(async () => root.render(<ResumoMes pid="P602" dark={false} ler={async () => DOCS} agora={new Date("2026-12-06T12:00:00")} />));
  expect(host.querySelector('[data-testid="resumo-mes-nome"]').textContent).toBe("dezembro/2026 · até hoje");
  expect(host.querySelector('[data-testid="resumo-faltas"]').textContent).toContain("3Faltasnov: 2 ▲1");
  expect(host.querySelector('[data-testid="resumo-supervisao"]').textContent).toContain("1Visitas da supervisãonov: 2 ▼1");
  expect(host.querySelector('[data-testid="resumo-detalhe"]')).toBeNull();
  await act(async () => host.querySelector('[data-testid="resumo-faltas"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
  const det = host.querySelector('[data-testid="resumo-detalhe"]').textContent;
  expect(det).toContain("Quem mais faltou: Diego Alves (2)");
  expect(det).toContain("05/12");
  await act(async () => host.querySelector('[aria-label="Mês anterior"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
  expect(host.querySelector('[data-testid="resumo-mes-nome"]').textContent).toBe("novembro/2026");
  expect(host.querySelector('[data-testid="resumo-faltas"]').textContent).toContain("2Faltas");
  await act(async () => root.unmount()); host.remove();
});

test("tela: falha de leitura avisa, não mostra zero como se fosse verdade", async () => {
  const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
  await act(async () => root.render(<ResumoMes pid="P602" ler={async () => { throw new Error("x"); }} />));
  expect(host.textContent).toContain("Não consegui ler o resumo do mês");
  await act(async () => root.render(<ResumoMes pid="P603" ler={async () => ({ ...DOCS, falhas: ["manutenção"] })} agora={new Date("2026-12-06T12:00:00")} />));
  expect(host.textContent).toContain("Não foi possível ler: manutenção");
  await act(async () => root.unmount()); host.remove();
});
