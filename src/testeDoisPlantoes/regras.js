// Teste semanal a 4 mãos, em 2 plantões (Marcio, 07/12/2026). Só regra, sem tela e sem banco.
// O teste é do DOMINGO: o líder diurno abre, preenche, assina e SALVA E ARQUIVA; o líder noturno continua o mesmo
// teste e só CONCLUI E ENVIA na madrugada de segunda (a partir das 05:00), com o Mapa de Equipe noturno concluído.
// No domingo ninguém conserta nada: o que pode mudar à noite é mais um defeito — por isso o relatório fecha "fresco".
import { HORARIOS_PROJETO } from "../mapaDiario/horarios";

export const HORA_LIBERACAO = 5;          // segunda-feira, 05:00
export const VALIDADE_ARQUIVO_DIAS = 7;   // arquivo mais velho que isso não é mais oferecido

const meioDia = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`);
export const ehDomingo = (iso) => /^\d{4}-\d{2}-\d{2}/.test(String(iso || "")) && meioDia(iso).getDay() === 0;

// A regra vale para teste com data de domingo, em projeto que tem Mapa de Equipe (todos os da MokLog).
export const aplicaRegra = (pid, dataISO) => !!HORARIOS_PROJETO[pid] && ehDomingo(dataISO);

// Segunda-feira 05:00 (horário do aparelho) seguinte ao domingo do teste.
export function liberaEm(dataISO) {
  const d = new Date(`${String(dataISO).slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + 1);
  d.setHours(HORA_LIBERACAO, 0, 0, 0);
  return d;
}

// Turno de quem está mexendo agora, pelo horário do projeto no dia do teste: antes do início do noturno = "D".
export function turnoAgora(pid, dataISO, agora = new Date()) {
  const h = (HORARIOS_PROJETO[pid]?.turnos?.N?.inicio || "18:00").split(":").map(Number);
  const inicioN = new Date(`${String(dataISO).slice(0, 10)}T00:00:00`);
  inicioN.setHours(h[0], h[1], 0, 0);
  return agora.getTime() >= inicioN.getTime() ? "N" : "D";
}

export const ROTULO_TURNO = { D: "diurno", N: "noturno" };
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export function quandoCurto(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${DIAS[d.getDay()]} ${hhmm(d)}`;
}

// Registro de quem salvou e arquivou em cada plantão (vai dentro do meta do teste): um por turno, o mais recente vale.
export function registrarPlantao(plantoes, { turno, lider, assinatura, em }) {
  const lista = (Array.isArray(plantoes) ? plantoes : []).filter((p) => p && p.turno !== turno);
  lista.push({ turno, lider: String(lider || "").trim(), assinatura: String(assinatura || "").trim(), em });
  return lista.sort((a, b) => (a.turno === b.turno ? 0 : a.turno === "D" ? -1 : 1));
}
export const plantaoDe = (meta, turno) => (Array.isArray(meta?.plantoes) ? meta.plantoes.find((p) => p && p.turno === turno) : null) || null;

// O que falta para SALVAR E ARQUIVAR: data e o nome do líder do cabeçalho. A assinatura é do noturno, ao concluir (13/12/2026).
export function faltaParaArquivar(meta) {
  const f = [];
  if (!meta?.date) f.push("Data");
  if (!String(meta?.leader || "").trim()) f.push("Nome do líder");
  return f;
}

// Carga total do teste de domingo: do início (hora de início do cabeçalho no dia do teste, ou a abertura do formulário)
// até o envio. Sem teto: o teste atravessa a noite.
export function cargaTotalSeg(meta, inicioMs, agora = new Date()) {
  let ini = null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(meta?.start || "").trim());
  if (m && /^\d{4}-\d{2}-\d{2}$/.test(String(meta?.date || ""))) ini = new Date(`${meta.date}T${m[1].padStart(2, "0")}:${m[2]}:00`).getTime();
  if (ini == null && inicioMs) ini = inicioMs;
  if (ini == null) return null;
  const s = Math.floor((agora.getTime() - ini) / 1000);
  return s >= 0 && s <= 48 * 3600 ? s : null;
}
export const fmtCarga = (seg) => (seg == null ? "" : `${Math.floor(seg / 3600)}h${String(Math.floor((seg % 3600) / 60)).padStart(2, "0")}`);

// Ao continuar no noturno um teste arquivado pelo diurno: o cabeçalho (líder) fica com o diurno; a assinatura passa
// a ser do noturno, que conclui. Só limpa enquanto ainda for a do diurno (não apaga o que o noturno já digitou).
export function metaParaContinuar(meta, pid, agora = new Date()) {
  const d = plantaoDe(meta, "D");
  if (!d || !aplicaRegra(pid, meta?.date) || turnoAgora(pid, meta.date, agora) !== "N" || plantaoDe(meta, "N")) return meta;
  const igual = (a, b) => String(a || "").trim() === String(b || "").trim();
  if (!String(meta.signature || "").trim() || !igual(meta.signature, d.assinatura)) return meta;
  return { ...meta, signature: "" };
}

// Situação do botão "Concluir e enviar".
// Travam: (1) Mapa de Equipe noturno do domingo concluído; (2) segunda-feira 05:00.
// O arquivo do diurno aparece na lista, mas não trava: se o diurno não arquivou, o relatório sai marcado "só noturno".
// Gerencial conclui a qualquer momento (o que faltava fica registrado no relatório).
export function situacaoConclusao({ pid, data, agora = new Date(), mapaNoturno = null, mapaCarregado = true, meta = null, gerencial = false, mapaAtivo = true }) {
  if (!aplicaRegra(pid, data)) return { aplica: false, pode: true, passos: [], faltam: [] };
  const em = liberaEm(data);
  const d = plantaoDe(meta, "D");
  const mapaOk = !mapaAtivo || (!!mapaNoturno && mapaNoturno.status === "enviado");
  const horaOk = agora.getTime() >= em.getTime();
  const min = Math.max(0, Math.ceil((em.getTime() - agora.getTime()) / 60000));
  const espera = min >= 60 ? `faltam ${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `faltam ${min} min`;
  const passos = [
    { id: "diurno", trava: false, ok: !!d, rotulo: "Plantão diurno salvou e arquivou", detalhe: d ? `${d.lider || d.assinatura} · ${quandoCurto(d.em)}` : "sem registro do diurno — o relatório sai marcado como feito só pelo noturno" },
    { id: "mapa", trava: true, ok: mapaOk, rotulo: "Mapa de Equipe noturno de domingo concluído", detalhe: mapaOk ? (mapaNoturno?.enviadoEm ? `concluído ${quandoCurto(mapaNoturno.enviadoEm)}` : "") : !mapaCarregado ? "conferindo o mapa…" : mapaNoturno ? "o mapa está em rascunho — conclua o Mapa de Equipe" : "ainda não preenchido — preencha o Mapa de Equipe do plantão noturno" },
    { id: "hora", trava: true, ok: horaOk, rotulo: `Segunda-feira a partir das ${String(HORA_LIBERACAO).padStart(2, "0")}:00`, detalhe: horaOk ? "liberado" : `${espera} — até lá, aponte o que mais aparecer de defeito` },
  ];
  const faltam = passos.filter((p) => p.trava && !p.ok).map((p) => p.id);
  return { aplica: true, pode: faltam.length === 0 || gerencial, liberado: faltam.length === 0, porGerencial: gerencial && faltam.length > 0, passos, faltam, liberaEm: em };
}

// Arquivo do servidor ainda vale? (data recente e sem relatório concluído daquela data)
export function arquivoValido(arq, history, agora = new Date()) {
  const data = arq?.meta?.date;
  if (!arq || !arq.state || !data) return false;
  const dias = (agora.getTime() - meioDia(data).getTime()) / 86400000;
  if (dias > VALIDADE_ARQUIVO_DIAS || dias < -1) return false;
  return !(Array.isArray(history) ? history : []).some((r) => r?.meta?.date === data);
}

// Linha para o relatório: "Diurno: Fulano (dom 14:32) · Noturno: Beltrano (seg 05:12)".
export function linhaPlantoes(meta) {
  const p = Array.isArray(meta?.plantoes) ? meta.plantoes : [];
  if (!p.length && !meta?.doisPlantoes) return "";
  const d = plantaoDe(meta, "D");
  const partes = [d ? `Cabeçalho: ${d.lider || d.assinatura} (diurno, ${quandoCurto(d.em)})` : "Diurno: sem registro"];
  partes.push(`Assinado e concluído por: ${meta?.liderNoturno || meta?.signature || "—"} (noturno${meta?.formEnvioAuto ? `, ${quandoCurto(meta.formEnvioAuto)}` : ""})`);
  if (meta?.cargaTotalSeg != null) partes.push(`Carga total do teste: ${fmtCarga(meta.cargaTotalSeg)}`);
  if (meta?.concluidoForaDaRegra?.length) partes.push("concluído pelo gerencial antes da liberação");
  return partes.join(" · ");
}
