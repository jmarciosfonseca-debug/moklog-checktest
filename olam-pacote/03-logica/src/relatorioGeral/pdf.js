// Relatório Geral — PDF irmão da apresentação (padrão Moked de relatório). Mesmos números, mesma ordem de temas,
// com as tabelas que não cabem na tela. O índice do topo leva a cada seção.
import { linhasMovimentoHTML, fraseDoSalto, LEGENDA_MOVIMENTO } from "../relatorios/movimento";
import { documentoMoked, escHTML as e, barrasMoked } from "../relatorios/padraoMoked";
import { br } from "./analisar";
import { nomeFaixa, ROTULOS_PLANO } from "./sisMais";

const pl = (q, s, p = s + "s") => `${q} ${q === 1 ? s : p}`;
const cls = (v, bom = 86, meio = 61) => (typeof v !== "number" ? "" : v >= bom ? "mk-ok" : v >= meio ? "mk-wa" : "mk-da");
const k = (valor, rotulo, classe = "") => `<div class="mk-k"><div class="mk-kv ${classe}">${e(valor)}</div><div class="mk-kl">${e(rotulo)}</div></div>`;
const tabela = (cab, linhas, vazio = "Sem registro no período.") => (linhas.length ? `<table class="mk-tb"><thead><tr>${cab.map((c) => `<th>${e(c)}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="mk-nota">${e(vazio)}</p>`);
const frases = (l) => `<div class="mk-dest"><ul>${l.map((f) => `<li>${e(f)}</li>`).join("")}</ul></div>`;
const secao = (id, n, titulo, corpo) => `<section id="${id}"><h2 class="mk-h2">${n}. ${e(titulo)}</h2>${corpo}</section>`;
const selo = (v) => `<span class="mk-b ${v >= 86 ? "mk-b-ok" : v >= 61 ? "mk-b-wa" : "mk-b-da"}">${e(nomeFaixa(v))}</span>`;
const NIVEL = ["Sem dado", "Baixo", "Moderado", "Elevado", "Crítico"];

export function montarPdfGeral({ rg, calc, project, local = "", hoje = new Date() }) {
  const { equip, equipe, presenca, cco, ocorr, risco } = rg;
  const meta = calc.plan[calc.plan.length - 1];
  const S = [];
  S.push(["resumo", "Resumo", `<div class="mk-kpis">${k(calc.geral + "%", "SIS⁺ geral hoje", cls(calc.geral))}${k(equip.hoje ? equip.hoje.pct + "%" : "—", "equipamentos operantes", cls(equip.hoje?.pct, 90, 70))}${k(equipe.temDado ? equipe.ativos : "—", "colaboradores ativos")}${k(risco.temDado ? risco.hoje.label : "—", "nível de risco")}</div>
${frases([equip.frases[0], equipe.frases[0], presenca.frases[0], cco.frases[0], risco.frases[0]].filter(Boolean))}
<p class="mk-nota">Base: ${rg.registros.toLocaleString("pt-BR")} registros de ${rg.fontesAtivas} rotinas do Moked CheckTest. Período: ${br(rg.inicioISO)} a ${br(rg.hojeISO)}, para todos os temas. O teste semanal entra com todos os testes guardados no aplicativo.</p>`]);

  const inv = equip.inventario || { grupos: [] };
  S.push(["coleta", "O que a Moked coleta neste projeto", (inv.grupos.length ? `<div class="mk-card" style="margin-bottom:8px"><div class="mk-lb">Sob verificação toda semana · ${inv.itens} itens em ${inv.sistemas} sistemas</div>${barrasMoked(inv.grupos.slice(0, 8).map((g) => [g.nome.slice(0, 18), g.total]))}</div>` : "") + tabela(["Rotina", "Ritmo", "Registros no período"], rg.coleta.map((c) => [e(c.nome), e(c.ritmo), `<b>${c.n}</b>`]))]);

  S.push(["equip", "Equipamentos — evolução do teste semanal", `${frases(equip.frases)}
<div class="mk-duas"><div class="mk-card"><div class="mk-lb">Últimos testes</div>${tabela(["Data", "Operantes", "Inop.", "Parciais"], equip.serie.slice(-12).reverse().map((s) => [br(s.data), `<b class="${cls(s.pct, 90, 70)}">${s.pct}%</b>`, s.inop, s.parcial]), "Sem teste registrado.")}</div>
<div class="mk-card"><div class="mk-lb">Sistemas que mais concentram falhas</div>${equip.categorias?.length ? barrasMoked(equip.categorias.map((c) => [c.cat.slice(0, 18), c.falhas])) : '<p class="mk-nota">Nenhuma falha no período.</p>'}</div></div>
${equip.movimento?.suficiente ? `<h2 class="mk-h2">Movimento semana a semana <span class="mk-mu">· o que entrou em falha e o que voltou a operar · ${equip.movimento.testes} testes, de ${br(equip.movimento.de)} a ${br(equip.movimento.ate)}</span></h2>
<p class="mk-nota" style="margin:0 0 6px">No período todo, <b style="color:#B91C1C">▼ ${equip.movimento.totalEntradas}</b> ${equip.movimento.totalEntradas === 1 ? "item entrou" : "itens entraram"} em falha e <b style="color:#15803D">▲ ${equip.movimento.totalSaidas}</b> ${equip.movimento.totalSaidas === 1 ? "voltou" : "voltaram"} a operar.${equip.movimento.salto ? ` ${fraseDoSalto(equip.movimento, { esc: e })}` : ""}</p>
<table class="mk-tb rg-mv"><colgroup><col style="width:13%"><col style="width:11%"><col style="width:35%"><col style="width:31%"><col style="width:10%"></colgroup><thead><tr><th>Teste</th><th>Saúde</th><th>▼ Entrou em falha</th><th>▲ Voltou a operar</th><th>Em falha no teste</th></tr></thead><tbody>${linhasMovimentoHTML(equip.movimento, { esc: e, cls: { num: "mk-num", mu: "mk-mu" } })}</tbody></table>
<p class="mk-nota">Como ler: ${LEGENDA_MOVIMENTO} A linha em destaque é o salto de falhas do período.</p>
<style>.mv-up{color:#15803D;font-weight:700;white-space:nowrap}.mv-dn{color:#B91C1C;font-weight:700;white-space:nowrap}.mv-it{font-size:8.2pt;color:#374151}.rg-mv td{vertical-align:top;padding-top:4px;padding-bottom:4px}.rg-mv tr{break-inside:avoid}.rg-mv .mk-num div{font-size:8.2pt}.mv-salto td{background:#FEF2F2;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>` : ""}
<h2 class="mk-h2">Itens que mais apresentaram defeito <span class="mk-mu">· em ${equip.testes || 0} testes</span></h2>
${tabela(["Item", "Testes com falha", "Episódios", "Primeira falha", "Situação hoje"], (equip.piores || []).map((r) => [e(r.nome), `<b>${r.vezes}</b>`, r.episodios, br(r.primeira), r.aberto ? `<span class="mk-b mk-b-da">${r.status === "partial" ? "Parcial" : "Inoperante"}</span> desde ${br(r.desde)}` : '<span class="mk-b mk-b-ok">Recuperado</span>']), "Nenhum item inoperante ou parcial nos testes guardados.")}
${equip.reincidencia?.suficiente && equip.reincidencia.itens.length ? `<h2 class="mk-h2">Reincidência <span class="mk-mu">· o que mais sai e volta · últimos ${equip.reincidencia.testes} testes</span></h2>
${tabela(["#", "Equipamento", "▼ Caiu", "▲ Voltou", "Testes em falha", "Hoje"], equip.reincidencia.itens.map((x, i) => [`${i + 1}º`, e(x.unico ? x.cat : `${x.item} · ${String(x.cat).replace(/^\s*\d+[A-Za-z]?\s*[-–.]\s*/, "")}`), `<b style="color:#B91C1C">▼ ${x.quedas}</b>`, `<b style="color:#15803D">▲ ${x.voltas}</b>`, `${x.semanasFalha} de ${equip.reincidencia.testes}`, x.hoje === "ok" ? '<span class="mk-b mk-b-ok">Operando</span>' : x.hoje === "partial" ? '<span class="mk-b mk-b-wa">Parcial</span>' : '<span class="mk-b mk-b-da">Inoperante</span>']), "")}
<p class="mk-nota">▼ vezes que o equipamento entrou em falha · ▲ vezes que voltou a operar. Conserto que não se mantém pede causa raiz, não um novo reparo.</p>` : ""}`]);

  S.push(["sis", "Segurança em camadas — SIS⁺", `<p class="mk-nota">SIS⁺ = Σ (peso × atendimento) ÷ Σ pesos. Faixas: bom a partir de 86% · atenção de 61% a 85% · crítico até 60%.</p>
${tabela(["Camada", "Índice", "Faixa", "O que compõe"], calc.layers.map((l) => [`<b>${e(l.name)}</b>`, `<b class="${cls(l.v)}">${l.v}%</b>`, selo(l.v), e(l.rows.map((r) => r.req).join(" · "))]))}
<h2 class="mk-h2">Memória de cálculo</h2>
${tabela(["Camada", "Indicador", "Peso", "Hoje", "Evidência"], calc.layers.flatMap((l) => l.rows.map((r) => [e(l.name), e(r.req), String(r.w).replace(".", ","), `<b class="${cls(Math.round(r.s * 100))}">${Math.round(r.s * 100)}%</b>`, `<span class="mk-mu">${e(r.ev)}</span>`])))}
${calc.semDado?.length ? `<p class="mk-nota">Sem dado para: ${e(calc.semDado.join(", "))}. Esses indicadores não entram na conta.</p>` : ""}`]);

  S.push(["equipe", "Equipe", `${frases(equipe.frases)}
<div class="mk-duas"><div class="mk-card"><div class="mk-lb">Efetivo por função</div>${equipe.porCargo?.length ? barrasMoked(equipe.porCargo.slice(0, 8).map((c) => [c.cargo.slice(0, 18), c.n])) : '<p class="mk-nota">Sem equipe cadastrada.</p>'}</div>
<div class="mk-card"><div class="mk-lb">Postos por plantão</div><p><b>Dia:</b> ${e((equipe.postos?.D || []).join(", ") || "—")}</p><p><b>Noite:</b> ${e((equipe.postos?.N || []).join(", ") || "—")}</p>${equipe.maturidade ? `<p><b>Maturidade da equipe:</b> ${equipe.maturidade.indice} (${e(equipe.maturidade.classe)})</p>` : ""}</div></div>
${(equipe.times || []).length ? `<h2 class="mk-h2">Equipe atual</h2>${tabela(["Equipe", "Colaborador", "Função", "Admissão", "Tempo de empresa"], equipe.times.flatMap((t, i) => [t.lider ? { ...t.lider, lid: true } : null, ...t.membros].filter(Boolean).map((c) => [e(t.lider ? `${t.turno || "Equipe"} · equipe ${i + 1}` : t.titulo || t.turno || "Equipe"), c.lid ? `<b>${e(c.nome)}</b>` : e(c.nome), e(c.cargo), br(c.desde), c.meses == null ? "—" : c.meses < 12 ? `${c.meses} m` : `${Math.floor(c.meses / 12)} a ${c.meses % 12} m`])))}` : ""}
${equipe.ultimosTreinos?.length ? `<h2 class="mk-h2">Últimos treinamentos registrados</h2>${tabela(["Data", "Treinamento", "Colaborador"], equipe.ultimosTreinos.map((t) => [br(t.data), e(t.titulo), e(t.nome)]))}` : ""}
${equipe.proximas?.length ? `<h2 class="mk-h2">Férias nos próximos 30 dias</h2>${tabela(["Colaborador", "Saída", "Cobertura"], equipe.proximas.map((f) => [e(f.nome), br(f.inicio), e(f.cobertura || "não definida")]))}` : ""}`]);

  S.push(["presenca", "Presença no posto", `${frases(presenca.frases)}
<div class="mk-kpis">${k(presenca.temMapas ? presenca.envioPct + "%" : "—", "mapas enviados", cls(presenca.envioPct, 90, 70))}${k(presenca.faltas ?? "—", "faltas")}${k(presenca.ft ?? "—", "folgas trabalhadas")}${k(presenca.atrasos ?? "—", "atrasos")}</div>
<div class="mk-duas"><div class="mk-card"><div class="mk-lb">Quem mais faltou</div>${tabela(["Colaborador", "Faltas", "Última"], (presenca.quemFalta || []).map((r) => [e(r.nome), `<b>${r.n}</b>`, br(r.ultima)]), "Nenhuma falta registrada.")}</div>
<div class="mk-card"><div class="mk-lb">Quem mais fez FT</div>${tabela(["Colaborador", "FT", "Última"], (presenca.quemFT || []).map((r) => [e(r.nome), `<b>${r.n}</b>`, br(r.ultima)]), "Nenhuma FT registrada.")}</div></div>
${equip.cadencia ? `<p class="mk-nota">Teste semanal: ${equip.cadencia.feitas} de ${equip.cadencia.esperadas} semanas com teste desde ${br(equip.cadencia.desde)}.</p>` : ""}
${(presenca.porMes || []).length ? `<h2 class="mk-h2">Mês a mês</h2>${tabela(["Mês", "Faltas", "FT", "Atrasos"], presenca.porMes.map((m) => [e(m.rotulo), m.falta, m.ft, m.atraso]))}` : ""}`]);

  S.push(["cco", "CCO e supervisão", `${frases(cco.frases)}
<div class="mk-kpis">${k(cco.ronda.execucao != null ? cco.ronda.execucao + "%" : "—", "ronda virtual executada", cls(cco.ronda.execucao, 90, 70))}${k(cco.supervisao.n, "visitas de supervisão")}${k(cco.acessos.n, "acessos à CCO")}${k(cco.intervalos.n, "registros de intervalo")}</div>
<div class="mk-duas"><div class="mk-card"><div class="mk-lb">Acessos à CCO por empresa</div>${tabela(["Empresa", "Acessos"], (cco.acessos.empresas || []).map((r) => [e(r.nome), `<b>${r.n}</b>`]), "Sem acesso de terceiros registrado.")}</div>
<div class="mk-card"><div class="mk-lb">Supervisão e manutenção</div>${tabela(["Quem", "Registros"], [...(cco.supervisao.supervisores || []).map((r) => [`Supervisor ${e(r.nome)}`, `<b>${r.n}</b>`]), ...(cco.manutencao.sistemas || []).map((r) => [`Manutenção · ${e(r.nome)}`, `<b>${r.n}</b>`])], "Sem visita nem manutenção registrada.")}</div></div>`]);

  const peri = rg.perimetro || {};
  if (peri.temDado) S.push(["perimetro", "Perímetro e rondas", `${frases(peri.frases)}
<div class="mk-kpis">${k(peri.testes, "testes do perímetro")}${k(peri.cobertura != null ? peri.cobertura + "%" : "—", "dos dias com teste", cls(peri.cobertura, 90, 70))}${k(peri.ultimo ? `${peri.ultimo.ok}/${peri.ultimo.total}` : "—", "zonas em ordem no último teste", peri.ultimo ? (peri.ultimo.ruins ? "mk-wa" : "mk-ok") : "")}${k(peri.plantoes || peri.rondasVspp || 0, peri.plantoes ? "plantões de ronda diária" : "dias com ronda")}</div>
<div class="mk-duas"><div class="mk-card"><div class="mk-lb">Zona a zona, no período</div>${tabela(["Zona", "Testes", "Falhas", "% de falha", "Situação hoje"], (peri.zonas || []).filter((z) => z.noUltimo || z.falhas).map((z) => [`<b>${e(z.nome)}</b>`, z.testes, z.falhas, `${z.pctFalha ?? 0}%`, z.ruimHoje ? `<span class="mk-b mk-b-da">Com problema</span>${z.seguidos > 1 ? ` há ${z.seguidos} testes` : ""}${z.ultimaObs ? ` · ${e(z.ultimaObs.slice(0, 80))}` : ""}` : z.noUltimo ? '<span class="mk-b mk-b-ok">Em ordem</span>' : "fora do último teste"]), "Sem teste com as zonas no período.")}</div>
<div class="mk-card"><div class="mk-lb">Mês a mês</div>${tabela(["Mês", "Testes", "Com zona com problema", "Rondas adicionais"], (peri.porMes || []).map((m) => [e(`${m.mes.slice(5, 7)}/${m.mes.slice(0, 4)}`), `<b>${m.testes}</b>`, m.comProblema, m.rondas]), "Sem registro no período.")}</div></div>
<p class="mk-nota">Reúne o Teste Perimetral e o perímetro percorrido na Ronda Diária. Zona com qualquer estado diferente de "ok" conta como zona com problema.</p>`]);

  const enr = ocorr.energia || {};
  S.push(["ocorr", "Ocorrências e sistemas", frases(ocorr.frases) + ((enr.porMes || []).length && enr.n ? `<h2 class="mk-h2">Energia mês a mês</h2>${tabela(["Mês", "Quedas", "Tempo sem fornecimento"], enr.porMes.map((m) => [e(m.rotulo), `<b>${m.n}</b>`, m.n ? (m.min >= 60 ? `${Math.floor(m.min / 60)}h${String(m.min % 60).padStart(2, "0")}` : `${m.min} min`) : "—"]))}` : "")]);

  if (risco.temDado) S.push(["risco", "Análise de risco — trajetória e motivo", `${frases(risco.frases)}
<div class="mk-duas"><div class="mk-card"><div class="mk-lb">Mudanças de nível</div>${tabela(["Data", "De", "Para"], risco.mudancas.map((m) => [br(m.data), e(m.de), `<b>${e(m.para)}</b>`]), "Sem mudança de nível nos testes guardados.")}</div>
<div class="mk-card"><div class="mk-lb">O que pesa no nível hoje</div>${tabela(["Vetor", "Nível"], risco.vetores.map((v) => [e(v.label), e(NIVEL[v.nivel] || "—")]), "Sem vetor acima do nível baixo.")}</div></div>
<p class="mk-nota">A trajetória aplica o motor da Análise de Risco a cada teste semanal guardado. CTMK, iluminação, perímetro e ronda virtual entram só no nível de hoje.</p>`]);

  S.push(["plano", "O que já funciona, o que evoluir e o resultado esperado", `<div class="mk-duas"><div class="mk-card"><div class="mk-lb">O que já funciona</div><ul>${(rg.conquistas.length ? rg.conquistas : [{ titulo: "Rotina registrada", texto: "O projeto mantém registro no aplicativo." }]).map((c) => `<li><b>${e(c.titulo)}.</b> ${e(c.texto)}</li>`).join("")}</ul></div>
<div class="mk-card"><div class="mk-lb">Pontos de evolução</div>${rg.evolucoes.length ? `<ul>${rg.evolucoes.map((c) => `<li><b>${e(c.titulo)}.</b> ${e(c.texto)}</li>`).join("")}</ul>` : '<p class="mk-nota">Nenhum ponto aberto. O trabalho é manter.</p>'}</div></div>
${tabela(["Etapa", "SIS⁺ projetado"], ROTULOS_PLANO.map((r, i) => [e(r), `<b class="${cls(calc.plan[i])}">${calc.plan[i]}%</b>`]))}
<p class="mk-nota">Meta: ${meta}%. O índice não chega a 100%: sempre há equipamento em manutenção e a equipe se renova.</p>`]);

  const indice = `<div class="mk-card" style="margin-bottom:10px"><div class="mk-lb">Neste relatório</div><p style="margin:6px 0 0;line-height:1.7">${S.map(([id, t], i) => `<a href="#${id}" style="color:#B91C1C;font-weight:600;text-decoration:none">${i + 1}. ${e(t)}</a>`).join(" &nbsp;·&nbsp; ")}</p></div>`;
  const corpo = indice + S.map(([id, t, c], i) => secao(id, i + 1, t, c)).join("\n");
  const numero = `RG-${rg.pid}-${hoje.toLocaleDateString("sv-SE").replace(/-/g, "")}`;
  return documentoMoked({ project, titulo: "Relatório Geral do Projeto", subtitulo: `${e(rg.pid)} · ${e(rg.nome)}${local ? ` · ${e(local)}` : ""} · acompanha a apresentação do mesmo dia`, numero, corpo, hoje });
}
