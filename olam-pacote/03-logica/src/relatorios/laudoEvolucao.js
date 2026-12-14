// Laudo semanal — (1) comparação com o teste anterior e (2) funil do follow-up. Só cálculo, sem HTML.
// Marcio, 06/12/2026: o laudo mostra o que mudou de uma semana para a outra (▲ melhorou / ▼ piorou) e o follow-up
// enxuto: cada caso (OS / proposta) uma vez, na etapa em que está. Quem aprova proposta é a ADMINISTRAÇÃO, nunca a Moked.
// Item que aparece OK no teste do dia sai do follow-up sozinho: aqui só entram itens em falha no teste.
import { itensDoEstado, resumo, porCategoria, diasEntre } from "./metricas";

// Teste imediatamente anterior ao do laudo (pela data do teste), dentro do histórico do projeto.
export function relatorioAnterior(history, meta) {
  const data = String(meta?.date || "");
  if (!data || !Array.isArray(history)) return null;
  let melhor = null;
  for (const r of history) {
    const d = String(r?.meta?.date || "");
    if (!d || d >= data || !r.state) continue;
    if (!melhor || d > melhor.meta.date) melhor = r;
  }
  return melhor;
}

const PESO = { ok: 0, partial: 1, inop: 2 };
const arred = (x) => Math.round(x * 10) / 10;

// O que mudou entre dois testes do mesmo projeto. Dispositivo que não existia no teste anterior não conta como mudança.
export function compararSemanas(project, stateAtual, stateAnterior) {
  if (!stateAnterior) return null;
  const atual = itensDoEstado(project, stateAtual), antes = itensDoEstado(project, stateAnterior);
  const rA = resumo(atual), rP = resumo(antes);
  const falhasAntes = new Map(antes.filter((x) => x.status !== "ok").map((x) => [x.key, x]));
  const falhasAgora = new Map(atual.filter((x) => x.status !== "ok").map((x) => [x.key, x]));
  const catsAntes = new Set(antes.map((x) => x.catId)), catsAgora = new Set(atual.map((x) => x.catId));
  const voltaram = [], novas = [], agravaram = [], atenuaram = [];
  let iguais = 0;
  falhasAntes.forEach((x, k) => { if (!falhasAgora.has(k) && catsAgora.has(x.catId)) voltaram.push(x); });
  falhasAgora.forEach((x, k) => {
    const p = falhasAntes.get(k);
    if (!p) { if (catsAntes.has(x.catId)) novas.push(x); return; }
    if (PESO[x.status] > PESO[p.status]) agravaram.push(x);
    else if (PESO[x.status] < PESO[p.status]) atenuaram.push(x);
    else iguais++;
  });
  const saudeAntes = new Map(porCategoria(antes).map((c) => [c.catId, c.saude]));
  const porCat = new Map(porCategoria(atual).map((c) => [c.catId, saudeAntes.has(c.catId) ? arred(arred(c.saude) - arred(saudeAntes.get(c.catId))) : null]));
  return {
    antes: { ...rP, saude: arred(rP.saude) }, atual: { ...rA, saude: arred(rA.saude) },
    delta: arred(arred(rA.saude) - arred(rP.saude)), voltaram, novas, agravaram, atenuaram, iguais, porCat,
    chavesNovas: new Set(novas.map((x) => x.key)),
  };
}

// Etapas do follow-up, na ordem do fluxo. A etapa vem do status do registro mais recente.
export const ETAPAS = [
  { id: "sem", n: 1, rotulo: "Falha apontada", sub: "sem tratativa registrada" },
  { id: "manutencao", n: 2, rotulo: "Com a manutenção", sub: "análise do técnico, sem proposta" },
  { id: "aprovacao", n: 3, rotulo: "Proposta enviada", sub: "aguardando aprovação · administração" },
  { id: "execucao", n: 4, rotulo: "Aprovado", sub: "em execução pela manutenção" },
];
const ETAPA_DO_STATUS = { aguardando: "manutencao", reprovado: "manutencao", proposta: "aprovacao", aprovado: "execucao", execucao: "execucao", executado: "execucao" };
const tempo = (e) => { const t = new Date(e?.em || e?.data || "").getTime(); return Number.isNaN(t) ? 0 : t; };
export const registroRecente = (trat) => (trat && Array.isArray(trat.entries) && trat.entries.length
  ? trat.entries.map((e, i) => [e, i]).sort((a, b) => tempo(b[0]) - tempo(a[0]) || a[1] - b[1])[0][0] : null);
export function etapaDaPendencia(p) {
  if (!p || !p.trat) return "sem";
  const st = (registroRecente(p.trat) || {}).status || p.trat.statusAtual || "aguardando";
  return ETAPA_DO_STATUS[st] || "manutencao";
}

// "R$ 12.345,67" | "R$ 370,00 + R$ 32,00" | "12345.67" | 12345.67 → número (parcelas com "+" são somadas); sem valor legível → null.
export function valorBRL(v) {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? v : null;
  let soma = 0, achou = false;
  String(v || "").split("+").forEach((parte) => {
    const s = parte.replace(/[^\d.,]/g, "");
    if (!s) return;
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    if (Number.isFinite(n) && n > 0) { soma += n; achou = true; }
  });
  return achou ? Math.round(soma * 100) / 100 : null;
}

const chaveRegistro = (e) => JSON.stringify([e?.status || "", e?.em || e?.data || "", e?.responsavel || "", e?.proposta?.numero || "", e?.proposta?.valor || "", String(e?.texto || "").replace(/\s+/g, " ").trim()]);

// Casos do follow-up: itens cujo registro mais recente é o MESMO (mesma OS / proposta) formam um caso só.
// `dataAnterior` (data do teste anterior) define o que é novidade desta semana.
export function casosDoFunil(pend, hoje = new Date(), dataAnterior = null) {
  const casos = [], porChave = new Map();
  const corte = dataAnterior ? new Date(String(dataAnterior).slice(0, 10) + "T23:59:59").getTime() : null;
  (pend || []).forEach((p) => {
    const etapa = etapaDaPendencia(p);
    if (etapa === "sem") return;
    const e = registroRecente(p.trat) || { status: p.trat.statusAtual };
    const k = chaveRegistro(e);
    let c = porChave.get(k);
    if (!c) {
      const quando = e.em || e.data || "";
      c = { etapa, registro: e, status: e.status || p.trat.statusAtual || "aguardando", itens: [], anteriores: Math.max(0, (p.trat.entries || []).length - 1),
        diasRegistro: diasEntre(quando, hoje), novidade: corte != null && tempo(e) > corte, valor: valorBRL(e.proposta?.valor) };
      porChave.set(k, c); casos.push(c);
    }
    c.itens.push(p);
    c.anteriores = Math.max(c.anteriores, (p.trat.entries || []).length - 1);
  });
  casos.forEach((c) => { c.diasAberto = c.itens.reduce((m, p) => Math.max(m, p.dias ?? 0), 0); });
  const ordem = { aprovacao: 0, execucao: 1, manutencao: 2 };
  casos.sort((a, b) => ordem[a.etapa] - ordem[b.etapa] || b.diasAberto - a.diasAberto);
  casos.forEach((c, i) => { c.ref = `C${i + 1}`; });
  const contagem = Object.fromEntries(ETAPAS.map((e) => [e.id, 0]));
  (pend || []).forEach((p) => { contagem[etapaDaPendencia(p)]++; });
  // Total aguardando aprovação: cada proposta (número + valor) conta uma vez.
  const vistos = new Set(); let total = 0, semValor = 0;
  casos.filter((c) => c.etapa === "aprovacao").forEach((c) => {
    const num = c.registro.proposta?.numero ? `${c.registro.proposta.numero}|${c.registro.proposta.valor || ""}` : c.ref;
    if (vistos.has(num)) return;
    vistos.add(num);
    if (c.valor != null) total += c.valor; else semValor++;
  });
  return { casos, contagem, totalAprovacao: total, propostasSemValor: semValor, propostas: vistos.size };
}
