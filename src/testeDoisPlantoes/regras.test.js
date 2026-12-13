import { cargaTotalSeg, fmtCarga, ehDomingo, aplicaRegra, liberaEm, turnoAgora, registrarPlantao, faltaParaArquivar, metaParaContinuar, situacaoConclusao, arquivoValido, linhaPlantoes } from "./regras";

const DOM = "2026-12-13"; // domingo
const em = (s) => new Date(s);

describe("teste a 4 mãos — regra", () => {
  test("vale só para teste de domingo em projeto com Mapa de Equipe", () => {
    expect(ehDomingo(DOM)).toBe(true);
    expect(ehDomingo("2026-12-14")).toBe(false);
    expect(aplicaRegra("P601", DOM)).toBe(true);
    expect(aplicaRegra("P601", "2026-12-14")).toBe(false);
    expect(aplicaRegra("SINGLE-1", DOM)).toBe(false);
  });

  test("libera segunda às 05:00", () => {
    const l = liberaEm(DOM);
    expect([l.getDate(), l.getHours(), l.getMinutes()]).toEqual([14, 5, 0]);
  });

  test("turno pelo horário do projeto (P606 troca às 19h)", () => {
    expect(turnoAgora("P601", DOM, em("2026-12-13T17:59:00"))).toBe("D");
    expect(turnoAgora("P601", DOM, em("2026-12-13T18:00:00"))).toBe("N");
    expect(turnoAgora("P606", DOM, em("2026-12-13T18:30:00"))).toBe("D");
    expect(turnoAgora("P601", DOM, em("2026-12-14T05:10:00"))).toBe("N");
  });

  test("domingo diurno: não conclui — falta mapa noturno e a hora", () => {
    const s = situacaoConclusao({ pid: "P601", data: DOM, agora: em("2026-12-13T10:00:00"), mapaNoturno: null });
    expect(s.aplica).toBe(true);
    expect(s.pode).toBe(false);
    expect(s.faltam).toEqual(["mapa", "hora"]);
  });

  test("domingo à noite com mapa concluído: ainda espera segunda 05:00", () => {
    const s = situacaoConclusao({ pid: "P601", data: DOM, agora: em("2026-12-13T22:00:00"), mapaNoturno: { status: "enviado" } });
    expect(s.pode).toBe(false);
    expect(s.faltam).toEqual(["hora"]);
    expect(s.passos.find((p) => p.id === "hora").detalhe).toMatch(/faltam 7h00/);
  });

  test("segunda 05:00 com mapa em rascunho: trava no mapa; concluído: libera", () => {
    const base = { pid: "P601", data: DOM, agora: em("2026-12-14T05:00:00") };
    expect(situacaoConclusao({ ...base, mapaNoturno: { status: "rascunho" } }).faltam).toEqual(["mapa"]);
    expect(situacaoConclusao({ ...base, mapaNoturno: null }).pode).toBe(false);
    const ok = situacaoConclusao({ ...base, mapaNoturno: { status: "enviado" } });
    expect(ok.pode).toBe(true);
    expect(ok.liberado).toBe(true);
  });

  test("diurno sem arquivo não trava, só avisa", () => {
    const s = situacaoConclusao({ pid: "P601", data: DOM, agora: em("2026-12-14T05:30:00"), mapaNoturno: { status: "enviado" }, meta: {} });
    expect(s.pode).toBe(true);
    expect(s.passos.find((p) => p.id === "diurno").ok).toBe(false);
  });

  test("gerencial conclui antes, com registro do que faltava", () => {
    const s = situacaoConclusao({ pid: "P601", data: DOM, agora: em("2026-12-13T10:00:00"), gerencial: true });
    expect(s.pode).toBe(true);
    expect(s.porGerencial).toBe(true);
    expect(s.liberado).toBe(false);
  });

  test("teste fora do domingo segue como sempre", () => {
    expect(situacaoConclusao({ pid: "P601", data: "2026-12-16", agora: em("2026-12-16T10:00:00") })).toMatchObject({ aplica: false, pode: true });
  });

  test("registro dos plantões: um por turno, diurno primeiro", () => {
    let p = registrarPlantao([], { turno: "N", lider: "Bia", assinatura: "Bia Souza", em: "2026-12-13T23:00:00" });
    p = registrarPlantao(p, { turno: "D", lider: "Ana", assinatura: "Ana Lima", em: "2026-12-13T14:00:00" });
    p = registrarPlantao(p, { turno: "D", lider: "Ana", assinatura: "Ana Lima", em: "2026-12-13T15:00:00" });
    expect(p.map((x) => x.turno)).toEqual(["D", "N"]);
    expect(p[0].em).toBe("2026-12-13T15:00:00");
  });

  test("salvar e arquivar pede só data e nome do líder (a assinatura é do noturno)", () => {
    expect(faltaParaArquivar({ date: DOM })).toEqual(["Nome do líder"]);
    expect(faltaParaArquivar({ date: DOM, leader: "Ana", signature: "Ana Lima" })).toEqual([]);
  });

  test("noturno continua: cabeçalho fica com o diurno, assinatura passa ao noturno", () => {
    const meta = { date: DOM, leader: "Ana", signature: "Ana Lima", cco: "Zé", plantoes: [{ turno: "D", lider: "Ana", assinatura: "Ana Lima", em: "2026-12-13T14:00:00" }] };
    expect(metaParaContinuar(meta, "P601", em("2026-12-13T15:00:00"))).toBe(meta); // ainda diurno
    const n = metaParaContinuar(meta, "P601", em("2026-12-13T19:00:00"));
    expect([n.leader, n.signature, n.cco]).toEqual(["Ana", "", "Zé"]);
    expect(n.plantoes).toHaveLength(1);
    const jaDigitou = { ...meta, leader: "Bia", signature: "Bia Souza" };
    expect(metaParaContinuar(jaDigitou, "P601", em("2026-12-13T19:00:00"))).toBe(jaDigitou);
  });

  test("arquivo do servidor: vale se recente e sem relatório concluído da mesma data", () => {
    const arq = { state: {}, meta: { date: DOM } };
    const agora = em("2026-12-13T19:00:00");
    expect(arquivoValido(arq, [], agora)).toBe(true);
    expect(arquivoValido(arq, [{ meta: { date: DOM } }], agora)).toBe(false);
    expect(arquivoValido(arq, [], em("2026-12-25T10:00:00"))).toBe(false);
    expect(arquivoValido(null, [], agora)).toBe(false);
  });

  test("linha do relatório", () => {
    expect(linhaPlantoes({ signature: "X" })).toBe("");
    const l = linhaPlantoes({ doisPlantoes: true, signature: "Bia Souza", formEnvioAuto: "2026-12-14T05:12:00", plantoes: [{ turno: "D", lider: "Ana", assinatura: "Ana Lima", em: "2026-12-13T14:32:00" }] });
    expect(l).toBe("Cabeçalho: Ana (diurno, dom 14:32) · Assinado e concluído por: Bia Souza (noturno, seg 05:12)");
    expect(linhaPlantoes({ doisPlantoes: true, liderNoturno: "Bia", cargaTotalSeg: 76200, plantoes: [] })).toContain("Carga total do teste: 21h10");
    expect(linhaPlantoes({ doisPlantoes: true, signature: "Bia" })).toMatch(/Diurno: sem registro/);
  });
});

test("carga total: do início do cabeçalho no domingo até o envio na segunda, sem teto de 12h", () => {
  expect(cargaTotalSeg({ date: DOM, start: "08:10" }, null, em("2026-12-14T05:20:00"))).toBe(76200);
  expect(fmtCarga(76200)).toBe("21h10");
  expect(cargaTotalSeg({ date: DOM }, em("2026-12-13T09:00:00").getTime(), em("2026-12-14T05:00:00"))).toBe(72000);
  expect(cargaTotalSeg({ date: DOM, start: "08:00" }, null, em("2026-12-16T09:00:00"))).toBeNull();
});
