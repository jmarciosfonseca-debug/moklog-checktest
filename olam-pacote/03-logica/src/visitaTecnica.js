// Visita técnica com tempo (Marcio, 10/12/2026): como na queda de energia — um toque quando o técnico chega,
// cronômetro correndo, um toque quando ele vai embora — e uma entrevista rápida que o líder faz ali mesmo.
// Fica dentro da aba Manutenção da CCO (cco_manutencao): os relatórios que já leem as visitas passam a ter o tempo.
const pad = (n) => String(n).padStart(2, "0");
export const horaDe = (iso) => { const d = new Date(iso || ""); return Number.isNaN(d.getTime()) ? "" : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// "HH:MM" digitado → ISO no dia da visita. Saída antes da chegada = virou a noite (dia seguinte).
export function horaParaIso(dataISO, hhmm, depoisDe = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataISO || "")) || !/^\d{2}:\d{2}$/.test(String(hhmm || ""))) return "";
  const d = new Date(`${dataISO}T${hhmm}:00`);
  if (depoisDe && d.getTime() < new Date(depoisDe).getTime()) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

export function minutosNoLocal(r, agora = null) {
  if (!r || !r.chegadaEm) return null;
  const fim = r.saidaEm ? new Date(r.saidaEm).getTime() : agora ? agora.getTime() : NaN;
  const m = Math.round((fim - new Date(r.chegadaEm).getTime()) / 60000);
  return Number.isFinite(m) && m >= 0 ? m : null;
}
export const fmtDur = (m) => (m == null ? "—" : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${pad(m % 60)}`);
export const tecnicoNoLocal = (r) => !!(r && r.chegadaEm && !r.saidaEm);

// Linha curta para lista e relatório: "08:12–10:40 · 2h28" ou "chegou 08:12 · no local há 1h05".
export function resumoTempo(r, agora = new Date()) {
  if (!r || !r.chegadaEm) return "";
  if (!r.saidaEm) return `chegou ${horaDe(r.chegadaEm)} · no local há ${fmtDur(minutosNoLocal(r, agora))}`;
  return `${horaDe(r.chegadaEm)}–${horaDe(r.saidaEm)} · ${fmtDur(minutosNoLocal(r))}`;
}

export const MOTIVOS_VISITA = [
  { key: "chamado", label: "Chamado" },
  { key: "preventiva", label: "Preventiva" },
  { key: "retorno", label: "Retorno" },
];

// Concluir a visita: com a chegada marcada, a saída também tem de estar.
export function erroDaVisita(r) {
  if (r && r.chegadaEm && !r.saidaEm) return "Marque a saída do técnico (Técnico saiu) antes de concluir a visita.";
  if (r && r.chegadaEm && r.saidaEm && minutosNoLocal(r) == null) return "A saída do técnico está antes da chegada.";
  return null;
}

// Para relatórios: visitas com tempo, total e média no local.
export function tempoDasVisitas(lista) {
  const ms = (lista || []).map((r) => (r && r.saidaEm ? minutosNoLocal(r) : null)).filter((m) => m != null);
  const total = ms.reduce((a, b) => a + b, 0);
  return { comTempo: ms.length, totalMin: total, mediaMin: ms.length ? Math.round(total / ms.length) : null };
}

// Botão da home (11/12/2026): a visita que importa agora — técnico no local primeiro, depois a que aguarda entrevista.
export function visitaAberta(registros) {
  return visitasAbertas(registros)[0] || null;
}
// Várias visitas ao mesmo tempo (equipe, 15/12/2026): cada empresa com o próprio cronômetro, salvas como rascunho.
// Técnico no local primeiro (chegada mais antiga antes), depois as que aguardam a entrevista.
export function visitasAbertas(registros) {
  const rasc = (registros || []).filter((r) => r && r.rascunho && !r.arquivado && r.chegadaEm);
  const t = (r) => new Date(r.chegadaEm).getTime() || 0;
  return [...rasc.filter((r) => !r.saidaEm).sort((a, b) => t(a) - t(b)), ...rasc.filter((r) => r.saidaEm).sort((a, b) => t(a) - t(b))];
}
// Rótulo curto de uma visita aberta para listas e para o botão da home: "HNA · 1h05" ou "FM · aguardando entrevista".
export function rotuloVisita(v, agora = new Date()) {
  const quem = v.empresa || nomesDosTecnicos(v.tecnicos && v.tecnicos.length ? v.tecnicos : [v.tecnico || ""])[0] || "Visita";
  return v.saidaEm ? `${quem} · aguardando entrevista` : `${quem} · ${fmtDur(minutosNoLocal(v, agora))}`;
}

// Tela própria (11/12/2026): onde começa, termina. Grava a visita na lista da Manutenção da CCO (por id).
export function mesclarVisita(lista, visita) {
  return [visita, ...(lista || []).filter((r) => r && r.id !== visita.id)];
}
// Empresas já usadas no projeto, a mais recente primeiro (para sugerir "FM" sem digitar tudo).
export function empresasUsadas(lista) {
  const vistas = new Map();
  [...(lista || [])].sort((a, b) => String(b.registradoEm || b.data || "").localeCompare(String(a.registradoEm || a.data || "")))
    .forEach((r) => { const e = String((r && r.empresa) || "").trim(); if (e && !vistas.has(e.toLowerCase())) vistas.set(e.toLowerCase(), e); });
  return [...vistas.values()];
}
export const nomesDosTecnicos = (ts) => (ts || []).map((t) => String(t || "").trim()).filter(Boolean);
export function erroAoConcluir(v) {
  if (!nomesDosTecnicos(v.tecnicos).length) return "Informe o nome do técnico.";
  if (!String(v.empresa || "").trim()) return "Informe a empresa.";
  if (!v.chegadaEm) return "Informe a hora de chegada do técnico.";
  if (!v.saidaEm) return "Pare o cronômetro (ou informe a hora de saída) antes de concluir.";
  if (minutosNoLocal(v) == null) return "A saída está antes da chegada.";
  if (!String(v.servico || "").trim()) return "Conte o que o técnico fez.";
  return null;
}
