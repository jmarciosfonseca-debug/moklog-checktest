// Relatório Geral do Projeto (Marcio, 04/12/2026) — motor PURO: recebe os documentos já lidos e devolve os números
// e as FRASES DE CAUSA de cada tema. Nada aqui lê banco, relógio global ou React.
// Regra das frases: só afirma o que os dados mostram (regra fixa, conferível); onde não há registro, diz "sem registro".
import { tempoDasVisitas } from "../visitaTecnica";
import { categoriasDoTeste, baseSIS, calcularSIS } from "../cliente/sis";
import { indiceReincidencia } from "../relatorios/reincidencia";
import { movimentoSemanal, itensPorSistema } from "../relatorios/movimento";
import { testeSemanal, equipeResumo, mapaResumo, sistemasResumo } from "../cliente/metricas";
import { consolidar, rankingDoConsolidado } from "../mapaDiario/consolidado";
import { postosDoProjeto } from "../mapaDiario/postos";
import { totalQuadro, quadroDoProjeto } from "../equipe/quadroPrevisto";
import { zonasRuinsProjeto } from "../v360Perimetral";
import { analisarEnergia } from "../relatorios/energiaRelatorio";
import { consolidarRondas } from "../relatorios/rondaVirtualRelatorio";
import { calcularMapaEquipe, primeiroRegistro } from "../equipe/maturidade";
import { ehLider } from "../equipe/EquipesMontadas";
import { pertenceA, semEquipeAlguma } from "../equipe/vinculos";

// Período do relatório (Marcio, 04/12/2026): desde o início da operação no aplicativo, maio de 2026, até hoje.
export const INICIO_PADRAO = "2026-05-01";
export const JANELA_DIAS = 90; // usado só quando a função é chamada sem período
export const diasDesde = (inicioISO, hojeISO) => Math.max(1, Math.round((Date.parse(hojeISO) - Date.parse(inicioISO)) / 86400000) + 1);

const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
// Data em ISO a partir de "aaaa-mm-dd…" ou "dd/mm/aaaa".
export const dia = (v) => { const s = String(v || ""); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
export const somarDias = (iso, q) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + q); return d.toISOString().slice(0, 10); };
export const br = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");
export const brCurta = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—");
const pl = (q, s, p = s + "s") => `${q} ${q === 1 ? s : p}`;
const pct = (n, d) => (d > 0 ? Math.round((n / d) * 100) : null);
const tentar = (fn, padrao = null) => { try { const r = fn(); return r === undefined ? padrao : r; } catch { return padrao; } };
const limpaCat = (c) => String(c || "").replace(/^\d+\s*-\s*/, "").trim();
const nomeItem = (x) => (x.item && x.item !== "—" ? `${limpaCat(x.cat)} · ${x.item}` : limpaCat(x.cat));
// Faixas da apresentação (kit Moked): bom ≥ 86 · atenção 61–85 · crítico ≤ 60.
export const faixaKit = (v) => (typeof v !== "number" ? "Sem dado" : v >= 86 ? "Bom" : v >= 61 ? "Atenção" : "Crítico");

// ── 1. Equipamentos: evolução do teste semanal e os itens que mais falham ─────────────────────────────────────────
export function analisarEquipamentos({ project, history, computeHealth, hojeISO = null }) {
  const h = lista(history).filter((r) => r.state);
  if (!h.length) return { temDado: false, testes: 0, serie: [], piores: [], cronicos: [], intermitentes: [], abertos: [], categorias: [], inventario: { itens: 0, cameras: 0, sistemas: 0, grupos: [] }, cadencia: null, inicio: null, hoje: null, delta: null, totalItens: null, frases: ["Sem teste semanal registrado neste projeto."] };
  const semanas = h.map((r) => {
    const cats = tentar(() => categoriasDoTeste(project, r.state), {});
    const ruins = Object.values(cats).flatMap((g) => g.itens);
    const saude = tentar(() => computeHealth(project, r.state), null);
    return { data: dia(r.meta?.date || r.meta?.data), pct: saude && typeof saude.pct === "number" ? saude.pct : null, total: saude?.total ?? null, inop: saude?.inop ?? ruins.filter((x) => x.status === "inop").length,
      parcial: saude?.partial ?? ruins.filter((x) => x.status === "partial").length, ruins, chaves: new Set(ruins.map((x) => `${x.cat}|${x.item}`)) };
  });
  const serie = semanas.filter((s) => typeof s.pct === "number").map((s) => ({ data: s.data, pct: s.pct, inop: s.inop, parcial: s.parcial, total: s.total }));
  const prim = serie[0], ult = serie[serie.length - 1];
  const melhor = serie.reduce((m, s) => (!m || s.pct > m.pct ? s : m), null), pior = serie.reduce((m, s) => (!m || s.pct < m.pct ? s : m), null);

  // Por item: em quantos testes esteve ruim, quantas vezes VOLTOU a falhar (episódios) e há quantos testes seguidos está ruim.
  const itens = new Map();
  semanas.forEach((s, i) => s.ruins.forEach((x) => {
    const k = `${x.cat}|${x.item}`;
    const r = itens.get(k) || { cat: x.cat, item: x.item, nome: nomeItem(x), vezes: 0, episodios: 0, primeira: s.data, ultima: s.data, status: x.status, nota: "" };
    r.vezes++; r.ultima = s.data; r.status = x.status; if (x.note) r.nota = x.note;
    if (i === 0 || !semanas[i - 1].chaves.has(k)) r.episodios++;
    itens.set(k, r);
  }));
  const fim = semanas.length - 1;
  for (const [k, r] of itens) { let seq = 0; for (let i = fim; i >= 0 && semanas[i].chaves.has(k); i--) seq++; r.seguidos = seq; r.aberto = seq > 0; r.desde = seq ? semanas[fim - seq + 1].data : null; }
  const todos = [...itens.values()];
  const piores = [...todos].sort((a, b) => b.vezes - a.vezes || b.seguidos - a.seguidos || a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 8);
  const cronicos = todos.filter((r) => r.aberto && r.seguidos >= 4).sort((a, b) => b.seguidos - a.seguidos);
  const intermitentes = todos.filter((r) => r.episodios >= 3).sort((a, b) => b.episodios - a.episodios);
  const catMap = new Map();
  todos.forEach((r) => { const c = limpaCat(r.cat); const o = catMap.get(c) || { cat: c, falhas: 0, itens: 0, abertos: 0 }; o.falhas += r.vezes; o.itens++; if (r.aberto) o.abertos++; catMap.set(c, o); });
  const categorias = [...catMap.values()].sort((a, b) => b.falhas - a.falhas).slice(0, 6);

  // Maior queda e maior alta entre testes seguidos — e o que entrou ou saiu da lista de falhas naquela semana.
  let queda = null, alta = null;
  for (let i = 1; i < semanas.length; i++) {
    const a = semanas[i - 1], b = semanas[i]; if (typeof a.pct !== "number" || typeof b.pct !== "number") continue;
    const d = b.pct - a.pct;
    const entrou = b.ruins.filter((x) => !a.chaves.has(`${x.cat}|${x.item}`)), saiu = a.ruins.filter((x) => !b.chaves.has(`${x.cat}|${x.item}`));
    if (d < 0 && (!queda || d < queda.delta)) queda = { delta: d, data: b.data, de: a.pct, para: b.pct, itens: entrou.map(nomeItem) };
    if (d > 0 && (!alta || d > alta.delta)) alta = { delta: d, data: b.data, de: a.pct, para: b.pct, itens: saiu.map(nomeItem) };
  }
  const resumoItens = (l) => { const c = {}; l.forEach((n) => { const k = n.split(" · ")[0]; c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n} de ${k}`).join(", "); };

  const frases = [];
  if (prim && ult) {
    const d = ult.pct - prim.pct;
    frases.push(serie.length === 1 ? `Há um teste semanal registrado, de ${br(ult.data)}: ${ult.pct}% dos equipamentos operantes.`
      : `Nos ${serie.length} testes semanais guardados, de ${br(prim.data)} a ${br(ult.data)}, o índice ${d > 0 ? `subiu de ${prim.pct}% para ${ult.pct}%` : d < 0 ? `caiu de ${prim.pct}% para ${ult.pct}%` : `ficou em ${ult.pct}%`}.`);
    if (serie.length > 2 && melhor && pior && melhor.pct !== pior.pct) frases.push(`O melhor resultado foi ${melhor.pct}% em ${br(melhor.data)} e o pior, ${pior.pct}% em ${br(pior.data)}.`);
  }
  if (queda && queda.delta <= -2) frases.push(`A maior queda foi de ${Math.abs(queda.delta)} pontos em ${br(queda.data)}${queda.itens.length ? `, quando ${pl(queda.itens.length, "item entrou", "itens entraram")} na lista de falhas (${resumoItens(queda.itens)})` : ""}.`);
  if (alta && alta.delta >= 2) frases.push(`A maior recuperação foi de ${alta.delta} pontos em ${br(alta.data)}${alta.itens.length ? `, com ${pl(alta.itens.length, "item recuperado", "itens recuperados")} (${resumoItens(alta.itens)})` : ""}.`);
  const campeao = piores[0];
  if (campeao) frases.push(`O item que mais apresentou defeito foi ${campeao.nome}: fora de operação em ${campeao.vezes} de ${semanas.length} testes${campeao.aberto ? `, e continua assim desde ${br(campeao.desde)}` : ", hoje recuperado"}.`);
  if (categorias[0] && categorias.length > 1) frases.push(`O sistema que mais concentra falhas é ${categorias[0].cat}, com ${pl(categorias[0].itens, "item diferente", "itens diferentes")} no período.`);
  if (!todos.length) frases.push("Nenhum item ficou inoperante ou parcial nos testes guardados.");

  const abertos = todos.filter((r) => r.aberto).sort((a, b) => b.seguidos - a.seguidos);
  // Cadência: uma semana "feita" é a que tem pelo menos um teste (semanas de 7 dias contadas a partir do 1º teste guardado).
  const datas = semanas.map((x) => x.data).filter(Boolean).sort(), fimCad = hojeISO || datas[datas.length - 1];
  let cadencia = null;
  if (datas.length && fimCad) {
    const nSem = Math.max(1, Math.floor((Date.parse(fimCad) - Date.parse(datas[0])) / (7 * 86400000)) + 1);
    const tira = Array.from({ length: nSem }, (_, i) => { const a = somarDias(datas[0], i * 7), b = somarDias(datas[0], i * 7 + 6); return { inicio: a, feito: datas.some((d) => d >= a && d <= b) }; });
    cadencia = { esperadas: nSem, feitas: tira.filter((x) => x.feito).length, tira: tira.slice(-30), desde: datas[0] };
  }
  // Inventário do último teste: o que está sob verificação toda semana.
  const NOME_GRUPO = { cftv: "CFTV", acesso: "Controle de acesso", perimetro: "Perímetro", panico: "Botões de pânico", incendio: "Alarme de incêndio", cco: "Central CCO", energia: "Energia", iluminacao: "Iluminação", comunicacao: "Comunicação", infra: "Demais equipamentos" };
  const ultCats = tentar(() => categoriasDoTeste(project, h[h.length - 1].state), {});
  const inventario = { itens: Object.values(ultCats).reduce((t, g) => t + g.total, 0), cameras: ultCats.cftv ? ultCats.cftv.total : 0,
    sistemas: (project?.categories || []).filter((c) => ["single", "items", "count"].includes(c.type)).length,
    grupos: Object.entries(ultCats).map(([k, g]) => ({ nome: NOME_GRUPO[k] || k, total: g.total })).filter((g) => g.total > 0).sort((a, b) => b.total - a.total) };
  // Reincidência (06/12/2026): o que sai, volta e sai de novo nos últimos testes — mesmo cálculo do laudo semanal.
  const reincidencia = tentar(() => indiceReincidencia(project, h.map((r) => ({ state: r.state, meta: { date: dia(r.meta?.date || r.meta?.data) } })), { max: 5 }), null);
  // Movimento semana a semana (06/12/2026): o que entrou em falha e o que voltou em cada teste, com o salto brusco destacado.
  const movimento = tentar(() => movimentoSemanal(project, h.map((r) => ({ state: r.state, meta: { date: dia(r.meta?.date || r.meta?.data) } }))), null);
  if (movimento && movimento.salto) frases.splice(Math.min(2, frases.length), 0, `O maior salto de falhas foi entre ${br(movimento.salto.anterior)} e ${br(movimento.salto.data)}: ${movimento.salto.entraram.length} itens entraram em falha de uma vez (${itensPorSistema(movimento.salto.entraram, { negrito: false, max: 6 })}).`);
  return { temDado: true, reincidencia, movimento, testes: semanas.length, serie, inicio: prim || null, hoje: ult || null, melhor, pior, queda, alta, piores, cronicos, intermitentes, categorias, abertos, frases, inventario, cadencia,
    totalItens: ult?.total ?? null, delta: prim && ult ? ult.pct - prim.pct : null };
}

// ── 2. Equipe: efetivo, rotatividade, capacitação, férias e o quadro de cada plantão ───────────────────────────────
export function analisarEquipe({ pid, equipeDoc, hojeISO, fotosEquipe = null }) {
  const eq = equipeDoc || {};
  const res = tentar(() => equipeResumo(eq, hojeISO, eq.treinamentosEsperados || []), null);
  const ativos = lista(eq.colaboradores).filter((c) => (c.status || "ativo") === "ativo");
  if (!ativos.length) return { temDado: false, ativos: 0, previsto: totalQuadro(pid) || null, porCargo: [], turnover: null, treinadosPct: null, emFerias: [], proximas: [], times: [], maiorTempo: 1, frases: ["Sem equipe cadastrada neste projeto."], postos: { D: [], N: [] }, resumo: res, maturidadeBruta: null };
  const previsto = totalQuadro(pid) || null;
  const porCargo = Object.entries(res?.porCargo || {}).sort((a, b) => b[1] - a[1]).map(([cargo, n]) => ({ cargo, n }));
  const mat = tentar(() => calcularMapaEquipe(eq, hojeISO), null);
  const postos = { D: tentar(() => postosDoProjeto(pid, "D", hojeISO).map((p) => p.rotulo), []), N: tentar(() => postosDoProjeto(pid, "N", hojeISO).map((p) => p.rotulo), []) };
  const ferias = lista(eq.ferias).filter((f) => f.colabId && f.dataInicio);
  const nomeDe = (id) => (ativos.find((c) => c.id === id) || {}).nome || "";
  const emFerias = ferias.filter((f) => f.dataInicio <= hojeISO && (!f.dataRetorno || hojeISO <= f.dataRetorno)).map((f) => ({ nome: nomeDe(f.colabId), retorno: f.dataRetorno || null }));
  const proximas = ferias.filter((f) => f.dataInicio > hojeISO && f.dataInicio <= somarDias(hojeISO, 30)).sort((a, b) => a.dataInicio.localeCompare(b.dataInicio)).map((f) => ({ nome: nomeDe(f.colabId), inicio: f.dataInicio, cobertura: f.cobertura || "" }));
  // Equipe atual por líder (mesma montagem do módulo Equipe): líder → membros, com o tempo de empresa de cada um.
  const fotos = fotosEquipe || {};
  const mesesDe = (c) => { const d = dia(c.dataContratacao); return d && d <= hojeISO ? Math.max(0, Math.round((Date.parse(hojeISO) - Date.parse(d)) / (86400000 * 30.4375))) : null; };
  const cartao = (c) => ({ id: c.id, nome: c.nome || "", cargo: c.cargo || "", turno: c.turno || "", desde: dia(c.dataContratacao), meses: mesesDe(c), foto: fotos[c.id] || "" });
  const ordemTurno = (x) => ({ Diurno: 0, Noturno: 1, Folguista: 2, Ferista: 3 }[x] ?? 4);
  const lideres = ativos.filter((c) => ehLider(c, ativos)).sort((a, b) => ordemTurno(a.turno) - ordemTurno(b.turno) || String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  const comVinculo = lideres.some((l) => ativos.some((c) => c.id !== l.id && pertenceA(c, l.id)));
  let times = [];
  if (lideres.length && comVinculo) {
    times = lideres.map((l) => ({ turno: l.turno || "", lider: cartao(l), membros: ativos.filter((c) => c.id !== l.id && pertenceA(c, l.id)).map(cartao) }));
    const soltos = ativos.filter((c) => !lideres.includes(c) && semEquipeAlguma(c)).map(cartao);
    if (soltos.length) times.push({ turno: "", lider: null, titulo: "Demais funções", membros: soltos });
  } else if (ativos.length) {
    // Sem montagem de equipe no app: agrupa por turno, com quem lidera na frente.
    const porTurno = new Map(); ativos.forEach((c) => { const k = c.turno || "Equipe"; porTurno.set(k, [...(porTurno.get(k) || []), c]); });
    times = [...porTurno.entries()].sort((a, b) => ordemTurno(a[0]) - ordemTurno(b[0])).map(([turno, l]) => { const lid = l.find((c) => ehLider(c, ativos)) || null; return { turno, lider: lid ? cartao(lid) : null, titulo: lid ? "" : turno, membros: l.filter((c) => c !== lid).map(cartao), semVinculo: true }; });
  }
  const maiorTempo = Math.max(1, ...ativos.map((c) => mesesDe(c) || 0));
  const t = res || {};
  const frases = [];
  frases.push(previsto ? `São ${pl(ativos.length, "colaborador ativo", "colaboradores ativos")} para um quadro previsto de ${previsto}${ativos.length < previsto ? `: ${pl(previsto - ativos.length, "posição em aberto", "posições em aberto")}` : ""}.` : `São ${pl(ativos.length, "colaborador ativo", "colaboradores ativos")}.`);
  if (typeof t.turnover === "number") frases.push(`A rotatividade em 12 meses é de ${String(t.turnover).replace(".", ",")}%: ${pl(t.saidas12m || 0, "saída")} e ${pl(t.entradas12m || 0, "entrada")}.${t.turnover <= 10 ? " A equipe é estável." : t.turnover >= 40 ? " A troca de pessoas é alta e pesa no conhecimento do local." : ""}`);
  else frases.push(`A rotatividade ainda não pôde ser aferida${t.turnoverMotivo ? ` (${t.turnoverMotivo})` : ""}.`);
  if (typeof t.tempoMedioMeses === "number") frases.push(`O tempo médio de casa é de ${t.tempoMedioMeses >= 24 ? `${Math.round(t.tempoMedioMeses / 12)} anos` : pl(t.tempoMedioMeses, "mês", "meses")}.`);
  if (typeof t.treinadosPct === "number") frases.push(`${t.treinadosPct}% da equipe está com treinamento aplicado ou reciclagem em dia${t.treinadosPct < 100 ? `; ${pl(ativos.length - Math.round((t.treinadosPct * ativos.length) / 100), "pessoa ainda sem registro", "pessoas ainda sem registro")}` : ""}.`);
  if (emFerias.length || proximas.length) frases.push(`${emFerias.length ? `${pl(emFerias.length, "pessoa está", "pessoas estão")} de férias hoje` : "Ninguém de férias hoje"}${proximas.length ? `; ${pl(proximas.length, "saída prevista", "saídas previstas")} nos próximos 30 dias` : ""}.`);
  return { temDado: true, ativos: ativos.length, previsto, porCargo, quadro: quadroDoProjeto(pid) || [], turnover: t.turnover ?? null, entradas12m: t.entradas12m || 0, saidas12m: t.saidas12m || 0, tempoMedioMeses: t.tempoMedioMeses ?? null,
    treinadosPct: t.treinadosPct ?? null, ultimosTreinos: lista(t.ultimosTreinos).slice(0, 6).map((x) => ({ data: dia(x.data), titulo: x.label || x.detalhe || "Treinamento", nome: x.colabNome || "" })),
    maturidade: mat && typeof mat.indice === "number" ? { indice: Math.round(mat.indice), classe: mat.classe || "" } : null, postos, times, maiorTempo, comVinculo, emFerias, proximas, frases, resumo: res, maturidadeBruta: mat };
}

// ── 3. Presença: faltas, FT e atrasos desde o início + envio dos mapas de equipe ─────────────────────────────────
// Fonte das ocorrências: a FICHA de cada colaborador (lançamentos desde o início do app, ativos e desligados) somada
// aos mapas de equipe do período. O mesmo evento (pessoa + dia + tipo) nas duas fontes conta uma vez só.
// Os mapas de equipe só existem desde que o módulo entrou em uso; sozinhos, mostravam apenas os meses recentes.
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function analisarPresenca({ pid, mapas, equipeDoc, hojeISO, dias = JANELA_DIAS, inicioISO = null }) {
  const de = inicioISO || somarDias(hojeISO, -dias + 1), ateMapas = somarDias(hojeISO, -1);
  const doPeriodo = lista(mapas).map((m) => ({ projetoId: pid, ...m, data: dia(m.data) })).filter((m) => m.data && m.data >= de && m.data <= ateMapas);
  const enviados = doPeriodo.filter((m) => m.status === "enviado");
  const temMapas = enviados.length > 0;
  const r = temMapas ? consolidar(doPeriodo, { de, ate: ateMapas }) : { ocorrencias: [], totais: { mapas: 0, vago: 0, cobertura: 0, troca: 0 } };
  const primeiroMapa = temMapas ? enviados.map((m) => m.data).sort()[0] : null;

  const eq = equipeDoc || {}, pessoas = [...lista(eq.colaboradores), ...lista(eq.desligados)];
  const idPorNome = new Map(pessoas.filter((c) => c.id && c.nome).map((c) => [semAcento(c.nome), c.id])), nomePorId = new Map(pessoas.filter((c) => c.id).map((c) => [c.id, c.nome || ""]));
  const TIPO = { Falta: "falta", FT: "ft", Atraso: "atraso" };
  const eventos = new Map();
  const somar = (id, nome, tipo, data, fonte) => {
    if (!data || data < de || data > hojeISO || (!id && !semAcento(nome))) return;
    const quem = (id && nomePorId.has(id) ? id : idPorNome.get(semAcento(nome))) || id || `n:${semAcento(nome)}`, k = `${quem}|${data}|${tipo}`;
    if (!eventos.has(k)) eventos.set(k, { quem, nome: nomePorId.get(quem) || nome || "", tipo, data, fonte });
  };
  pessoas.forEach((c) => lista(c.historico).forEach((h) => { if (TIPO[h.tipo]) somar(c.id, c.nome, TIPO[h.tipo], dia(h.data), "ficha"); }));
  lista(r.ocorrencias).forEach((l) => { if (["falta", "ft", "atraso"].includes(l.tipo)) somar(l.pessoaId, l.pessoa, l.tipo, dia(l.data), "mapa"); });
  const ev = [...eventos.values()];

  // Início efetivo: o que vier primeiro entre o 1º lançamento da ficha e o 1º mapa — nunca antes do início do relatório.
  const iniFicha = tentar(() => dia(eq.historicoDesde) || primeiroRegistro(eq), null);
  const primeira = [iniFicha, primeiroMapa, ev.map((e) => e.data).sort()[0]].filter(Boolean).sort()[0] || null;
  if (!primeira) return { temDado: false, temMapas: false, dias, de, desde: de, frases: [`Sem falta, FT ou mapa de equipe registrado desde ${br(de)}.`], quemFalta: [], quemFT: [], porMes: [], calendario: [], ultimoMapa: null, mapas: 0, esperados: 0, envioPct: null, faltas: 0, ft: 0, atrasos: 0, vagos: 0 };
  const desde = primeira > de ? primeira : de;
  const conta = (t) => ev.filter((e) => e.tipo === t).length;
  const faltas = conta("falta"), ft = conta("ft"), atrasos = conta("atraso");
  const rank = (t) => { const m = new Map(); ev.filter((e) => e.tipo === t && e.nome).forEach((e) => { const o = m.get(e.quem) || { nome: e.nome, n: 0, ultima: "" }; o.n++; if (e.data > o.ultima) o.ultima = e.data; m.set(e.quem, o); });
    return [...m.values()].sort((a, b) => b.n - a.n || b.ultima.localeCompare(a.ultima) || a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 5); };
  const porMes = [];
  for (let m = desde.slice(0, 7); m <= hojeISO.slice(0, 7); m = (() => { const [a, b] = m.split("-").map(Number); return b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, "0")}`; })()) porMes.push({ mes: m, rotulo: `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`, falta: 0, ft: 0, atraso: 0 });
  ev.forEach((e) => { const o = porMes.find((x) => x.mes === e.data.slice(0, 7)); if (o) o[e.tipo]++; });

  // Calendário dos últimos 30 dias: mapa do plantão diurno e do noturno enviado ou não (dia anterior ao 1º mapa fica sem cor).
  const chavesEnv = new Set(enviados.map((m) => `${m.data}|${String(m.turno || "D").toUpperCase().slice(0, 1)}`));
  const calendario = temMapas ? Array.from({ length: 30 }, (_, i) => { const d = somarDias(ateMapas, i - 29); return { data: d, valido: d >= primeiroMapa, D: chavesEnv.has(`${d}|D`), N: chavesEnv.has(`${d}|N`) }; }) : [];
  const ultimoMapa = temMapas ? [...enviados].sort((a, b) => `${b.data}${b.turno === "N" ? 1 : 0}`.localeCompare(`${a.data}${a.turno === "N" ? 1 : 0}`))[0] : null;
  const diasCobertos = temMapas ? Math.max(1, Math.round((Date.parse(ateMapas) - Date.parse(primeiroMapa)) / 86400000) + 1) : 0;
  const esperados = diasCobertos * 2, t = r.totais;
  const frases = [];
  frases.push(faltas + ft + atrasos === 0 ? `Não há falta, FT nem atraso lançados desde ${br(desde)}.` : `Desde ${br(desde)}, foram ${pl(faltas, "falta")}, ${pl(ft, "folga trabalhada", "folgas trabalhadas")} (FT) e ${pl(atrasos, "atraso")}.`);
  if (temMapas) frases.push(`Mapas de equipe: ${t.mapas} de ${esperados} enviados (${pct(t.mapas, esperados)}%) em ${diasCobertos} dias, de ${br(primeiroMapa)} a ${br(ateMapas)}.`);
  if (t.vago) frases.push(`Posto vago apareceu ${pl(t.vago, "vez", "vezes")} nos mapas.`);
  if (faltas && ft) frases.push(ft >= faltas ? "As faltas foram cobertas, na maior parte, por folga trabalhada." : `${pl(faltas - ft, "falta ficou", "faltas ficaram")} sem FT correspondente.`);
  if (desde > de) frases.push(`Os lançamentos deste projeto começam em ${br(desde)}; antes disso não há registro no aplicativo.`);
  const pico = [...porMes].sort((a, b) => b.falta - a.falta)[0];
  if (pico && pico.falta >= 2 && porMes.length > 2) frases.push(`O mês com mais faltas foi ${pico.rotulo}, com ${pico.falta}.`);
  return { temDado: true, temMapas, dias: diasCobertos, de: desde, desde, ate: hojeISO, porMes, mapas: t.mapas, esperados, envioPct: temMapas ? pct(t.mapas, esperados) : null, faltas, ft, atrasos, vagos: t.vago || 0, coberturas: t.cobertura || 0, trocas: t.troca || 0,
    calendario, primeiroMapa, ultimoMapa: ultimoMapa ? { data: ultimoMapa.data, turno: ultimoMapa.turno === "N" ? "Noturno" : "Diurno", postos: lista(ultimoMapa.postos).length } : null,
    daFicha: ev.filter((e) => e.fonte === "ficha").length, dosMapas: ev.filter((e) => e.fonte === "mapa").length, quemFalta: rank("falta"), quemFT: rank("ft"), frases };
}

// ── 4. CCO e supervisão: acessos, intervalos, visitas, manutenção e ronda virtual ─────────────────────────────────
export function analisarCCO({ project, acessoDoc, intervaloDoc, supervisaoDoc, manutencaoDoc, rondaDoc, hojeISO, agoraMs, dias = JANELA_DIAS }) {
  const de = somarDias(hojeISO, -dias);
  const per = `desde ${br(somarDias(de, 1))}`;
  const noPeriodo = (docu) => lista(docu?.registros).map((r) => ({ ...r, dataISO: dia(r.data) })).filter((r) => r.dataISO && r.dataISO > de && r.dataISO <= hojeISO);
  const conta = (l, campo) => { const c = {}; l.forEach((r) => { const k = String(r[campo] || "").trim(); if (k) c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([nome, n]) => ({ nome, n })); };
  const ac = noPeriodo(acessoDoc), it = noPeriodo(intervaloDoc), su = noPeriodo(supervisaoDoc), ma = noPeriodo(manutencaoDoc);
  const usa = (docu) => lista(docu?.registros).length > 0;
  const acessos = { usa: usa(acessoDoc), n: ac.length, empresas: conta(ac, "empresa").slice(0, 5), diasComAcesso: new Set(ac.map((r) => r.dataISO)).size };
  // Intervalos: só informação (quantos registros e a janela de horário mais comum de saída).
  const horas = it.flatMap((r) => lista(r.colaboradores).flatMap((c) => Object.values(c.intervalos || {}).map((x) => x && x.saida))).filter((x) => /^\d{1,2}:\d{2}/.test(String(x || ""))).map((x) => Number(String(x).slice(0, 2)));
  const faixaHora = horas.length ? (() => { const c = {}; horas.forEach((x) => { c[x] = (c[x] || 0) + 1; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; return `${String(top).padStart(2, "0")}h`; })() : null;
  const intervalos = { usa: usa(intervaloDoc), n: it.length, dias: new Set(it.map((r) => r.dataISO)).size, faixaHora };
  const ultVisita = su.map((r) => r.dataISO).sort().pop() || null;
  const supervisao = { usa: usa(supervisaoDoc), n: su.length, supervisores: conta(su, "supervisor").slice(0, 4), ultima: ultVisita, diasSemVisita: ultVisita ? Math.round((Date.parse(hojeISO) - Date.parse(ultVisita)) / 86400000) : null,
    noturnas: su.filter((r) => /notur/i.test(r.turno || "")).length, trocas: su.reduce((s, r) => s + lista(r.equipamentos).length, 0) };
  const manutencao = { usa: usa(manutencaoDoc), tempo: tempoDasVisitas(ma), n: ma.length, concluidas: ma.filter((r) => r.status === "concluida").length, pendentes: ma.filter((r) => r.status && r.status !== "concluida").length, sistemas: conta(ma, "sistema").slice(0, 4), empresas: conta(ma, "empresa").slice(0, 3) };
  const turnos = lista(rondaDoc?.turnos);
  const rv = turnos.length ? tentar(() => consolidarRondas(project, turnos, { agora: new Date(agoraMs), de, ate: hojeISO }).totais, null) : null;
  const ronda = { usa: turnos.length > 0, turnos: rv?.turnos || 0, previstas: rv?.previstas || 0, noHorario: rv?.noHorario || 0, atraso: rv?.atraso || 0, naoExec: rv?.naoExec || 0, execucao: rv && typeof rv.execucao === "number" ? Math.round(rv.execucao) : null };

  const frases = [];
  if (ronda.usa && ronda.previstas) frases.push(`Ronda virtual: ${ronda.execucao ?? "—"}% de execução em ${pl(ronda.turnos, "turno")} — ${ronda.noHorario} no horário, ${ronda.atraso} com atraso e ${ronda.naoExec} não executadas.`);
  else frases.push(ronda.usa ? `Ronda virtual sem turno registrado ${per}.` : "Ronda virtual: módulo ainda sem registro neste projeto.");
  frases.push(supervisao.n ? `Supervisão: ${pl(supervisao.n, "visita registrada", "visitas registradas")} ${per}${supervisao.noturnas ? `, ${supervisao.noturnas} no período noturno` : ""}; a última foi em ${br(supervisao.ultima)}.` : supervisao.usa ? `Supervisão: nenhuma visita registrada ${per}.` : "Supervisão: sem registro de visita no aplicativo.");
  frases.push(acessos.n ? `Acessos à CCO: ${pl(acessos.n, "entrada registrada", "entradas registradas")} em ${pl(acessos.diasComAcesso, "dia")}${acessos.empresas[0] ? `, a maior parte de ${acessos.empresas[0].nome}` : ""}.` : acessos.usa ? `Acessos à CCO: nenhuma entrada de terceiros ${per}.` : "Acessos à CCO: sem registro no aplicativo.");
  if (intervalos.n) frases.push(`Intervalos da CCO: ${pl(intervalos.n, "registro")} em ${pl(intervalos.dias, "dia")}${faixaHora ? `; a saída mais comum é na faixa das ${faixaHora}` : ""}.`);
  if (manutencao.n) frases.push(`Manutenção técnica: ${pl(manutencao.n, "atendimento")}, ${manutencao.concluidas} concluídos${manutencao.pendentes ? ` e ${manutencao.pendentes} em aberto` : ""}.`);
  return { dias, per, acessos, intervalos, supervisao, manutencao, ronda, frases, temDado: acessos.usa || intervalos.usa || supervisao.usa || manutencao.usa || ronda.usa };
}

// ── 5. Sistemas e ocorrências ────────────────────────────────────────────────────────────────────────────────────
export function analisarOcorrencias({ pid, ctmk, keyDoc, periDoc, rondasDoc, energiaDoc, ambulancias, sinistroDoc, hojeISO, agoraMs, dias = JANELA_DIAS }) {
  const de = somarDias(hojeISO, -dias);
  const per = `desde ${br(somarDias(de, 1))}`;
  const en = tentar(() => analisarEnergia(lista(energiaDoc?.eventos), new Date(agoraMs)), null);
  const quedasP = en ? en.quedas.filter((e) => dia(e.inicioQueda) > de) : [];
  const minutos = (e) => (e.fimQueda ? Math.max(0, Math.round((Date.parse(e.fimQueda) - Date.parse(e.inicioQueda)) / 60000)) : null);
  const tempoP = quedasP.reduce((s, e) => s + (minutos(e) || 0), 0);
  const energia = { usa: !!en && en.quedas.length > 0, n: quedasP.length, minutos: tempoP, total: en ? en.quedas.length : 0, diasDesdeUltima: en ? en.diasDesdeUltima : null, comGerador: quedasP.filter((e) => e.gerador === "sim").length, emAberto: en ? en.emAberto.length : 0 };
  // Oscilação da energia mês a mês no período (meses sem queda aparecem zerados) e os extremos.
  const iniEn = [somarDias(de, 1), en && en.inicioRegistro ? dia(en.inicioRegistro) : null].filter(Boolean).sort().pop();
  const enMes = [];
  if (energia.usa && iniEn) for (let m = iniEn.slice(0, 7); m <= hojeISO.slice(0, 7); m = (() => { const [a, b] = m.split("-").map(Number); return b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, "0")}`; })()) enMes.push({ mes: m, rotulo: `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`, n: 0, min: 0 });
  quedasP.forEach((e) => { const o = enMes.find((x) => x.mes === dia(e.inicioQueda).slice(0, 7)); if (o) { o.n++; o.min += minutos(e) || 0; } });
  const maiorQ = quedasP.filter((e) => minutos(e) != null).sort((a, b) => minutos(b) - minutos(a))[0] || null;
  const ordenadas = quedasP.map((e) => dia(e.inicioQueda)).sort();
  const intervalos = ordenadas.slice(1).map((d, i) => Math.round((Date.parse(d) - Date.parse(ordenadas[i])) / 86400000));
  Object.assign(energia, { porMes: enMes, desde: iniEn, maior: maiorQ ? { min: minutos(maiorQ), data: dia(maiorQ.inicioQueda) } : null,
    noturnas: quedasP.filter((e) => { const h = new Date(e.inicioQueda).getHours(); return h < 6 || h >= 18; }).length,
    intervaloMedio: intervalos.length ? Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length) : null,
    pico: enMes.length ? [...enMes].sort((a, b) => b.n - a.n || b.min - a.min)[0] : null, mesesSemQueda: enMes.filter((m) => m.n === 0).length, afetaram: quedasP.filter((e) => e.impactoOperacao || e.inquilinoImpactado).length });
  const amb = lista(ambulancias), ambP = amb.filter((r) => dia(r.data) > de);
  const ambulancia = { usa: amb.length > 0, n: ambP.length, graves: ambP.filter((r) => r.gravidade === "Grave").length };
  const sinDia = sinistroDoc && sinistroDoc.houve === true ? dia(sinistroDoc.dataOcorrido) : null;
  const sinistro = { registrado: !!sinistroDoc && typeof sinistroDoc.houve === "boolean", houve: sinistroDoc?.houve === true, data: sinDia, noPeriodo: !!sinDia && sinDia > de };
  const off = ctmk && ctmk.status === "offline" && ctmk.offlineSince ? Math.max(0, Math.floor((agoraMs - Date.parse(ctmk.offlineSince)) / 86400000)) : 0;
  const keyReg = lista(keyDoc?.registros), keyP = keyReg.filter((r) => dia(r.data) > de);
  const zonas = tentar(() => zonasRuinsProjeto(pid, periDoc, rondasDoc) || 0, 0);
  const sistemas = { ctmk: { aplica: !!ctmk, offline: !!ctmk && ctmk.status === "offline", diasOff: off }, key: { aplica: !!keyDoc, falhas: keyP.length, abertas: keyReg.filter((r) => !r.horaFim).length }, perimetro: { zonasRuins: zonas } };
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`);
  const frases = [];
  frases.push(energia.n ? `Energia: ${pl(energia.n, "queda")} ${per}, somando ${hm(energia.minutos)} sem fornecimento${energia.comGerador ? `; o gerador assumiu em ${energia.comGerador}` : ""}.` : energia.usa ? `Energia: nenhuma queda ${per} (última há ${energia.diasDesdeUltima} dias).` : "Energia: sem ocorrência registrada no aplicativo.");
  if (sistemas.ctmk.aplica) frases.push(sistemas.ctmk.offline ? `CTMK fora do ar há ${pl(off, "dia")}.` : "CTMK no ar.");
  if (sistemas.key.aplica) frases.push(sistemas.key.falhas || sistemas.key.abertas ? `KeyAccess: ${pl(sistemas.key.falhas, "falha registrada", "falhas registradas")} no período${sistemas.key.abertas ? `, ${sistemas.key.abertas} ainda em aberto` : ", todas encerradas"}.` : "KeyAccess sem falha no período.");
  if (zonas) frases.push(`Perímetro: ${pl(zonas, "zona")} com problema no último teste.`);
  if (ambulancia.usa) frases.push(`Ambulância: ${pl(ambulancia.n, "atendimento")} no período${ambulancia.graves ? `, ${pl(ambulancia.graves, "grave")}` : ""}.`);
  frases.push(sinistro.noPeriodo ? `Sinistro registrado em ${br(sinistro.data)}.` : sinistro.registrado ? "Sem sinistro no período." : "Sinistros: sem registro no aplicativo.");
  return { dias, energia, ambulancia, sinistro, sistemas, frases };
}

// ── 6. Risco: trajetória pelo teste semanal e o motivo ────────────────────────────────────────────────────────────
// serie: [{ data, nivel (0–4), label }] calculada fora (mesmo motor da Análise de Risco, aplicado a cada teste guardado).
export function analisarRisco({ risco, serie, equip }) {
  const s = lista(serie).filter((x) => typeof x.nivel === "number" && x.nivel > 0);
  const hoje = risco && typeof risco.nivel === "number" ? { nivel: risco.nivel, label: risco.label || "", motivo: risco.motivo || "", determinante: risco.determinante || "" } : s.length ? { ...s[s.length - 1], motivo: "", determinante: "" } : null;
  if (!hoje) return { temDado: false, serie: [], mudancas: [], frases: ["Análise de risco ainda não calculada para este projeto."] };
  const baixa = (t) => String(t || "").toLowerCase();
  const mudancas = [];
  for (let i = 1; i < s.length; i++) if (s[i].nivel !== s[i - 1].nivel) mudancas.push({ data: s[i].data, de: s[i - 1].label, para: s[i].label, subiu: s[i].nivel > s[i - 1].nivel });
  const frases = [];
  if (s.length >= 2) {
    if (!mudancas.length) frases.push(`O risco ficou em ${baixa(s[0].label)} em todos os ${s.length} testes guardados, de ${br(s[0].data)} a ${br(s[s.length - 1].data)}.`);
    else { frases.push(`O risco começou ${baixa(s[0].label)} em ${br(s[0].data)} e hoje está ${baixa(hoje.label)}, com ${pl(mudancas.length, "mudança")} de nível no caminho.`);
      mudancas.slice(-3).forEach((m) => frases.push(`Em ${br(m.data)} ${m.subiu ? "subiu" : "desceu"} de ${baixa(m.de)} para ${baixa(m.para)}.`)); }
  } else frases.push(`O risco hoje está ${baixa(hoje.label)}.`);
  if (hoje.determinante) frases.push(`O que determina o nível hoje: ${hoje.determinante}.`);
  const cron = lista(equip?.cronicos)[0];
  if (hoje.nivel >= 3 && cron) frases.push(`O ponto que sustenta esse nível é antigo: ${cron.nome} está fora de operação há ${cron.seguidos} testes seguidos, desde ${br(cron.desde)}.`);
  else if (hoje.nivel <= 1 && s.length >= 2 && !mudancas.length) frases.push("Não há item crítico aberto que pressione o nível.");
  return { temDado: true, hoje, serie: s, mudancas, vetores: lista(risco?.vetores).slice(0, 5), faltantes: risco?.faltantes || [], frases, parcial: !risco };
}

// ── Perímetro e rondas ────────────────────────────────────────────────────────────────────────────────────
// Duas origens para o mesmo assunto: o Teste Perimetral (perimetral/{pid}: testes[].zonas) e a Ronda Diária
// (rondas/{pid}: um plantão por turno, com o perímetro percorrido e o estado de cada zona). A Ronda VSPP (P601)
// entra na contagem de rondas. Zona com qualquer estado diferente de "ok" conta como zona com problema.
const zonaNome = (v, i) => { const t = String(v == null ? "" : v).trim(); const m = /(?:zona\s*|z\s*-?\s*)0*(\d{1,3})\b/i.exec(t); return m ? `Z-${String(m[1]).padStart(2, "0")}` : t ? t.slice(0, 22) : `Zona ${i + 1}`; };
const zonaRuim = (z) => String((z && z.status) || "ok").toLowerCase() !== "ok";
export function analisarPerimetro({ pid, periDoc, rondasDoc, rondaVsppDoc, hojeISO, inicioISO = INICIO_PADRAO }) {
  const dentro = (d) => !!d && d >= inicioISO && d <= hojeISO;
  const apagados = Array.isArray(rondasDoc?.deletedIds) ? rondasDoc.deletedIds : [];
  const plantoes = lista(rondasDoc?.plantoes).filter((p) => !apagados.includes(p.id)).map((p) => ({ ...p, _d: dia(p.dataPlantao || p.data) })).filter((p) => dentro(p._d));
  const vspp = lista(rondaVsppDoc?.registros).map((r) => dia(r.data)).filter(dentro);
  // Testes do perímetro, das duas origens, do mais antigo ao mais recente.
  const testes = [];
  lista(periDoc?.testes).forEach((t) => { const d = dia(t.data); if (!dentro(d)) return; const zs = Object.entries(t.zonas && typeof t.zonas === "object" ? t.zonas : {}).map(([nome, z], i) => ({ nome: zonaNome(nome, i), ruim: zonaRuim(z), status: String((z && z.status) || "ok").toLowerCase(), obs: String((z && z.obs) || "").trim() })); if (zs.length) testes.push({ data: d, turno: t.turno || "", fonte: "teste", zonas: zs }); });
  plantoes.forEach((p) => { const r = p.perimetralResumo && p.perimetralResumo.feito ? p.perimetralResumo : p.perimetral && p.perimetral.feito ? p.perimetral : null; const zs = lista(r?.zonas).map((z, i) => ({ nome: zonaNome(z.nome ?? z.zona ?? z.label, i), ruim: zonaRuim(z), status: String(z.status || "ok").toLowerCase(), obs: String(z.obs || "").trim() })); if (zs.length) testes.push({ data: dia(r.data) || p._d, turno: p.turno || "", fonte: "ronda", zonas: zs }); });
  testes.sort((a, b) => `${a.data}${a.turno}`.localeCompare(`${b.data}${b.turno}`));
  const rondas = plantoes.reduce((s, p) => s + (Number(p.nRondas) || 0), 0);
  const diasPlantao = new Set(plantoes.map((p) => p._d)), diasTeste = new Set(testes.map((t) => t.data)), diasVspp = new Set(vspp);
  const temRonda = plantoes.length > 0 || vspp.length > 0, temTeste = testes.length > 0;
  if (!temRonda && !temTeste) return { temDado: false, temTeste: false, temRonda: false, testes: 0, plantoes: 0, rondas: 0, rondasVspp: 0, zonas: [], ultimo: null, serie: [], porMes: [], recorrentes: [], frases: ["Sem registro de ronda ou de teste perimetral no período."] };
  // Cobertura diária: dias com teste do perímetro sobre os dias desde o primeiro teste do período.
  const primeiro = temTeste ? testes[0].data : null, diasJanela = primeiro ? diasDesde(primeiro, hojeISO) : 0, cobertura = diasJanela ? pct(diasTeste.size, diasJanela) : null;
  // Zona a zona: quantas vezes foi testada, quantas vezes falhou e há quantos testes seguidos está com problema.
  const mapa = new Map();
  testes.forEach((t) => t.zonas.forEach((z) => { const o = mapa.get(z.nome) || { nome: z.nome, testes: 0, falhas: 0, seguidos: 0, ultimoRuim: null, ultimaObs: "", ultimoStatus: "ok" }; o.testes++; if (z.ruim) { o.falhas++; o.seguidos++; o.ultimoRuim = t.data; if (z.obs) o.ultimaObs = z.obs; } else o.seguidos = 0; o.ultimoStatus = z.status; mapa.set(z.nome, o); }));
  const ord = (a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true });
  const ultimo = temTeste ? testes[testes.length - 1] : null;
  const noUltimo = ultimo ? new Map(ultimo.zonas.map((z) => [z.nome, z])) : new Map();
  const zonas = [...mapa.values()].map((z) => ({ ...z, pctFalha: pct(z.falhas, z.testes), noUltimo: noUltimo.has(z.nome), ruimHoje: noUltimo.has(z.nome) && noUltimo.get(z.nome).ruim })).sort(ord);
  const ruinsHoje = zonas.filter((z) => z.ruimHoje), totalHoje = zonas.filter((z) => z.noUltimo).length;
  const recorrentes = zonas.filter((z) => z.falhas > 0).sort((a, b) => b.falhas - a.falhas || b.pctFalha - a.pctFalha || ord(a, b)).slice(0, 6);
  const serie = testes.map((t) => ({ data: t.data, total: t.zonas.length, ruins: t.zonas.filter((z) => z.ruim).length, pct: pct(t.zonas.filter((z) => !z.ruim).length, t.zonas.length) }));
  const meses = new Map();
  const mesDe = (d) => d.slice(0, 7);
  for (let m = mesDe(temTeste ? testes[0].data : [...diasPlantao, ...diasVspp].sort()[0]); m <= mesDe(hojeISO); m = somarDias(`${m}-28`, 7).slice(0, 7)) meses.set(m, { mes: m, testes: 0, comProblema: 0, rondas: 0 });
  testes.forEach((t) => { const o = meses.get(mesDe(t.data)); if (o) { o.testes++; if (t.zonas.some((z) => z.ruim)) o.comProblema++; } });
  plantoes.forEach((p) => { const o = meses.get(mesDe(p._d)); if (o) o.rondas += Number(p.nRondas) || 0; });
  const semProblema = serie.filter((x) => x.ruins === 0).length;
  const frases = [];
  if (temTeste) {
    frases.push(`${pl(testes.length, "teste")} do perímetro de ${br(testes[0].data)} a ${br(ultimo.data)}, em ${pl(diasTeste.size, "dia")}${cobertura != null ? `: ${cobertura}% dos dias com o perímetro testado` : ""}.`);
    frases.push(ruinsHoje.length ? `No último teste (${br(ultimo.data)}), ${ruinsHoje.length} de ${pl(totalHoje, "zona")} com problema: ${ruinsHoje.slice(0, 4).map((z) => z.nome).join(", ")}${ruinsHoje.length > 4 ? "…" : ""}.` : `No último teste (${br(ultimo.data)}), as ${pl(totalHoje, "zona")} estavam em ordem.`);
    const pior = recorrentes[0];
    if (pior) frases.push(`A zona que mais falhou foi ${pior.nome}: ${pl(pior.falhas, "falha")} em ${pl(pior.testes, "teste")} (${pior.pctFalha}%)${pior.seguidos > 1 ? `, com problema há ${pior.seguidos} testes seguidos` : ""}.`);
    else frases.push("Nenhuma zona falhou em nenhum teste do período.");
    if (testes.length > 1) frases.push(`${semProblema} de ${pl(testes.length, "teste")} sem nenhuma zona com problema.`);
  } else frases.push("Há rondas registradas, mas nenhum teste do perímetro com as zonas no período.");
  if (plantoes.length) frases.push(`Ronda diária: ${pl(plantoes.length, "plantão", "plantões")} registrados em ${pl(diasPlantao.size, "dia")}${rondas ? `, com ${pl(rondas, "ronda adicional", "rondas adicionais")}` : ""}.`);
  if (vspp.length) frases.push(`Ronda VSPP: ${pl(diasVspp.size, "dia")} com a ronda registrada.`);
  return { temDado: true, temTeste, temRonda, fontes: [...new Set(testes.map((t) => t.fonte))], testes: testes.length, diasTeste: diasTeste.size, cobertura, primeiro, plantoes: plantoes.length, diasPlantao: diasPlantao.size, enviados: plantoes.filter((p) => p.enviado).length, rondas, rondasVspp: diasVspp.size,
    ultimo: ultimo ? { data: ultimo.data, total: totalHoje, ruins: ruinsHoje.length, ok: totalHoje - ruinsHoje.length } : null, zonas, ruinsHoje, recorrentes, serie, semProblema, porMes: [...meses.values()], frases };
}

// ── SIS⁺ do app (régua do cliente) ───────────────────────────────────────────────────────────────────────────────
function montarSIS({ pid, project, history, computeHealth, docs, ctmk, hojeISO, agoraMs, equipe }) {
  const h = lista(history), last = h[h.length - 1];
  const followups = Object.fromEntries(lista(docs.followupsDoc?.registros).filter((r) => r.key).map((r) => [r.key, r]));
  const zonas = tentar(() => zonasRuinsProjeto(pid, docs.periDoc, docs.rondasDoc) || 0, 0);
  const p = { pid,
    teste: tentar(() => testeSemanal(h, computeHealth, project, hojeISO), null),
    equipe: equipe?.resumo || tentar(() => equipeResumo(docs.equipeDoc || {}, hojeISO, []), null),
    mapa: tentar(() => mapaResumo(docs.mapas, hojeISO), null),
    sistemas: tentar(() => sistemasResumo({ ctmk, keyaccess: docs.keyDoc, iluminacao: docs.ilumDoc, energia: docs.energiaDoc, perimetralZonasRuins: zonas, score360: null }, agoraMs), null),
    sisBase: tentar(() => baseSIS({ project, state: last?.state, equipeDoc: docs.equipeDoc || {}, mapas: lista(docs.mapas).slice(0, 20), followups, maturidade: equipe?.maturidadeBruta || null, hojeISO, agoraMs }), null) };
  return tentar(() => calcularSIS(p, "cliente"), null);
}

// ── Relatório completo ──────────────────────────────────────────────────────────────────────────────────────────
export function analisarProjeto({ pid, project, history, computeHealth, docs = {}, ctmk = null, risco = null, riscoSerie = [], hojeISO, agoraMs, inicioISO = INICIO_PADRAO }) {
  const dias = diasDesde(inicioISO, hojeISO);
  const equip = analisarEquipamentos({ project, history, computeHealth, hojeISO });
  const equipe = analisarEquipe({ pid, equipeDoc: docs.equipeDoc, hojeISO, fotosEquipe: docs.fotosEquipe });
  const presenca = analisarPresenca({ pid, mapas: docs.mapas, equipeDoc: docs.equipeDoc, hojeISO, dias, inicioISO });
  const cco = analisarCCO({ project, acessoDoc: docs.acessoDoc, intervaloDoc: docs.intervaloDoc, supervisaoDoc: docs.supervisaoDoc, manutencaoDoc: docs.manutencaoDoc, rondaDoc: docs.rondaDoc, hojeISO, agoraMs, dias });
  const ocorr = analisarOcorrencias({ pid, ctmk, keyDoc: docs.keyDoc, periDoc: docs.periDoc, rondasDoc: docs.rondasDoc, energiaDoc: docs.energiaDoc, ambulancias: docs.ambulancias, sinistroDoc: docs.sinistroDoc, hojeISO, agoraMs, dias });
  const perimetro = tentar(() => analisarPerimetro({ pid, periDoc: docs.periDoc, rondasDoc: docs.rondasDoc, rondaVsppDoc: docs.rondaVsppDoc, hojeISO, inicioISO }), null) || { temDado: false, temTeste: false, temRonda: false, testes: 0, plantoes: 0, rondas: 0, rondasVspp: 0, zonas: [], ultimo: null, serie: [], porMes: [], recorrentes: [], ruinsHoje: [], frases: [] };
  const riscoA = analisarRisco({ risco, serie: riscoSerie, equip });
  const sis = montarSIS({ pid, project, history, computeHealth, docs, ctmk, hojeISO, agoraMs, equipe });
  const followups = lista(docs.followupsDoc?.registros);
  const tratativas = { total: followups.length, comRegistro: followups.filter((r) => lista(r.entries).length).length };

  // O que a Moked coleta neste projeto — contagem dos registros por fonte (serve de "manual descritivo").
  const coleta = [
    ["Testes semanais de equipamentos", equip.testes || 0, "semanal"],
    ["Mapas de equipe", presenca.mapas || 0, "2 por dia"],
    ["Faltas, FT e atrasos lançados", (presenca.faltas || 0) + (presenca.ft || 0) + (presenca.atrasos || 0), "eventual"],
    ["Testes do perímetro", perimetro.testes || 0, "diário"],
    ["Plantões de ronda diária", (perimetro.plantoes || 0) + (perimetro.rondasVspp || 0), "diário"],
    ["Turnos de ronda virtual", cco.ronda.turnos, "diário"],
    ["Visitas de supervisão", cco.supervisao.n, "eventual"],
    ["Acessos à CCO", cco.acessos.n, "eventual"],
    ["Intervalos da CCO", cco.intervalos.n, "diário"],
    ["Manutenções técnicas", cco.manutencao.n, "eventual"],
    ["Quedas de energia", ocorr.energia.n, "eventual"],
    ["Falhas de KeyAccess", ocorr.sistemas.key.falhas, "eventual"],
    ["Tratativas de pendências", tratativas.comRegistro, "semanal"],
  ].map(([nome, n, ritmo]) => ({ nome, n, ritmo }));
  const registros = coleta.reduce((s, c) => s + c.n, 0);
  const fontesAtivas = coleta.filter((c) => c.n > 0).length;

  // Conquistas (o que funciona) e pontos de evolução, tirados dos números acima.
  const conquistas = [], evolucoes = [];
  const add = (l, titulo, texto) => l.push({ titulo, texto });
  if (equip.hoje && equip.hoje.pct >= 90) add(conquistas, `${equip.hoje.pct}% dos equipamentos operantes`, `No último teste, de ${br(equip.hoje.data)}, ${equip.hoje.total != null ? `com ${equip.hoje.total} itens verificados` : "todos os sistemas verificados"}.`);
  if (typeof equip.delta === "number" && equip.delta > 0) add(conquistas, `Evolução de ${equip.delta} pontos`, `O índice saiu de ${equip.inicio.pct}% e chegou a ${equip.hoje.pct}% no período.`);
  if (typeof equipe.turnover === "number" && equipe.turnover <= 15) add(conquistas, "Equipe estável", `Rotatividade de ${String(equipe.turnover).replace(".", ",")}% em 12 meses: a equipe conhece o condomínio.`);
  if (typeof equipe.treinadosPct === "number" && equipe.treinadosPct >= 85) add(conquistas, "Equipe capacitada", `${equipe.treinadosPct}% com treinamento ou reciclagem em dia.`);
  if (presenca.temMapas && presenca.envioPct >= 90) add(conquistas, "Rotina documentada", `${presenca.envioPct}% dos mapas de plantão enviados no período.`);
  if (cco.ronda.execucao != null && cco.ronda.execucao >= 90) add(conquistas, "Ronda virtual cumprida", `${cco.ronda.execucao}% das rondas previstas foram executadas.`);
  if (cco.supervisao.n >= 3) add(conquistas, "Supervisão presente", `${cco.supervisao.n} visitas registradas ${cco.per}.`);
  if (ocorr.sinistro.registrado && !ocorr.sinistro.noPeriodo) add(conquistas, "Sem sinistro no período", "Nenhum sinistro registrado no período do relatório.");
  if (riscoA.temDado && riscoA.hoje.nivel === 1) add(conquistas, "Risco baixo", "A análise de risco está no menor nível.");

  equip.cronicos.slice(0, 3).forEach((r) => add(evolucoes, r.nome, `Fora de operação há ${r.seguidos} testes seguidos, desde ${br(r.desde)}.`));
  if (equip.intermitentes[0] && !equip.cronicos.includes(equip.intermitentes[0])) add(evolucoes, equip.intermitentes[0].nome, `Voltou a falhar ${equip.intermitentes[0].episodios} vezes no período: defeito intermitente, a causa não foi eliminada.`);
  if (equipe.previsto && equipe.ativos < equipe.previsto) add(evolucoes, "Quadro incompleto", `${pl(equipe.previsto - equipe.ativos, "posição em aberto", "posições em aberto")} no efetivo previsto.`);
  if (typeof equipe.turnover === "number" && equipe.turnover >= 30) add(evolucoes, "Rotatividade alta", `${String(equipe.turnover).replace(".", ",")}% em 12 meses.`);
  if (typeof equipe.treinadosPct === "number" && equipe.treinadosPct < 85) add(evolucoes, "Capacitação a completar", `${100 - equipe.treinadosPct}% da equipe sem treinamento ou reciclagem em dia.`);
  if (presenca.temMapas && presenca.envioPct < 90) add(evolucoes, "Mapas de plantão", `${presenca.esperados - presenca.mapas} mapas não enviados no período.`);
  if (cco.ronda.execucao != null && cco.ronda.execucao < 90) add(evolucoes, "Ronda virtual", `${cco.ronda.naoExec} rondas não executadas e ${cco.ronda.atraso} com atraso.`);
  if (ocorr.sistemas.ctmk.offline) add(evolucoes, "CTMK fora do ar", `Há ${pl(ocorr.sistemas.ctmk.diasOff, "dia")}.`);
  if (ocorr.sistemas.key.abertas) add(evolucoes, "KeyAccess", `${pl(ocorr.sistemas.key.abertas, "falha", "falhas")} em aberto.`);
  if (ocorr.sistemas.perimetro.zonasRuins) add(evolucoes, "Perímetro", `${pl(ocorr.sistemas.perimetro.zonasRuins, "zona")} com problema no último teste.`);
  if (cco.supervisao.usa && cco.supervisao.diasSemVisita != null && cco.supervisao.diasSemVisita > 30) add(evolucoes, "Supervisão", `Última visita registrada há ${cco.supervisao.diasSemVisita} dias.`);

  return { pid, nome: project?.name || pid, hojeISO, inicioISO, janela: dias, equip, equipe, presenca, cco, ocorr, perimetro, risco: riscoA, sis, tratativas, coleta, registros, fontesAtivas, conquistas: conquistas.slice(0, 6), evolucoes: evolucoes.slice(0, 6) };
}
