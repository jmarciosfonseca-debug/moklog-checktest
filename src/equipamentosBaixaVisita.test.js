import { baixarPendenciasDaVisita } from "./equipamentosBaixaVisita";

const DOC = () => ({
  lanternas: [{ id: "l1", identificacao: "Lanterna 01", status: "inop", justificativa: "Queimou", dataProblem: "2026-11-20" }, { id: "l2", identificacao: "Lanterna 02", status: "ok" }, { id: "l3", identificacao: "Lanterna 03", status: "parcial", justificativa: "Fraca" }],
  radiosHT: [{ id: "r1", identificacao: "HT 07", status: "parcial", justificativa: "Bateria" }],
  moto: { id: "m1", placa: "ABC1D23", status: "inop", justificativa: "Pneu" },
});
const EQ = (catKey, id, identificacao, acao, catLabel = catKey) => ({ catKey, catLabel, id, identificacao, status: "inop", acao });
const AGORA = new Date("2026-12-05T15:00:00-03:00");

test("Trocado/Resolvido na visita volta o item para OK na aba Equipamentos, com o fechamento no histórico; 'em aberto' não mexe", async () => {
  const doc = DOC(), gravar = jest.fn(async (pid, secao, antes, depois) => ({ ...antes, [secao]: depois }));
  const r = await baixarPendenciasDaVisita("P604", [EQ("lanternas", "l1", "Lanterna 01", "trocado", "Lanternas"), EQ("lanternas", "l3", "Lanterna 03", "aberto", "Lanternas"), EQ("radiosHT", "r1", "HT 07", "trocado", "Rádios HT"), EQ("moto", "m1", "ABC1D23", "trocado", "Motocicleta")],
    { ler: async () => doc, gravar, por: "Visita da supervisão — Carlos", agora: AGORA });
  expect(r.falhas).toEqual([]);
  expect(r.baixados).toEqual(["Lanternas (Lanterna 01)", "Rádios HT (HT 07)", "Motocicleta (ABC1D23)"]);
  expect(gravar).toHaveBeenCalledTimes(3);
  const [pid, secao, antes, depois] = gravar.mock.calls[0];
  expect([pid, secao]).toEqual(["P604", "lanternas"]); expect(antes).toBe(doc);
  expect(depois.find((x) => x.id === "l1")).toMatchObject({ status: "ok", justificativa: "", dataProblem: "" });
  expect(depois.find((x) => x.id === "l3")).toMatchObject({ status: "parcial", justificativa: "Fraca" });   // continua em aberto
  expect(depois.find((x) => x.id === "l2")).toEqual({ id: "l2", identificacao: "Lanterna 02", status: "ok" });
  expect(JSON.stringify(depois.find((x) => x.id === "l1").ocorrencias)).toContain("Visita da supervisão — Carlos"); // quem fechou fica no histórico
  expect(r.doc.moto.status).toBe("ok"); expect(r.doc.radiosHT[0].status).toBe("ok");
});

test("nada marcado como trocado: não lê nem grava", async () => {
  const ler = jest.fn(), gravar = jest.fn();
  expect(await baixarPendenciasDaVisita("P604", [EQ("lanternas", "l1", "L", "aberto"), EQ("lanternas", "l3", "L", "")], { ler, gravar })).toEqual({ baixados: [], falhas: [], doc: null });
  expect(ler).not.toHaveBeenCalled(); expect(gravar).not.toHaveBeenCalled();
});

test("item já resolvido na aba não grava de novo; item que saiu da lista e falha de gravação viram aviso, sem derrubar a visita", async () => {
  const doc = DOC(); doc.lanternas[0] = { id: "l1", identificacao: "Lanterna 01", status: "ok" };
  const gravar = jest.fn(async (pid, secao) => { if (secao === "radiosHT") throw new Error("Sessão ausente ou expirada."); return null; });
  const r = await baixarPendenciasDaVisita("P604", [EQ("lanternas", "l1", "Lanterna 01", "trocado", "Lanternas"), EQ("lanternas", "l9", "Lanterna 09", "trocado", "Lanternas"), EQ("radiosHT", "r1", "HT 07", "trocado", "Rádios HT")], { ler: async () => doc, gravar, agora: AGORA });
  expect(r.baixados).toEqual(["Lanternas (Lanterna 01)"]);
  expect(r.falhas).toEqual([{ rotulo: "Lanternas (Lanterna 09)", erro: "não está mais na lista de equipamentos" }, { rotulo: "Rádios HT (HT 07)", erro: "Sessão ausente ou expirada." }]);
  expect(gravar).toHaveBeenCalledTimes(1);   // só tentou os rádios; as lanternas não tinham o que gravar
  const semLeitura = await baixarPendenciasDaVisita("P604", [EQ("lanternas", "l1", "Lanterna 01", "trocado", "Lanternas")], { ler: async () => { throw new Error("offline"); }, gravar });
  expect(semLeitura.falhas[0].erro).toBe("não foi possível ler os equipamentos");
});

test("item antigo sem id é achado pela identificação", async () => {
  const doc = { placas: [{ id: "", identificacao: "Colete 12", status: "inop" }] };
  const gravar = jest.fn(async (pid, secao, antes, depois) => ({ [secao]: depois }));
  const r = await baixarPendenciasDaVisita("P604", [EQ("placas", "", "Colete 12", "trocado", "Placas")], { ler: async () => doc, gravar, agora: AGORA });
  expect(r.baixados).toEqual(["Placas (Colete 12)"]); expect(gravar.mock.calls[0][3][0].status).toBe("ok");
});
