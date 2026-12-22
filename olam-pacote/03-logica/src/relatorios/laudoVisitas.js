// Visitas técnicas no teste semanal (Marcio, 15/12/2026): o laudo puxa sozinho as visitas de manutenção registradas
// no app (botão Visita Técnica da home ou aba Manutenção da CCO) nos 7 dias que o teste cobre — um alimenta o outro.
// Se a equipe não registrou, não há registro: o bloco diz isso, e o consultor acrescenta à mão se souber de visita.
import { minutosNoLocal, fmtDur, nomesDosTecnicos } from "../visitaTecnica";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ymd = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const hora = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const dataBR = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");
const somaDias = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };

// Dia da visita: a data do registro ou, sem ela, o dia da chegada / do registro.
export const diaDaVisita = (r) => (r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.data || "")) ? r.data : ymd(r && (r.chegadaEm || r.registradoEm)));

// Janela do teste: os 7 dias que terminam na data do teste (segunda anterior → domingo do teste).
export function visitasDoTeste(registros, dataTeste) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataTeste || ""))) return { inicio: "", fim: "", visitas: [], emAndamento: [] };
  const inicio = somaDias(dataTeste, -6), fim = dataTeste;
  const dentro = (registros || []).filter((r) => r && !r.arquivado && diaDaVisita(r) >= inicio && diaDaVisita(r) <= fim);
  const ord = (a, b) => String(diaDaVisita(a) + (a.chegadaEm || "")).localeCompare(diaDaVisita(b) + (b.chegadaEm || ""));
  return { inicio, fim, visitas: dentro.filter((r) => !r.rascunho).sort(ord), emAndamento: dentro.filter((r) => r.rascunho && r.chegadaEm).sort(ord) };
}

const quem = (r) => r.tecnico || nomesDosTecnicos(r.tecnicos).join(", ") || "—";
const periodo = (r) => (r.chegadaEm ? `${hora(r.chegadaEm)}${r.saidaEm ? `–${hora(r.saidaEm)}` : " (sem saída)"}` : "—");
const tempo = (r) => (r.chegadaEm && r.saidaEm ? fmtDur(minutosNoLocal(r)) : "—");
const STATUS = { concluida: "Concluída", parcial: "Parcial", pendente: "Pendente" };

// Bloco do laudo. `info` = visitasDoTeste(...); null quando não deu para ler.
export function blocoVisitasTecnicas(info) {
  const h2 = (sufixo) => `<div class="mk-h2">Visitas técnicas <span class="mk-mu">· ${sufixo}</span></div>`;
  if (!info) return `<section class="mk-bloco">${h2("7 dias do teste")}<div class="mk-nota">Não foi possível ler as visitas técnicas do aplicativo ao gerar este laudo.</div></section>`;
  const faixa = `${dataBR(info.inicio)} a ${dataBR(info.fim)}`;
  const { visitas, emAndamento } = info;
  if (!visitas.length && !emAndamento.length) {
    return `<section class="mk-bloco">${h2(faixa)}<div class="mk-nota">Nenhuma visita técnica registrada no aplicativo neste período. Se houve visita de manutenção, ela não foi lançada pela equipe (botão Visita Técnica ou CCO › Manutenção).</div></section>`;
  }
  const comTempo = visitas.filter((r) => r.chegadaEm && r.saidaEm);
  const totalMin = comTempo.reduce((a, r) => a + minutosNoLocal(r), 0);
  const empresas = [...new Set(visitas.map((r) => (r.empresa || "").trim()).filter(Boolean))];
  const resumo = `<div class="lv-res"><b>${visitas.length}</b> visita${visitas.length === 1 ? "" : "s"} registrada${visitas.length === 1 ? "" : "s"}${empresas.length ? ` · ${esc(empresas.join(", "))}` : ""}${comTempo.length ? ` · <b>${fmtDur(totalMin)}</b> de técnico no local${comTempo.length > 1 ? ` (média ${fmtDur(Math.round(totalMin / comTempo.length))})` : ""}` : ""}${emAndamento.length ? ` · <span class="lv-and">${emAndamento.length} em andamento</span>` : ""}</div>`;
  const linha = (r, andamento = false) => `<tr${andamento ? ' class="lv-tr-and"' : ""}><td class="lv-d">${dataBR(diaDaVisita(r))}</td><td>${esc(r.empresa || "—")}</td><td>${esc(quem(r))}</td><td class="lv-d">${esc(periodo(r))}</td><td class="lv-d">${andamento ? (r.saidaEm ? "aguardando entrevista" : "técnico no local") : tempo(r)}</td><td>${esc(r.servico || r.ocorrido || "—")}${r.sistema ? ` <span class="mk-mu">· ${esc(r.sistema)}</span>` : ""}</td><td>${andamento ? "Em andamento" : (STATUS[r.status] || esc(r.status || "—"))}${r.proximoPasso ? `<div class="lv-pend">Pendente: ${esc(r.proximoPasso)}</div>` : ""}</td></tr>`;
  const tabela = `<table class="mk-tb lv-tab"><thead><tr><th>Dia</th><th>Empresa</th><th>Técnico</th><th>Horário</th><th>Tempo</th><th>Serviço</th><th>Situação</th></tr></thead><tbody>${visitas.map((r) => linha(r)).join("")}${emAndamento.map((r) => linha(r, true)).join("")}</tbody></table>`;
  const css = `<style>.lv-res{font-size:9.6pt;margin:2px 0 6px}.lv-and{color:#B45309;font-weight:700}.lv-tab td,.lv-tab th{font-size:8.8pt;vertical-align:top}.lv-d{white-space:nowrap}.lv-pend{color:#B91C1C;font-size:8.2pt;margin-top:2px}.lv-tr-and td{color:#92400E;background:#FFFBEB;-webkit-print-color-adjust:exact;print-color-adjust:exact}.lv-tab tr{break-inside:avoid}</style>`;
  return `<section class="mk-bloco">${css}${h2(faixa)}${resumo}${tabela}</section>`;
}
