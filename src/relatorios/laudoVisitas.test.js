import { visitasDoTeste, blocoVisitasTecnicas, diaDaVisita } from "./laudoVisitas";

const regs = [
  { id: "a", data: "2026-12-09", empresa: "HNA", tecnico: "Carlos", chegadaEm: "2026-12-09T08:00:00", saidaEm: "2026-12-09T10:30:00", servico: "Troca da fonte da câmera 14", status: "concluida", sistema: "CFTV" },
  { id: "b", data: "2026-12-12", empresa: "FM Security", tecnicos: ["Pedro", "João"], chegadaEm: "2026-12-12T14:00:00", saidaEm: "2026-12-12T15:00:00", servico: "Ajuste do perímetro", status: "parcial", proximoPasso: "volta na quinta com a peça" },
  { id: "c", data: "2026-12-13", empresa: "Elevadores Atlas", tecnico: "Ana", chegadaEm: "2026-12-13T09:00:00", saidaEm: "", rascunho: true },
  { id: "fora", data: "2026-12-07", empresa: "HNA", tecnico: "Carlos", servico: "antes da janela" },
  { id: "arq", data: "2026-12-10", empresa: "X", arquivado: true, servico: "arquivada" },
  { id: "sem-data", empresa: "Sem data", registradoEm: "2026-12-11T12:00:00", servico: "usa o registradoEm" },
];

test("janela de 7 dias que termina no teste: concluídas, em andamento, fora e arquivadas", () => {
  const info = visitasDoTeste(regs, "2026-12-13");
  expect([info.inicio, info.fim]).toEqual(["2026-12-07", "2026-12-13"]);
  expect(info.visitas.map((r) => r.id)).toEqual(["fora", "a", "sem-data", "b"]); // 07/12 entra: é o primeiro dia da janela
  expect(info.emAndamento.map((r) => r.id)).toEqual(["c"]);
  expect(diaDaVisita(regs[5])).toBe("2026-12-11");
  expect(visitasDoTeste(regs, "errada").visitas).toEqual([]);
});

test("bloco do laudo: resumo, tabela, pendência e em andamento; sem registro diz isso; sem leitura avisa", () => {
  const html = blocoVisitasTecnicas(visitasDoTeste(regs.slice(0, 3), "2026-12-13"));
  expect(html).toContain("07/12 a 13/12");
  expect(html).toContain("<b>2</b> visitas registradas · HNA, FM Security · <b>3h30</b> de técnico no local (média 1h45)");
  expect(html).toContain("1 em andamento");
  expect(html).toContain("Pedro, João");
  expect(html).toContain("08:00–10:30");
  expect(html).toContain("Pendente: volta na quinta com a peça");
  expect(html).toContain("técnico no local");
  expect(html).toContain("· CFTV");
  const vazio = blocoVisitasTecnicas(visitasDoTeste([], "2026-12-13"));
  expect(vazio).toContain("Nenhuma visita técnica registrada no aplicativo neste período");
  expect(blocoVisitasTecnicas(null)).toContain("Não foi possível ler as visitas técnicas");
});
