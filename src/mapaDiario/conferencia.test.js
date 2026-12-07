import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { escolherBase, conferirSequencia, liderDe } from "./conferencia";
import { novoMapa } from "./modelo";
import ConferenciaLideres from "./ConferenciaLideres";

const mapa = (data, lider, turno = "N", pid = "P311A") => ({ projetoId: pid, data, turno, status: "enviado", postos: [{ rotulo: "Vigilante Líder", lider: true, pessoaId: lider.toLowerCase(), pessoaNome: lider }] });

describe("base do mapa novo no 12x36", () => {
  test("sequência normal: usa a turma de 2 dias antes, sem aviso", () => {
    const r = escolherBase([mapa("2026-12-05", "Wagner"), mapa("2026-12-06", "Nilton"), mapa("2026-12-03", "Wagner"), mapa("2026-12-04", "Nilton")], "2026-12-07");
    expect(liderDe(r.base).nome).toBe("Wagner");
    expect(r.base.data).toBe("2026-12-05");
    expect(r.conferir).toBe("");
  });

  test("caso do P311A: 2 dias antes saiu com o líder da outra turma — volta à turma habitual e avisa", () => {
    const r = escolherBase([mapa("2026-12-06", "Nilton"), mapa("2026-12-05", "Nilton"), mapa("2026-12-03", "Wagner"), mapa("2026-12-01", "Wagner")], "2026-12-07");
    expect(liderDe(r.base).nome).toBe("Wagner");
    expect(r.base.data).toBe("2026-12-03");
    expect(r.conferir).toMatch(/Confira o líder deste plantão: o plantão de 05\/12 saiu com Nilton; a turma habitual é a de Wagner/);
  });

  test("sem histórico para decidir: segue o último, mas avisa quando é o mesmo líder de ontem", () => {
    const r = escolherBase([mapa("2026-12-06", "Nilton"), mapa("2026-12-05", "Nilton")], "2026-12-07");
    expect(liderDe(r.base).nome).toBe("Nilton");
    expect(r.conferir).toMatch(/Nilton também consta como líder do plantão de 06\/12/);
  });

  test("mudança de escala de verdade: depois de dois plantões com o novo líder, ele vira a turma habitual", () => {
    const r = escolherBase([mapa("2026-12-05", "Nilton"), mapa("2026-12-03", "Nilton"), mapa("2026-12-01", "Wagner")], "2026-12-07");
    expect(liderDe(r.base).nome).toBe("Nilton");
    expect(r.conferir).toBe("");
  });

  test("o aviso vai junto no mapa novo", () => {
    const base = { ...mapa("2026-12-05", "Nilton"), conferirLider: "Confira o líder deste plantão: x." };
    const m = novoMapa({ projetoId: "P311A", data: "2026-12-07", turno: "N", base, agora: new Date("2026-12-07T21:00:00Z") });
    expect(m.preenchidoDe).toMatchObject({ data: "2026-12-05", conferir: "Confira o líder deste plantão: x." });
  });
});

describe("conferência dos últimos dias", () => {
  const periodo = { de: "2026-12-01", ate: "2026-12-07" };
  test("sequência certa não acusa nada", () => {
    const ms = ["01", "03", "05", "07"].map((d) => mapa(`2026-12-${d}`, "Wagner")).concat(["02", "04", "06"].map((d) => mapa(`2026-12-${d}`, "Nilton")));
    expect(conferirSequencia(ms, periodo)).toEqual({ achados: [], conferidos: 7 });
  });

  test("acusa o dia em que o líder não segue a turma e o líder repetido em dias seguidos", () => {
    const ms = [mapa("2026-12-03", "Wagner"), mapa("2026-12-04", "Nilton"), mapa("2026-12-05", "Wagner"), mapa("2026-12-06", "Nilton"), mapa("2026-12-07", "Nilton")];
    const { achados } = conferirSequencia(ms, periodo);
    expect(achados.map((a) => [a.data, a.tipo])).toEqual([["2026-12-07", "mudou"], ["2026-12-07", "seguido"]]);
    expect(achados[0].texto).toBe("líder Nilton; em 05/12 (mesma turma) foi Wagner");
  });

  test("projeto 4x2 não entra; diurno e noturno são conferidos separados", () => {
    const ms = [mapa("2026-12-05", "A", "D", "P505"), mapa("2026-12-07", "B", "D", "P505"), mapa("2026-12-05", "A", "D"), mapa("2026-12-05", "B", "N"), mapa("2026-12-07", "A", "D"), mapa("2026-12-07", "B", "N")];
    expect(conferirSequencia(ms, periodo).achados).toEqual([]);
  });
});

test("tela: lê 9 dias, mostra os pontos e diz quando não conseguiu ler", async () => {
  const box = document.createElement("div"); document.body.appendChild(box); const root = createRoot(box);
  const ler = jest.fn(async () => [mapa("2026-12-05", "Wagner"), mapa("2026-12-07", "Nilton")]);
  await act(async () => root.render(<ConferenciaLideres dark ler={ler} agora={() => new Date("2026-12-07T22:30:00Z")} nomeProj={(p) => `Mega ${p}`} />));
  await act(async () => box.querySelector("button").click());
  expect(ler.mock.calls[0].slice(1)).toEqual(["2026-11-29", "2026-12-07"]);
  expect(ler.mock.calls[0][0]).toContain("P311A");
  expect(ler.mock.calls[0][0]).not.toContain("P505");
  expect(box.querySelector('[data-testid="conferencia-resumo"]').textContent).toMatch(/01\/12 a 07\/12 · 2 mapas conferidos · 1 ponto para conferir/);
  expect(box.textContent).toContain("Mega P311A · 07/12 noturno — líder Nilton; em 05/12 (mesma turma) foi Wagner");
  ler.mockRejectedValueOnce(new Error("x"));
  await act(async () => box.querySelector("button").click());
  expect(box.textContent).toContain("Não consegui ler os mapas agora");
  act(() => root.unmount()); box.remove();
});
