// Relatório padrão Moked do fim de semana (para quando precisar mandar como documento) e a faixa do teste semanal.
import { documentoMoked, escHTML as e } from "../relatorios/padraoMoked";
import { PLANTOES, ITENS, br, dataDoPlantao, somaDias, conclusao, totalRS } from "./regras";

const cel = (x, item) => { if (!x || (!x.concluidoEm && !x.naoPreenchido)) return '<td class="c" style="color:#94a3b8">…</td>'; if (x.naoPreenchido) return '<td class="c" style="color:#94a3b8">—</td>';
  const v = ((x.itens || {})[item] || {}).v; if (item === "supervisao") return v === "sim" ? '<td class="c" style="color:#2563eb;font-weight:700">Sim</td>' : '<td class="c" style="color:#64748b">Não</td>'; return v === "sim" ? '<td class="c"><span class="mk-b mk-b-da">Sim</span></td>' : '<td class="c" style="color:#16a34a">Não</td>'; };

export function montarRelatorioFds(project, resumo, { hoje = new Date() } = {}) {
  const P = resumo.plantoes, seg = somaDias(resumo.sexta, 3);
  const cab = PLANTOES.map((p) => { const x = P[p.key]; return `<th class="c">${p.curto}<div class="mk-mu">${br(dataDoPlantao(resumo.sexta, p))}</div><div class="mk-mu">${e(x && x.lider ? x.lider : "—")}</div></th>`; }).join("");
  const linhas = ITENS.map((i) => `<tr><td>${e(i.rotulo)}</td>${PLANTOES.map((p) => cel(P[p.key], i.key)).join("")}</tr>`).join("")
    + `<tr><td><b>RS enviadas</b></td>${PLANTOES.map((p) => `<td class="c"><b>${P[p.key] && P[p.key].concluidoEm ? Number(P[p.key].rs) || 0 : "…"}</b></td>`).join("")}</tr>`;
  const conc = conclusao(resumo).map((c) => `<tr><td><b>${c.p.rotulo}</b><div class="mk-mu">${br(dataDoPlantao(resumo.sexta, c.p))}${e(c.quem)}</div></td><td>${c.tipo === "ok" ? '<span class="mk-b mk-b-ok">sem alteração</span>' : c.tipo === "falta" ? `<span class="mk-b mk-b-wa">${e(c.txt)}</span>` : e(c.txt)}${(P[c.p.key] || {}).obs ? `<div class="mk-mu">${e(P[c.p.key].obs)}</div>` : ""}</td></tr>`).join("");
  const corpo = `<div class="mk-kpis"><div class="mk-k"><div class="mk-kv">${totalRS(resumo)}</div><div class="mk-kl">RS enviadas no fim de semana</div></div>
<div class="mk-k"><div class="mk-kv">${conclusao(resumo).filter((c) => c.tipo === "alt").length}</div><div class="mk-kl">plantões com ocorrência</div></div>
<div class="mk-k"><div class="mk-kv">${conclusao(resumo).filter((c) => c.tipo === "ok").length}</div><div class="mk-kl">plantões sem alteração</div></div></div>
<section><div class="mk-h2">Plantão a plantão</div><table class="mk-tb"><thead><tr><th>Item</th>${cab}</tr></thead><tbody>${linhas}</tbody></table></section>
<section><div class="mk-h2">Conclusão</div><table class="mk-tb"><tbody>${conc}</tbody></table></section>`;
  return documentoMoked({ project, titulo: "Resumo do Fim de Semana", numero: "FDS", subtitulo: `${br(resumo.sexta)} (sexta, noite) a ${br(seg)} (segunda, madrugada) · preenchido pelos líderes de cada plantão`, corpo, hoje });
}

// Faixa horizontal no rodapé do teste semanal: um bloco por plantão e a conclusão.
export function faixaDoTesteSemanal(resumo) {
  if (!resumo || !resumo.plantoes) return "";
  const cs = conclusao(resumo);
  const caixa = (c) => `<div style="flex:1;min-width:0;border:1px solid ${c.tipo === "alt" ? "#fca5a5" : c.tipo === "ok" ? "#bbf7d0" : "#e5e7eb"};background:${c.tipo === "alt" ? "#fef2f2" : c.tipo === "ok" ? "#f0fdf4" : "#f9fafb"};border-radius:6px;padding:5px 7px;font-size:9.5px;line-height:1.35">
<b>${c.p.curto} ${br(dataDoPlantao(resumo.sexta, c.p))}</b>${c.quem ? `<div style="color:#6b7280">${e(c.quem.replace(/^ · /, ""))}</div>` : ""}<div>${c.tipo === "ok" ? "sem alteração" : e(c.txt)}</div>${c.rs != null ? `<div style="color:#6b7280">RS ${c.rs}</div>` : ""}</div>`;
  const nota = resumo.erro ? "Não foi possível ler o Resumo do Fim de Semana ao gerar este relatório (sem conexão)."
    : resumo.vazio ? "Nenhum plantão preencheu o Resumo do Fim de Semana no aplicativo." : "";
  return `<section class="mk-sec" style="page-break-inside:avoid"><div class="mk-h2">Fim de semana <span class="mk-mu">· resumo dos líderes, ${br(resumo.sexta)} noite a ${br(somaDias(resumo.sexta, 3))} madrugada${nota ? "" : ` · ${totalRS(resumo)} RS`}</span></div>
${nota ? `<p class="mk-nota" style="margin:0 0 5px">${nota}</p>` : ""}<div style="display:flex;gap:5px">${cs.map(caixa).join("")}</div></section>`;
}
