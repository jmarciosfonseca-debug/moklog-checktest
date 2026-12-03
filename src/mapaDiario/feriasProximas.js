// Férias próximas no Mapa de Equipe (Marcio, 03/12/2026): a partir de 15 dias antes de a pessoa sair de férias, todo mapa
// em que ela está no posto sai com o aviso "sairá de férias dia tal", até ela sair — para a cobertura ser definida a tempo.
// Puro: lê a Projeção de Férias (equipes/{pid}.ferias) que dados.js já entrega em cada colaborador (proximaFerias).
import { diasEntre } from "./regras";

export const DIAS_AVISO_FERIAS = 15;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dm = (iso) => iso.split("-").reverse().join("/");
// "A definir", "-", vazio… não é cobertura.
export const coberturaDefinida = (c) => { const t = String(c || "").trim(); return !!t && !/^(a\s*definir|n[aã]o\s*definid[ao]|sem\s*cobertura|-+|\?+)$/i.test(t); };

// Próxima saída de férias de um colaborador (a partir de `hojeISO`), ou null. `ferias` = lista do documento da equipe.
export function proximaFeriasDe(colabId, ferias, hojeISO) {
  const l = (Array.isArray(ferias) ? ferias : []).filter((f) => f && f.colabId === colabId && ISO.test(String(f.dataInicio || "")) && f.dataInicio >= hojeISO)
    .sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));
  return l[0] ? { inicio: l[0].dataInicio, retorno: ISO.test(String(l[0].dataRetorno || "")) ? l[0].dataRetorno : "", cobertura: String(l[0].cobertura || "").trim() } : null;
}

// Quem está no mapa e sai de férias em até `dias` dias da data do mapa. Campos simples: vão gravados no documento do mapa.
export function feriasProximasDoMapa(mapa, colabs, dias = DIAS_AVISO_FERIAS) {
  if (!mapa || !ISO.test(String(mapa.data || ""))) return [];
  const porId = new Map((colabs || []).map((c) => [c.id, c]));
  const vistos = new Set(), out = [];
  for (const p of mapa.postos || []) {
    const c = p && p.pessoaId ? porId.get(p.pessoaId) : null;
    const f = c && c.proximaFerias;
    if (!f || vistos.has(c.id) || p.situacao === "falta" || p.situacao === "vago") continue;
    const faltam = diasEntre(mapa.data, f.inicio);
    if (faltam < 0 || faltam > dias) continue;
    vistos.add(c.id);
    out.push({ pessoaId: c.id, nome: String(p.pessoaNome || c.nome || "").trim(), posto: p.rotulo || "", inicio: f.inicio, retorno: f.retorno || "", dias: faltam, cobertura: coberturaDefinida(f.cobertura) ? f.cobertura : "" });
  }
  return out.sort((a, b) => a.dias - b.dias || a.nome.localeCompare(b.nome, "pt-BR"));
}

// O que ficou gravado no mapa ao concluir (ou []).
export function feriasDoMapa(mapa) {
  const l = mapa && mapa.feriasProximas;
  return Array.isArray(l) ? l.filter((x) => x && x.nome && ISO.test(String(x.inicio || ""))) : [];
}
export const feriasDaPessoa = (lista, pessoaId) => (pessoaId ? (lista || []).find((x) => x.pessoaId === pessoaId) || null : null);

const quando = (d) => (d === 0 ? "hoje" : d === 1 ? "amanhã" : `faltam ${d} dias`);
export const seloFerias = (x) => `Sairá de férias em ${dm(x.inicio)} (${quando(x.dias)})`;
export function linhaFerias(x) {
  return `${x.nome}${x.posto ? ` (${x.posto})` : ""} sairá de férias em ${dm(x.inicio)} — ${quando(x.dias)}${x.retorno ? ` · retorno ${dm(x.retorno)}` : ""} · ${x.cobertura ? `cobertura: ${x.cobertura}` : "COBERTURA NÃO DEFINIDA"}`;
}
