// RD × Mapa de Equipe (Marcio, 14/12/2026): ao virar a chavinha "Contato com a equipe" na visita, o RD puxa o mapa
// do plantão que está em campo NAQUELA HORA (chegou 05:00 → noturno da véspera; 07:00 → diurno) e monta o resumo:
// "Líder Fulano · CCO Cicrano · VSPP Beltrano". Depois é texto livre: ele ajusta à mão se a equipe trocar.
import { HORARIOS_PROJETO, horarioDoTurno } from "../mapaDiario/horarios";
import { loadMapa } from "../mapaDiario/dados";
import { chaveMapa } from "../mapaDiario/regras";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const min = (hhmm) => { const [h, m] = String(hhmm || "").split(":").map(Number); return h * 60 + m; };

export const pidDoCodigo = (codigo) => { const m = /^MK(\d{3}[A-C]?)$/i.exec(String(codigo || "")); const pid = m ? `P${m[1].toUpperCase()}` : null; return pid && HORARIOS_PROJETO[pid] ? pid : null; };

// Plantão em campo agora: turno e a data do mapa (o noturno é da data em que começou).
export function plantaoEmCampo(pid, agora = new Date()) {
  const d = horarioDoTurno(pid, "D") || { inicio: "06:00", fim: "18:00" };
  const m = agora.getHours() * 60 + agora.getMinutes();
  if (m >= min(d.inicio) && m < min(d.fim)) return { turno: "D", data: iso(agora) };
  const v = new Date(agora); if (m < min(d.inicio)) v.setDate(v.getDate() - 1);
  return { turno: "N", data: iso(v) };
}

// "Líder Nilton Ferreira · CCO Mathaus · Tático Wagner" — só os postos com gente; falta e FT aparecem.
export function resumoDaEquipe(mapa) {
  const ps = ((mapa && mapa.postos) || []).filter((p) => String(p.pessoaNome || "").trim());
  const curto = (r) => String(r || "").replace(/^Vigilante\s+/i, "").replace(/^VSPP\s+/i, "VSPP ").trim();
  return ps.map((p) => `${curto(p.rotulo)} ${p.pessoaNome.trim()}${p.situacao === "falta" ? " (falta)" : p.situacao === "ft" ? " (FT)" : ""}`).join(" · ");
}

// Texto que vai na caixa da chavinha. Sem mapa enviado: avisa, para ele completar à mão.
export async function equipeParaRd(codigo, agora = new Date(), ler = loadMapa) {
  const pid = pidDoCodigo(codigo);
  if (!pid) return null;
  const { turno, data } = plantaoEmCampo(pid, agora);
  const rot = `${turno === "N" ? "noturno" : "diurno"} ${data.slice(8, 10)}/${data.slice(5, 7)}`;
  let mapa = null;
  try { mapa = await ler(pid, chaveMapa(pid, data, turno)); } catch (e) { mapa = null; }
  const eq = mapa ? resumoDaEquipe(mapa) : "";
  if (!eq) return `Equipe (${rot}): mapa ainda não enviado — completar à mão.`;
  return `Equipe (${rot}${mapa.status === "enviado" ? "" : ", mapa em rascunho"}): ${eq}.`;
}
