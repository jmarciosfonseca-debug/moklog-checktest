// Posto encerrado (Marcio, 02/12/2026): quando o cliente reduz um posto, o gerencial marca "posto encerrado" e ele
// sai do Mapa de Equipe daquele turno — não vira "posto vago", não trava o mapa e não entra na contagem.
// Aqui fica só a memória (pura, sem Firestore): quem lê do banco é dados.js (carregarEncerrados).
// Registro: { turno: "D"|"N", rotulo, desde: "AAAA-MM-DD", por, em }. Vale para mapas com data >= desde.
const reg = new Map(); // pid -> lista

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const chaveEncerrado = (turno, rotulo) => `${turno}|${norm(rotulo)}`;

export function definirEncerrados(pid, lista) { reg.set(pid, (Array.isArray(lista) ? lista : []).filter((e) => e && e.rotulo && (e.turno === "D" || e.turno === "N"))); }
export const encerradosDe = (pid) => reg.get(pid) || [];
export const _limparEncerradosParaTeste = () => reg.clear();

export function registroDoEncerrado(pid, turno, rotulo, dataISO = null) {
  const k = chaveEncerrado(turno, rotulo);
  return encerradosDe(pid).find((e) => chaveEncerrado(e.turno, e.rotulo) === k && (!dataISO || !e.desde || e.desde <= dataISO)) || null;
}
export const postoEncerrado = (pid, turno, rotulo, dataISO = null) => !!registroDoEncerrado(pid, turno, rotulo, dataISO);

// Listas novas (sem mexer na memória): quem grava é dados.js.
export function comPostoEncerrado(lista, { turno, rotulo, desde, por = "", em = new Date().toISOString() }) {
  const k = chaveEncerrado(turno, rotulo);
  return [...(lista || []).filter((e) => chaveEncerrado(e.turno, e.rotulo) !== k), { turno, rotulo, desde, por, em }];
}
export const semPostoEncerrado = (lista, { turno, rotulo }) => (lista || []).filter((e) => chaveEncerrado(e.turno, e.rotulo) !== chaveEncerrado(turno, rotulo));
