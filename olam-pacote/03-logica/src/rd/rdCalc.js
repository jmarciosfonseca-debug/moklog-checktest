// MK RD — regras puras do dia em trechos encadeados. Sem React, sem rede: tudo testável.
// Vocabulário: trecho = deslocamento origem→destino; o dia é a corrente de trechos.
// Regra do Marcio: chegar NUNCA abre o próximo trecho. A saída só é cravada quando ele abrir o seguinte.

export const DESTINOS_FIXOS = [
  { codigo: "MK_HOME", rotulo: "MK Home", sub: "Casa" },
  { codigo: "MK_OFFICE", rotulo: "MK Office", sub: "Escritório / diretoria" },
];

export const DESTINOS_PROJETOS = [
  ["MK260A", "Jatinox Matriz"], ["MK260B", "Jatinox Barão"], ["MK260C", "Jatinox Indaiatuba"],
  ["MK311A", "Mega CL Curitiba"], ["MK311B", "Mega CL Itajaí"],
  ["MK505", "Klog Guarulhos"],
  ["MK601", "Golgi Cajamar"], ["MK602", "Golgi Mauá I"], ["MK604", "Golgi Jundiaí"],
  ["MK605", "Golgi Dutra"], ["MK606", "Golgi Duque de Caxias"], ["MK607", "Golgi Brasília"],
].map(([codigo, sub]) => ({ codigo, rotulo: codigo, sub }));

export const normalizarCodigoNovo = (entrada) => {
  const puro = String(entrada || "").toUpperCase().replace(/^MK[\s-]*/, "").replace(/[^A-Z0-9]/g, "");
  return puro ? "MK" + puro : null;
};

// Cascata do seletor: fixos + rotina + fora da rotina já visitados (memória).
export function listarDestinos(memoria) {
  const extras = (memoria?.destinosExtras || []).map((d) => ({ codigo: d.codigo, rotulo: d.codigo, sub: d.sub || "Fora da rotina" }));
  return [...DESTINOS_FIXOS, ...DESTINOS_PROJETOS, ...extras];
}

// Destinos em cascata (Marcio, 06/12/2026): casa e escritório sempre à vista; os projetos ficam dentro da sua área
// (Jatinox, Mega, Klog, Golgi) e abrem com um toque. Projeto fora da lista vai para "Outros".
const AREAS = [["jatinox", "Jatinox"], ["mega", "Mega"], ["klog", "Klog"], ["golgi", "Golgi"]];
export function gruposDeDestino(memoria) {
  const todos = listarDestinos(memoria);
  const fixos = todos.filter((d) => DESTINOS_FIXOS.some((f) => f.codigo === d.codigo));
  const resto = todos.filter((d) => !fixos.includes(d));
  const areaDe = (d) => (AREAS.find(([, nome]) => String(d.sub || "").toLowerCase().startsWith(nome.toLowerCase())) || ["outros"])[0];
  const grupos = [...AREAS, ["outros", "Outros"]].map(([id, rotulo]) => ({ id, rotulo, itens: resto.filter((d) => areaDe(d) === id) })).filter((g) => g.itens.length);
  return { fixos, grupos };
}
export const grupoDoDestino = (memoria, codigo) => (gruposDeDestino(memoria).grupos.find((g) => g.itens.some((d) => d.codigo === codigo)) || {}).id || null;

export const rotuloDestino = (memoria, codigo) =>
  listarDestinos(memoria).find((d) => d.codigo === codigo)?.rotulo || codigo;

export const novoIdTrecho = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : null; };
export const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const kmFmt = (v) => (v == null ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " km");

export function kmDoTrecho(t) {
  // Km em branco é "não informado", nunca zero: sem os dois números não há km rodado.
  if (t?.kmInicial == null || t.kmInicial === "" || t?.kmFinal == null || t.kmFinal === "") return null;
  const a = num(t?.kmInicial), b = num(t?.kmFinal);
  if (a == null || b == null) return null;
  return b >= a ? Math.round((b - a) * 10) / 10 : null;
}

export const trechoAberto = (dia) => (dia?.trechos || []).find((t) => !t.chegada) || null;
export const ultimoFechado = (dia) => [...(dia?.trechos || [])].reverse().find((t) => t.chegada) || null;

// Km inicial herdado do km final do trecho anterior (editável na tela).
export const herdarKmInicial = (dia) => { const k = ultimoFechado(dia)?.kmFinal; return k == null || k === "" ? null : num(k); };

// Onde o consultor está agora (destino do último trecho fechado) — vira a origem do próximo.
export const origemAtual = (dia) => ultimoFechado(dia)?.destino || "MK_HOME";

const chaveRota = (origem, destino) => origem + ">" + destino;

// Memória viva: média de km por rota e pedágios da última viagem. Edição do consultor atualiza a memória.
export function projetarKmFinal(memoria, origem, destino, kmInicial) {
  const base = num(kmInicial);
  if (base == null) return null;
  const rota = memoria?.rotas?.[chaveRota(origem, destino)];
  const inversa = memoria?.rotas?.[chaveRota(destino, origem)];
  const kmRef = rota?.kmMedia ?? inversa?.kmMedia;
  return kmRef == null ? null : Math.round((base + kmRef) * 10) / 10;
}

export function pedagiosSugeridos(memoria, origem, destino) {
  const rota = memoria?.rotas?.[chaveRota(origem, destino)];
  const inversa = memoria?.rotas?.[chaveRota(destino, origem)];
  return (rota?.pedagios || inversa?.pedagios || []).map((p) => ({ ...p }));
}

// Chamado quando um trecho fecha: grava km e pedágios reais daquela rota.
export function memoriaAposTrecho(memoria, trecho) {
  const km = kmDoTrecho(trecho);
  const m = { ...(memoria || {}), rotas: { ...(memoria?.rotas || {}) } };
  const chave = chaveRota(trecho.origem, trecho.destino);
  const antes = m.rotas[chave] || { viagens: 0, kmMedia: null };
  const viagens = antes.viagens + 1;
  m.rotas[chave] = {
    viagens,
    kmMedia: km == null ? antes.kmMedia : Math.round(((antes.kmMedia ?? km) * antes.viagens + km) / viagens * 10) / 10,
    pedagios: (trecho.pedagios || []).filter((p) => num(p.valor) != null).map((p) => ({ descricao: p.descricao || "Pedágio", valor: num(p.valor) })),
  };
  if (!listarDestinos(m).some((d) => d.codigo === trecho.destino))
    m.destinosExtras = [...(m.destinosExtras || []), { codigo: trecho.destino, sub: "Fora da rotina" }];
  return m;
}

// Tratativas: "aberto" vira lembrete na próxima visita ao projeto; "finalizado" dá baixa; sem marca não gera nada.
export function pendenciasDoDestino(memoria, destino) {
  return (memoria?.pendencias?.[destino] || []).map((p) => ({ ...p }));
}

export function memoriaAposVisita(memoria, destino, atividades, dataDia) {
  const m = { ...(memoria || {}), pendencias: { ...(memoria?.pendencias || {}) } };
  const anteriores = m.pendencias[destino] || [];
  const finalizadas = new Set((atividades || []).filter((a) => a.status === "finalizado").map((a) => a.texto));
  const mantidas = anteriores.filter((p) => !finalizadas.has(p.texto) && !(atividades || []).some((a) => a.texto === p.texto));
  const novas = (atividades || []).filter((a) => a.status === "aberto").map((a) => ({ texto: a.texto, desde: a.desde || dataDia }));
  m.pendencias[destino] = [...mantidas, ...novas].slice(0, 30);
  if (!m.pendencias[destino].length) delete m.pendencias[destino];
  return m;
}

const hhmm = (iso) => (iso ? String(iso).slice(11, 16) : "—");
export const horaDe = (marco) => hhmm(marco?.em);

// Permanência no cliente = da chegada do trecho N até a abertura do trecho N+1.
export function permanencias(dia) {
  const ts = dia?.trechos || [];
  return ts.map((t, i) => {
    const prox = ts[i + 1];
    if (!t.chegada || !prox?.abertura) return null;
    const ms = new Date(prox.abertura.em) - new Date(t.chegada.em);
    return ms >= 0 ? Math.round(ms / 60000) : null;
  });
}

// Tempo GERAL do trecho (Marcio, 07/12/2026): da saída até a abertura do próximo trecho — viagem + tempo no local.
// Abriu em casa 05:09 e abriu a volta 11:46 → 6h37 dedicadas, não importa a hora digitada na chegada.
export function dedicacoes(dia) {
  const ts = dia?.trechos || [];
  return ts.map((t, i) => {
    const prox = ts[i + 1];
    if (!t.abertura || !prox?.abertura) return null;
    const ms = new Date(prox.abertura.em) - new Date(t.abertura.em);
    return ms >= 0 ? Math.round(ms / 60000) : null;
  });
}

export const minutosFmt = (min) => (min == null ? "—" : Math.floor(min / 60) + "h" + String(min % 60).padStart(2, "0"));

export function totaisDoDia(dia) {
  const ts = dia?.trechos || [];
  const km = ts.reduce((a, t) => a + (kmDoTrecho(t) || 0), 0);
  const pedagios = ts.reduce((a, t) => a + (t.pedagios || []).reduce((s, p) => s + (num(p.valor) || 0), 0), 0);
  const gastos = ts.reduce((a, t) => a + (t.gastos || []).reduce((s, g) => s + (num(g.valor) || 0), 0), 0);
  const inicio = ts[0]?.abertura?.em || null, fim = ultimoFechado(dia)?.chegada?.em || null;
  return { km: Math.round(km * 10) / 10, pedagios, gastos, inicio, fim, trechos: ts.length };
}

export const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const dataBR = (iso) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "—");

// ── Lançamento retroativo e edição completa do dia (05/12/2026) ────────────────────────────────
// Dia esquecido não pode se perder: o consultor lança depois, com a hora DIGITADA (nada de relógio
// do aparelho) e sem GPS. Tudo que entra assim fica marcado para auditoria.
export const RETRO_DIAS_PADRAO = 45;
export const retroDias = (memoria) => { const n = parseInt(memoria?.config?.retroDias, 10); return n >= 1 && n <= 365 ? n : RETRO_DIAS_PADRAO; };
export const diasEntre = (deISO, ateISO) => Math.round((Date.parse(ateISO + "T12:00:00Z") - Date.parse(deISO + "T12:00:00Z")) / 86400000);
export const somarDiasISO = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Pode lançar este dia agora? Só passado, e até `limite` dias atrás (o limite muda em Configurar).
export function avaliarRetro(dataISO, hoje, limite = RETRO_DIAS_PADRAO) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataISO || "")) || isNaN(Date.parse(dataISO))) return { ok: false, motivo: "Escolha a data do RD." };
  if (dataISO > hoje) return { ok: false, motivo: "Data futura não entra: o RD é do que já aconteceu." };
  if (dataISO === hoje) return { ok: true, hoje: true };
  const atras = diasEntre(dataISO, hoje);
  if (atras > limite) return { ok: false, motivo: `Este dia foi há ${atras} dias. O limite para lançamento retroativo é de ${limite} dias (muda em Configurar).` };
  return { ok: true, atras };
}

export const ehRetroativo = (t) => !!(t && (t.lancadoEm || t.abertura?.retro));
// "lançado em 05/12 às 12:07 (retroativo)" — a hora REAL em que o trecho foi digitado.
export const seloRetro = (t) => (t?.lancadoEm ? `lançado em ${t.lancadoEm.slice(8, 10)}/${t.lancadoEm.slice(5, 7)} às ${t.lancadoEm.slice(11, 16)} (retroativo)` : ehRetroativo(t) ? "retroativo" : "");

const ehHomeOffice = (t) => t.origem === "MK_HOME" && t.destino === "MK_HOME";
// andamento = saiu e ainda não fechou · incompleto = fechou sem km (não entra no reembolso) · completo.
export function statusTrecho(t) {
  if (!t?.chegada) return "andamento";
  if (ehHomeOffice(t)) return "completo";
  return kmDoTrecho(t) != null ? "completo" : "incompleto";
}

export function removerTrecho(dia, id) { return { ...dia, trechos: (dia?.trechos || []).filter((t) => t.id !== id) }; }
export function moverTrecho(dia, id, delta) {
  const ts = [...(dia?.trechos || [])], i = ts.findIndex((t) => t.id === id), j = i + delta;
  if (i < 0 || j < 0 || j >= ts.length) return dia;
  [ts[i], ts[j]] = [ts[j], ts[i]];
  return { ...dia, trechos: ts };
}

// Último km final registrado ANTES de um dia (para avisar quando o km inicial vem menor que ele).
export function ultimoKmAntes(dias, dataISO) {
  const antes = (dias || []).filter((d) => d?.data && d.data < dataISO).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  for (const d of antes) for (const t of [...(d.trechos || [])].reverse()) { const k = t.kmFinal == null || t.kmFinal === "" ? null : num(t.kmFinal); if (k != null && k > 0) return { km: k, data: d.data }; }
  return null;
}

// Atalhos de período da pasta de arquivados (06/12/2026): semana e mês fechados, além do período de fechamento.
// Semana = segunda a domingo. Tudo em data local AAAA-MM-DD, sem depender de fuso.
export function atalhosDePeriodo(hoje, periodoDeFechamento = null) {
  const d = (iso, q) => { const x = new Date(iso + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + q); return x.toISOString().slice(0, 10); };
  const dow = (new Date(hoje + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = segunda
  const seg = d(hoje, -dow);
  const iniMes = hoje.slice(0, 8) + "01", fimMesAnt = d(iniMes, -1);
  return [
    ...(periodoDeFechamento ? [["Período atual", periodoDeFechamento]] : []),
    ["Esta semana", { de: seg, ate: hoje }],
    ["Semana passada", { de: d(seg, -7), ate: d(seg, -1) }],
    ["Este mês", { de: iniMes, ate: hoje }],
    ["Mês passado", { de: fimMesAnt.slice(0, 8) + "01", ate: fimMesAnt }],
  ];
}
