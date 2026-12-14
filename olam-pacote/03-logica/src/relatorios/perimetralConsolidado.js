// Consolidado de Testes Perimetrais — padrão Moked (A4 paisagem).
// Módulo puro (sem DOM): recebe os testes e a configuração do projeto e devolve o HTML.
//  - indicadores reconstruídos dos MESMOS registros da matriz;
//  - ausência de resultado ("sem registro") nunca vira OK e fica fora do denominador da taxa;
//  - frequência de resultados adversos (parcial + inoperante) NÃO é nível de risco;
//  - nenhuma deduplicação por data/turno/responsável: cada registro (id) é uma linha.
import { documentoMoked, escHTML, dataBR, num1 } from './padraoMoked';

export const FAIXA_MEDIA = 30;
export const FAIXA_ALTA = 60;

// ok | parcial | inop | sem. Entrada ausente ou status desconhecido = "sem" (não é OK).
export function normalizarStatus(entrada) {
  const s = String(entrada?.status ?? '').trim().toLowerCase();
  if (s === 'ok') return 'ok';
  if (s === 'parcial') return 'parcial';
  if (s === 'inop' || s === 'inoperante') return 'inop';
  return 'sem';
}

export const faixaFrequencia = (pct) => pct === null ? null : pct >= FAIXA_ALTA ? 'alta' : pct >= FAIXA_MEDIA ? 'média' : 'baixa';
export const codigoZona = (zona) => { const m = String(zona).match(/^zona\s*0*(\d+)$/i); return m ? `Z${String(m[1]).padStart(2, '0')}` : String(zona); };
const horaValida = (t) => /^\d{2}:\d{2}/.test(String(t?.hora || '')) ? String(t.hora).slice(0, 5) : '';

// Ordem: data decrescente; dentro do dia, horário decrescente quando existir; sem horário mantém a ordem recebida.
export function ordenarTestes(testes) {
  return testes.map((t, i) => ({ t, i }))
    .sort((a, b) => String(b.t.data || '').localeCompare(String(a.t.data || '')) || horaValida(b.t).localeCompare(horaValida(a.t)) || a.i - b.i)
    .map(x => x.t);
}

export function calcularConsolidado(testes, zonas) {
  const porZona = zonas.map(zona => ({ zona, ok: 0, parcial: 0, inop: 0, sem: 0 }));
  for (const t of testes) porZona.forEach(z => { z[normalizarStatus(t.zonas?.[z.zona])]++; });
  const tot = { ok: 0, parcial: 0, inop: 0, sem: 0 };
  porZona.forEach(z => {
    z.aferidas = z.ok + z.parcial + z.inop;
    z.adversos = z.parcial + z.inop;
    z.pct = z.aferidas ? (z.adversos / z.aferidas) * 100 : null;
    z.faixa = faixaFrequencia(z.pct);
    for (const k of Object.keys(tot)) tot[k] += z[k];
  });
  const aferidas = tot.ok + tot.parcial + tot.inop;
  const datas = testes.map(t => t.data).filter(Boolean).sort();
  return {
    nTestes: testes.length, nZonas: zonas.length, avaliacoes: testes.length * zonas.length,
    ...tot, aferidas, taxaOk: aferidas ? (tot.ok / aferidas) * 100 : null,
    porZona, de: datas[0] || null, ate: datas[datas.length - 1] || null,
  };
}

export const TURNOS_ESPERADOS = ['Diurno', 'Noturno'];
const addDia = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Regra operacional (Marcio, 09/10/2026): todo dia deve ter ao menos 1 teste por turno (Diurno e Noturno).
// Dia de emissão ainda em andamento não é cobrado. Mais de um teste por turno é aceito.
export function calcularCobertura(testes, emissaoISO, periodoDe = null, periodoAte = null) {
  const datas = testes.map(t => t.data).filter(Boolean).sort();
  if (!datas.length) return { dias: 0, esperados: 0, cumpridos: 0, completos: 0, incompletos: [], porDia: {}, extras: 0, de: null, ate: null };
  const de = periodoDe && periodoDe < datas[0] ? periodoDe : datas[0];
  const ate = periodoAte && periodoAte > datas[datas.length - 1] ? periodoAte : datas[datas.length - 1];
  const porDia = {};
  for (const t of testes) { if (!t.data) continue; (porDia[t.data] ||= new Set()).add(t.turno); }
  const incompletos = []; let dias = 0, cumpridos = 0, completos = 0;
  for (let d = de; d <= ate; d = addDia(d, 1)) {
    if (d === emissaoISO) continue;
    dias++;
    const tem = porDia[d] || new Set();
    const faltam = TURNOS_ESPERADOS.filter(tn => !tem.has(tn));
    cumpridos += TURNOS_ESPERADOS.length - faltam.length;
    if (faltam.length) incompletos.push({ data: d, faltam, nenhum: faltam.length === TURNOS_ESPERADOS.length }); else completos++;
  }
  return { dias, esperados: dias * TURNOS_ESPERADOS.length, cumpridos, completos, incompletos, porDia, extras: Math.max(0, testes.length - cumpridos), de, ate };
}

export function rotuloIntervalo(de, ate) {
  if (!de) return 'sem data';
  return de === ate ? dataBR(de) : `${dataBR(de)} a ${dataBR(ate)}`;
}

const CSS = `<style>
@page{size:A4 landscape;margin:10mm 10mm 14mm 10mm}
@media screen{body{max-width:277mm}}
.pe-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(27mm,1fr));gap:6px;margin-bottom:8px}.pe-kpis .mk-k{padding:5px 9px}.pe-kpis .mk-kv{font-size:14pt}.pe-kpis .mk-kl{font-size:7.6pt}.pe-nota-k{font-size:7pt;color:#6B7280;line-height:1.2}
.pe-duas{display:grid;grid-template-columns:1.15fr 1fr;gap:10px;align-items:start;margin-bottom:6px}.pe-card{border:1px solid #E5E7EB;border-radius:8px;padding:8px 10px;break-inside:avoid}
.pe-map{position:relative;display:inline-block;max-width:100%;line-height:0}.pe-map img{display:block;max-width:100%;max-height:100mm;width:auto;height:auto;border-radius:4px}.pe-map svg{position:absolute;left:0;top:0;width:100%;height:100%}
.pe-leg{font-size:7.6pt;color:#4B5563;line-height:1.3;margin-top:4px}.pe-leg b{color:#111827}
.pe-row{display:grid;grid-template-columns:30px 1fr 205px;gap:6px;align-items:center;margin-bottom:3px;font-size:8pt}.pe-row b{font-size:8.4pt}
.pe-trilho{display:flex;height:11px;background:#F3F4F6;border-radius:2px;overflow:hidden}.pe-trilho i{display:block;height:11px}.pe-pa{background:#D97706}.pe-in{background:#B91C1C}
.pe-val{white-space:nowrap;color:#374151;font-size:7.4pt;line-height:1.15}
.pe-top{margin:5px 0 0;font-size:8pt}.pe-crit{font-size:7.4pt;color:#4B5563;line-height:1.3;margin-top:4px}
table.pe-mx{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8pt}
.pe-mx thead{display:table-header-group}.pe-mx tr{break-inside:avoid;page-break-inside:avoid}
.pe-mx th{font-size:7.4pt;text-transform:uppercase;color:#6B7280;border-bottom:1.5px solid #111827;padding:3px 3px;text-align:center;font-weight:700}
.pe-mx th.pe-l,.pe-mx td.pe-l{text-align:left}
.pe-mx td{border-bottom:1px solid #EEF0F3;padding:2px 3px;vertical-align:middle;overflow-wrap:anywhere;line-height:1.15}
.pe-mx tr.pe-nd td{border-top:1.4px solid #9CA3AF}
.pe-mx .pe-legrow th{text-transform:none;font-weight:400;text-align:left;font-size:7.2pt;color:#4B5563;border-bottom:none;padding:0 0 3px}
.pe-c{text-align:center;font-size:7.3pt;font-weight:700;letter-spacing:.01em}.pe-c-ok{color:#6B7280;font-weight:600}.pe-c-pa{background:#FEF3C7;color:#92400E}.pe-c-in{background:#FEE2E2;color:#991B1B}.pe-c-sem{background:#F3F4F6;color:#6B7280;font-weight:600}
.pe-mx tr.pe-gap td{background:#FFFBEB;color:#92400E;font-weight:600;border-bottom:1px solid #FDE68A}.pe-mx td.pe-gap-t{text-align:left}
.pe-c sup{font-size:6pt;font-weight:700;margin-left:1px}.pe-id{color:#6B7280;font-size:6.8pt;white-space:nowrap}
.pe-obs{font-size:8pt;line-height:1.25}.pe-obs li{margin:0 0 2px;break-inside:avoid}.pe-obs b{color:#111827}
.pe-h2{font-size:10.5pt;font-weight:700;color:#111827;margin:6px 0 4px;break-after:avoid}.pe-h2 .mk-mu{font-weight:400;font-size:8.4pt}
.pe-matriz{break-before:page}.pe-fim{display:grid;grid-template-columns:1fr 1.2fr;gap:16px;margin-top:6px;border-top:1px solid #E5E7EB;padding-top:3px;font-size:7.6pt;break-inside:avoid;page-break-inside:avoid}.pe-ass{text-align:center}.pe-ass .mk-linha{margin:4px 0 2px}
.pe-trilho,.pe-pa,.pe-in,.pe-c-pa,.pe-c-in,.pe-c-sem{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pe-gap td{-webkit-print-color-adjust:exact;print-color-adjust:exact}
</style>`;

function celula(st, ref) {
  const sup = ref ? `<sup>${ref}</sup>` : '';
  if (st === 'ok') return `<td class="pe-c pe-c-ok">OK${sup}</td>`;
  if (st === 'parcial') return `<td class="pe-c pe-c-pa">PARC${sup}</td>`;
  if (st === 'inop') return `<td class="pe-c pe-c-in">INOP${sup}</td>`;
  return `<td class="pe-c pe-c-sem">S/R${sup}</td>`;
}

function marcadores(pcfg, calc) {
  return pcfg.zonas.map(zona => {
    const pos = pcfg.zonaPos?.[zona]; if (!pos) return '';
    const z = calc.porZona.find(x => x.zona === zona);
    const cor = !z || z.pct === null ? '#6B7280' : z.pct >= FAIXA_ALTA ? '#DC2626' : z.pct >= FAIXA_MEDIA ? '#D97706' : '#15803D';
    const txt = `${codigoZona(zona)}${z && z.pct !== null ? ` · ${Math.round(z.pct)}%` : ' · s/r'}`;
    return `<g><circle cx="${pos.x}%" cy="${pos.y}%" r="9" fill="${cor}" fill-opacity="0.25"/><circle cx="${pos.x}%" cy="${pos.y}%" r="4.6" fill="${cor}" stroke="#fff" stroke-width="1.4"/><text x="${pos.x}%" y="${pos.y}%" dy="-9" text-anchor="middle" style="font-size:9.5px;font-weight:700;fill:#fff;paint-order:stroke;stroke:#111827;stroke-width:2.6px;stroke-linejoin:round">${escHTML(txt)}</text></g>`;
  }).join('');
}

function graficoZonas(calc) {
  const maxPct = Math.max(20, Math.ceil(Math.max(0, ...calc.porZona.map(z => z.pct ?? 0)) / 10) * 10);
  return calc.porZona.map(z => {
    const wP = z.aferidas ? (z.parcial / z.aferidas) * 100 / maxPct * 100 : 0;
    const wI = z.aferidas ? (z.inop / z.aferidas) * 100 / maxPct * 100 : 0;
    const val = z.pct === null ? 'sem registro' : `<b>${Math.round(z.pct)}%</b> · ${z.parcial} parc · ${z.inop} inop / ${z.aferidas}`;
    const freq = z.faixa ? ` · freq. ${z.faixa}` : '';
    return `<div class="pe-row"><b>${escHTML(codigoZona(z.zona))}</b><span class="pe-trilho"><i class="pe-pa" style="width:${wP.toFixed(1)}%"></i><i class="pe-in" style="width:${wI.toFixed(1)}%"></i></span><span class="pe-val">${val}${freq}${z.sem ? ` · ${z.sem} s/r` : ''}</span></div>`;
  }).join('') + `<div class="pe-leg">Barra = parciais (âmbar) + inoperantes (vermelho) ÷ avaliações aferidas da zona · escala 0–${maxPct}% · parc = parcial, inop = inoperante, s/r = sem registro.</div>`;
}

function destaque(calc) {
  const ord = calc.porZona.filter(z => z.adversos > 0).sort((a, b) => b.adversos - a.adversos);
  if (!ord.length) return '<div class="pe-top">Maior recorrência: nenhum resultado adverso registrado no período.</div>';
  const corte = ord[Math.min(2, ord.length - 1)].adversos;
  const top = ord.filter((z, i) => i < 3 || z.adversos === corte);
  return `<div class="pe-top"><b>Maior recorrência de resultados adversos:</b> ${top.map(z => `${escHTML(codigoZona(z.zona))} (${z.adversos} de ${z.aferidas}${z.pct !== null ? ` · ${Math.round(z.pct)}%` : ''})`).join('; ')}.</div>`;
}

// `versaoCliente` (Marcio, 06/11/2026): recorte definido pelo consultor — zonas incluídas e/ou versão enxuta (sem observações).
// O documento declara o recorte (período, testes, zonas fora) e recebe sufixo -C; os números continuam sendo os do recorte real.
export function gerarConsolidadoPerimetralHTML({ testes, project, pcfg, escopo = 'selecionados', incluirPerim = true, incluirRondas = false, hoje = new Date(), periodoDe = null, periodoAte = null, versaoCliente = null }) {
  const lista = ordenarTestes(Array.isArray(testes) ? testes : []);
  const todasZonas = pcfg?.zonas || [];
  const vc = versaoCliente && typeof versaoCliente === 'object' ? versaoCliente : null;
  const zonas = vc && Array.isArray(vc.zonas) && vc.zonas.length ? todasZonas.filter(z => vc.zonas.includes(z)) : todasZonas;
  const zonasFora = todasZonas.filter(z => !zonas.includes(z));
  const calc = calcularConsolidado(lista, zonas);
  const emissaoISO = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const cob = calcularCobertura(lista, emissaoISO, periodoDe, periodoAte);
  const intervalo = rotuloIntervalo(calc.de, calc.ate);
  const escopoTxt = escopo === 'periodo' ? 'todos os testes do período' : 'testes selecionados';
  const soRondas = !incluirPerim && incluirRondas;
  const titulo = soRondas ? 'Consolidado de Rondas Adicionais' : 'Consolidado de Testes Perimetrais';
  const nome = pcfg?.clienteNome || project.name || '';
  const ymd = `${hoje.getFullYear()}${String(hoje.getMonth() + 1).padStart(2, '0')}${String(hoje.getDate()).padStart(2, '0')}`;
  const numero = `MK-PE-${project.id}-${ymd}${vc ? '-C' : ''}`;
  const nRondas = lista.reduce((a, t) => a + ((t.rondas || []).length), 0);

  // Observações vinculadas ao teste e à zona (somente as que existem).
  const observacoes = [];
  const refs = new Map(); // `${indice}|${zona}` -> n
  lista.forEach((t, i) => zonas.forEach(z => {
    const txt = String(t.zonas?.[z]?.obs ?? '').trim();
    if (txt) { const n = observacoes.length + 1; observacoes.push({ n, t, zona: z, txt }); refs.set(`${i}|${z}`, n); }
  }));

  const comHora = lista.some(t => horaValida(t));
  const contagemDia = {};
  lista.forEach(t => { const k = `${t.data}|${t.turno}`; contagemDia[k] = (contagemDia[k] || 0) + 1; });

  const kpis = incluirPerim
    ? `<div class="pe-kpis">
  <div class="mk-k"><div class="mk-kv">${calc.nTestes}</div><div class="mk-kl">Testes</div><div class="pe-nota-k">registros incluídos</div></div>
  <div class="mk-k"><div class="mk-kv">${calc.avaliacoes}</div><div class="mk-kl">Avaliações de zona</div><div class="pe-nota-k">${calc.nTestes} × ${calc.nZonas} zonas</div></div>
  <div class="mk-k"><div class="mk-kv mk-ok">${calc.ok}</div><div class="mk-kl">Resultados OK</div></div>
  <div class="mk-k"><div class="mk-kv mk-wa">${calc.parcial}</div><div class="mk-kl">Parciais</div></div>
  <div class="mk-k"><div class="mk-kv mk-da">${calc.inop}</div><div class="mk-kl">Inoperantes</div></div>
  <div class="mk-k"><div class="mk-kv">${calc.sem}</div><div class="mk-kl">Sem registro</div><div class="pe-nota-k">fora da taxa</div></div>
  <div class="mk-k"><div class="mk-kv ${cob.incompletos.length ? 'mk-da' : 'mk-ok'}">${cob.cumpridos}/${cob.esperados}</div><div class="mk-kl">Cobertura de turnos</div><div class="pe-nota-k">${cob.incompletos.length ? `${cob.incompletos.length} dia(s) incompleto(s)` : 'todos os dias completos'}</div></div>
  <div class="mk-k"><div class="mk-kv">${calc.taxaOk === null ? '—' : `${num1(calc.taxaOk)}%`}</div><div class="mk-kl">Taxa OK</div><div class="pe-nota-k">${calc.ok} OK ÷ ${calc.aferidas} aferidas</div></div>
</div>`
    : `<div class="pe-kpis"><div class="mk-k"><div class="mk-kv">${calc.nTestes}</div><div class="mk-kl">Testes com rondas</div></div><div class="mk-k"><div class="mk-kv">${nRondas}</div><div class="mk-kl">Rondas adicionais</div></div></div>`;

  const mapaCard = pcfg?.mapaB64
    ? `<div class="pe-card"><div class="pe-h2" style="margin-top:0">Mapa perimetral <span class="mk-mu">· frequência de resultados adversos por zona</span></div>
<div class="pe-map"><img src="${/^data:/.test(pcfg.mapaB64) ? pcfg.mapaB64 : `data:image/jpeg;base64,${pcfg.mapaB64}`}" alt="Mapa ${escHTML(project.id)}"><svg>${marcadores({ ...pcfg, zonas }, calc)}</svg></div>
<div class="pe-leg"><b>●</b> verde &lt;30% · <b>●</b> âmbar 30–59% · <b>●</b> vermelho ≥60% · cinza = sem registro. Cada marcador traz a zona e o percentual de parciais + inoperantes.</div></div>`
    : `<div class="pe-card"><div class="pe-h2" style="margin-top:0">Mapa perimetral</div><div class="mk-mu" style="padding:24px 0;text-align:center">Mapa ainda não cadastrado para este projeto.</div></div>`;
  const graficoCard = `<div class="pe-card"><div class="pe-h2" style="margin-top:0">Frequência de resultados adversos por zona</div>${graficoZonas(calc)}${destaque(calc)}</div>`;
  const criterios = `<div class="pe-crit"><b>Critérios.</b> Teste = um registro do sistema; avaliação = resultado de uma zona em um teste. Taxa OK = OK ÷ avaliações aferidas; "sem registro" não entra no denominador nem conta como OK. As faixas baixa (&lt;30%), média (30–59%) e alta (≥60%) classificam a <b>frequência</b> de resultados parciais + inoperantes no período; não representam nível de risco operacional nem disponibilidade contínua do sistema. <b>Cobertura:</b> a regra é no mínimo 1 teste por turno (Diurno e Noturno), 2 por dia; mais de um por turno é aceito. Dias e turnos sem registro são apontados na matriz${escopo === 'periodo' ? '' : ' (nesta emissão a verificação vale apenas dentro da seleção; ausências podem refletir a seleção parcial)'}. Ausência de registro indica falta de lançamento no sistema, não prova por si só que o teste deixou de ser feito.</div>`;

  const recorte = vc ? `<div class="pe-crit" style="border-left:3px solid #111827"><b>Recorte definido pelo consultor${vc.consultor ? ` (${escHTML(vc.consultor)})` : ''}.</b> Período ${escHTML(intervalo)} · ${calc.nTestes} teste(s) · ${zonas.length} de ${todasZonas.length} zonas${zonasFora.length ? ` · zonas não incluídas neste documento: ${zonasFora.map(escHTML).join(', ')}` : ''}${vc.enxuta ? ' · versão enxuta (sem observações da equipe)' : ''}.${vc.motivo ? ` ${escHTML(vc.motivo)}` : ''}</div>` : '';
  const resumo = incluirPerim ? `${kpis}${recorte}<div class="pe-duas">${mapaCard}${graficoCard}</div>${criterios}` : `${kpis}${recorte}`;

  const colgroup = `<colgroup><col style="width:18mm">${comHora ? '<col style="width:11mm">' : ''}<col style="width:19mm"><col style="width:${zonas.length > 14 ? 40 : 54}mm">${zonas.map(() => '<col>').join('')}</colgroup>`;
  const colunas = 3 + (comHora ? 1 : 0) + zonas.length;
  const avisoLinha = (txt) => `<tr class="pe-gap"><td class="pe-l"><b>${txt.data}</b></td><td class="pe-gap-t" colspan="${colunas - 1}">${txt.msg}</td></tr>`;
  const linhasArr = [];
  const lacunas = (de, ate) => { for (let d = de; d > ate; d = addDia(d, -1)) if (d !== emissaoISO) linhasArr.push(avisoLinha({ data: dataBR(d), msg: `Nenhum teste registrado (esperado: ${TURNOS_ESPERADOS.join(' e ')})` })); };
  if (lista.length && cob.ate > lista[0].data) lacunas(cob.ate, lista[0].data);
  lista.forEach((t, i) => {
    const anterior = i > 0 ? lista[i - 1].data : null;
    const novoDia = anterior !== null && anterior !== t.data;
    if (novoDia) {   // dia anterior terminou: avisa turno faltante; dias vazios entre os dois
      const ultimo = cob.incompletos.find(x => x.data === anterior && !x.nenhum);
      if (ultimo) linhasArr.push(avisoLinha({ data: dataBR(anterior), msg: `Sem registro de teste do turno ${ultimo.faltam.join(' e ')}` }));
      lacunas(addDia(anterior, -1), t.data);
    }
    const dup = contagemDia[`${t.data}|${t.turno}`] > 1 && t.id ? `<br><span class="pe-id">reg. #${escHTML(String(t.id).replace(/[^A-Za-z0-9]/g, '').slice(-4))}</span>` : '';
    linhasArr.push(`<tr${novoDia ? ' class="pe-nd"' : ''}><td class="pe-l"><b>${dataBR(t.data)}</b></td>${comHora ? `<td>${escHTML(horaValida(t) || '—')}</td>` : ''}<td class="pe-l">${escHTML(t.turno || '—')}${dup}</td><td class="pe-l">${escHTML(t.quemFez || '—')}</td>${zonas.map(z => celula(normalizarStatus(t.zonas?.[z]), refs.get(`${i}|${z}`))).join('')}</tr>`);
  });
  if (lista.length) { const u = cob.incompletos.find(x => x.data === lista[lista.length - 1].data && !x.nenhum); if (u) linhasArr.push(avisoLinha({ data: dataBR(u.data), msg: `Sem registro de teste do turno ${u.faltam.join(' e ')}` })); lacunas(addDia(lista[lista.length - 1].data, -1), addDia(cob.de, -1)); }
  const linhas = linhasArr.join('');
  const matriz = incluirPerim ? `<section class="pe-matriz"><table class="pe-mx">${colgroup}<thead>
<tr class="pe-legrow"><th colspan="${colunas}">${escHTML(project.id)} · ${escHTML(intervalo)} · ${escopoTxt} · <b>OK</b> = ok · <b>PARC</b> = parcial · <b>INOP</b> = inoperante · <b>S/R</b> = sem registro · número sobrescrito = observação · linha âmbar = turno/dia sem registro</th></tr>
<tr><th class="pe-l">Data</th>${comHora ? '<th>Hora</th>' : ''}<th class="pe-l">Turno</th><th class="pe-l">Responsável</th>${zonas.map(z => `<th>${escHTML(codigoZona(z))}</th>`).join('')}</tr></thead>
<tbody>${linhas || `<tr><td colspan="${colunas}" class="mk-mu" style="text-align:center;padding:14px">Nenhum teste registrado.</td></tr>`}</tbody></table></section>` : '';

  const obsHTML = incluirPerim && observacoes.length && !(vc && vc.enxuta)
    ? `<h2 class="pe-h2">Observações registradas <span class="mk-mu">· ${observacoes.length} no período</span></h2><ol class="pe-obs" style="list-style:none;padding:0;margin:0;columns:2;column-gap:14px">${observacoes.map(o => `<li><b>${o.n}</b> · ${dataBR(o.t.data)} ${escHTML(o.t.turno || '')}${horaValida(o.t) ? ` ${escHTML(horaValida(o.t))}` : ''} · ${escHTML(codigoZona(o.zona))} (${escHTML(String(o.zona))}) · ${escHTML(o.t.quemFez || '—')}<br>${escHTML(o.txt)}</li>`).join('')}</ol>` : '';

  const rondasLinhas = lista.flatMap(t => (t.rondas || []).map((r, k) => `<tr><td class="pe-l"><b>${dataBR(t.data)}</b></td><td class="pe-l">${escHTML(t.turno || '—')}</td><td>${k + 1}</td><td>${escHTML(r.hora || '—')}</td><td class="pe-l">${escHTML(r.executante || '—')}</td><td class="pe-l">${escHTML(r.obs || '—')}</td></tr>`)).join('');
  const rondasHTML = incluirRondas
    ? `<h2 class="pe-h2" style="${incluirPerim ? 'break-before:page' : ''}">Rondas adicionais registradas nos testes <span class="mk-mu">· ${nRondas} registro(s) — não fazem parte da matriz perimetral</span></h2>
<table class="pe-mx"><colgroup><col style="width:20mm"><col style="width:20mm"><col style="width:10mm"><col style="width:16mm"><col style="width:60mm"><col></colgroup><thead><tr><th class="pe-l">Data</th><th class="pe-l">Turno</th><th>#</th><th>Hora</th><th class="pe-l">Executante</th><th class="pe-l">Observação</th></tr></thead><tbody>${rondasLinhas || `<tr><td colspan="6" class="mk-mu" style="text-align:center;padding:12px">Nenhuma ronda adicional registrada no período.</td></tr>`}</tbody></table>` : '';

  const fim = `<section class="pe-fim"><div><b>Base dos dados.</b> Registros lançados pelas equipes no Moked CheckTest, supervisionados pela Moked Consulting Security.</div><div class="pe-ass"><div class="mk-linha"></div><b>José Fonseca</b> · Consultor de Segurança · Moked Consulting Security · jose.fonseca@moked.com.br</div></section>`;

  return documentoMoked({
    project, titulo,
    subtitulo: `${escHTML(project.id)} · ${escHTML(nome)} · ${escHTML(intervalo)} · ${calc.nTestes} teste(s) · ${escopoTxt}`,
    numero, hoje, fimEmbutido: true,
    rodape: `${numero} · ${titulo} · ${project.id} · ${intervalo}`,
    corpo: `${CSS}${resumo}${matriz}${obsHTML}${rondasHTML}<div class="mk-fecho">${fim}</div>`,
  });
}

// ── Teste Perimetral avulso (Marcio, 14/12/2026): mesmo padrão do consolidado — logo, cores, cabeçalho Moked,
// indicadores, mapa com marcadores e a frequência histórica no mesmo gráfico de barras. A4 paisagem.
const COR_STATUS = { ok: '#15803D', parcial: '#D97706', inop: '#DC2626', sem: '#6B7280' };
const ROTULO_STATUS = { ok: 'OK', parcial: 'Parcial', inop: 'Inoperante', sem: 'Sem registro' };
const CSS_SINGLE = `<style>
.pt-tab{width:100%;border-collapse:collapse;font-size:8.4pt}.pt-tab th{font-size:7.4pt;text-transform:uppercase;color:#6B7280;border-bottom:1.5px solid #111827;padding:3px 4px;text-align:left}
.pt-tab td{border-bottom:1px solid #EEF0F3;padding:3px 4px;vertical-align:top}.pt-tab tr{break-inside:avoid}
.pt-st{display:inline-block;font-size:7.4pt;font-weight:700;padding:1px 6px;border-radius:3px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pt-st-ok{color:#6B7280}.pt-st-parcial{background:#FEF3C7;color:#92400E}.pt-st-inop{background:#FEE2E2;color:#991B1B}.pt-st-sem{background:#F3F4F6;color:#6B7280}
.pt-eq{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:8.4pt;margin-bottom:8px}.pt-eq div{border:1px solid #E5E7EB;border-radius:6px;padding:4px 8px}.pt-eq span{display:block;font-size:7pt;color:#6B7280;text-transform:uppercase}
</style>`;

export function gerarTestePerimetralHTML({ teste, historico = [], project, pcfg, incluirPerim = true, incluirRondas = true, hoje = new Date() }) {
  const zonas = pcfg?.zonas || [];
  const nome = pcfg?.clienteNome || project.name || '';
  const st = Object.fromEntries(zonas.map(z => [z, normalizarStatus(teste.zonas?.[z])]));
  const cont = { ok: 0, parcial: 0, inop: 0, sem: 0 };
  zonas.forEach(z => { cont[st[z]]++; });
  const hora = horaValida(teste);
  const titulo = 'Teste Perimetral Diário';
  const numero = `MK-PT-${project.id}-${String(teste.data || '').replace(/-/g, '')}-${(teste.turno || '').slice(0, 1).toUpperCase()}`;
  const ref = `${dataBR(teste.data)} · ${teste.turno || '—'}${hora ? ` · ${hora}` : ''}`;

  const kpis = `<div class="pe-kpis">
  <div class="mk-k"><div class="mk-kv">${zonas.length}</div><div class="mk-kl">Zonas avaliadas</div></div>
  <div class="mk-k"><div class="mk-kv mk-ok">${cont.ok}</div><div class="mk-kl">OK</div></div>
  <div class="mk-k"><div class="mk-kv mk-wa">${cont.parcial}</div><div class="mk-kl">Parciais</div></div>
  <div class="mk-k"><div class="mk-kv mk-da">${cont.inop}</div><div class="mk-kl">Inoperantes</div></div>
  <div class="mk-k"><div class="mk-kv">${cont.sem}</div><div class="mk-kl">Sem registro</div></div>
  <div class="mk-k"><div class="mk-kv">${(cont.ok + cont.parcial + cont.inop) ? `${num1(cont.ok / (cont.ok + cont.parcial + cont.inop) * 100)}%` : '—'}</div><div class="mk-kl">Taxa OK</div><div class="pe-nota-k">OK ÷ zonas aferidas</div></div>
</div>
<div class="pt-eq"><div><span>Realizou o teste</span><b>${escHTML(teste.quemFez || '—')}</b>${teste.consultor ? ' · Consultor Moked' : ''}</div><div><span>Acompanhou (central)</span><b>${escHTML(teste.centralAcompanhou || '—')}</b></div><div><span>Turno / horário</span><b>${escHTML(teste.turno || '—')}${hora ? ` · ${escHTML(hora)}` : ''}</b></div></div>`;

  const marc = zonas.map(z => {
    const pos = pcfg.zonaPos?.[z]; if (!pos) return '';
    const cor = COR_STATUS[st[z]];
    return `<g><circle cx="${pos.x}%" cy="${pos.y}%" r="9" fill="${cor}" fill-opacity="0.25"/><circle cx="${pos.x}%" cy="${pos.y}%" r="4.6" fill="${cor}" stroke="#fff" stroke-width="1.4"/><text x="${pos.x}%" y="${pos.y}%" dy="-9" text-anchor="middle" style="font-size:9.5px;font-weight:700;fill:#fff;paint-order:stroke;stroke:#111827;stroke-width:2.6px;stroke-linejoin:round">${escHTML(`${codigoZona(z)} · ${ROTULO_STATUS[st[z]]}`)}</text></g>`;
  }).join('');
  const mapaCard = pcfg?.mapaB64
    ? `<div class="pe-card"><div class="pe-h2" style="margin-top:0">Mapa perimetral <span class="mk-mu">· resultado deste teste</span></div>
<div class="pe-map"><img src="${/^data:/.test(pcfg.mapaB64) ? pcfg.mapaB64 : `data:image/jpeg;base64,${pcfg.mapaB64}`}" alt="Mapa ${escHTML(project.id)}"><svg>${marc}</svg></div>
<div class="pe-leg"><b>●</b> verde = OK · <b>●</b> âmbar = parcial · <b>●</b> vermelho = inoperante · cinza = sem registro.</div></div>`
    : `<div class="pe-card"><div class="pe-h2" style="margin-top:0">Mapa perimetral</div><div class="mk-mu" style="padding:24px 0;text-align:center">Mapa ainda não cadastrado para este projeto.</div></div>`;
  const tabela = `<div class="pe-card"><div class="pe-h2" style="margin-top:0">Status das zonas</div><table class="pt-tab"><thead><tr><th style="width:16mm">Zona</th><th style="width:24mm">Status</th><th>Observação</th></tr></thead><tbody>${zonas.map(z => `<tr><td><b>${escHTML(codigoZona(z))}</b></td><td><span class="pt-st pt-st-${st[z]}">${ROTULO_STATUS[st[z]]}</span></td><td>${escHTML(String(teste.zonas?.[z]?.obs || '').trim() || '—')}</td></tr>`).join('')}</tbody></table></div>`;

  const hist = (historico || []).filter(t => t.turno === teste.turno).slice(0, 20);
  const histHTML = hist.length > 1
    ? `<div class="pe-card" style="margin-top:8px"><div class="pe-h2" style="margin-top:0">Frequência histórica de resultados adversos <span class="mk-mu">· últimos ${hist.length} testes do turno ${escHTML(teste.turno || '')}</span></div>${graficoZonas(calcularConsolidado(hist, zonas))}</div>` : '';

  const rondas = teste.rondas || [];
  const rondasHTML = incluirRondas && rondas.length
    ? `<h2 class="pe-h2">Continuidade da ronda <span class="mk-mu">· ${rondas.length} registro(s)</span></h2><table class="pt-tab"><thead><tr><th style="width:10mm">#</th><th style="width:16mm">Hora</th><th style="width:60mm">Executante</th><th>Observação</th></tr></thead><tbody>${rondas.map((r, i) => `<tr><td>${i + 1}</td><td>${escHTML(r.hora || '—')}</td><td>${escHTML(r.executante || '—')}</td><td>${escHTML(r.obs || '—')}</td></tr>`).join('')}</tbody></table>` : '';

  const fim = `<section class="pe-fim"><div><b>Base dos dados.</b> Registro lançado pela equipe no Moked CheckTest, supervisionado pela Moked Consulting Security.</div><div class="pe-ass"><div class="mk-linha"></div><b>José Fonseca</b> · Consultor de Segurança · Moked Consulting Security · jose.fonseca@moked.com.br</div></section>`;
  const corpo = incluirPerim ? `${kpis}<div class="pe-duas">${mapaCard}${tabela}</div>${histHTML}${rondasHTML}` : rondasHTML;

  return documentoMoked({
    project, titulo,
    subtitulo: `${escHTML(project.id)} · ${escHTML(nome)} · ${escHTML(ref)}`,
    numero, hoje, fimEmbutido: true,
    rodape: `${numero} · ${titulo} · ${project.id} · ${ref}`,
    corpo: `${CSS}${CSS_SINGLE}${corpo}<div class="mk-fecho">${fim}</div>`,
  }).replace(/<title>[\s\S]*?<\/title>/, `<title>${escHTML(`${titulo} — ${project.id} — ${dataBR(teste.data)} — ${teste.turno || ''}`)}</title>`);
}
