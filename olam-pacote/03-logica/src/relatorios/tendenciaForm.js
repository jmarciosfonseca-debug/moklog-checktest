// Tela do líder (teste semanal) — ▲/▼ contra o teste anterior, na hora em que ele marca. Marcio, 06/12/2026.
// Só cálculo: a tela decide como desenhar. Usa as mesmas regras de % que a própria tela já usa (parcial = meio ponto).
import { diasEntre } from "./metricas";

const st = (v) => { const r = String((v && v.status) ?? "").trim().toLowerCase(); return r === "partial" || r === "inop" ? r : r === "ok" || !v || v.ok !== false ? "ok" : "inop"; };
const PESO = { ok: 0, partial: 1, inop: 2 };
const pct = (ok, total) => (total === 0 ? 100 : Math.round((ok / total) * 100));

// % de um sistema, igual ao que o cabeçalho do sistema mostra na tela. null = sistema sem % (notas, manutenção) ou sem dado.
export function pctSistema(cat, sv) {
  if (!cat || sv === undefined || sv === null) return null;
  if (cat.type === "single") { const s = st(sv); return s === "ok" ? 100 : s === "partial" ? 50 : 0; }
  if (cat.type === "items") { const a = Array.isArray(sv) ? sv : []; const okN = a.filter((v) => st(v) === "ok").length, pN = a.filter((v) => st(v) === "partial").length; return pct(okN + ((pN * 0.5) | 0), a.length); }
  if (cat.type === "count") { const t = sv.total ?? cat.total ?? 0; return pct(t - (sv.inoperative || []).length, t); }
  return null;
}

// Variação de um sistema contra o teste anterior, em pontos. null = sem base de comparação.
export function deltaSistema(cat, sv, svAnterior) {
  const a = pctSistema(cat, sv), b = pctSistema(cat, svAnterior);
  return a == null || b == null ? null : a - b;
}

// Situação de UM item contra o teste anterior:
//   "nova" (estava OK e falhou) · "persiste" · "agravou" (parcial → inoperante) · "atenuou" (inoperante → parcial)
//   "voltou" (estava em falha e agora OK) · null (OK nos dois, ou sem teste anterior e OK).
export function situacaoItem(atual, anterior, temAnterior = true) {
  const a = st(atual);
  if (!temAnterior) return a === "ok" ? null : "persiste";
  const b = st(anterior);
  if (a === "ok") return b === "ok" ? null : "voltou";
  if (b === "ok") return "nova";
  return PESO[a] > PESO[b] ? "agravou" : PESO[a] < PESO[b] ? "atenuou" : "persiste";
}

const dm = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")); return m ? `${m[3]}/${m[2]}` : ""; };
const VERDE = "#22c55e", VERMELHO = "#ef4444", AMBAR = "#f59e0b", CINZA = "#94a3b8";
// Etiqueta curta para a linha do item. `since` é o "Desde" do item; `hoje` é a data do teste.
export function etiquetaItem(situacao, since, hoje = new Date()) {
  if (!situacao) return null;
  const d = since ? diasEntre(since, hoje) : null;
  const desde = since && d != null && d >= 0 ? `desde ${dm(since)} · ${d} d` : "";
  if (situacao === "voltou") return { texto: "▲ voltou a operar", cor: VERDE };
  if (situacao === "nova") return { texto: "▼ nova", cor: VERMELHO };
  if (situacao === "agravou") return { texto: `▼ agravou${desde ? ` · ${desde}` : ""}`, cor: VERMELHO };
  if (situacao === "atenuou") return { texto: `▲ melhorou${desde ? ` · ${desde}` : ""}`, cor: VERDE };
  return { texto: desde || "já vinha do teste anterior", cor: d != null && d >= 30 ? AMBAR : CINZA };
}

const idCam = (it) => String((it && it.id) || "").trim();
// Câmeras (categoria de contagem): situação de cada linha lançada e as que voltaram a operar (estavam na lista e saíram).
export function tendenciaContagem(sv, svAnterior) {
  const antes = new Map(((svAnterior && svAnterior.inoperative) || []).map((it) => [idCam(it).toLowerCase(), it]).filter(([k]) => k));
  const agora = new Set(((sv && sv.inoperative) || []).map((it) => idCam(it).toLowerCase()).filter(Boolean));
  const situacoes = ((sv && sv.inoperative) || []).map((it) => { const k = idCam(it).toLowerCase(); return !k ? null : !svAnterior ? "persiste" : antes.has(k) ? "persiste" : "nova"; });
  const voltaram = [...antes.entries()].filter(([k]) => !agora.has(k)).map(([, it]) => idCam(it));
  return { situacoes, voltaram };
}

// Resumo do formulário inteiro: quantos voltaram, quantas falhas novas, quantas seguem.
export function resumoTendencia(categorias, state, stateAnterior) {
  const r = { voltaram: 0, novas: 0, seguem: 0 };
  if (!state || !stateAnterior) return null;
  const soma = (s) => { if (s === "voltou") r.voltaram++; else if (s === "nova") r.novas++; else if (s) r.seguem++; };
  (categorias || []).forEach((cat) => {
    const sv = state[cat.id], pv = stateAnterior[cat.id];
    if (sv == null || pv == null) return;
    if (cat.type === "single") soma(situacaoItem(sv, pv));
    else if (cat.type === "items" && Array.isArray(sv)) sv.forEach((v, i) => { if (Array.isArray(pv) && i < pv.length) soma(situacaoItem(v, pv[i])); });
    else if (cat.type === "count") { const t = tendenciaContagem(sv, pv); t.situacoes.forEach(soma); r.voltaram += t.voltaram.length; }
  });
  return r;
}
