// Projeção de Férias — a sequência fica clara: quem está de férias agora, quem é o próximo a sair, quem está
// previsto e quem já saiu e voltou (concluído, no fim da lista). Tudo sai das datas; nada é marcado à mão.
const dm = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
const dias = (de, ate) => Math.round((Date.parse(ate + "T12:00:00Z") - Date.parse(de + "T12:00:00Z")) / 86400000);
const quando = (n) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);

export const SITUACOES = {
  emferias: { rotulo: "Em férias", cor: "#0ea5e9", titulo: "Em férias agora" },
  proximo: { rotulo: "Próximo a sair", cor: "#f59e0b", titulo: "Próximo a sair" },
  previsto: { rotulo: "Previsto", cor: "#a855f7", titulo: "Previstos, na sequência" },
  semdata: { rotulo: "Sem data", cor: "#64748b", titulo: "Sem data definida" },
  concluido: { rotulo: "Concluído", cor: "#22c55e", titulo: "Já saíram (concluído)" },
};
const ORDEM = ["emferias", "proximo", "previsto", "semdata", "concluido"];

// Situação de uma pessoa pelas datas (sem olhar a fila: "previsto" e "próximo" se separam em ordenarSequencia).
export function situacaoFerias(item, hojeISO) {
  const ini = item && item.dataInicio, ret = item && item.dataRetorno;
  if (!ini) return { chave: "semdata", detalhe: "" };
  if (ini > hojeISO) return { chave: "previsto", detalhe: `sai ${quando(dias(hojeISO, ini))} (${dm(ini)})` };
  if (ret && ret <= hojeISO) return { chave: "concluido", detalhe: `voltou em ${dm(ret)}` };
  return { chave: "emferias", detalhe: ret ? `volta em ${dm(ret)}` : "" };
}

// Lista na sequência: em férias → próximo a sair → previstos (por data) → sem data → concluídos (o mais recente primeiro).
// Cada item ganha `sit` = { chave, rotulo, cor, detalhe } e `grupo` = título quando ele abre um grupo.
export function ordenarSequencia(lista, hojeISO) {
  const com = (lista || []).map((item, i) => ({ item, i, s: situacaoFerias(item, hojeISO) }));
  const futuros = com.filter((x) => x.s.chave === "previsto").sort((a, b) => a.item.dataInicio.localeCompare(b.item.dataInicio) || a.i - b.i);
  // "Próximo a sair" = todos que saem na data mais próxima (pode ser mais de um no mesmo dia).
  futuros.forEach((x) => { if (x.item.dataInicio === futuros[0].item.dataInicio) x.s = { ...x.s, chave: "proximo" }; });
  const cmp = { emferias: (a, b) => String(a.item.dataRetorno || "").localeCompare(String(b.item.dataRetorno || "")) || a.i - b.i,
    proximo: (a, b) => a.i - b.i, previsto: (a, b) => a.item.dataInicio.localeCompare(b.item.dataInicio) || a.i - b.i,
    semdata: (a, b) => a.i - b.i, concluido: (a, b) => String(b.item.dataRetorno || "").localeCompare(String(a.item.dataRetorno || "")) || a.i - b.i };
  const out = [];
  ORDEM.forEach((chave) => { const g = com.filter((x) => x.s.chave === chave).sort(cmp[chave]);
    g.forEach((x, k) => out.push({ ...x.item, sit: { ...x.s, rotulo: SITUACOES[chave].rotulo, cor: SITUACOES[chave].cor }, grupo: k === 0 ? `${SITUACOES[chave].titulo} · ${g.length}` : "" })); });
  return out;
}
