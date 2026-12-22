// Laudo Técnico Semanal (Relatório Semanal de Operacionalidade) — padrão Moked.
// Substitui o layout antigo (serifado, com cor do cliente) mantendo TODO o conteúdo: saúde, visão geral dos
// ativos (rosca), onde estão as falhas, disponibilidade por sistema, pendências com tratativas, energia,
// CTMK, dados da execução do teste. Métricas pela fonte única (relatorios/metricas.js), igual ao consolidado.
import { faixaDoTesteSemanal } from "../fimDeSemana/relatorio";
import { blocoVisitasTecnicas } from "./laudoVisitas";
import { documentoMoked, escHTML, dataBR, num1, horaBR } from "./padraoMoked";
import { itensDoEstado, resumo, porCategoria, falhasPorSistema, diasEntre, DIAS_FOLLOWUP_VENCIDO } from "./metricas";
import { gravacaoDoTeste, textoGravacao, MINIMO_DIAS } from "../gravacaoSemanal";
import { canonicalFollowupKey } from "../followups";
import { indiceReincidencia } from "./reincidencia";
import { linhaPlantoes } from "../testeDoisPlantoes/regras";
import { compararSemanas, casosDoFunil, etapaDaPendencia, ETAPAS } from "./laudoEvolucao";

const COR = { ok: "#374151", wa: "#D97706", da: "#B91C1C" };
const faixa = (pct) => (pct >= 95 ? "ok" : pct >= 85 ? "wa" : "da");
const FU_ROTULO = { aguardando: "Aguardando retorno", proposta: "Proposta enviada", aprovado: "Aprovado pela administração", execucao: "Em execução", executado: "Serviço executado", reprovado: "Proposta reprovada", resolvido: "Resolvido" };
const FU_CLASSE = { aguardando: "wa", proposta: "in", aprovado: "in", execucao: "wa", executado: "in", reprovado: "da", resolvido: "ok" };
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

// "S1 Outubro": semana do mês contada a partir do primeiro domingo (mesma regra do app).
export function rotuloSemana(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T12:00:00");
  if (Number.isNaN(d.getTime())) return "";
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  while (first.getDay() !== 0) first.setDate(first.getDate() + 1);
  const diff = d.getDate() - first.getDate();
  const semana = diff < 0 ? 1 : Math.min(Math.floor(diff / 7) + 1, 5);
  return `S${semana} ${MESES[d.getMonth()]}`;
}

export function numeroLaudo(project, meta, tipo = "RS") {
  if (meta?.docNum) return meta.docNum;
  const d = meta?.date ? String(meta.date).replace(/-/g, "") : "0000";
  return `MK-${project.id}-${tipo}-${d.slice(-4)}`;
}

// Pendências (itens em falha) com aging e tratativas ativas do follow-up.
export function pendenciasDoLaudo(project, itens, followupsInfo, hoje = new Date()) {
  const fu = followupsInfo || {};
  return itens.filter((x) => x.status !== "ok").map((x) => {
    const itemFu = x.unico ? "—" : x.item;
    const reg = fu[canonicalFollowupKey(project.id, x.cat, itemFu)] || fu[canonicalFollowupKey(project.id, x.cat, x.item)];
    let trat = null;
    if (reg && !reg.resolvido) {
      const entries = Array.isArray(reg.entries) ? reg.entries : Array.isArray(reg.registros) ? reg.registros : [];
      if (entries.length || reg.statusAtual) trat = { statusAtual: reg.statusAtual || "aguardando", entries, comQuem: reg.comQuem || "" };
    }
    return { ...x, dias: diasEntre(x.since, hoje), trat };
  }).sort((a, b) => (b.dias ?? -1) - (a.dias ?? -1));
}

const tempoEntrada = (e) => { const t = new Date(e?.em || e?.data || "").getTime(); return Number.isNaN(t) ? 0 : t; };
// Mais recentes primeiro (ordem estável quando não há data).
export const entradasRecentes = (entries) => (entries || []).map((e, i) => [e, i]).sort((a, b) => tempoEntrada(b[0]) - tempoEntrada(a[0]) || a[1] - b[1]).map((x) => x[0]);
// Identidade de uma tratativa: mesmo conteúdo registrado (status, data, responsável, proposta, texto, link) = mesma tratativa.
export function chaveTratativa(trat) {
  if (!trat || !Array.isArray(trat.entries) || !trat.entries.length) return "";
  return JSON.stringify([trat.statusAtual || "", trat.comQuem || "", trat.entries.map((e) => [e.status || "", e.em || e.data || "", e.responsavel || "", e.proposta?.numero || "", e.proposta?.valor || "", e.previsao || "", String(e.texto || "").replace(/\s+/g, " ").trim(), e.link || ""])]);
}
// Identidade de UM registro de follow-up (a mesma OS/orçamento aparece em vários itens).
export const chaveEntrada = (e) => JSON.stringify([e?.status || "", e?.em || e?.data || "", e?.responsavel || "", e?.proposta?.numero || "", e?.proposta?.valor || "", e?.previsao || "", String(e?.texto || "").replace(/\s+/g, " ").trim(), e?.link || ""]);
// Junta pendências iguais (mesmo sistema, diagnóstico, início, status e tratativa) numa linha só; mantém a ordem por tempo em aberto.
export function agruparPendencias(pend) {
  const grupos = [], porChave = new Map();
  pend.forEach((p) => {
    const chave = chaveTratativa(p.trat);
    const id = p.unico ? null : JSON.stringify([p.cat, String(p.note || "").replace(/\s+/g, " ").trim().toLowerCase(), p.since || "", p.status, chave]);
    const g = id && porChave.get(id);
    if (g) { g.itens.push(p); return; }
    const novo = { itens: [p], chave };
    grupos.push(novo);
    if (id) porChave.set(id, novo);
  });
  return grupos;
}

// "06 - CANCELAS AS (ALTA SEGURANÇA)" → "CANCELAS AS (ALTA SEGURANÇA)": o número do cadastro não vai para o documento.
export const nomeSistema = (lbl) => String(lbl || "").replace(/^\s*\d+[A-Za-z]?\s*[-–.]\s*/, "").trim();

// `single` (06/11/2026): o Relatório Situacional do Modo Single usa este MESMO documento (padrão Moked), com título,
// numeração (MK-<cód>-RS) e textos próprios da vistoria, mais um bloco extra (falhas por criticidade) antes das pendências.
export function montarLaudoSemanal(project, state, meta, { fimDeSemana = null, visitasInfo = undefined, ctmkInfo = null, energiaInfo = null, followupsInfo = null, linkFollowup = null, hoje = new Date(), single = null, anterior = null, historico = null } = {}) {
  const itens = itensDoEstado(project, state);
  const r = resumo(itens);
  const saude = Math.round(r.saude * 10) / 10;
  const fx = faixa(saude);
  // ── Semana anterior × esta semana (06/12/2026): ▲ verde = melhorou · ▼ vermelho = piorou.
  const cmp = !single && anterior && anterior.state ? compararSemanas(project, state, anterior.state) : null;
  const pp = (x) => num1(Math.abs(x));
  const tend = (d) => (d == null ? '<span class="mk-nao">—</span>' : d > 0 ? `<span class="ls-up">▲ +${pp(d)}</span>` : d < 0 ? `<span class="ls-dn">▼ −${pp(d)}</span>` : '<span class="mk-mu">= igual</span>');
  const tendQtd = (d) => (d < 0 ? `<span class="ls-up">▲ ${-d} a menos</span>` : d > 0 ? `<span class="ls-dn">▼ ${d} a mais</span>` : '<span class="mk-mu">= igual</span>');
  // "CFTV: CF-41, CF-43 · CANCELAS: Acesso 03" — itens agrupados pelo sistema, sem repetir o nome do sistema.
  const porSistema = (lista) => {
    const m = new Map();
    lista.forEach((x) => { const s = nomeSistema(x.cat); if (!m.has(s)) m.set(s, []); if (!x.unico) m.get(s).push(x.item); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR")).map(([s, its]) => `<b>${escHTML(s)}</b>${its.length ? `: ${its.map(escHTML).join(", ")}` : ""}`).join(" · ");
  };
  let evolucao = "";
  if (cmp) {
    const semAnt = rotuloSemana(anterior.meta?.date), a = cmp.antes, n = cmp.atual;
    const cel = (rot, de, para, t) => `<div class="ls-evc"><div class="mk-lb">${rot}</div><div class="ls-evv"><span>${de}</span><i>→</i><b>${para}</b></div><div class="mk-sm">${t}</div></div>`;
    const mud = (cls, titulo, lista, vazio) => `<div class="ls-mu ${cls}"><div class="ls-muh">${titulo} · ${lista.length}</div><div class="mk-sm">${lista.length ? porSistema(lista) : `<span class="mk-mu">${vazio}</span>`}</div></div>`;
    const extras = [
      cmp.agravaram.length ? `<span class="ls-dn">▼ ${cmp.agravaram.length} de parcial para inoperante</span> (${porSistema(cmp.agravaram)})` : "",
      cmp.atenuaram.length ? `<span class="ls-up">▲ ${cmp.atenuaram.length} de inoperante para parcial</span> (${porSistema(cmp.atenuaram)})` : "",
      `${cmp.iguais} ${cmp.iguais === 1 ? "falha segue" : "falhas seguem"} como na semana anterior`,
    ].filter(Boolean).join(" · ");
    evolucao = `<section class="mk-bloco"><div class="mk-h2">Semana anterior × esta semana <span class="mk-mu">· ${escHTML(semAnt)} (${dataBR(anterior.meta?.date)}) → ${escHTML(rotuloSemana(meta?.date))} (${dataBR(meta?.date)})</span></div>
      <div class="ls-ev">${cel("Saúde geral", `${num1(a.saude)}%`, `${num1(n.saude)}%`, cmp.delta ? `${tend(cmp.delta)} ponto${Math.abs(cmp.delta) === 1 ? "" : "s"}` : tend(0))}${cel("Inoperantes", a.inop, n.inop, tendQtd(n.inop - a.inop))}${cel("Parciais", a.parcial, n.parcial, tendQtd(n.parcial - a.parcial))}</div>
      <div class="ls-mud">${mud("ls-mu-up", "▲ Voltaram a operar", cmp.voltaram, "Nenhum item voltou a operar nesta semana.")}${mud("ls-mu-dn", "▼ Novas falhas", cmp.novas, "Nenhuma falha nova nesta semana.")}</div>
      <div class="mk-nota"><b class="ls-up">▲</b> melhorou · <b class="ls-dn">▼</b> piorou, sempre em relação ao teste anterior. ${extras}. Item que volta a operar no teste sai do follow-up automaticamente.</div></section>`;
  }
  // ── Reincidência (06/12/2026): o equipamento que sai, volta e sai de novo. ▼ = vezes que caiu · ▲ = vezes que voltou.
  let reincidencia = "";
  const reinc = !single && historico ? indiceReincidencia(project, historico, { ateData: meta?.date }) : null;
  if (reinc && reinc.suficiente) {
    const dm = (d) => `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}`;
    const periodo = `últimos ${reinc.testes} testes · ${dm(reinc.datas[0])} a ${dm(reinc.datas[reinc.datas.length - 1])}`;
    const quad = (st, d) => `<i class="ls-q ls-q-${st === "inop" ? "da" : st === "partial" ? "wa" : st === "ok" ? "ok" : "nd"}" title="${dm(d)}"></i>`;
    reincidencia = reinc.itens.length ? `<section class="mk-bloco"><div class="mk-h2">Reincidência <span class="mk-mu">· o que mais sai e volta · ${periodo}</span></div>
      <table class="mk-tb ls-re"><colgroup><col style="width:5%"><col style="width:37%"><col style="width:24%"><col style="width:10%"><col style="width:10%"><col style="width:14%"></colgroup>
      <thead><tr><th>#</th><th>Equipamento</th><th>Teste a teste</th><th class="mk-num">▼ Caiu</th><th class="mk-num">▲ Voltou</th><th>Hoje</th></tr></thead><tbody>${reinc.itens.map((x, i) => `<tr><td class="mk-mu">${i + 1}º</td>
        <td><b>${escHTML(x.unico ? nomeSistema(x.cat) : x.item)}</b>${x.unico ? "" : ` <span class="mk-mu">· ${escHTML(nomeSistema(x.cat))}</span>`}</td>
        <td><span class="ls-qs">${x.seq.map((st, j) => quad(st, reinc.datas[j])).join("")}</span></td>
        <td class="mk-num"><b class="ls-dn">▼ ${x.quedas}</b></td><td class="mk-num"><b class="ls-up">▲ ${x.voltas}</b></td>
        <td>${x.hoje === "ok" ? '<span class="mk-b mk-b-ok">Operando</span>' : x.hoje === "partial" ? '<span class="mk-b mk-b-wa">Parcial</span>' : '<span class="mk-b mk-b-da">Inoperante</span>'}</td></tr>`).join("")}</tbody></table>
      <div class="mk-nota"><b class="ls-dn">▼</b> vezes que o equipamento entrou em falha · <b class="ls-up">▲</b> vezes que voltou a operar · cada quadrado é um teste semanal, do mais antigo ao mais recente: <i class="ls-q ls-q-da"></i> inoperante <i class="ls-q ls-q-wa"></i> parcial <i class="ls-q ls-q-ok"></i> operando.${reinc.total > reinc.itens.length ? ` Mais ${reinc.total - reinc.itens.length} equipamento${reinc.total - reinc.itens.length === 1 ? "" : "s"} com duas quedas ou mais no período.` : ""} Conserto que não se mantém pede causa raiz, não um novo reparo.</div></section>`
      : `<div class="mk-nota" style="margin-bottom:10px"><b>Reincidência:</b> nenhum equipamento saiu e voltou mais de uma vez nos ${periodo}.</div>`;
  }

  // Marcio, 26/10/2026: sistemas em ORDEM ALFABÉTICA pelo nome (sem o número do cadastro) e renumerados 1..N
  // no documento, para a numeração sempre começar em 1 e acompanhar a lista. As falhas continuam destacadas na linha.
  const cats = porCategoria(itens).map((c) => ({ ...c, _f: c.inop + c.parcial, nome: nomeSistema(c.cat) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }))
    .map((c, i) => ({ ...c, rotulo: `${String(i + 1).padStart(2, "0")} - ${c.nome}` }));
  const rotuloCat = new Map(cats.map((c) => [c.cat, c.rotulo]));
  const fs = falhasPorSistema(itens);
  const pend = pendenciasDoLaudo(project, itens, followupsInfo, hoje);
  const maiorAging = pend.reduce((m, p) => Math.max(m, p.dias ?? 0), 0);
  const maior = pend.find((p) => p.dias != null);
  const semTrat = pend.filter((p) => !p.trat).length;
  const numero = numeroLaudo(project, meta, single ? "RS" : "RS");
  const semana = single ? `Vistoria ${single.tipo === "semanal" ? "semanal" : "situacional"}${single.revisao ? ` · revisão ${single.revisao}` : ""}` : rotuloSemana(meta?.date);
  const titulo = single ? "Relatório Situacional" : "Relatório Semanal de Operacionalidade";
  const sub = single
    ? `<b>${escHTML(project.id)} — ${escHTML(project.name || "")}</b> · vistoria de ${dataBR(meta?.date)}${meta?.lider ? ` · ${escHTML(meta.lider)}` : ""}${single.codigo && single.codigo !== project.id ? ` · código ${escHTML(single.codigo)}` : ""} · Sistemas eletrônicos de segurança patrimonial · Modo Single`
    : `<b>${escHTML(project.id)} — ${escHTML(project.name || "")}</b> · ${escHTML(semana)} · teste de ${dataBR(meta?.date)} · Sistemas eletrônicos de segurança patrimonial`;

  // ── Hero: saúde + rosca dos ativos (aprovado em 04/10/2026)
  const C = 2 * Math.PI * 56, seg = (q) => (r.total ? (q / r.total) * C : 0), pctTxt = (q) => (r.total ? num1((q / r.total) * 100) : "0,0");
  const rosca = `<svg viewBox="0 0 160 160" width="118" height="118" role="img" aria-label="${r.total} ativos: ${r.ok} operacionais, ${r.parcial} parciais, ${r.inop} inoperantes">
    <g transform="rotate(-90 80 80)" fill="none" stroke-width="18"><circle cx="80" cy="80" r="56" stroke="#E5E7EB"/>
    <circle cx="80" cy="80" r="56" stroke="#9CA3AF" stroke-dasharray="${seg(r.ok).toFixed(1)} ${C.toFixed(1)}"/>
    <circle cx="80" cy="80" r="56" stroke="#D97706" stroke-dasharray="${seg(r.parcial).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-seg(r.ok)).toFixed(1)}"/>
    <circle cx="80" cy="80" r="56" stroke="#B91C1C" stroke-dasharray="${seg(r.inop).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-(seg(r.ok) + seg(r.parcial))).toFixed(1)}"/></g>
    <text x="80" y="78" text-anchor="middle" font-size="26" font-weight="700" fill="#111827" font-family="Calibri,Carlito,Arial,sans-serif">${r.total}</text><text x="80" y="97" text-anchor="middle" font-size="11" fill="#6B7280" font-family="Calibri,Carlito,Arial,sans-serif">ativos</text></svg>`;
  const legenda = `<div class="ls-leg"><div><i style="background:#9CA3AF"></i>Operacional <b>${r.ok}</b> <span>(${pctTxt(r.ok)}%)</span></div><div><i style="background:#D97706"></i>Parcial <b>${r.parcial}</b> <span>(${pctTxt(r.parcial)}%)</span></div><div><i style="background:#B91C1C"></i>Inoperante <b>${r.inop}</b> <span>(${pctTxt(r.inop)}%)</span></div></div>`;
  const hero = `<section class="mk-hero"><div><div class="mk-lb">${single ? "Disponibilidade geral na vistoria" : `Saúde geral na semana (${escHTML(semana)})`}</div><div class="mk-big ${fx === "da" ? "mk-da" : fx === "wa" ? "mk-wa" : ""}">${num1(saude)}%</div>
    <div class="mk-mu mk-sm">${r.total} ativos testados · ${r.inop} inoperante${r.inop === 1 ? "" : "s"} · ${r.parcial} parcia${r.parcial === 1 ? "l" : "is"}</div>
    ${ctmkInfo ? `<div class="mk-sm" style="margin-top:6px">CTMK: ${ctmkInfo.status === "offline" ? `<span class="mk-b mk-b-da">OFF${ctmkInfo.days != null ? ` · ${ctmkInfo.days} d` : ""}</span>` : '<span class="mk-b mk-b-ok">ON</span>'}</div>` : ""}</div>
    <div><div class="mk-lb">Visão geral dos ativos</div><div class="ls-vg">${rosca}${legenda}</div></div></section>`;

  const kpis = `<section class="mk-kpis">
    <div class="mk-k"><div class="mk-kv">${r.total}</div><div class="mk-kl">ativos testados</div><div class="mk-mu mk-sm">${cats.length} sistemas</div></div>
    <div class="mk-k"><div class="mk-kv ${pend.length ? "mk-da" : ""}">${pend.length}</div><div class="mk-kl">pendências</div><div class="mk-mu mk-sm">${r.inop} inoperantes · ${r.parcial} parciais</div></div>
    <div class="mk-k"><div class="mk-kv ${maiorAging > 0 ? "mk-da" : ""}">${maiorAging ? maiorAging + " d" : "—"}</div><div class="mk-kl">maior tempo em aberto</div><div class="mk-mu mk-sm">${maior ? escHTML(maior.unico ? maior.cat : maior.item) : "sem pendências"}</div></div>
    <div class="mk-k"><div class="mk-kv ${pend.length && semTrat ? "mk-wa" : ""}">${pend.length ? `${pend.length - semTrat} de ${pend.length}` : "—"}</div><div class="mk-kl">com tratativa registrada</div><div class="mk-mu mk-sm">${pend.length ? `${semTrat} sem tratativa` : ""}</div></div></section>
  <div class="mk-nota" style="margin:-4px 0 10px">${single ? "Levantamento feito em vistoria presencial pelo consultor Moked, item a item, com as quantidades informadas pelo cliente; não substitui laudo técnico de fabricante." : "Cada dispositivo é testado individualmente e registrado em tempo real pelo líder no Moked CheckTest."} Status: 0% = inoperante · 1–99% = parcial · 100% = operacional. Saúde = (operacionais + 0,5 × parciais) ÷ ativos testados; cada câmera do CFTV conta como um ativo.</div>`;

  // ── Disponibilidade por sistema (tabela com barra) + onde estão as falhas
  const mx = Math.max(1, ...fs.map((f) => f.inop + f.parcial));
  const linhasCat = cats.map((c) => {
    const s = Math.round(c.saude * 10) / 10, f = faixa(s);
    const falhas = fs.find((x) => x.cat === c.cat);
    return `<tr><td><b>${escHTML(c.rotulo)}</b></td><td class="mk-num">${c.ok}/${c.total}</td>
      <td>${falhas ? `<div class="ls-fb"><span class="ls-ft">${falhas.inop ? `<span style="background:#B91C1C;width:${((falhas.inop / mx) * 100).toFixed(1)}%"></span>` : ""}${falhas.parcial ? `<span style="background:#D97706;width:${((falhas.parcial / mx) * 100).toFixed(1)}%"></span>` : ""}</span><span class="mk-sm">${falhas.inop ? `<b class="mk-da">${falhas.inop}</b> inop.` : ""}${falhas.inop && falhas.parcial ? " · " : ""}${falhas.parcial ? `<b class="mk-wa">${falhas.parcial}</b> parc.` : ""}</span></div>` : '<span class="mk-nao">—</span>'}</td>
      <td><div style="display:flex;align-items:center;gap:6px"><span style="flex:1;height:7px;background:#EEF0F3;border-radius:4px;overflow:hidden"><span style="display:block;height:100%;width:${s}%;background:${COR[f]}"></span></span><span class="mk-b mk-b-${f}">${num1(s)}%</span></div></td>${cmp ? `<td class="mk-num">${tend(cmp.porCat.get(c.catId))}</td>` : ""}</tr>`;
  }).join("");
  const disponibilidade = cats.length
    ? `<section><div class="mk-h2">Disponibilidade por sistema <span class="mk-mu">· ${cats.length} sistemas · ${fs.length ? `falhas em ${fs.length}` : "nenhuma falha"}</span></div>
      <table class="mk-tb">${cmp ? '<colgroup><col style="width:31%"><col style="width:11%"><col style="width:23%"><col style="width:23%"><col style="width:12%"></colgroup>' : '<colgroup><col style="width:34%"><col style="width:12%"><col style="width:26%"><col style="width:28%"></colgroup>'}
      <thead><tr><th>Sistema</th><th class="mk-num">Operac./total</th><th>Onde estão as falhas</th><th>Saúde</th>${cmp ? '<th class="mk-num">vs. sem. anterior</th>' : ""}</tr></thead><tbody>${linhasCat}</tbody></table></section>`
    : `<div class="mk-vazio"><div class="mk-big">0</div><div class="mk-kl">sistemas cadastrados</div></div>`;
  // Tempo de gravação (06/11/2026): faixa informada pela equipe no teste semanal, em quantidade do projeto.
  const grav = gravacaoDoTeste(project, state);
  const blocoGravacao = grav ? `<section><div class="mk-h2">Tempo de gravação CFTV <span class="mk-mu">· mínimo ${MINIMO_DIAS} dias · ${grav.total} câmeras</span></div>
      <div class="mk-nota" style="border-left:4px solid ${grav.cor};padding-left:10px">${grav.pct === null ? "Não informado neste teste." : grav.pct === 0 ? `<b>Todas as câmeras</b> com ${MINIMO_DIAS} dias ou mais de gravação.` : `<b>Até ${grav.pct}% das câmeras (até ≈ ${grav.cameras} de ${grav.total})</b> com menos de ${MINIMO_DIAS} dias de gravação.`}${grav.obs ? ` Observação da equipe: ${escHTML(grav.obs)}` : ""}</div></section>` : "";

  // ── Follow-up das pendências (06/12/2026, Marcio): em vez da tabela de tratativas repetidas, um FUNIL.
  // Cada caso (a mesma OS / proposta) aparece UMA vez, na etapa em que está; quem aprova proposta é a administração.
  // A relação item a item continua no documento, mais abaixo, organizada por sistema e em linhas curtas.
  const pill = (st) => (st === "partial" ? '<span class="mk-b mk-b-wa">Parcial</span>' : '<span class="mk-b mk-b-da">Inoperante</span>');
  const funil = casosDoFunil(pend, hoje, cmp ? anterior.meta?.date : null);
  const refDoItem = new Map();
  funil.casos.forEach((c) => c.itens.forEach((p) => refDoItem.set(p.key, c)));
  const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const pontos = (n) => `<span class="ls-pts">${"●".repeat(n)}<i>${"●".repeat(4 - n)}</i></span>`;
  const dataCurta = (q) => { const d = q ? new Date(q) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("pt-BR") : ""; };
  const faixaFunil = ETAPAS.map((e, i) => {
    const q = funil.contagem[e.id];
    const extra = e.id === "aprovacao" && q ? `<div class="ls-fev">${funil.totalAprovacao ? brl(funil.totalAprovacao) : ""}${funil.totalAprovacao && funil.propostasSemValor ? " + " : ""}${funil.propostasSemValor ? `${funil.propostasSemValor} sem valor informado` : ""}</div>` : "";
    return `${i ? '<div class="ls-fa">➜</div>' : ""}<div class="ls-fe${e.id === "aprovacao" && q ? " ls-fe-at" : ""}${q ? "" : " ls-fe-0"}"><div class="ls-feq">${q}</div><div class="ls-fer">${e.rotulo}</div><div class="ls-fes">${e.sub}</div>${extra}</div>`;
  }).join("");
  const casoHTML = (c) => {
    const e = c.registro, prop = e.proposta && e.proposta.numero;
    const titulo = prop ? `Proposta nº ${escHTML(e.proposta.numero)}` : escHTML(FU_ROTULO[c.status] || "Aguardando retorno");
    const marca = c.status === "reprovado" ? ' <span class="mk-b mk-b-da">Proposta reprovada</span>' : c.status === "executado" ? ' <span class="mk-b mk-b-wa">Serviço executado · falha persiste no teste</span>' : "";
    const novidade = c.novidade ? '<span class="mk-b mk-b-in">Novidade desta semana</span>' : c.diasRegistro != null ? `<span class="${c.diasRegistro > DIAS_FOLLOWUP_VENCIDO ? "mk-inv" : "mk-mu"}">sem novidade há ${c.diasRegistro} d</span>` : "";
    return `<tr><td><b>${c.ref} · ${titulo}</b>${prop && e.proposta.valor ? ` · <b>${escHTML(e.proposta.valor)}</b>` : ""}${marca}<div class="mk-mu mk-sm">${[e.responsavel, e.previsao ? `previsão ${e.previsao}` : ""].filter(Boolean).map(escHTML).join(" · ")}</div>${e.texto ? `<div class="mk-sm ls-ctx">${escHTML(e.texto)}</div>` : ""}${e.link ? `<div class="mk-sm" style="word-break:break-all">↳ <a href="${escHTML(e.link)}" style="color:#1D4ED8">${escHTML(e.link)}</a></div>` : ""}${c.anteriores ? `<div class="mk-mu mk-sm">+ ${c.anteriores} registro${c.anteriores === 1 ? "" : "s"} anterior${c.anteriores === 1 ? "" : "es"} no histórico do app</div>` : ""}</td>
      <td><b>${c.itens.length} ${c.itens.length === 1 ? "item" : "itens"}</b><div class="mk-sm">${porSistema(c.itens)}</div></td>
      <td class="mk-num"><b class="${c.diasAberto > 180 ? "mk-da" : c.diasAberto >= 30 ? "mk-wa" : ""}">${c.itens.length > 1 ? "até " : ""}${c.diasAberto} d</b></td>
      <td class="mk-sm">${dataCurta(e.em || e.data)}<div>${novidade}</div></td></tr>`;
  };
  const blocoEtapa = (id) => {
    const et = ETAPAS.find((x) => x.id === id), cs = funil.casos.filter((c) => c.etapa === id);
    if (!cs.length) return "";
    return `<div class="ls-eh${id === "aprovacao" ? " ls-eh-at" : ""}">${pontos(et.n)}<b>${et.rotulo}</b> — ${et.sub} <span class="mk-mu">· ${funil.contagem[id]} ${funil.contagem[id] === 1 ? "item" : "itens"} em ${cs.length} ${cs.length === 1 ? "caso" : "casos"}</span></div>
      <table class="mk-tb ls-cs"><colgroup><col style="width:46%"><col style="width:28%"><col style="width:10%"><col style="width:16%"></colgroup>
      <thead><tr><th>Caso</th><th>Itens cobertos</th><th class="mk-num">Em aberto</th><th>Última atualização</th></tr></thead><tbody>${cs.map(casoHTML).join("")}</tbody></table>`;
  };
  const semTratativa = pend.filter((p) => !p.trat);
  const blocoSem = semTratativa.length ? `<div class="ls-eh">${pontos(1)}<b>Falha apontada</b> — sem tratativa registrada <span class="mk-mu">· ${semTratativa.length} ${semTratativa.length === 1 ? "item" : "itens"}</span></div><div class="ls-st mk-sm">${porSistema(semTratativa)}</div>` : "";
  // Relação item a item, por sistema (linhas curtas; itens iguais numa linha só).
  const etapaCurta = { manutencao: "com a manutenção", aprovacao: "aguarda aprovação · administração", execucao: "aprovado · em execução" };
  const linhasItens = cats.filter((c) => c._f).map((c) => {
    const doSistema = pend.filter((p) => p.cat === c.cat);
    const linhas = agruparPendencias(doSistema).map((g) => {
      const p = g.itens[0], caso = refDoItem.get(p.key);
      const nome = p.unico ? "Sistema" : g.itens.map((x) => escHTML(x.item)).join(", ");
      const nova = cmp && g.itens.some((x) => cmp.chavesNovas.has(x.key)) ? ' <span class="ls-dn">▼ nova</span>' : "";
      return `<tr><td>${g.itens.length > 1 ? `<b>${g.itens.length} itens</b> · ` : ""}<b>${nome}</b>${nova}</td>
        <td class="mk-sm">${p.note && p.note !== "--" ? escHTML(p.note) : '<span class="mk-nao">Sem descrição registrada</span>'}</td>
        <td class="mk-num">${p.dias != null ? `<b class="${p.dias > 180 ? "mk-da" : p.dias >= 30 ? "mk-wa" : ""}">${p.dias} d</b>` : '<span class="mk-nao">—</span>'}${p.since ? `<div class="mk-mu ls-ds">desde ${dataBR(p.since)}</div>` : ""}</td>
        <td>${pill(p.status)}</td>
        <td class="mk-sm">${caso ? `<b>${caso.ref}</b> · ${etapaCurta[etapaDaPendencia(p)]}` : '<span class="mk-nao">Sem tratativa</span>'}</td></tr>`;
    }).join("");
    return `<tr class="ls-sh"><td colspan="5">${escHTML(c.nome)} <span>· ${doSistema.length} ${doSistema.length === 1 ? "item" : "itens"}${c.inop ? ` · ${c.inop} inop.` : ""}${c.parcial ? ` · ${c.parcial} parc.` : ""}</span></td></tr>${linhas}`;
  }).join("");

  // QR do link de follow-up da empresa de manutenção (só quando a gestão gera o PDF e há link ativo).
  const blocoLink = linkFollowup && linkFollowup.url ? `<div class="ls-qr">${linkFollowup.qr ? `<img src="${escHTML(linkFollowup.qr)}" alt="QR Code do follow-up" width="86" height="86">` : ""}<div><div class="mk-lb">Atualização de follow-up pela empresa de manutenção</div><div class="mk-sm">Escaneie o QR Code ou acesse o link, informe a situação de cada item (diagnóstico, proposta nº e valor, execução) e toque em <b>Concluir e enviar</b>.</div><div class="mk-sm" style="word-break:break-all"><a href="${escHTML(linkFollowup.url)}" style="color:#1D4ED8">${escHTML(linkFollowup.url)}</a></div></div></div>` : "";
  const temFollowup = funil.casos.length > 0;
  // Sem nenhum follow-up registrado (ex.: vistoria Single) não há funil: fica só a relação de pendências por sistema.
  const qtdItens = `${pend.length} ${pend.length === 1 ? "item" : "itens"}`;
  const tabelaItens = `<table class="mk-tb ls-it"><colgroup><col style="width:26%"><col style="width:30%"><col style="width:12%"><col style="width:11%"><col style="width:21%"></colgroup>
      <thead><tr><th>Item</th><th>Diagnóstico</th><th class="mk-num">Em aberto</th><th>Status</th><th>Follow-up</th></tr></thead><tbody>${linhasItens}</tbody></table>`;
  const pendencias = `<section><div class="mk-h2">${temFollowup ? "Follow-up das pendências" : "Pendências"} <span class="mk-mu">· ${qtdItens} em aberto${temFollowup ? ` · ${funil.casos.length} ${funil.casos.length === 1 ? "caso" : "casos"}` : ", por sistema"}</span></div>
    ${pend.length ? (temFollowup ? `<div class="ls-fn">${faixaFunil}</div>${blocoEtapa("aprovacao")}${blocoEtapa("execucao")}${blocoEtapa("manutencao")}${blocoSem}
      <div class="mk-nota">Cada caso (a mesma OS ou proposta) aparece uma única vez, na etapa em que está, com o registro mais recente. A aprovação de proposta é da administração do condomínio. Item que aparece operacional no teste sai do follow-up automaticamente. Caso há mais de ${DIAS_FOLLOWUP_VENCIDO} dias sem atualização fica marcado.</div>${blocoLink}
      <div class="mk-h2" style="margin-top:14px">Itens em aberto, por sistema <span class="mk-mu">· ${qtdItens} · a coluna Follow-up aponta o caso (C1, C2…)</span></div>${tabelaItens}`
      : `${tabelaItens}${blocoLink}`)
    : `<div class="mk-vazio"><div class="mk-big">0</div><div class="mk-kl">pendências</div><div class="mk-mu mk-sm">Todos os dispositivos operacionais nesta verificação.</div></div>`}</section>`;


  // ── Energia (últimos 7 dias)
  let energia = "";
  if (energiaInfo && energiaInfo.quedas > 0) {
    const eh = Math.floor(energiaInfo.tempoTotalMs / 3600000), em = Math.floor((energiaInfo.tempoTotalMs % 3600000) / 60000);
    energia = `<section class="mk-dest"><div class="mk-h2">Ocorrências de energia <span class="mk-mu">· últimos 7 dias</span></div><b>${energiaInfo.quedas}</b> queda${energiaInfo.quedas === 1 ? "" : "s"} de energia registrada${energiaInfo.quedas === 1 ? "" : "s"} · <b>${eh}h ${String(em).padStart(2, "0")}m</b> de indisponibilidade total no período.</section>`;
  }

  // ── Execução do teste (fecho: imprime junto da assinatura)
  const tps = meta?.tempoPreenchimentoSeg;
  const preench = !tps ? "—" : tps >= 3600 ? `${Math.floor(tps / 3600)}h${String(Math.floor((tps % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(tps / 60)} min${tps % 60 ? ` ${tps % 60} s` : ""}`;
  const abertura = meta?.formAberturaAuto ? `${horaBR(meta.formAberturaAuto)} (automática)` : "—";
  const campo = (l, v, cls = "") => `<div class="ls-i"><div class="mk-lb">${l}</div><div class="${cls}">${v}</div></div>`;
  const execucao = single ? `<section class="mk-bloco"><div class="mk-h2">Execução da vistoria</div><div class="ls-info">
    ${campo("Consultor Moked", escHTML(meta?.lider || "—"))}${campo("Data", dataBR(meta?.date))}${campo("Cliente", escHTML(project.name || "—"))}${campo("Itens levantados", String(cats.length))}
  </div>${single.observacoes ? `<div class="mk-nota" style="margin-top:8px"><b>Observações do consultor:</b> ${escHTML(single.observacoes)}</div>` : ""}</section>` : `<section class="mk-bloco"><div class="mk-h2">Execução do teste</div><div class="ls-info">
    ${campo("Líder VSPP", escHTML(meta?.leader || "—"))}${campo("CCO", escHTML(meta?.cco || "—"))}${campo("Operador Moked 24h", escHTML(meta?.moked || "—"))}${campo("Horário", `${escHTML(meta?.start || "—")} – ${escHTML(meta?.end || "—")}`)}
    ${campo("Contato Moked", meta?.mokedContact ? "Realizado" : "Não realizado", meta?.mokedContact ? "mk-sim" : "mk-da")}${campo("Horário do contato", escHTML(meta?.mokedTime || "—"))}${campo("Preenchimento", preench)}${campo("Abertura do formulário", abertura)}
  </div>${linhaPlantoes(meta) ? `<div class="mk-nota" style="margin-top:8px"><b>Teste em 2 plantões:</b> ${escHTML(linhaPlantoes(meta))}</div>` : ""}</section>`;

  const css = `<style>
.ls-vg{display:flex;gap:14px;align-items:center}.ls-leg{font-size:8.8pt;color:#374151;display:grid;gap:4px}.ls-leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}.ls-leg span{color:#6B7280}
.ls-fb{display:flex;align-items:center;gap:6px}.ls-ft{display:flex;gap:2px;flex:1;height:8px}.ls-ft span{display:block;height:8px;border-radius:2px}
.ls-qr{display:flex;gap:12px;align-items:center;border:1px solid #E5E7EB;border-radius:8px;padding:8px 10px;margin-top:8px;break-inside:avoid}.ls-qr img{flex:none}
.ls-info{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #E5E7EB;border-radius:8px;overflow:hidden}.ls-i{padding:7px 10px;border-right:1px solid #EEF0F3;border-bottom:1px solid #EEF0F3;font-size:9.4pt;font-weight:600}.ls-i:nth-child(4n){border-right:none}.ls-i:nth-last-child(-n+4){border-bottom:none}
.ls-up{color:#15803D;font-weight:700;white-space:nowrap}.ls-dn{color:#B91C1C;font-weight:700;white-space:nowrap}
.ls-ev{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}.ls-evc{border:1px solid #E5E7EB;border-radius:8px;padding:7px 10px}.ls-evv{font-size:13pt;display:flex;align-items:baseline;gap:6px;margin:1px 0}.ls-evv span{color:#6B7280}.ls-evv i{font-style:normal;color:#9CA3AF}.ls-evv b{font-size:15pt}
.ls-mud{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ls-mu{border-radius:0 6px 6px 0;padding:6px 10px;break-inside:avoid}.ls-mu-up{border-left:3px solid #15803D;background:#F0FDF4}.ls-mu-dn{border-left:3px solid #B91C1C;background:#FEF2F2}.ls-muh{font-weight:700;font-size:9.4pt;margin-bottom:2px}.ls-mu-up .ls-muh{color:#15803D}.ls-mu-dn .ls-muh{color:#B91C1C}
.ls-fn{display:flex;align-items:stretch;gap:4px;margin:4px 0 10px;break-inside:avoid}.ls-fe{flex:1;border:1px solid #E5E7EB;border-radius:8px;padding:7px 8px;text-align:center}.ls-fe-at{border:2px solid #111827;background:#F9FAFB}.ls-fe-0{opacity:.55}.ls-feq{font-size:17pt;font-weight:700;line-height:1.1}.ls-fer{font-size:9pt;font-weight:700}.ls-fes{font-size:7.8pt;color:#6B7280}.ls-fev{font-size:8.6pt;font-weight:700;margin-top:2px}.ls-fa{align-self:center;color:#9CA3AF;font-size:12pt}
.ls-eh{margin:10px 0 3px;font-size:9.4pt;break-after:avoid}.ls-eh-at{border-left:3px solid #111827;padding-left:7px}.ls-pts{letter-spacing:1px;margin-right:6px;color:#111827}.ls-pts i{font-style:normal;color:#D1D5DB}
.ls-cs td{vertical-align:top}.ls-cs tr{break-inside:avoid}.ls-ctx{color:#374151;margin-top:2px}.ls-st{border-left:2.5px solid #D1D5DB;padding:4px 10px;margin-bottom:4px}
.ls-it td{padding-top:3px;padding-bottom:3px;vertical-align:top}.ls-it tr{break-inside:avoid}.ls-sh td{background:#F3F4F6;font-weight:700;font-size:8.8pt;padding:3px 6px}.ls-sh span{font-weight:400;color:#6B7280}.ls-ds{font-size:7.6pt;white-space:nowrap}
.ls-qs{display:inline-flex;gap:3px;vertical-align:middle}.ls-q{display:inline-block;width:11px;height:11px;border-radius:2px;vertical-align:-1px}.ls-q-da{background:#B91C1C}.ls-q-wa{background:#D97706}.ls-q-ok{background:#D1D5DB}.ls-q-nd{border:1px dashed #D1D5DB;box-sizing:border-box}.ls-re td{padding-top:4px;padding-bottom:4px}
.ls-q,.ls-leg i,.ls-ft span,.ls-mu,.ls-fe-at,.ls-sh td{-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media screen and (max-width:640px){.ls-ev,.ls-mud{grid-template-columns:1fr}.ls-fn{flex-wrap:wrap}.ls-fa{display:none}.ls-fe{flex:1 1 40%}}
@media screen and (max-width:640px){.ls-info{grid-template-columns:1fr 1fr}.ls-i:nth-child(4n){border-right:1px solid #EEF0F3}.ls-i:nth-child(2n){border-right:none}}
</style>`;

  const extras = single?.extrasHTML || "";
  return documentoMoked({ project, titulo, subtitulo: sub, numero, hoje, corpo: css + hero + kpis + evolucao + reincidencia + disponibilidade + blocoGravacao + extras + pendencias + energia + (single || visitasInfo === undefined ? "" : blocoVisitasTecnicas(visitasInfo)) + (single ? "" : faixaDoTesteSemanal(fimDeSemana)), fecho: execucao, empresaLogo: !single,
    rodape: `${numero} · ${single ? "Relatório Situacional" : "Laudo Técnico Semanal"} · ${project.id} ${project.name || ""} · ${semana} · Moked Consulting Security · Moked CheckTest` });
}
