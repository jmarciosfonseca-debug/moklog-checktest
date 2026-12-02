// Posto encerrado pelo gerencial (Marcio, 02/12/2026): P311A reduziu o posto diurno; ele não pode ficar como posto vago nem travar o mapa.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { definirEncerrados, _limparEncerradosParaTeste, postoEncerrado, comPostoEncerrado, semPostoEncerrado, encerradosDe } from "./encerrados";
import { postosDoProjeto, postosDoEscopo, semPostosEncerrados } from "./postos";
import { novoMapa, completarPostosFixos, validarParaConcluir } from "./modelo";
import PostosDoProjeto from "./PostosDoProjeto";

jest.mock("./dados", () => ({ carregarEncerrados: jest.fn(async () => {}), encerrarPosto: jest.fn(), reabrirPosto: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const APOIO = { turno: "D", rotulo: "Vigilante Apoio", desde: "2026-12-02", por: "Gerencial" };
const rot = (l) => l.map((p) => p.rotulo);
afterEach(() => _limparEncerradosParaTeste());

describe("regra do posto encerrado", () => {
  test("sem nada encerrado, o P311A diurno tem os quatro postos", () => {
    expect(rot(postosDoProjeto("P311A", "D", "2026-12-02"))).toEqual(["Vigilante Líder", "Vigilante Apoio", "Vigilante Tático", "Porteiro CCO"]);
  });

  test("encerrado no diurno: sai do mapa a partir da data, só naquele turno e só naquele projeto; o escopo continua listando", () => {
    definirEncerrados("P311A", [APOIO]);
    expect(rot(postosDoProjeto("P311A", "D", "2026-12-02"))).toEqual(["Vigilante Líder", "Vigilante Tático", "Porteiro CCO"]);
    expect(rot(postosDoProjeto("P311A", "D", "2026-12-20"))).not.toContain("Vigilante Apoio");
    expect(rot(postosDoProjeto("P311A", "D", "2026-12-01"))).toContain("Vigilante Apoio"); // mapa anterior ao encerramento não muda
    expect(rot(postosDoProjeto("P311A", "N", "2026-12-02"))).toEqual(["Vigilante Líder", "Vigilante Tático", "Porteiro CCO"]);
    expect(rot(postosDoProjeto("P602", "D", "2026-12-02"))).toContain("Vigilante Apoio");
    expect(rot(postosDoEscopo("P311A", "D"))).toContain("Vigilante Apoio");
    expect(postoEncerrado("P311A", "D", "vigilante apoio", "2026-12-02")).toBe(true); // sem diferença de maiúscula/acento
  });

  test("mapa novo nasce sem o posto encerrado e conclui sem pedir ninguém para ele", () => {
    definirEncerrados("P311A", [APOIO]);
    const m = novoMapa({ projetoId: "P311A", data: "2026-12-02", turno: "D", horario: { inicio: "06:00", fim: "18:00" } });
    expect(rot(m.postos)).toEqual(["Vigilante Líder", "Vigilante Tático", "Porteiro CCO"]);
    const erros = validarParaConcluir({ ...m, postos: m.postos.map((p) => ({ ...p, pessoaNome: "Fulano " + p.rotulo })) }).erros || [];
    expect(erros.join(" ")).not.toMatch(/Apoio/);
  });

  test("mapa já gravado: o posto encerrado vazio ou \"Sem ninguém\" some (não conta como vago); com pessoa lançada, fica", () => {
    const base = { projetoId: "P311A", data: "2026-12-02", turno: "D", postos: [
      { id: "a", rotulo: "Vigilante Líder", pessoaNome: "Ana", situacao: "presente" },
      { id: "b", rotulo: "Apoio", pessoaNome: "", situacao: "vago" },            // rótulo antigo do mesmo posto
      { id: "c", rotulo: "Vigilante Tático", pessoaNome: "Caio", situacao: "presente" } ] };
    expect(semPostosEncerrados(base)).toBe(base); // nada encerrado: o mesmo objeto
    definirEncerrados("P311A", [APOIO]);
    expect(rot(semPostosEncerrados(base).postos)).toEqual(["Vigilante Líder", "Vigilante Tático"]);
    expect(semPostosEncerrados(base).postos.filter((p) => p.situacao === "vago")).toHaveLength(0);
    const comGente = { ...base, postos: base.postos.map((p) => (p.id === "b" ? { ...p, pessoaNome: "Beto", situacao: "presente" } : p)) };
    expect(rot(semPostosEncerrados(comGente).postos)).toContain("Apoio");
    expect(semPostosEncerrados({ ...base, data: "2026-12-01" }).postos).toHaveLength(3); // antes da data: intacto
    // rascunho reaberto: o posto encerrado não volta como posto fixo
    expect(rot(completarPostosFixos(base).postos)).toEqual(["Vigilante Líder", "Vigilante Tático", "Porteiro CCO"]);
  });

  test("listas: encerrar duas vezes não duplica; reabrir tira só aquele turno", () => {
    let l = comPostoEncerrado([], APOIO); l = comPostoEncerrado(l, { ...APOIO, desde: "2026-12-05" });
    expect(l).toHaveLength(1); expect(l[0].desde).toBe("2026-12-05");
    l = comPostoEncerrado(l, { turno: "N", rotulo: "Vigilante Tático", desde: "2026-12-10" });
    expect(semPostoEncerrado(l, { turno: "D", rotulo: "VIGILANTE APOIO" })).toEqual([expect.objectContaining({ turno: "N" })]);
    definirEncerrados("P311A", [null, { rotulo: "x" }, APOIO]); // lixo no documento não derruba nada
    expect(encerradosDe("P311A")).toEqual([APOIO]);
  });
});

describe("tela do gerencial: Postos do projeto", () => {
  let host, root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
  const linha = (t, r) => host.querySelector(`[data-testid="posto-${t}-${r}"]`);

  test("encerrar pede confirmação, grava com a data de hoje e passa a mostrar POSTO ENCERRADO; líder não tem botão; dá para reabrir", async () => {
    const io = {
      carregarEncerrados: jest.fn(async () => {}),
      encerrarPosto: jest.fn(async (pid, r) => definirEncerrados(pid, [{ ...r, por: "Gerencial" }])),
      reabrirPosto: jest.fn(async (pid) => definirEncerrados(pid, [])),
    };
    const onMudou = jest.fn();
    await act(async () => { root.render(<PostosDoProjeto projetoId="P311A" io={io} hoje="2026-12-02" onMudou={onMudou} />); });
    await act(async () => { host.querySelector('[role="button"]').click(); });
    expect(io.carregarEncerrados).toHaveBeenCalledWith("P311A", { forcar: true });
    expect(linha("D", "Vigilante Líder").textContent).toContain("posto de líder");
    expect(linha("D", "Vigilante Líder").querySelector("button")).toBeNull();
    expect(linha("N", "Vigilante Apoio")).toBeNull(); // esse posto só existe de dia

    await act(async () => { linha("D", "Vigilante Apoio").querySelector("button").click(); });
    expect(io.encerrarPosto).not.toHaveBeenCalled(); // primeiro confirma
    expect(linha("D", "Vigilante Apoio").textContent).toContain("deixa de contar como posto vago");
    await act(async () => { host.querySelector('[data-testid="posto-confirmar"]').click(); });
    expect(io.encerrarPosto).toHaveBeenCalledWith("P311A", { turno: "D", rotulo: "Vigilante Apoio", desde: "2026-12-02" });
    expect(linha("D", "Vigilante Apoio").textContent).toContain("POSTO ENCERRADO desde 02/12/2026");
    expect(onMudou).toHaveBeenCalledTimes(1);

    await act(async () => { linha("D", "Vigilante Apoio").querySelector("button").click(); }); // Reabrir
    await act(async () => { host.querySelector('[data-testid="posto-confirmar"]').click(); });
    expect(io.reabrirPosto).toHaveBeenCalledWith("P311A", { turno: "D", rotulo: "Vigilante Apoio" });
    expect(linha("D", "Vigilante Apoio").textContent).toContain("Encerrar posto");
  });

  test("falha ao gravar: mostra o erro e nada muda", async () => {
    const io = { carregarEncerrados: jest.fn(async () => {}), encerrarPosto: jest.fn(async () => { throw new Error("Sem resposta do servidor — confira a conexão."); }), reabrirPosto: jest.fn() };
    await act(async () => { root.render(<PostosDoProjeto projetoId="P311A" io={io} hoje="2026-12-02" />); });
    await act(async () => { host.querySelector('[role="button"]').click(); });
    await act(async () => { linha("D", "Vigilante Tático").querySelector("button").click(); });
    await act(async () => { host.querySelector('[data-testid="posto-confirmar"]').click(); });
    expect(host.querySelector('[role="alert"]').textContent).toContain("Sem resposta do servidor");
    expect(linha("D", "Vigilante Tático").textContent).not.toContain("POSTO ENCERRADO");
  });
});
