// PDF da carteira — 100% EQUIPAMENTOS (Marcio, 10/12/2026). Para o cliente que não quer a apresentação: quer ler e
// entender o que tem. Um documento para todos os projetos do cliente: quantidade por sistema, saúde mês a mês desde o
// início das medições, o que piorou e melhorou (e em que mês), o que mais oscila, o que continua em aberto há mais
// tempo, o que foi superado, visitas técnicas (CCO) e tempo de gravação. Nada de equipe, presença ou risco aqui.
import { documentoMoked, escHTML } from "../relatorios/padraoMoked";
import { serieMensal, rotuloMes } from "./carteira";
import { fmtDur } from "../visitaTecnica";

const br = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");
const pct = (v) => (typeof v === "number" ? `${String(Math.round(v * 10) / 10).replace(".", ",")}%` : "—");
const pl = (n, s, p) => `${n} ${n === 1 ? s : p || `${s}s`}`;
const dias = (de, ate) => (de && ate ? Math.max(0, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400000)) : null);
const MAX_SISTEMAS = 7, MAX_ABERTOS = 30;

// Tempo de gravação de um projeto, a partir do cadastro da CCO (cftv_gravacao/{pid}).
export function resumoGravacao(doc) {
  const cams = Array.isArray(doc && doc.cameras) ? doc.cameras : [];
  const d = cams.map((c) => Number(c.diasGravacao)).filter((n, i) => cams[i].diasGravacao !== null && cams[i].diasGravacao !== undefined && cams[i].diasGravacao !== "" && Number.isFinite(n));
  const ult = cams.map((c) => String(c.ultimaChecagem || "").slice(0, 10)).filter(Boolean).sort().pop() || null;
  return { cameras: cams.length, checadas: d.length, menor: d.length ? Math.min(...d) : null, maior: d.length ? Math.max(...d) : null, abaixo30: d.filter((n) => n < 30).length, ultima: ult };
}

export function analisarCarteiraEquip(itens, hojeISO) {
  const projetos = (itens || []).map((it) => {
    const e = (it.rg && it.rg.equip) || {}, serie = serieMensal(it.rg);
    const melhor = serie.reduce((m, s) => (!m || s.pct > m.pct ? s : m), null), pior = serie.reduce((m, s) => (!m || s.pct < m.pct ? s : m), null);
    return { pid: it.pid, nome: it.nome, e, serie, melhor, pior, atual: e.hoje ? e.hoje.pct : null, total: e.totalItens ?? (e.inventario ? e.inventario.itens : null),
      delta: serie.length > 1 ? Math.round((serie[serie.length - 1].pct - serie[0].pct) * 10) / 10 : null,
      abertos: e.abertos || [], manut: (it.rg && it.rg.cco && it.rg.cco.manutencao) || null, grav: it.gravacao === undefined ? undefined : resumoGravacao(it.gravacao) };
  });
  const meses = [...new Set(projetos.flatMap((p) => p.serie.map((s) => s.mes)))].sort();
  // Sistemas (colunas): os de maior quantidade na carteira; o resto soma em "Outros".
  const somaSis = new Map();
  projetos.forEach((p) => ((p.e.inventario && p.e.inventario.grupos) || []).forEach((g) => somaSis.set(g.nome, (somaSis.get(g.nome) || 0) + g.total)));
  const sistemas = [...somaSis.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_SISTEMAS).map(([n]) => n);
  const abertos = projetos.flatMap((p) => p.abertos.map((a) => ({ ...a, pid: p.pid, dias: dias(a.desde, hojeISO) }))).sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0));
  const comAtual = projetos.filter((p) => typeof p.atual === "number");
  return { projetos, meses, sistemas, abertos, itens: projetos.reduce((s, p) => s + (p.total || 0), 0), media: comAtual.length ? comAtual.reduce((s, p) => s + p.atual, 0) / comAtual.length : null };
}

export function montarPdfCarteira({ rotulo, itens, hoje = new Date(), pulados = [] }) {
  const hojeISO = hoje.toLocaleDateString("sv-SE");
  const a = analisarCarteiraEquip(itens, hojeISO), P = a.projetos, e = escHTML;
  const inicio = P.map((p) => p.e.inicio && p.e.inicio.data).filter(Boolean).sort()[0] || null;
  const th = (t, num) => `<th${num ? ' style="text-align:right"' : ""}>${e(t)}</th>`, n = (v) => `<td style="text-align:right">${v}</td>`;
  const proj = (p) => `<td><b>${e(p.pid)}</b><div class="mk-mu">${e(p.nome)}</div></td>`;

  const kpis = `<div class="mk-kpis">
<div class="mk-k"><div class="mk-kv">${P.length}</div><div class="mk-kl">projetos na carteira</div></div>
<div class="mk-k"><div class="mk-kv">${a.itens.toLocaleString("pt-BR")}</div><div class="mk-kl">equipamentos verificados toda semana</div></div>
<div class="mk-k"><div class="mk-kv">${pct(a.media)}</div><div class="mk-kl">operantes hoje (média dos projetos)</div></div>
<div class="mk-k"><div class="mk-kv${a.abertos.length ? " mk-da" : ""}">${a.abertos.length}</div><div class="mk-kl">itens em aberto hoje</div></div></div>`;

  const qtd = `<section><div class="mk-h2">1. Quantidade de equipamentos por sistema <span class="mk-mu">· o que entra no teste semanal de cada projeto</span></div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${a.sistemas.map((s) => th(s, 1)).join("")}${th("Outros", 1)}${th("Total", 1)}${th("Em aberto", 1)}</tr></thead><tbody>
${P.map((p) => { const g = new Map(((p.e.inventario && p.e.inventario.grupos) || []).map((x) => [x.nome, x.total])); const tot = [...g.values()].reduce((s, v) => s + v, 0); const vis = a.sistemas.reduce((s, k) => s + (g.get(k) || 0), 0);
    return `<tr>${proj(p)}${a.sistemas.map((k) => n(g.get(k) || "—")).join("")}${n(tot - vis || "—")}${n(`<b>${tot || "—"}</b>`)}${n(p.abertos.length ? `<span class="mk-b mk-b-da">${p.abertos.length}</span>` : "0")}</tr>`; }).join("")}
</tbody></table></section>`;

  const cel = (p, m) => { const s = p.serie.find((x) => x.mes === m); if (!s) return n("—"); const cls = p.serie.length > 1 && p.melhor !== p.pior ? (s === p.melhor ? "mk-b mk-b-ok" : s === p.pior ? "mk-b mk-b-da" : "") : ""; return n(cls ? `<span class="${cls}">${pct(s.pct)}</span>` : pct(s.pct)); };
  const evol = `<section><div class="mk-h2">2. Teste semanal mês a mês <span class="mk-mu">· % de equipamentos operantes, média dos testes do mês${inicio ? ` · desde ${br(inicio)}` : ""}</span></div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${a.meses.map((m) => th(rotuloMes(m), 1)).join("")}${th("Variação", 1)}</tr></thead><tbody>
${P.map((p) => `<tr>${proj(p)}${a.meses.map((m) => cel(p, m)).join("")}${n(p.delta == null ? "—" : `<b style="color:${p.delta > 0 ? "#166534" : p.delta < 0 ? "#B91C1C" : "#374151"}">${p.delta > 0 ? "▲" : p.delta < 0 ? "▼" : "="} ${String(Math.abs(p.delta)).replace(".", ",")} pts</b>`)}</tr>`).join("")}
</tbody></table><p class="mk-nota"><span class="mk-b mk-b-ok">melhor mês</span> <span class="mk-b mk-b-da">pior mês</span> de cada projeto. Variação = último mês menos o primeiro. Mês sem teste fica "—".</p></section>`;

  const mudou = `<section><div class="mk-h2">3. O que piorou e o que melhorou, e quando</div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${th("Maior queda")}${th("Maior recuperação")}</tr></thead><tbody>
${P.map((p) => { const q = p.e.queda, al = p.e.alta; const it = (l) => (l && l.length ? `<div class="mk-mu">${e(l.slice(0, 4).join("; "))}${l.length > 4 ? ` e mais ${l.length - 4}` : ""}</div>` : "");
    return `<tr>${proj(p)}<td>${q ? `<b style="color:#B91C1C">▼ ${Math.abs(q.delta)} pts</b> em ${br(q.data)} (${q.de}% → ${q.para}%)${it(q.itens)}` : "Sem queda entre testes"}</td><td>${al ? `<b style="color:#166534">▲ ${al.delta} pts</b> em ${br(al.data)} (${al.de}% → ${al.para}%)${it(al.itens)}` : "Sem recuperação registrada"}</td></tr>`; }).join("")}
</tbody></table><p class="mk-nota">Maior variação entre dois testes seguidos. Abaixo de cada uma, os itens que entraram em falha (queda) ou voltaram a operar (recuperação).</p></section>`;

  const sist = `<section><div class="mk-h2">4. Sistemas que mais apresentam problema</div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${th("1º")}${th("2º")}${th("3º")}</tr></thead><tbody>
${P.map((p) => { const c = (p.e.categorias || []).filter((x) => x.falhas > 0).slice(0, 3); const cx = (x) => (x ? `<b>${e(x.cat)}</b><div class="mk-mu">${pl(x.itens, "item", "itens")} com falha no período · ${x.abertos ? `${x.abertos} em aberto` : "nenhum em aberto"}</div>` : "—");
    return `<tr>${proj(p)}<td>${c.length ? cx(c[0]) : "Nenhuma falha registrada"}</td><td>${cx(c[1])}</td><td>${cx(c[2])}</td></tr>`; }).join("")}
</tbody></table></section>`;

  const osc = P.flatMap((p) => (p.e.intermitentes || []).slice(0, 5).map((r) => ({ ...r, pid: p.pid }))).sort((x, y) => y.episodios - x.episodios);
  const oscila = `<section><div class="mk-h2">5. Itens que mais oscilam <span class="mk-mu">· saem, voltam e saem de novo (3 vezes ou mais)</span></div>
${osc.length ? `<table class="mk-tb"><thead><tr>${th("Projeto")}${th("Item")}${th("Voltou a falhar", 1)}${th("Testes em falha", 1)}${th("Hoje")}</tr></thead><tbody>
${osc.slice(0, 25).map((r) => `<tr><td><b>${e(r.pid)}</b></td><td>${e(r.nome)}</td>${n(`${r.episodios}×`)}${n(r.vezes)}<td>${r.aberto ? '<span class="mk-b mk-b-da">em falha</span>' : '<span class="mk-b mk-b-ok">operando</span>'}</td></tr>`).join("")}
</tbody></table>${osc.length > 25 ? `<p class="mk-nota">Mostrados os 25 que mais oscilam, de ${osc.length}.</p>` : ""}` : '<p class="mk-nota">Nenhum item da carteira voltou a falhar 3 vezes ou mais no período.</p>'}</section>`;

  const aberto = `<section><div class="mk-h2">6. Continua em aberto <span class="mk-mu">· do mais antigo para o mais recente</span></div>
${a.abertos.length ? `<table class="mk-tb"><thead><tr>${th("Projeto")}${th("Item")}${th("Em falha desde")}${th("Dias", 1)}${th("Testes seguidos", 1)}</tr></thead><tbody>
${a.abertos.slice(0, MAX_ABERTOS).map((r) => `<tr><td><b>${e(r.pid)}</b></td><td>${e(r.nome)}${r.nota ? `<div class="mk-mu">${e(r.nota)}</div>` : ""}</td><td>${br(r.desde)}</td>${n(r.dias ?? "—")}${n(r.seguidos)}</tr>`).join("")}
</tbody></table>${a.abertos.length > MAX_ABERTOS ? `<p class="mk-nota">Mostrados os ${MAX_ABERTOS} mais antigos, de ${a.abertos.length} em aberto.</p>` : ""}<p class="mk-nota">"Em falha desde" é a data do primeiro teste da sequência atual de falha. O maior tempo em aberto é a primeira linha.</p>` : '<p class="mk-nota">Nenhum item em aberto no último teste de cada projeto.</p>'}</section>`;

  const superado = `<section><div class="mk-h2">7. O que foi superado <span class="mk-mu">· falhou no período e hoje está operando</span></div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${th("Entradas em falha", 1)}${th("Recuperações", 1)}${th("Principais itens recuperados")}</tr></thead><tbody>
${P.map((p) => { const mv = p.e.movimento, rec = (p.e.piores || []).filter((r) => !r.aberto).slice(0, 4);
    return `<tr>${proj(p)}${n(mv ? mv.totalEntradas : "—")}${n(mv ? mv.totalSaidas : "—")}<td>${rec.length ? rec.map((r) => `${e(r.nome)} <span class="mk-mu">(${pl(r.vezes, "teste")} em falha, último em ${br(r.ultima)})</span>`).join("<br>") : "—"}</td></tr>`; }).join("")}
</tbody></table><p class="mk-nota">Entradas = vezes em que um item passou a falhar de um teste para o outro; recuperações = vezes em que voltou a operar.</p></section>`;

  const visitas = `<section><div class="mk-h2">8. Visitas técnicas de manutenção <span class="mk-mu">· registradas pela CCO</span></div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${th("Visitas", 1)}${th("Concluídas", 1)}${th("Pendentes", 1)}${th("Tempo no local", 1)}${th("Sistemas atendidos")}${th("Empresas")}</tr></thead><tbody>
${P.map((p) => { const m = p.manut; const l = (x) => ((x || []).length ? x.map((y) => `${e(y.nome ?? y.k ?? y[0] ?? "")}${y.n != null ? ` (${y.n})` : ""}`).join(", ") : "—");
    return m && m.usa ? `<tr>${proj(p)}${n(m.n)}${n(m.concluidas)}${n(m.pendentes ? `<span class="mk-b mk-b-wa">${m.pendentes}</span>` : "0")}${n(m.tempo && m.tempo.comTempo ? `${fmtDur(m.tempo.totalMin)}<div class="mk-mu">média ${fmtDur(m.tempo.mediaMin)}</div>` : "—")}<td>${l(m.sistemas)}</td><td>${l(m.empresas)}</td></tr>` : `<tr>${proj(p)}<td colspan="6" class="mk-mu">Sem visita técnica registrada no aplicativo.</td></tr>`; }).join("")}
</tbody></table></section>`;

  const grav = `<section><div class="mk-h2">9. Tempo de gravação das câmeras <span class="mk-mu">· última checagem da CCO · mínimo esperado 30 dias</span></div>
<table class="mk-tb"><thead><tr>${th("Projeto")}${th("Câmeras", 1)}${th("Checadas", 1)}${th("Menor", 1)}${th("Maior", 1)}${th("Abaixo de 30 dias", 1)}${th("Última checagem")}</tr></thead><tbody>
${P.map((p) => { const g = p.grav; return g && g.cameras ? `<tr>${proj(p)}${n(g.cameras)}${n(g.checadas)}${n(g.menor != null ? `${g.menor} d` : "—")}${n(g.maior != null ? `${g.maior} d` : "—")}${n(g.abaixo30 ? `<span class="mk-b mk-b-da">${g.abaixo30}</span>` : "0")}<td>${br(g.ultima)}</td></tr>`
    : `<tr>${proj(p)}<td colspan="6" class="mk-mu">${g === undefined ? "Não foi possível ler o tempo de gravação deste projeto." : "A CCO ainda não registrou o tempo de gravação."}</td></tr>`; }).join("")}
</tbody></table></section>`;

  const corpo = `${kpis}${qtd}${evol}${mudou}${sist}${oscila}${aberto}${superado}${visitas}${grav}${pulados.length ? `<p class="mk-nota">Projetos sem dados suficientes, fora deste relatório: ${e(pulados.join(", "))}.</p>` : ""}`;
  return documentoMoked({ project: { id: `Carteira ${rotulo}`, name: "" }, titulo: "Relatório de Equipamentos — Carteira", numero: "RG-EQ",
    subtitulo: `Carteira ${e(rotulo)} · ${P.length} projetos · período ${inicio ? br(inicio) : "—"} a ${br(hojeISO)} · fonte: teste semanal, CCO (manutenção e tempo de gravação)`, corpo, hoje, empresaLogo: false });
}
