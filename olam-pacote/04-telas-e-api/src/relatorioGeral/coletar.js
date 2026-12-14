// Relatório Geral — leitura dos documentos de UM projeto no clique (só leitura) e montagem dos dois arquivos:
// a apresentação no padrão do kit Moked e o PDF irmão. O que não puder ser lido entra como "sem registro".
import { getFirestore, doc, getDoc, getDocs, collection, query, orderBy, limit } from "firebase/firestore";
import { getApps } from "firebase/app";
import { carregarEncerrados } from "../mapaDiario/dados";
import { semPostosEncerrados } from "../mapaDiario/postos";
import { LOCAIS } from "../entorno/locais";
import { getTheme } from "../generatePDF";
import { carregarFotos, fotoDe } from "../fotosEquipe";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MapaVisual from "../mapaDiario/MapaVisual";
import { analisarProjeto, dia } from "./analisar";
import { montarCalc } from "./sisMais";
import { montarApresentacao } from "./apresentacao";
import { montarPdfGeral } from "./pdf";

const db = () => getFirestore(getApps()[0]);
const ler = (col, pid) => getDoc(doc(db(), col, pid)).then((s) => (s.exists() ? s.data() : null)).catch(() => null);
// Tempo de gravação das câmeras (cadastro da CCO) — usado no PDF de equipamentos da carteira.
export const lerGravacao = (pid) => ler("cftv_gravacao", pid);
const BASE = "/relatorio-geral";
const FONTES = [["Barlow", 400, "barlow-latin-400-normal.woff2"], ["Barlow", 500, "barlow-latin-500-normal.woff2"], ["Barlow", 600, "barlow-latin-600-normal.woff2"], ["Barlow", 700, "barlow-latin-700-normal.woff2"],
  ["Barlow Condensed", 600, "barlow-condensed-latin-600-normal.woff2"], ["Barlow Condensed", 700, "barlow-condensed-latin-700-normal.woff2"]];

export async function coletarDocs(pid) {
  const [equipeDoc, mapas, rondaDoc, keyDoc, periDoc, rondasDoc, energiaDoc, ambulancias, sinistroDoc, followupsDoc, intervaloDoc, supervisaoDoc, acessoDoc, manutencaoDoc, ilumDoc, rondaVsppDoc] = await Promise.all([
    ler("equipes", pid),
    carregarEncerrados(pid).catch(() => null).then(() => getDocs(query(collection(db(), "equipes", pid, "mapas"), orderBy("data", "desc"), limit(1500)))).then((s) => s.docs.map((d) => semPostosEncerrados({ projetoId: pid, ...d.data() }))).catch(() => []),
    ler("cco_ronda", pid), ler("keyaccess_falhas", pid), ler("perimetral", pid),
    ler("rondas", pid), // ronda diária de todos os projetos (o perímetro percorrido no plantão entra na tela de Perímetro e rondas)
    ler("energia_ocorrencias", pid),
    getDocs(collection(db(), "ambulancias", pid, "registros")).then((s) => s.docs.map((d) => d.data())).catch(() => []),
    ler("sinistros", pid), ler("followups", pid), ler("cco_intervalo", pid), ler("cco_supervisao", pid), ler("acesso_cco", pid), ler("cco_manutencao", pid), ler("iluminacao", pid), ler("ronda_vspp", pid),
  ]);
  return { equipeDoc, mapas, rondaDoc, keyDoc, periDoc, rondasDoc, energiaDoc, ambulancias, sinistroDoc, followupsDoc, intervaloDoc, supervisaoDoc, acessoDoc, manutencaoDoc, ilumDoc, rondaVsppDoc };
}

// Risco de hoje (todas as fontes) e a trajetória: o mesmo motor aplicado a cada teste semanal guardado.
// Os dias de cada falha são recontados para a data daquele teste, para o passado não parecer pior do que foi.
export async function coletarRisco(project, stored, hojeISO) {
  let hoje = null; const serie = [];
  try {
    const ar = await import("../AnaliseRisco");
    hoje = await ar.calcularRiscoProjeto(project, stored).catch(() => null);
    const h = stored?.[project.id]?.history || [];
    for (let k = 0; k < h.length; k++) {
      try {
        const ts = ar.coletarTesteSemanal(project, { [project.id]: { history: h.slice(0, k + 1) } });
        if (!ts || !ts.ok) continue;
        const data = dia(h[k].meta?.date || h[k].meta?.data);
        const recuo = data ? Math.max(0, Math.round((Date.parse(hojeISO) - Date.parse(data)) / 86400000)) : 0;
        const volta = (d) => (typeof d === "number" ? Math.max(0, d - recuo) : d);
        (ts.pend || []).forEach((p) => { p.dias = volta(p.dias); });
        Object.values(ts.catAgg || {}).forEach((c) => { c.piorDias = volta(c.piorDias); });
        const g = ar.classificarProjeto(project, ar.vetoresDoTesteSemanal(ts, ts.data)).geral;
        if (g && typeof g.nivel === "number") serie.push({ data, nivel: g.nivel, label: g.label || "" });
      } catch { /* teste sem leitura: fica fora da trajetória */ }
    }
  } catch { /* motor indisponível: a tela de risco não entra */ }
  return { hoje, serie };
}

const b64 = (buf) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const comoDataUrl = (blob) => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(blob); });
// Foto do projeto reduzida (a vista aérea pode ter mais de 2 MB): 1600 px de largura, JPEG.
async function fotoReduzida(url, largura = 1600) {
  try {
    const resp = await fetch(url); if (!resp.ok || !/image/.test(resp.headers.get("content-type") || "")) return { src: "", prop: null };
    const blob = await resp.blob();
    try {
      const img = await createImageBitmap(blob); const k = Math.min(1, largura / img.width);
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return { src: c.toDataURL("image/jpeg", 0.82), prop: img.width / img.height };
    } catch { return { src: await comoDataUrl(blob), prop: null }; }
  } catch { return { src: "", prop: null }; }
}
// Capa: a foto própria do projeto (public/relatorio-geral/capas/<pid>.jpg, enviada pelo Marcio); sem ela, a vista aérea do app.
async function fotosDoProjeto(pid) {
  const [propria, aerea, ronda] = await Promise.all([fotoReduzida(`${BASE}/capas/${pid}.jpg`), fotoReduzida(`/mapas/${pid}.jpg`), fotoReduzida(`/mapas/${pid}-ronda.jpg`, 1400)]);
  const capa = propria.src ? propria : aerea;
  return { capa: capa.src, capaProp: capa.prop, aerea: aerea.src, aereaProp: aerea.prop, ronda: ronda.src, rondaProp: ronda.prop };
}
// Empresa de vigilância do projeto (mesmo cadastro dos relatórios). Projeto sem cadastro próprio fica sem o nome.
function empresaDoProjeto(pid) { try { const t = getTheme(pid); return t && t.empresaNome && (pid === "P601" || t !== getTheme("P601")) ? t.empresaNome : ""; } catch { return ""; } }
// Fotos da equipe ativa, reduzidas (220 px, recorte quadrado) para a tela "Equipe atual". Sem foto ou falha: fica sem.
async function reduzirRosto(dataUrl, lado = 220) {
  try {
    const img = await createImageBitmap(await (await fetch(dataUrl)).blob());
    const q = Math.min(img.width, img.height), c = document.createElement("canvas"); c.width = c.height = lado;
    c.getContext("2d").drawImage(img, (img.width - q) / 2, Math.max(0, (img.height - q) / 2 - (img.height - q) * 0.15), q, q, 0, 0, lado, lado);
    return c.toDataURL("image/jpeg", 0.82);
  } catch { return dataUrl; }
}
export async function coletarFotosEquipe(pid, equipeDoc) {
  try {
    const ativos = ((equipeDoc && equipeDoc.colaboradores) || []).filter((c) => c && c.id && (c.status || "ativo") === "ativo");
    const mapa = await carregarFotos(db(), pid).catch(() => ({}));
    const pares = await Promise.all(ativos.map(async (c) => { const f = fotoDe(c, mapa); return [c.id, f ? await reduzirRosto(f) : ""]; }));
    return Object.fromEntries(pares.filter(([, f]) => f));
  } catch { return {}; }
}
// O desenho do último mapa de equipe enviado: o mesmo componente da tela "Ver mapa" do app, em versão clara e estática.
export function desenharUltimoMapa(mapas, fotosEquipe) {
  try {
    const enviados = (mapas || []).filter((m) => m && m.status === "enviado" && dia(m.data));
    const ult = [...enviados].sort((a, b) => `${dia(b.data)}${b.turno === "N" ? 1 : 0}`.localeCompare(`${dia(a.data)}${a.turno === "N" ? 1 : 0}`))[0];
    return ult ? { html: renderToStaticMarkup(createElement(MapaVisual, { mapa: ult, dark: false, fotos: { porId: fotosEquipe || {}, porNome: {} } })), data: dia(ult.data), turno: ult.turno === "N" ? "Noturno" : "Diurno" } : null;
  } catch { return null; }
}
let cacheFixos = null;
async function carregarFixos() {
  if (cacheFixos) return cacheFixos;
  const txt = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Não foi possível carregar ${u}`); return r.text(); };
  const bin = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Não foi possível carregar ${u}`); return r.arrayBuffer(); };
  const [molde, logoBuf, ...fontes] = await Promise.all([txt(`${BASE}/molde.html`), bin(`${BASE}/logo_h.png`), ...FONTES.map(([, , arq]) => bin(`${BASE}/fontes/${arq}`))]);
  if (!molde.includes('id="stage"')) throw new Error("Molde da apresentação não encontrado.");
  const fontesCss = FONTES.map(([fam, peso], i) => `@font-face{font-family:'${fam}';font-weight:${peso};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${b64(fontes[i])}) format('woff2')}`).join("");
  // Universo SIS⁺ 3D (pacote gerado por scripts/gerar-universo-relatorio.js). Se não vier, o relatório sai com o universo de órbitas.
  const universo3d = await fetch(`${BASE}/universo3d.js`).then((r) => (r.ok ? r.text() : "")).then((t) => (t.includes("__RGU3D") ? t : "")).catch(() => "");
  cacheFixos = { molde, fontesCss, logo: `data:image/png;base64,${b64(logoBuf)}`, universo3d };
  return cacheFixos;
}

// Um clique: lê, analisa e devolve os dois arquivos prontos.
export async function gerarRelatorioGeral({ project, stored, computeHealth, ctmk = null, agora = new Date() }) {
  const pid = project.id, hojeISO = agora.toLocaleDateString("sv-SE");
  const [docs, risco, fixos, fotos] = await Promise.all([
    coletarDocs(pid), coletarRisco(project, stored, hojeISO), carregarFixos(), fotosDoProjeto(pid),
  ]);
  docs.fotosEquipe = await coletarFotosEquipe(pid, docs.equipeDoc);
  const rg = analisarProjeto({ pid, project, history: stored?.[pid]?.history || [], computeHealth, docs, ctmk, risco: risco.hoje, riscoSerie: risco.serie, hojeISO, agoraMs: agora.getTime() });
  const calc = montarCalc(rg.sis);
  if (!calc || (!rg.equip.temDado && !rg.equipe.temDado)) throw new Error("Este projeto ainda não tem dados suficientes para o relatório geral (falta teste semanal ou equipe).");
  const l = LOCAIS[pid], local = l ? `${l.cidade}/${l.uf}` : "";
  const apresentacao = montarApresentacao({ rg, calc, ...fixos, fotos, empresa: empresaDoProjeto(pid), mapaDesenho: desenharUltimoMapa(docs.mapas, docs.fotosEquipe), local, emitidoEm: agora });
  const pdf = montarPdfGeral({ rg, calc, project, local, hoje: agora });
  return { rg, calc, apresentacao, pdf, nomeBase: `relatorio-geral_${pid}_${hojeISO}` };
}
