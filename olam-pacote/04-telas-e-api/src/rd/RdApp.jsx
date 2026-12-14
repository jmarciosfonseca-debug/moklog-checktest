// MK RD — padrão aprovado pelo Marcio (15/10):
// • abrir o RD é SEMPRE o painel de iniciar a próxima visita (tela 0); dia arquivado vira uma
//   linha discreta e vive na pasta de RDs arquivados — abrir um destino reabre o dia sozinho;
// • visita enxuta no modelo 2C: 4 chavinhas (administração, equipe, emp. de segurança e
//   seg. eletrônica) com caixa de texto que cresce em cascata + lembrete + observações. Só;
// • consulta é LEITURA (texto corrido, estilo 2C); o formulário aparece só no "Editar";
// • pasta com período De/Até, resumo na hora e consolidado do intervalo.
// 05/12/2026 — dia esquecido não se perde:
// • "Lançar dia anterior": escolhe a data, monta o dia com o mesmo fluxo e DIGITA as horas (sem GPS);
//   tudo fica marcado como retroativo, com a hora real do lançamento gravada;
// • dia em aberto de outra data abre para trabalhar (não só para consulta) e aparece em "Dias em aberto";
// • edição completa do trecho: origem, destino, ordem e apagar; cada trecho é uma cascata que minimiza;
// • o período (abre dia 20, fecha dia 19) fica sempre à vista.
import { useEffect, useMemo, useRef, useState } from "react";
import { criarRdStore } from "./rdStore";
import { criarMarco, linkMapa, marcoComLocal, marcoManual, agoraLocalISO } from "./rdGeo";
import { imprimirRd } from "./rdPdf";
import { imprimirConsolidado, consolidarPeriodo } from "./rdConsolidado";
import { ciclo, cicloDaData, ehUltimoDiaDoCiclo, mesesDoAno, nomeMes, ANOS_PASTA, csvDoCiclo, csvDetalhado, resumoCiclo } from "./rdCiclo";
import { comprimirFoto, novoIdFoto } from "./rdFoto";
import { equipeParaRd } from "./rdEquipe";
import {
  listarDestinos, atalhosDePeriodo, gruposDeDestino, grupoDoDestino, rotuloDestino, normalizarCodigoNovo, novoIdTrecho, hojeISO, dataBR,
  trechoAberto, ultimoFechado, origemAtual, herdarKmInicial, kmDoTrecho, projetarKmFinal,
  pedagiosSugeridos, memoriaAposTrecho, pendenciasDoDestino, memoriaAposVisita,
  totaisDoDia, dedicacoes, minutosFmt, horaDe, brl, kmFmt,
  retroDias, avaliarRetro, ehRetroativo, seloRetro, statusTrecho, removerTrecho, moverTrecho, ultimoKmAntes, somarDiasISO,
} from "./rdCalc";
import "./rd.css";

const chaveDraft = (uid, data) => `rd:v1:${uid}:${data}`;
const comHora = (marco, hhmm) => (!marco || !/^\d{2}:\d{2}$/.test(hhmm) ? marco : { ...marco, em: marco.em.slice(0, 11) + hhmm + marco.em.slice(16), editado: true });
// `lugar` = código do local da marcação (origem na saída, destino na chegada): sem localização do aparelho, entra o endereço do cadastro.
const Marco = ({ rotulo, marco: bruto, onHora, lugar }) => { const marco = marcoComLocal(bruto, lugar); return !marco ? null : (
  <p className="rd-marco">{rotulo} {onHora
    ? <input className="rd-hora" type="time" aria-label={"Horário " + rotulo.toLowerCase()} value={horaDe(marco)} onChange={(e) => onHora(comHora(bruto, e.target.value))} />
    : <strong>{horaDe(marco)}</strong>}{marco.endereco ? ` · ${marco.endereco}` : ""}{marco.cadastro ? <em className="rd-cad"> (endereço do cadastro)</em> : null}{marco.gps ? <> · <a href={linkMapa(marco.gps)} target="_blank" rel="noopener noreferrer">mapa</a></> : marco.retro ? " · sem localização (retroativo)" : " · sem localização"}</p>
); };

// Chavinhas da visita (modelo 2C). Guardadas como atividades com tag: "Rótulo — texto".
const TRATATIVAS_PADRAO = [
  ["adm", "Contato com a administração", "Administração"],
  ["equipe", "Contato com a equipe", "Equipe"],
  ["segemp", "Contato com emp. de segurança", "Emp. de segurança"],
  ["segel", "Contato com seg. eletrônica", "Seg. eletrônica"],
];
const obsDaTag = (t, tag, rotulo) => { const a = (t.atividades || []).find((x) => x.tag === tag); if (!a) return null; return a.texto.startsWith(rotulo + " — ") ? a.texto.slice(rotulo.length + 3) : ""; };
// Caixa em cascata: o nº de linhas acompanha o texto (nunca rola para o lado).
const HORA_OK = /^\d{2}:\d{2}$/;
const linhasDe = (s) => Math.min(10, Math.max(2, Math.ceil(String(s || "").length / 38) + (String(s || "").split("\n").length - 1)));

// Km rodado em tempo real: número a partir do que está digitado no painel.
const kmNum = (v) => { if (v == null || v === "") return null; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const rodadoEntre = (ini, fim) => { const a = kmNum(ini), b = kmNum(fim); return a != null && b != null && b >= a ? b - a : null; };

export default function RdApp({ auth, onBack, dark = true, criarMarcoFn = criarMarco, comprimirFotoFn = comprimirFoto }) {
  const store = useMemo(() => criarRdStore(auth), [auth]);
  const uid = auth?.currentUser?.uid || "anon";
  const [data, setData] = useState(hojeISO());
  const [dia, setDia] = useState(null), [diaRev, setDiaRev] = useState(0);
  const [mem, setMem] = useState(null), [memRev, setMemRev] = useState(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [kmPartida, setKmPartida] = useState(null);     // km inicial do próximo trecho (null = herdado)
  const [veiculo, setVeiculo] = useState(null);         // null = último usado
  const [novoCodigo, setNovoCodigo] = useState(null);   // "MK novo…" aberto
  const [kmChegada, setKmChegada] = useState(null);     // null = projeção cravada
  const [lembreteNovo, setLembreteNovo] = useState("");
  const [atividadeNova, setAtividadeNova] = useState("");  // registro de atividade em casa (home office)
  const [config, setConfig] = useState(false);
  const [dias, setDias] = useState([]);
  const [pronto, setPronto] = useState(false);
  const [expandido, setExpandido] = useState(null);   // trecho antigo aberto na linha do dia
  const [editTrecho, setEditTrecho] = useState(null); // trecho em edição (formulário); fora dele, leitura
  const [arquivo, setArquivo] = useState(false);      // pasta "RDs arquivados"
  const [consulta, setConsulta] = useState(false);    // RD aberto pela pasta (modo leitura)
  const [per, setPer] = useState(null);               // período da pasta {de, ate}
  const [perDias, setPerDias] = useState(null);       // dias completos do período (para resumo e consolidado)
  const [pasta, setPasta] = useState(null);           // pasta mensal aberta {ano, mes} (ciclo 20→19)
  const [anoAberto, setAnoAberto] = useState(null);   // ano expandido na lista de pastas
  const cfgTimer = useRef(null);                      // a configuração salva sozinha (debounce)
  const [horaSaida, setHoraSaida] = useState(null);   // retroativo: hora digitada da saída do próximo trecho (null = sugerida)
  const [horaChegada, setHoraChegada] = useState(""); // retroativo: hora digitada da chegada do trecho aberto
  const [retroPainel, setRetroPainel] = useState(false), [retroData, setRetroData] = useState(""); // "Lançar dia anterior"
  const [kmAnterior, setKmAnterior] = useState(null); // { km, data }: último km final registrado antes deste dia
  const [recolhido, setRecolhido] = useState(false);  // cascata do trecho atual minimizada
  const [sairDeNovo, setSairDeNovo] = useState(false);
  const tema = "rd" + (dark ? "" : " rd-claro");      // acompanha o tema do app

  async function run(fn) { if (busy) return; setBusy(true); setError(""); setNotice(""); try { await fn(); } catch (e) { setError(e.message || "Não foi possível concluir. Rascunho local preservado."); } finally { setBusy(false); } }

  useEffect(() => { let on = true; (async () => {
    setPronto(false);
    setHoraSaida(null); setHoraChegada(""); setRecolhido(false); setSairDeNovo(false); setExpandido(null); setEditTrecho(null); setKmPartida(null); setKmChegada(null); setKmAnterior(null);
    try {
      const r = await store.ler(data);
      if (!on) return;
      setDia(r.dia || { data, estado: "aberto", trechos: [] }); setDiaRev(r.dia?.revisao || 0);
      setMem(r.memoria || {}); setMemRev(r.memoria?.revisao || 0);
      try { const d = await store.dias(); if (on) setDias(d.dias || []); } catch { /* histórico é opcional */ }
    } catch (e) {
      if (!on) return;
      let local = null; try { local = JSON.parse(localStorage.getItem(chaveDraft(uid, data)) || "null"); } catch { local = null; }
      setDia(local?.dia || { data, estado: "aberto", trechos: [] }); setMem(local?.mem || {});
      setError(e.message + (local ? " Mostrando o rascunho deste aparelho." : ""));
    }
    if (on) setPronto(true);
    // Último km final antes deste dia (aviso de km inicial menor). Opcional: sem rede, segue sem o aviso.
    try { const r = await store.periodo(somarDiasISO(data, -30), somarDiasISO(data, -1)); if (on) setKmAnterior(ultimoKmAntes(r.dias || [], data)); } catch { /* sem aviso */ }
  })(); return () => { on = false; }; }, [store, data, uid]);

  useEffect(() => { if (pronto && dia) { try { localStorage.setItem(chaveDraft(uid, data), JSON.stringify({ dia, mem })); } catch { /* sem espaço: segue */ } } }, [dia, mem, pronto, uid, data]);

  async function salvar(novoDia, novaMem) {
    const payload = { data, revisao: diaRev, dia: novoDia, ...(novaMem ? { memoria: novaMem, memoriaRevisao: memRev } : {}) };
    const r = await store.salvar(payload);
    setDia(r.dia); setDiaRev(r.dia.revisao);
    if (r.memoria) { setMem(r.memoria); setMemRev(r.memoria.revisao); }
    return r;
  }

  const aberto = trechoAberto(dia);
  const estou = origemAtual(dia);
  const fechadoAtual = ultimoFechado(dia);
  const destinos = listarDestinos(mem);
  // Área aberta na cascata de destinos: undefined = automática (a área onde você está); null = todas fechadas.
  const [grupoAberto, setGrupoAberto] = useState(() => { try { const v = localStorage.getItem("rd:area"); return v === null ? undefined : v || null; } catch { return undefined; } });
  const abrirGrupo = (id) => { setGrupoAberto(id); try { localStorage.setItem("rd:area", id || ""); } catch { /* sem armazenamento: só nesta sessão */ } };
  const hoje = data === hojeISO();
  const retro = data < hojeISO();   // dia que já passou: horas digitadas, sem GPS, tudo marcado como retroativo
  const horaSaidaEfetiva = horaSaida != null ? horaSaida : (HORA_OK.test(horaDe(ultimoFechado(dia)?.chegada)) ? horaDe(ultimoFechado(dia).chegada) : "06:00");
  const irPara = (d) => { setArquivo(false); setConsulta(false); setConfig(false); setRetroPainel(false); setError(""); setNotice(""); setData(d); };
  const mudarTrecho = (id, patch) => setDia((d) => ({ ...d, trechos: d.trechos.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  // IMPORTANTE: os blocos abaixo são FUNÇÕES de render (chamadas direto no JSX), nunca componentes
  // declarados dentro do RdApp. Componente interno ganha identidade nova a cada render: o React
  // desmonta e remonta os inputs a cada letra digitada e o teclado do celular cai (bug de campo 15/10).
  const renderComprovante = (item, onFoto) => item.fotoId
    ? <button className="rd-comprovante ok" title="Comprovante anexado — toque para remover" onClick={() => { if (window.confirm("Remover o comprovante deste lançamento?")) onFoto(null); }}>✓ 📎</button>
    : <label className="rd-comprovante" title="Anexar comprovante (foto)">📎<input type="file" accept="image/*" capture="environment" aria-label="Anexar comprovante" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; run(async () => { const b64 = await comprimirFotoFn(f); const fotoId = novoIdFoto(); await store.salvarFoto(fotoId, b64); onFoto(fotoId); setNotice("Comprovante anexado."); }); }} /></label>;

  // Um toque no destino abre o trecho na hora (km herdado, veículo lembrado, GPS cravado).
  // Dia já arquivado? Reabre sozinho e a linha continua (trecho 3, 4…) — arquiva de novo no fim.
  async function abrirPara(destino) {
    const kmInicial = kmPartida != null && kmPartida !== "" ? kmPartida : (herdarKmInicial(dia) ?? "");
    if (retro && !HORA_OK.test(horaSaidaEfetiva)) { setError("Informe a hora de saída deste trecho."); return; }
    const marco = retro ? marcoManual(data, horaSaidaEfetiva) : await criarMarcoFn();
    const t = {
      id: novoIdTrecho(), origem: estou, destino, veiculo: veiculo || ultimoFechado(dia)?.veiculo || "carro",
      kmInicial: kmInicial === "" ? null : kmInicial, kmFinal: null,
      abertura: marco, chegada: null,
      pedagios: pedagiosSugeridos(mem, estou, destino), gastos: [], atividades: [], obs: "",
      ...(retro ? { lancadoEm: agoraLocalISO() } : {}),   // hora REAL do lançamento (auditoria)
    };
    const reabriu = dia.estado === "fechado";
    const novoDia = { ...dia, estado: "aberto", ...(retro ? { retroativo: true } : {}), trechos: [...dia.trechos, t] };
    setDia(novoDia); setKmPartida(null); setNovoCodigo(null); setKmChegada(null); setHoraSaida(null); setHoraChegada(""); setRecolhido(false); setSairDeNovo(false);
    await salvar(novoDia);
    setNotice(retro ? `Trecho para ${rotuloDestino(mem, destino)} lançado com saída às ${horaDe(marco)} (retroativo, sem localização). Agora informe a chegada.`
      : `Trecho aberto para ${rotuloDestino(mem, destino)} às ${horaDe(marco)}${marco.gps ? "" : " (sem localização)"}.${reabriu ? " O dia reabriu e continua a linha — arquive de novo no fim." : ""}`);
  }

  const projecaoAberto = aberto ? projetarKmFinal(mem, aberto.origem, aberto.destino, aberto.kmInicial) : null;
  // Km final já vem CRAVADO pela projeção da rota: é só conferir no painel e fechar — ou corrigir o número.
  const kmFinalEfetivo = kmChegada != null ? kmChegada : (aberto?.kmFinal != null && aberto.kmFinal !== "" ? String(aberto.kmFinal) : (projecaoAberto != null ? String(projecaoAberto) : ""));

  async function fecharTrecho() {
    const homeOffice = aberto.origem === "MK_HOME" && aberto.destino === "MK_HOME";   // sem deslocamento: km é opcional
    if (kmFinalEfetivo === "" && !homeOffice) {
      if (!retro) { setError("Informe o km final do painel."); return; }
      // No retroativo o km pode ter ficado em branco no RD original: fecha, mas avisa que não entra no reembolso.
      if (!window.confirm("Fechar este trecho SEM o km final? Sem ele o trecho não entra no reembolso de km.")) return;
    }
    if (retro) {
      if (!HORA_OK.test(horaChegada)) { setError("Informe a hora de chegada deste trecho."); return; }
      if (horaChegada < horaDe(aberto.abertura)) { setError("A chegada não pode ser antes da saída."); return; }
    }
    const marco = retro ? marcoManual(data, horaChegada) : await criarMarcoFn();
    const t = { ...aberto, kmFinal: kmFinalEfetivo === "" ? null : kmFinalEfetivo, chegada: marco };
    const novoDia = { ...dia, trechos: dia.trechos.map((x) => (x.id === t.id ? t : x)) };
    const novaMem = memoriaAposTrecho(mem, t);
    setDia(novoDia); setMem(novaMem); setKmChegada(null); setHoraChegada(""); setHoraSaida(null); setRecolhido(false);
    await salvar(novoDia, novaMem);
    setNotice(retro ? `Chegada em ${rotuloDestino(mem, t.destino)} lançada às ${horaDe(marco)} (retroativo).` : `Chegada em ${rotuloDestino(mem, t.destino)} cravada às ${horaDe(marco)}.`);
  }

  // Fluxo fluido (Marcio, 07/12/2026): o trecho NÃO fecha na chegada — fecha quando ele escolhe o próximo destino
  // (volta para casa ou outro projeto). Um toque: fecha este com o km do painel e abre o seguinte com o mesmo km.
  async function fecharEAbrir(destino) {
    if (kmFinalEfetivo === "") { setError("Informe o km do painel (km final deste trecho) antes de escolher o destino."); return; }
    const marco = await criarMarcoFn();
    const fechado = { ...aberto, kmFinal: kmFinalEfetivo, chegada: aberto.chegada || marco };
    const novaMem = memoriaAposTrecho(mem, fechado);
    const t = {
      id: novoIdTrecho(), origem: fechado.destino, destino, veiculo: veiculo || fechado.veiculo || "carro",
      kmInicial: kmFinalEfetivo, kmFinal: null, abertura: marco, chegada: null,
      pedagios: pedagiosSugeridos(novaMem, fechado.destino, destino), gastos: [], atividades: [], obs: "",
    };
    const novoDia = { ...dia, estado: "aberto", trechos: [...dia.trechos.map((x) => (x.id === fechado.id ? fechado : x)), t] };
    setDia(novoDia); setMem(novaMem); setKmPartida(null); setNovoCodigo(null); setKmChegada(null); setRecolhido(false); setExpandido(null); setEditTrecho(null);
    await salvar(novoDia, novaMem);
    setNotice(`Trecho para ${rotuloDestino(mem, fechado.destino)} fechado com ${kmFinalEfetivo} km. Aberto o trecho para ${rotuloDestino(mem, destino)} às ${horaDe(marco)}.`);
  }

  // "Salvar e continuar depois": guarda o que já foi digitado (km, pedágios, contatos) e minimiza a cascata.
  async function salvarParaDepois() {
    const comKm = aberto && kmChegada != null && kmChegada !== "" ? { ...dia, trechos: dia.trechos.map((x) => (x.id === aberto.id ? { ...x, kmFinal: kmChegada } : x)) } : dia;
    await salvar(comKm); setRecolhido(true);
    setNotice(aberto ? "Trecho salvo e arquivado. Fica aqui para ver e continuar — nada se perde." : "Salvo. Você pode continuar depois.");
  }
  async function apagarTrecho(t, i) {
    if (!window.confirm(`Apagar o trecho ${i + 1} (${rotuloDestino(mem, t.origem)} → ${rotuloDestino(mem, t.destino)})? O km, os pedágios e os contatos deste trecho saem do RD.`)) return;
    const novoDia = removerTrecho(dia, t.id);
    setDia(novoDia); setEditTrecho(null); setExpandido(null); setKmChegada(null); setHoraChegada("");
    await salvar(novoDia); setNotice(`Trecho ${i + 1} apagado.`);
  }
  async function moverTrechoDe(t, delta) {
    const novoDia = moverTrecho(dia, t.id, delta);
    if (novoDia === dia) return;
    setDia(novoDia); await salvar(novoDia); setNotice("Ordem dos trechos atualizada.");
  }
  function abrirRetro() {
    const r = avaliarRetro(retroData, hojeISO(), retroDias(mem));
    if (!r.ok) { setError(r.motivo); return; }
    if (!r.hoje) { const c = cicloDaData(retroData, diaFechamento()); if (c.ate < hojeISO() && !window.confirm(`A pasta de ${c.nome} fechou em ${dataBR(c.ate)}. O RD de ${dataBR(retroData)} entra nela e o consolidado desse mês muda. Lançar mesmo assim?`)) return; }
    irPara(retroData); setRetroData("");
  }

  const diaFechamento = () => { const d = parseInt(mem?.config?.fechamentoDia, 10); return d >= 1 && d <= 28 ? d : 19; };
  // Período = ciclo mensal (abre no dia seguinte ao fechamento, fecha no dia de fechamento, ajustado a dia útil).
  const periodoAtual = (ate) => { const c = cicloDaData(ate, diaFechamento()); return { de: c.de, ate: c.ate }; };
  async function imprimirComFotos(d, m) {
    const ids = (d.trechos || []).flatMap((t) => [...(t.pedagios || []), ...(t.gastos || [])]).map((x) => x.fotoId).filter(Boolean);
    let fotos = {};
    if (ids.length) { try { fotos = (await store.lerFotos(ids.slice(0, 40))).fotos || {}; } catch { fotos = {}; } }
    imprimirRd(d, m, auth?.currentUser?.email || "", fotos);
  }
  async function fecharDia() {
    const ultimoDoCiclo = !retro && ehUltimoDiaDoCiclo(data, diaFechamento());   // dia retroativo não dispara o consolidado sozinho
    // Confirmação do km final do dia antes de arquivar: "quilometragem final está correta?"
    const ultimoT = dia.trechos[dia.trechos.length - 1];
    const perguntaKm = ultimoT?.kmFinal != null && ultimoT.kmFinal !== "" ? `Km final do dia: ${ultimoT.kmFinal} — confere com o painel?\n\n` : "";
    if (!window.confirm(perguntaKm + `Concluir e enviar o RD de ${dataBR(data)}? Ele será gerado e ficará salvo na pasta ${cicloDaData(data, diaFechamento()).nome} (RDs arquivados).` + (ultimoDoCiclo ? "\n\nHoje é o dia de fechamento do período: o consolidado do mês também será gerado." : ""))) return;
    let novaMem = mem;
    for (const t of dia.trechos) if ((t.atividades || []).length) novaMem = memoriaAposVisita(novaMem, t.destino, t.atividades, data);
    const novoDia = { ...dia, estado: "fechado" };
    // Primeiro GRAVA; só então a tela diz "arquivado".
    await salvar(novoDia, novaMem);
    try { const d = await store.dias(); setDias(d.dias || []); } catch { /* lista atualiza na próxima */ }
    abrirPasta(data); // já leva para a pastinha DO DIA (pela data do RD, não a do lançamento), com o aviso
    setNotice(`RD de ${dataBR(data)} concluído e salvo na pasta ${cicloDaData(data, diaFechamento()).nome}${retro ? " (lançamento retroativo)" : ""}. Lembretes em aberto reaparecem na próxima visita a cada projeto.`);
    await imprimirComFotos(novoDia, novaMem);
    if (ultimoDoCiclo) { try { const p = periodoAtual(data); const r = await store.periodo(p.de, p.ate); imprimirConsolidado(r.dias || [], r.memoria || mem, auth?.currentUser?.email || ""); } catch (e) { setError("RD do dia gerado; o consolidado falhou: " + e.message); } }
  }

  // "Salvar e arquivar" o dia: grava e o dia continua aqui para ver e ajustar. Não vai para a pasta — isso é o "Concluir e enviar".
  async function salvarDia() {
    await salvar(dia); setRecolhido(true); setExpandido(null); setEditTrecho(null);
    setNotice(`Dia salvo e arquivado: continua aqui para ver e ajustar. Para gerar o RD e mandar para a pasta ${cicloDaData(data, diaFechamento()).nome}, toque em Concluir e enviar.`);
  }

  // ── Pasta: período De/Até com resumo na hora ─────────────────────────────────
  const carregarPeriodo = async (p) => {
    setPerDias(null);
    try { const r = await store.periodo(p.de, p.ate); setPerDias(r.dias || []); } catch { setPerDias([]); }
  };
  function abrirPasta(dataRef) {
    const doDia = typeof dataRef === "string" && dataRef !== hojeISO();
    const c = cicloDaData(doDia ? dataRef : hojeISO(), diaFechamento());
    const p = doDia ? { de: c.de, ate: c.ate } : (per || { de: c.de, ate: c.ate });
    if (!pasta || doDia) { setPasta({ ano: c.ano, mes: c.mes }); setAnoAberto(c.ano); }
    setPer(p); setArquivo(true); setConsulta(false);
    store.dias().then((d) => setDias(d.dias || [])).catch(() => {});
    carregarPeriodo(p);
  }
  const mudarPeriodo = (p) => { setPer(p); carregarPeriodo(p); };
  const abrirMes = (ano, mes) => { const c = ciclo(ano, mes, diaFechamento()); setPasta({ ano, mes }); mudarPeriodo({ de: c.de, ate: c.ate }); };
  const baixarTexto = (nome, texto) => {
    const blob = new Blob([texto], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const baixarCsv = (nome, linhas) => baixarTexto(nome, csvDoCiclo(linhas));
  const atalhos = () => atalhosDePeriodo(hojeISO(), periodoAtual(hojeISO()));

  // Configuração salva sozinha (1,2 s após a última tecla). Nesta fase os valores são do consultor;
  // na evolução, a edição passa a ser exclusiva da gerência Moked.
  const mudarConfig = (patch) => {
    const novaMem = { ...mem, config: { ...(mem?.config || {}), ...patch } };
    setMem(novaMem);
    clearTimeout(cfgTimer.current);
    cfgTimer.current = setTimeout(async () => {
      try { await salvar(dia, novaMem); setNotice("Configuração salva."); }
      catch (e) { setError("A configuração não salvou: " + (e.message || "erro") + " Mexa num valor para tentar de novo."); }
    }, 1200);
  };
  useEffect(() => () => clearTimeout(cfgTimer.current), []);

  // ── Blocos reutilizáveis (funções de render — ver nota acima) ────────────────
  const renderGastos = (t) => <>
    <h3>Pedágios e gastos do trecho</h3>
    {(t.pedagios || []).map((p, i) => <div className="rd-linha" key={"p" + i}>
      <input aria-label={"Pedágio " + (i + 1)} value={p.descricao} onChange={(e) => mudarTrecho(t.id, { pedagios: t.pedagios.map((x, j) => (j === i ? { ...x, descricao: e.target.value } : x)) })} />
      <input aria-label={"Valor pedágio " + (i + 1)} inputMode="decimal" value={p.valor ?? ""} onChange={(e) => mudarTrecho(t.id, { pedagios: t.pedagios.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)) })} />
      {renderComprovante(p, (fotoId) => mudarTrecho(t.id, { pedagios: t.pedagios.map((x, j) => (j === i ? { ...x, ...(fotoId ? { fotoId } : { fotoId: undefined }) } : x)) }))}
      <button onClick={() => mudarTrecho(t.id, { pedagios: t.pedagios.filter((_, j) => j !== i) })}>×</button>
    </div>)}
    {(t.gastos || []).map((g, i) => <div className="rd-linha" key={"g" + i}>
      <input aria-label={"Gasto " + (i + 1)} placeholder="Descrição" value={g.descricao} onChange={(e) => mudarTrecho(t.id, { gastos: t.gastos.map((x, j) => (j === i ? { ...x, descricao: e.target.value } : x)) })} />
      <input aria-label={"Valor gasto " + (i + 1)} inputMode="decimal" value={g.valor ?? ""} onChange={(e) => mudarTrecho(t.id, { gastos: t.gastos.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)) })} />
      {renderComprovante(g, (fotoId) => mudarTrecho(t.id, { gastos: t.gastos.map((x, j) => (j === i ? { ...x, ...(fotoId ? { fotoId } : { fotoId: undefined }) } : x)) }))}
      <button onClick={() => mudarTrecho(t.id, { gastos: t.gastos.filter((_, j) => j !== i) })}>×</button>
    </div>)}
    <button className="rd-link" onClick={() => mudarTrecho(t.id, { pedagios: [...(t.pedagios || []), { descricao: "Pedágio", valor: "" }] })}>+ Pedágio</button>
    <button className="rd-link" onClick={() => mudarTrecho(t.id, { gastos: [...(t.gastos || []), { descricao: "", valor: "" }] })}>+ Outro gasto</button>
  </>;

  // Visita ENXUTA (modelo 2C): pendências → 4 chavinhas com caixa em cascata → lembrete → observações.
  const renderVisita = (t) => {
    const pend = pendenciasDoDestino(mem, t.destino).filter((p) => !(t.atividades || []).some((a) => a.texto === p.texto));
    const marcarToggle = (tag, rotulo, ligada) => {
      const sem = (t.atividades || []).filter((a) => a.tag !== tag);
      mudarTrecho(t.id, { atividades: ligada ? [...sem, { tag, texto: rotulo, status: null }] : sem });
      // 14/12/2026: "Contato com a equipe" puxa o Mapa de Equipe do plantão em campo nesta hora.
      if (ligada && tag === "equipe" && !retro) equipeParaRd(t.destino, new Date()).then((txt) => {
        if (!txt) return;
        // só preenche se a caixa ainda estiver vazia (não apaga o que ele já digitou)
        setDia((d) => ({ ...d, trechos: d.trechos.map((x) => (x.id !== t.id ? x : { ...x, atividades: (x.atividades || []).map((a) => (a.tag === tag && a.texto === rotulo ? { ...a, texto: `${rotulo} — ${txt}` } : a)) })) }));
      }).catch(() => {});
    };
    const mudarObsToggle = (tag, rotulo, obs) => {
      mudarTrecho(t.id, { atividades: (t.atividades || []).map((a) => (a.tag === tag ? { ...a, texto: obs ? `${rotulo} — ${obs}` : rotulo } : a)) });
    };
    const lembretes = (t.atividades || []).filter((a) => !a.tag && a.status === "aberto");
    const legadas = (t.atividades || []).filter((a) => !a.tag && a.status !== "aberto");
    return <>
      <h3>Visita · {rotuloDestino(mem, t.destino)}</h3>
      {pend.length > 0 && <div className="rd-pend"><strong>Pendente da última visita:</strong>
        {pend.map((p, i) => <p key={i}>{p.texto} <em>(desde {dataBR(p.desde)})</em>
          <button className="rd-link" onClick={() => { mudarTrecho(t.id, { atividades: [...(t.atividades || []), { texto: p.texto, status: "finalizado", desde: p.desde }] }); setNotice("Concluído: fica registrado no RD de hoje e sai dos lembretes quando o dia for arquivado. Justificativa é opcional — use as observações da visita se quiser."); }}>✓ Concluir</button></p>)}
        <p className="rd-micro">O que não for concluído continua pendente e reaparece na próxima visita.</p>
      </div>}
      {TRATATIVAS_PADRAO.map(([tag, rotulo]) => {
        const obs = obsDaTag(t, tag, rotulo);
        return <div className="rd-toggle" key={tag}>
          <label className="rd-chave"><input type="checkbox" role="switch" aria-label={rotulo} checked={obs != null} onChange={(e) => marcarToggle(tag, rotulo, e.target.checked)} /><i /><span>{rotulo}</span></label>
          {obs != null && <textarea className="rd-toggle-obs" rows={linhasDe(obs)} aria-label={"Observação " + rotulo.toLowerCase()} placeholder="O que foi tratado…" value={obs} onChange={(e) => mudarObsToggle(tag, rotulo, e.target.value)} />}
        </div>;
      })}
      {legadas.map((a, i) => <div className="rd-atv" key={"l" + i}>
        <span>{a.status === "finalizado" ? "✓ " : ""}{a.texto}</span>
        <button aria-label={"Remover registro " + (i + 1)} onClick={() => mudarTrecho(t.id, { atividades: t.atividades.filter((x) => x !== a) })}>×</button>
      </div>)}
      {lembretes.map((a, i) => <div className="rd-atv rd-atv-aberta" key={"a" + i}>
        <span>{a.texto}</span>
        <button aria-label={"Remover lembrete " + (i + 1)} onClick={() => mudarTrecho(t.id, { atividades: t.atividades.filter((x) => x !== a) })}>×</button>
      </div>)}
      {lembretes.length > 0 && <p className="rd-micro">Lembrete guardado: reaparece na sua próxima visita a {rotuloDestino(mem, t.destino)}.</p>}
      <div className="rd-linha rd-lembrete">
        <textarea rows={linhasDe(lembreteNovo)} aria-label="Lembrete para a próxima visita" placeholder="Lembrete para a PRÓXIMA visita…" value={lembreteNovo} onChange={(e) => setLembreteNovo(e.target.value)} />
        <button disabled={!lembreteNovo.trim()} onClick={() => { mudarTrecho(t.id, { atividades: [...(t.atividades || []), { texto: lembreteNovo.trim(), status: "aberto" }] }); setLembreteNovo(""); }}>+ Lembrete</button>
      </div>
      <label>Observações da visita (opcional)<textarea rows={linhasDe(t.obs)} value={t.obs || ""} onChange={(e) => mudarTrecho(t.id, { obs: e.target.value })} /></label>
    </>;
  };

  // Em casa também se trabalha: registros livres de atividade (com projeto no texto, ex.
  // "MK311 — contato com o líder"), um embaixo do outro, para o RD ter o contexto do home office.
  const renderAtividadesCasa = (t) => <>
    <h3>Atividades em casa (home office)</h3>
    {(t.atividades || []).filter((a) => !a.tag).map((a, i) => <div className="rd-atv" key={i}>
      <span>{a.texto}</span>
      <button aria-label={"Remover atividade " + (i + 1)} onClick={() => mudarTrecho(t.id, { atividades: t.atividades.filter((x) => x !== a) })}>×</button>
    </div>)}
    <div className="rd-linha">
      <textarea rows={linhasDe(atividadeNova)} aria-label="Nova atividade em casa" placeholder="Ex.: MK311 — contato com o líder e a emp. de segurança…" value={atividadeNova} onChange={(e) => setAtividadeNova(e.target.value)} />
      <button disabled={!atividadeNova.trim()} onClick={() => { mudarTrecho(t.id, { atividades: [...(t.atividades || []), { texto: atividadeNova.trim(), status: null }] }); setAtividadeNova(""); }}>+ Registrar</button>
    </div>
    <p className="rd-micro">Cada registro entra no RD do dia com o projeto que você citar no texto.</p>
    <label>Observações (opcional)<textarea rows={linhasDe(t.obs)} value={t.obs || ""} onChange={(e) => mudarTrecho(t.id, { obs: e.target.value })} /></label>
  </>;

  // Leitura da visita: texto corrido, estilo 2C (sem formulário).
  const renderLeituraVisita = (t) => {
    const blocos = [];
    for (const [tag, rotulo, curto] of TRATATIVAS_PADRAO) {
      const obs = obsDaTag(t, tag, rotulo);
      if (obs != null) blocos.push(<p className="rd-lp" key={tag}><b>{curto} —</b> {obs || "realizado."}</p>);
    }
    (t.atividades || []).filter((a) => !a.tag && a.status !== "aberto").forEach((a, i) => blocos.push(<p className="rd-lp" key={"g" + i}>{a.status === "finalizado" ? "✓ Concluído: " : ""}{a.texto}</p>));
    (t.atividades || []).filter((a) => !a.tag && a.status === "aberto").forEach((a, i) => blocos.push(<p className="rd-lp rd-lp-aberto" key={"a" + i}><b>Lembrete:</b> {a.texto}</p>));
    if (t.obs) blocos.push(<p className="rd-lp rd-lp-obs" key="obs">{t.obs}</p>);
    return blocos;
  };

  // Card de trecho em LEITURA: cabeçalho + chips + visita em texto; "Editar" abre o formulário.
  const renderCorpoLeitura = (t, podeEditar) => <>
    <Marco rotulo="Saída" marco={t.abertura} lugar={t.origem} />
    <Marco rotulo="Chegada" marco={t.chegada} lugar={t.destino} />
    <div className="rd-chips">
      {t.kmInicial != null && <span>Km <b>{t.kmInicial}{t.kmFinal != null ? ` → ${t.kmFinal}` : ""}</b></span>}
      {kmDoTrecho(t) != null && <span>Rodou <b>{kmFmt(kmDoTrecho(t))}</b></span>}
      {(t.pedagios || []).length > 0 && <span>Pedágios <b>{brl((t.pedagios || []).reduce((a, p) => a + (kmNum(p.valor) || 0), 0))}</b></span>}
      {(t.gastos || []).some((g) => kmNum(g.valor)) && <span>Gastos <b>{brl((t.gastos || []).reduce((a, g) => a + (kmNum(g.valor) || 0), 0))}</b></span>}
      <span><b>{t.veiculo === "moto" ? "Moto" : "Carro"}</b></span>
    </div>
    {renderLeituraVisita(t)}
    {ehRetroativo(t) && <p className="rd-micro rd-selo">{seloRetro(t)} · hora informada, sem localização</p>}
    {podeEditar && <button className="rd-link" onClick={() => setEditTrecho(t.id)}>✎ Editar este trecho</button>}
  </>;

  // Formulário completo do trecho (horas, km, gastos, visita) com Salvar.
  const renderFormTrecho = (t) => <>
    <div className="rd-kmpar">
      <label>Origem<select aria-label="Origem do trecho" value={t.origem} onChange={(e) => mudarTrecho(t.id, { origem: e.target.value })}>{destinos.map((d) => <option key={d.codigo} value={d.codigo}>{d.rotulo}{d.sub ? ` · ${d.sub}` : ""}</option>)}</select></label>
      <label>Destino<select aria-label="Destino do trecho" value={t.destino} onChange={(e) => mudarTrecho(t.id, { destino: e.target.value })}>{destinos.map((d) => <option key={d.codigo} value={d.codigo}>{d.rotulo}{d.sub ? ` · ${d.sub}` : ""}</option>)}</select></label>
    </div>
    <Marco rotulo="Saída" marco={t.abertura} lugar={t.origem} onHora={(m) => mudarTrecho(t.id, { abertura: m })} />
    <Marco rotulo="Chegada" marco={t.chegada} lugar={t.destino} onHora={(m) => mudarTrecho(t.id, { chegada: m })} />
    <div className="rd-kmpar">
      <label>Km inicial (painel)<input inputMode="decimal" value={t.kmInicial ?? ""} onChange={(e) => mudarTrecho(t.id, { kmInicial: e.target.value })} /></label>
      <label>Km final (painel)<input inputMode="decimal" value={t.kmFinal ?? ""} onChange={(e) => mudarTrecho(t.id, { kmFinal: e.target.value })} /></label>
    </div>
    {renderGastos(t)}
    {t.destino !== "MK_HOME" ? renderVisita(t) : renderAtividadesCasa(t)}
    <button className="rd-principal" disabled={busy} onClick={() => run(async () => { await salvar(dia); setEditTrecho(null); setExpandido(null); setNotice("Trecho atualizado."); })}>Salvar alterações</button>
    <div className="rd-ordem">
      <button className="rd-link" disabled={busy || dia.trechos[0]?.id === t.id} onClick={() => run(() => moverTrechoDe(t, -1))}>↑ Subir</button>
      <button className="rd-link" disabled={busy || dia.trechos[dia.trechos.length - 1]?.id === t.id} onClick={() => run(() => moverTrechoDe(t, 1))}>↓ Descer</button>
      <button className="rd-link rd-perigo" disabled={busy} onClick={() => run(() => apagarTrecho(t, dia.trechos.findIndex((x) => x.id === t.id)))}>Apagar este trecho</button>
    </div>
  </>;

  // Km inicial menor que o último km final registrado antes deste dia: avisa (não bloqueia).
  const renderAvisoKm = (kmIni, primeiro) => { const k = kmNum(kmIni); return primeiro && kmAnterior && k != null && k > 0 && k < kmAnterior.km
    ? <p className="rd-alerta" role="note">Atenção: km inicial ({k}) menor que o km final do RD de {dataBR(kmAnterior.data)} ({kmAnterior.km}). Confira o painel.</p>
    : (primeiro && kmAnterior ? <p className="rd-micro">Último km registrado antes deste dia: {kmAnterior.km} ({dataBR(kmAnterior.data)}).</p> : null); };

  // Cascata do próximo destino, inline: um toque abre o trecho.
  // `emenda` = dentro do trecho em andamento: o toque fecha o trecho atual (com o km final dele) e abre o próximo.
  const renderProximoDestino = (titulo, emenda = false) => { const aqui = emenda ? aberto.destino : estou; const ir = (c) => (emenda ? fecharEAbrir(c) : abrirPara(c)); return <>
    <h3>{titulo}</h3>
    {retro && <label className="rd-hora-linha">Hora de saída<input className="rd-hora" type="time" aria-label="Hora de saída" value={horaSaidaEfetiva} onChange={(e) => setHoraSaida(e.target.value)} /></label>}
    <div className="rd-kmpar">
      {!emenda && <label>Km inicial (painel)<input inputMode="decimal" value={kmPartida ?? (herdarKmInicial(dia) ?? "")} onChange={(e) => setKmPartida(e.target.value)} /></label>}
      <div className="rd-veiculo" role="group" aria-label="Fator do trecho">
        {[["carro", "🚗 Carro"], ["moto", "🏍 Moto"]].map(([v, r]) => <button key={v} aria-pressed={(veiculo || (emenda ? aberto.veiculo : ultimoFechado(dia)?.veiculo) || "carro") === v} onClick={() => setVeiculo(v)}>{r}</button>)}
      </div>
    </div>
    {(() => {
      const { fixos, grupos } = gruposDeDestino(mem);
      const botaoDestino = (d) => <button key={d.codigo} disabled={busy} onClick={() => run(() => ir(d.codigo))}><strong>{d.rotulo}</strong><span>{d.codigo === "MK_HOME" && aqui === "MK_HOME" ? "Home office — trabalhar de casa" : d.sub}</span></button>;
      const areaAberta = grupoAberto === undefined ? grupoDoDestino(mem, aqui) : grupoAberto;   // já vem aberta a área onde você está
      return <>
        <div className="rd-dest">{fixos.filter((d) => d.codigo !== aqui || (d.codigo === "MK_HOME" && !emenda)).map(botaoDestino)}</div>
        <div className="rd-areas">
          {grupos.map((g) => { const itens = g.itens.filter((d) => d.codigo !== aqui); const ab = areaAberta === g.id;
            return <div key={g.id} className={"rd-area" + (ab ? " rd-area-aberta" : "")}>
              <button className="rd-area-cab" aria-expanded={ab} onClick={() => abrirGrupo(ab ? null : g.id)}><strong>{g.rotulo}</strong><span>{itens.length} projeto{itens.length === 1 ? "" : "s"}</span><i aria-hidden="true">{ab ? "▴" : "▾"}</i></button>
              {ab && <div className="rd-dest">{itens.map(botaoDestino)}</div>}
            </div>; })}
          <div className="rd-area"><button className="rd-area-cab" aria-pressed={novoCodigo != null} onClick={() => setNovoCodigo(novoCodigo == null ? "" : null)}><strong>Novo…</strong><span>Projeto fora da lista</span><i aria-hidden="true">＋</i></button></div>
        </div>
      </>;
    })()}
    {novoCodigo != null && <div className="rd-linha"><span className="rd-prefixo">MK</span>
      <input aria-label="Número do projeto novo" autoFocus value={novoCodigo} onChange={(e) => setNovoCodigo(e.target.value)} placeholder="077" />
      <button disabled={busy || !normalizarCodigoNovo(novoCodigo)} onClick={() => run(() => ir(normalizarCodigoNovo(novoCodigo)))}>Abrir →</button>
    </div>}
    {!emenda && renderAvisoKm(kmPartida ?? (herdarKmInicial(dia) ?? ""), dia.trechos.length === 0)}
    <p className="rd-micro">{emenda ? "Tocar no destino fecha este trecho com o km final acima e já abre o próximo, com hora e local." : retro ? "Lançamento retroativo: tocar no destino abre o trecho com a hora que você digitou, sem localização." : "Tocar no destino já abre o trecho e crava hora e local."}</p>
  </>; };

  const tot = totaisDoDia(dia);
  const perm = dedicacoes(dia);   // tempo geral do trecho: da saída até abrir o próximo (07/12/2026)
  const SITUACAO = { completo: ["✓", "Trecho completo"], incompleto: ["✎", "Falta o km deste trecho"], andamento: ["…", "Trecho em andamento"] };
  const cabecalhoTrecho = (t, i) => <>
    <strong><i className={"rd-st rd-st-" + statusTrecho(t)} title={SITUACAO[statusTrecho(t)][1]} aria-label={SITUACAO[statusTrecho(t)][1]}>{SITUACAO[statusTrecho(t)][0]}</i>{i + 1} · {rotuloDestino(mem, t.origem)} → {rotuloDestino(mem, t.destino)}{t.veiculo === "moto" ? " 🏍" : ""}</strong>
    <span>{horaDe(t.abertura)}{t.chegada ? ` – ${horaDe(t.chegada)}` : ""} · {kmFmt(kmDoTrecho(t))}{perm[i] != null ? ` · dedicado ${minutosFmt(perm[i])}` : ""}{ehRetroativo(t) ? " · retroativo" : ""}</span>
  </>;
  // Período (abre dia 20, fecha dia 19), "Lançar dia anterior" e os dias que ficaram em aberto — sempre à vista.
  const incompletos = dias.filter((d) => d.estado !== "fechado" && d.data < hojeISO() && d.data !== data);
  const renderPeriodo = () => <p className={"rd-ciclo" + (resumoCiclo(hojeISO(), diaFechamento()).faltam <= 2 ? " rd-ciclo-perto" : "")}>{resumoCiclo(hojeISO(), diaFechamento()).texto}</p>;
  const renderIncompletos = () => incompletos.length > 0 && <div className="rd-pend rd-incompletos"><strong>Dias em aberto (falta concluir e enviar):</strong>
    {incompletos.map((d) => <p key={d.data}>{dataBR(d.data)} · {d.trechos} trecho{d.trechos === 1 ? "" : "s"} <button className="rd-link" onClick={() => irPara(d.data)}>Continuar</button></p>)}
  </div>;
  const renderLancarAnterior = (comFaixa = true) => <>
    {comFaixa && retro && <p className="rd-retro-faixa" role="note"><b>Lançamento retroativo</b> · RD de {dataBR(data)} sendo lançado em {dataBR(hojeISO())}. As horas são as que você digitar; não há localização. <button className="rd-link" onClick={() => irPara(hojeISO())}>Voltar para hoje</button></p>}
    <p className="rd-retro-barra"><button className="rd-link" aria-expanded={retroPainel} onClick={() => { setRetroPainel(!retroPainel); setError(""); }}>＋ Lançar dia anterior</button></p>
    {retroPainel && <div className="rd-linha rd-retro">
      <input type="date" aria-label="Data do RD a lançar" max={somarDiasISO(hojeISO(), -1)} min={somarDiasISO(hojeISO(), -retroDias(mem))} value={retroData} onChange={(e) => setRetroData(e.target.value)} />
      <button disabled={!retroData} onClick={abrirRetro}>Abrir este dia</button>
      <p className="rd-micro">Para o dia esquecido não se perder: até {retroDias(mem)} dias atrás (muda em ⚙). O RD vai para a pasta do mês da DATA dele.</p>
    </div>}
  </>;

  if (!pronto) return <main className={tema}><header><button onClick={onBack}>← Início</button><h1>MK RD</h1></header><p role="status">Abrindo o dia…</p></main>;

  // ── Pasta "RDs arquivados": período De/Até, resumo e a listinha dos dias ─────
  if (arquivo) {
    const resumo = perDias ? consolidarPeriodo(perDias, mem) : null;
    const infoDia = {};
    for (const d of perDias || []) infoDia[d.data] = {
      km: (d.trechos || []).reduce((a, t) => a + (kmDoTrecho(t) || 0), 0),
      projetos: [...new Set((d.trechos || []).map((t) => t.destino).filter((x) => x !== "MK_HOME" && x !== "MK_OFFICE"))].map((c) => rotuloDestino(mem, c)).join(" · "),
    };
    return <main className={tema}>
      <header><button onClick={() => { setArquivo(false); setConsulta(false); setData(hojeISO()); }}>← Voltar ao dia</button><h1>MK RD · Arquivados</h1>
        <p>Escolha o período para o resumo e o consolidado; toque num dia para abrir o RD dele.</p></header>
      {error && <div role="alert" className="rd-erro">{error}</div>}
      {notice && <p role="status" className="rd-aviso">{notice}</p>}
      <section className="rd-card rd-lembretes">{renderPeriodo()}{renderLancarAnterior(false)}{renderIncompletos()}</section>
      <section className="rd-card">
        <div className="rd-kmpar">
          <label>De<input type="date" aria-label="Período: de" value={per?.de || ""} onChange={(e) => e.target.value && mudarPeriodo({ ...per, de: e.target.value })} /></label>
          <label>Até<input type="date" aria-label="Período: até" value={per?.ate || ""} onChange={(e) => e.target.value && mudarPeriodo({ ...per, ate: e.target.value })} /></label>
        </div>
        <div className="rd-dias" style={{ marginTop: 8 }}>
          {atalhos().map(([rotulo, p]) => <button key={rotulo} aria-pressed={per?.de === p.de && per?.ate === p.ate} onClick={() => mudarPeriodo(p)}>{rotulo}</button>)}
        </div>
        {resumo && resumo.dias > 0 && <div className="rd-chips" style={{ marginTop: 10 }}>
          <span>Dias <b>{resumo.dias}</b></span><span>Km <b>{kmFmt(resumo.km)}</b></span>
          <span>Despesas <b>{brl(resumo.despesas)}</b></span>
          {resumo.reembolsoKm != null && <span>Reembolso km <b>{brl(resumo.reembolsoKm)}</b></span>}
          {resumo.totalGeral != null && <span className="rd-chip-total">Total geral <b>{brl(resumo.totalGeral)}</b></span>}
        </div>}
        {perDias === null && <p className="rd-micro">Calculando o período…</p>}
        <button className="rd-principal" disabled={busy || !perDias || !perDias.length} onClick={() => run(async () => { imprimirConsolidado(perDias, mem, auth?.currentUser?.email || ""); })}>Gerar consolidado do período (PDF)</button>
      </section>
      <section className="rd-card rd-pastas">
        <h2>Pastas mensais</h2>
        <p className="rd-micro">Abertura e fechamento: cada mês vai do dia {diaFechamento() + 1} ao dia {diaFechamento()} seguinte (sábado, domingo e feriado nacional pulam para o dia útil) e leva o nome do mês em que fecha. O RD arquivado entra sozinho na pasta do mês.</p>
        {ANOS_PASTA.map((ano) => <div key={ano} className="rd-pasta-ano">
          <button className="rd-arq-item" aria-expanded={anoAberto === ano} onClick={() => setAnoAberto(anoAberto === ano ? null : ano)}><div><strong>📁 {ano}</strong><span>{dias.filter((d) => cicloDaData(d.data, diaFechamento()).ano === ano).length} RD{dias.filter((d) => cicloDaData(d.data, diaFechamento()).ano === ano).length === 1 ? "" : "s"}</span></div><em>{anoAberto === ano ? "▾" : "▸"}</em></button>
          {anoAberto === ano && <div className="rd-dias rd-pasta-meses">
            {mesesDoAno(ano).map((mes) => { const c = ciclo(ano, mes, diaFechamento()); const n = dias.filter((d) => cicloDaData(d.data, diaFechamento()).chave === c.chave).length; const atual = cicloDaData(hojeISO(), diaFechamento()).chave === c.chave;
              return <button key={mes} aria-pressed={pasta?.ano === ano && pasta?.mes === mes} onClick={() => abrirMes(ano, mes)}>{nomeMes(mes)}{n ? ` (${n})` : ""}{atual ? " · atual" : ""}</button>; })}
          </div>}
        </div>)}
      </section>
      <section className="rd-card">
        {pasta && (() => { const c = ciclo(pasta.ano, pasta.mes, diaFechamento()); const lista = dias.filter((d) => cicloDaData(d.data, diaFechamento()).chave === c.chave);
          return <div className="rd-pasta-cab"><div><strong>📂 {c.nome}</strong><span>{dataBR(c.de)} a {dataBR(c.ate)} · {lista.length} RD{lista.length === 1 ? "" : "s"}</span></div>
            <button className="rd-link" disabled={!lista.length || busy} onClick={() => run(async () => {
              // CSV completo (uma linha por trecho) com os dias inteiros da pasta; sem eles, sai o resumo por dia.
              let completos = []; try { completos = (await store.periodo(c.de < lista[lista.length - 1].data ? c.de : lista[lista.length - 1].data, c.ate > lista[0].data ? c.ate : lista[0].data)).dias || []; } catch { completos = []; }
              completos = completos.filter((d) => lista.some((x) => x.data === d.data));
              if (completos.length) baixarTexto(`RD_${c.chave}.csv`, csvDetalhado(completos, mem));
              else baixarCsv(`RD_${c.chave}.csv`, lista.map((d) => ({ data: d.data, trechos: d.trechos, km: infoDia[d.data]?.km ?? "", projetos: infoDia[d.data]?.projetos || "" })));
            })}>⬇ Exportar (CSV)</button></div>; })()}
        {dias.length === 0 && <p className="rd-micro">Nenhum RD ainda. Feche um dia com "Concluir e enviar" e ele aparece aqui.</p>}
        {pasta && dias.length > 0 && !dias.some((d) => cicloDaData(d.data, diaFechamento()).chave === ciclo(pasta.ano, pasta.mes, diaFechamento()).chave) && <p className="rd-micro">Nenhum RD nesta pasta.</p>}
        {dias.filter((d) => !pasta || cicloDaData(d.data, diaFechamento()).chave === ciclo(pasta.ano, pasta.mes, diaFechamento()).chave).map((d) => <div key={d.data} className="rd-arq-linha">
          <button className="rd-arq-item" onClick={() => { setData(d.data); setConsulta(true); setArquivo(false); setEditTrecho(null); }}>
            <div><strong>{dataBR(d.data)}</strong><span>{d.trechos} trecho{d.trechos === 1 ? "" : "s"}{infoDia[d.data] ? ` · ${kmFmt(infoDia[d.data].km)}${infoDia[d.data].projetos ? ` · ${infoDia[d.data].projetos}` : ""}` : ""}</span></div>
            <em className={d.estado === "fechado" ? "ok" : "andamento"}>{d.estado === "fechado" ? "✓ Arquivado" : "Em aberto"}{d.retroativo ? " · retroativo" : ""}</em>
          </button>
          <button className="rd-arq-apagar" aria-label={"Apagar o RD de " + dataBR(d.data)} disabled={busy}
            onClick={() => { if (!window.confirm(`Apagar o RD de ${dataBR(d.data)}? (fase de teste — depois de aprovado, RD enviado será definitivo)`)) return; run(async () => {
              await store.excluir(d.data);
              setDias((xs) => xs.filter((x) => x.data !== d.data));
              try { localStorage.removeItem(chaveDraft(uid, d.data)); } catch { /* sem draft */ }
              if (d.data === data) { setDia({ data, estado: "aberto", trechos: [] }); setDiaRev(0); }
              setNotice(`RD de ${dataBR(d.data)} apagado.`);
            }); }}>🗑</button>
        </div>)}
        <p className="rd-micro">Fase de teste: apagar é permitido. Na evolução, RD enviado fica definitivo — só consulta.</p>
      </section>
    </main>;
  }

  // ── Tela de configuração (fora do fluxo do dia) ──────────────────────────────
  if (config) return <main className={tema}>
    <header><button onClick={() => setConfig(false)}>← Voltar ao dia</button><h1>MK RD · Configurar</h1></header>
    {error && <div role="alert" className="rd-erro">{error}</div>}
    {notice && <p role="status" className="rd-aviso">{notice}</p>}
    <section className="rd-card">
      <div className="rd-linha">
        <label>Km carro (R$)<input inputMode="decimal" value={mem?.config?.valorKm ?? ""} onChange={(e) => mudarConfig({ valorKm: e.target.value })} /></label>
        <label>Km moto (R$)<input inputMode="decimal" value={mem?.config?.valorKmMoto ?? ""} onChange={(e) => mudarConfig({ valorKmMoto: e.target.value })} /></label>
      </div>
      <div className="rd-linha">
        <label>Diária (R$)<input inputMode="decimal" value={mem?.config?.valorDiaria ?? ""} onChange={(e) => mudarConfig({ valorDiaria: e.target.value })} /></label>
        <label>Dia do fechamento<input inputMode="numeric" value={mem?.config?.fechamentoDia ?? 19} onChange={(e) => mudarConfig({ fechamentoDia: e.target.value })} /></label>
      </div>
      <div className="rd-linha">
        <label>Lançamento retroativo (dias)<input inputMode="numeric" value={mem?.config?.retroDias ?? retroDias(mem)} onChange={(e) => mudarConfig({ retroDias: e.target.value })} /></label>
      </div>
      <p className="rd-micro">Período do RD: abre no dia {diaFechamento() + 1} e fecha no dia {diaFechamento()} do mês seguinte (sábado, domingo e feriado pulam para o dia útil). Dia esquecido pode ser lançado até {retroDias(mem)} dias depois.</p>
      <p className="rd-micro">Os valores salvam sozinhos ao digitar. Nesta fase de teste a configuração é sua; na evolução, só a gerência Moked edita.</p>
    </section>
  </main>;

  // ── Consulta: RD aberto pela pasta (ou de outro dia) — LEITURA, estilo 2C ────
  if (dia.estado === "fechado" && (consulta || !hoje)) {
    const reaberto = false;
    return <main className={tema}>
      <header><button onClick={() => abrirPasta(data)}>← Arquivados</button>
        <h1>RD de {dataBR(data)}</h1>
        <p>✓ Arquivado{dia.retroativo ? " · com lançamento retroativo" : ""} · {dia.trechos.length} trecho{dia.trechos.length === 1 ? "" : "s"} · {kmFmt(tot.km)} · despesas {brl(tot.pedagios + tot.gastos)}</p></header>
      {error && <div role="alert" className="rd-erro">{error}</div>}
      {notice && <p role="status" className="rd-aviso">{notice}</p>}
      {dia.trechos.map((t, i) => <section className="rd-card" key={t.id}>
        <div className="rd-trecho-head" style={{ cursor: "default" }}><div>{cabecalhoTrecho(t, i)}</div></div>
        {editTrecho === t.id ? renderFormTrecho(t) : renderCorpoLeitura(t, reaberto)}
      </section>)}
      <section className="rd-card rd-arquivado">
        <button className="rd-principal" disabled={busy} onClick={() => run(() => imprimirComFotos(dia, mem))}>Gerar RD (PDF)</button>
        <button className="rd-link" disabled={busy} onClick={() => run(async () => { const novoDia = { ...dia, estado: "aberto" }; setDia(novoDia); await salvar(novoDia); setConsulta(false); setNotice("Dia reaberto: dá para corrigir, trocar destino, apagar ou acrescentar trechos. Arquive de novo no fim."); })}>Reabrir para ajustar</button>
      </section>
    </main>;
  }

  // ── Tela 0: dia de hoje já arquivado → painel pronto para a próxima visita ──
  if (dia.estado === "fechado") return <main className={tema}>
    <header><button onClick={onBack}>← Início</button>
      <h1>MK RD · Relatório Diário <button className="rd-engrenagem" aria-label="Configurar" onClick={() => setConfig(true)}>⚙</button><button className="rd-arquivo-btn" aria-label="RDs arquivados" onClick={() => abrirPasta()}>🗂</button><button className="rd-arquivo-btn rd-mes-btn" aria-label="Relatório do mês atual" title="Relatório do mês atual" onClick={() => { const c = cicloDaData(hojeISO(), diaFechamento()); setPasta({ ano: c.ano, mes: c.mes }); setAnoAberto(c.ano); setPer({ de: c.de, ate: c.ate }); abrirPasta(); }}>📅</button></h1>
      <p>{dataBR(data)} · pronto para a próxima visita</p>{renderPeriodo()}</header>
    {error && <div role="alert" className="rd-erro">{error}</div>}
    {notice && <p role="status" className="rd-aviso">{notice}</p>}
    {renderIncompletos()}
    <section className="rd-card rd-atual">{renderProximoDestino(estou === "MK_HOME" ? "Sair de casa — para onde?" : `Sair de ${rotuloDestino(mem, estou)} — para onde?`)}</section>
    <section className="rd-card rd-lembretes">{renderLancarAnterior()}</section>
    <button className="rd-arq-item" onClick={() => { setConsulta(true); setEditTrecho(null); }}>
      <div><strong>RD de hoje já arquivado</strong><span>{dia.trechos.length} trecho{dia.trechos.length === 1 ? "" : "s"} · {kmFmt(tot.km)} — tocar para abrir (também na pasta 🗂)</span></div>
      <em className="ok">✓ Arquivado</em>
    </button>
    <p className="rd-micro" style={{ margin: "8px 2px" }}>Saiu de novo? Toque no destino: o dia reabre sozinho e a linha continua (trecho {dia.trechos.length + 1}…).</p>
  </main>;

  // ── Tela do dia (trabalho): os trechos em LINHA ──────────────────────────────
  return <main className={tema}>
    <header><button onClick={onBack}>← Início</button>
      <h1>MK RD · Relatório Diário <button className="rd-engrenagem" aria-label="Configurar" onClick={() => setConfig(true)}>⚙</button><button className="rd-arquivo-btn" aria-label="RDs arquivados" onClick={() => abrirPasta()}>🗂</button><button className="rd-arquivo-btn rd-mes-btn" aria-label="Relatório do mês atual" title="Relatório do mês atual" onClick={() => { const c = cicloDaData(hojeISO(), diaFechamento()); setPasta({ ano: c.ano, mes: c.mes }); setAnoAberto(c.ano); setPer({ de: c.de, ate: c.ate }); abrirPasta(); }}>📅</button></h1>
      <p>{dataBR(data)}{retro ? " · lançamento retroativo" : ""} · {aberto ? `em deslocamento para ${rotuloDestino(mem, aberto.destino)}` : `você está em ${rotuloDestino(mem, estou)}`}</p>{renderPeriodo()}</header>
    {error && <div role="alert" className="rd-erro">{error}</div>}
    {notice && <p role="status" className="rd-aviso">{notice}</p>}
    {renderIncompletos()}
    {dia.trechos.length > 0 && <p className="rd-totais">Dia em linha · {dia.trechos.length} trecho{dia.trechos.length > 1 ? "s" : ""} · {kmFmt(tot.km)} · pedágios {brl(tot.pedagios)}{tot.gastos ? ` · gastos ${brl(tot.gastos)}` : ""}</p>}

    {dia.trechos.map((t, i) => {
      if (aberto && t.id === aberto.id) return <section className={"rd-card rd-atual" + (recolhido ? " rd-recolhido" : "")} key={t.id}>
        <div className="rd-atual-topo"><h2>{t.origem === "MK_HOME" && t.destino === "MK_HOME" ? "Home office · trabalhando de casa" : `Em deslocamento · ${rotuloDestino(mem, t.origem)} → ${rotuloDestino(mem, t.destino)}${t.veiculo === "moto" ? " · Moto" : ""}`}</h2>
          <button className="rd-minimizar" aria-expanded={!recolhido} aria-label={recolhido ? "Abrir a cascata do trecho" : "Minimizar a cascata do trecho"} onClick={() => { setRecolhido(!recolhido); setExpandido(null); }}>{recolhido ? "▾" : "▴"}</button></div>
        {recolhido ? <p className="rd-micro">Saída {horaDe(t.abertura)} · km inicial {t.kmInicial ?? "—"} · em andamento. Toque em ▾ para abrir.</p> : <>
        <Marco rotulo="Saída" marco={t.abertura} lugar={t.origem} onHora={(m) => mudarTrecho(t.id, { abertura: m })} />
        <div className="rd-kmpar">
          <label>Km inicial (painel)<input inputMode="decimal" value={t.kmInicial ?? ""} onChange={(e) => mudarTrecho(t.id, { kmInicial: e.target.value })} /></label>
          <label>Km final (painel)<input inputMode="decimal" className={kmChegada == null && projecaoAberto != null ? "rd-cravado" : ""} value={kmFinalEfetivo} onChange={(e) => setKmChegada(e.target.value)} /></label>
        </div>
        {(() => { const r = rodadoEntre(t.kmInicial, kmFinalEfetivo); return r != null ? <p className="rd-rodado">Saiu com {t.kmInicial} · chega com {kmFinalEfetivo} → rodou {kmFmt(r)}</p> : null; })()}
        {projecaoAberto != null && <p className="rd-dica">Rota conhecida: km final já cravado em <strong>{kmFmt(projecaoAberto)}</strong> — confira no painel e corrija se precisar.</p>}
        {renderGastos(t)}
        {t.destino !== "MK_HOME" ? renderVisita(t) : renderAtividadesCasa(t)}
        {retro && <label className="rd-hora-linha">{t.origem === "MK_HOME" && t.destino === "MK_HOME" ? "Hora de término" : "Hora de chegada"}<input className="rd-hora" type="time" aria-label="Hora de chegada" value={horaChegada} onChange={(e) => setHoraChegada(e.target.value)} /></label>}
        {(() => { const emenda = !retro && t.destino !== "MK_HOME"; return emenda ? <>
          <button className="rd-principal" disabled={busy} onClick={() => run(salvarParaDepois)}>Salvar e arquivar</button>
          <div className="rd-emenda">{renderProximoDestino(`Saindo de ${rotuloDestino(mem, t.destino)} — para onde?`, true)}</div>
          <button className="rd-link" disabled={busy} onClick={() => run(fecharTrecho)}>Cheguei — marcar a chegada (opcional)</button>
        </> : <>
          <button className="rd-principal" disabled={busy} onClick={() => run(fecharTrecho)}>{t.origem === "MK_HOME" && t.destino === "MK_HOME" ? "Encerrar — fechar o período em casa" : (retro ? "Fechar o trecho com esta chegada" : "Cheguei — fechar o trecho")}</button>
          <button className="rd-link" disabled={busy} onClick={() => run(salvarParaDepois)}>Salvar e arquivar</button>
        </>; })()}
        <p><button className="rd-link" disabled={busy} onClick={() => { if (!window.confirm("Cancelar este trecho? Use quando abriu por engano (projeto errado). A marcação de saída é descartada.")) return; run(async () => { const novoDia = { ...dia, trechos: dia.trechos.filter((x) => x.id !== t.id) }; setDia(novoDia); setKmChegada(null); await salvar(novoDia); setNotice("Trecho cancelado. Abra de novo com o destino certo."); }); }}>Abri por engano — cancelar este trecho</button></p>
        </>}
      </section>;

      if (!aberto && fechadoAtual && t.id === fechadoAtual.id) return <section className={"rd-card rd-atual" + (recolhido ? " rd-recolhido" : "")} key={t.id}>
        <div className="rd-atual-topo"><h2>Você está em {rotuloDestino(mem, t.destino)}</h2>
          <button className="rd-minimizar" aria-expanded={!recolhido} aria-label={recolhido ? "Abrir a cascata do trecho" : "Minimizar a cascata do trecho"} onClick={() => { setRecolhido(!recolhido); setEditTrecho(null); setExpandido(null); }}>{recolhido ? "▾" : "▴"}</button>
          <button className="rd-trecho-apagar" aria-label={"Apagar o trecho " + (i + 1)} disabled={busy} onClick={() => run(() => apagarTrecho(t, i))}>🗑</button></div>
        {recolhido ? <p className="rd-micro">{horaDe(t.abertura)} – {horaDe(t.chegada)} · {kmFmt(kmDoTrecho(t))}. Toque em ▾ para abrir.</p> : editTrecho === t.id ? renderFormTrecho(t) : <>
        <Marco rotulo="Chegada" marco={t.chegada} lugar={t.destino} onHora={(m) => mudarTrecho(t.id, { chegada: m })} />
        {(() => { const r = rodadoEntre(t.kmInicial, t.kmFinal); return r != null ? <p className="rd-rodado">Trecho: saiu com {t.kmInicial} · chegou com {t.kmFinal} → rodou {kmFmt(r)}</p> : null; })()}
        {t.destino !== "MK_HOME" ? renderVisita(t) : renderAtividadesCasa(t)}
        <button className="rd-link" disabled={busy} onClick={() => run(async () => { await salvar(dia); setNotice(t.destino === "MK_HOME" ? "Atividades salvas." : "Visita salva."); })}>{t.destino === "MK_HOME" ? "Salvar atividades" : "Salvar visita"}</button>
        <button className="rd-link" disabled={busy} onClick={() => setEditTrecho(t.id)}>✎ Corrigir este trecho</button>
        </>}
      </section>;

      const ab = expandido === t.id;
      return <section className="rd-card rd-trecho" key={t.id}>
        <div className="rd-trecho-topo">
          <button className="rd-trecho-head" aria-expanded={ab} onClick={() => { setExpandido(ab ? null : t.id); setEditTrecho(null); if (!ab) setRecolhido(true); }}>
            <div>{cabecalhoTrecho(t, i)}</div>
            <em>{ab ? "▴" : "▾"}</em>
          </button>
          <button className="rd-trecho-apagar" aria-label={"Apagar o trecho " + (i + 1)} disabled={busy} onClick={() => run(() => apagarTrecho(t, i))}>🗑</button>
        </div>
        {ab && (editTrecho === t.id ? renderFormTrecho(t) : renderCorpoLeitura(t, true))}
      </section>;
    })}

    {dia.trechos.length === 0 && <section className="rd-card rd-atual">
      {renderProximoDestino("Sair de casa — para onde?")}
    </section>}

    {/* O destino fica FORA das cascatas: dá para minimizar o trecho de cima e seguir para o próximo. */}
    {!aberto && dia.trechos.length > 0 && <section className="rd-card rd-atual rd-destino">
      {estou === "MK_HOME" ? <>
        <button className="rd-principal" disabled={busy} onClick={() => run(salvarDia)}>Salvar e arquivar</button>
        <p className="rd-micro">Salva o dia e ele continua aqui para ver e ajustar.</p>
        <button className="rd-fechar" disabled={busy} onClick={() => run(fecharDia)}>Concluir e enviar</button>
        <p className="rd-micro">Gera o RD e guarda na pasta {cicloDaData(data, diaFechamento()).nome}.</p>
        {sairDeNovo ? renderProximoDestino("Sair de casa de novo — para onde?") : <p><button className="rd-link" onClick={() => setSairDeNovo(true)}>Saiu de novo? Abrir outro trecho</button></p>}
      </> : renderProximoDestino("Para onde agora?")}
    </section>}

    <section className="rd-card rd-lembretes">{renderLancarAnterior()}</section>
  </main>;
}
