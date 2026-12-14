import CampoData from "./CampoData";
import ListaCascata from "./ListaCascata.jsx";
import { Ico } from "./Icones";
import { iconeTema } from "./temaClaro";
import { checkPin } from "./session";
import { useState, useEffect, useRef } from "react";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { setDoc } from "./fireGuard";
import RondaVirtual from "./RondaVirtual"; // ◀ NOVO — aba de ronda virtual CFTV
import TempoGravacao from "./TempoGravacao"; // ◀ aba CFTV Tempo de Gravação
import BodycamSection from "./BodycamSection";
import { montarRelatorioCCO, validarPeriodo } from "./relatorios/ccoRelatorio";
import { periodoUltimosDias } from "./relatorios/rondaVirtualRelatorio";
import { baixarHtml } from "./relatorios/padraoMoked"; // ◀ NOVO — descarregamento de bodycam (P311A)

const firebaseConfig = {
  apiKey: "AIzaSyDLMwBqccgWDk7VFQdLYKuLNXWtkNn5WGA",
  authDomain: "moklog-checktest.firebaseapp.com",
  projectId: "moklog-checktest",
  storageBucket: "moklog-checktest.firebasestorage.app",
  messagingSenderId: "390165325023",
  appId: "1:390165325023:web:3147cd333503916b0d756a"
};
const fbApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(fbApp);

import { getAccess, grantSession } from "./session";
import { baixarPendenciasDaVisita } from "./equipamentosBaixaVisita";
import { gravarSecaoEquipamentos } from "./equipamentosStore";
import { padronizarNome, listaSugestoes } from "./nomes";
import { horaDe, horaParaIso, minutosNoLocal, fmtDur, tecnicoNoLocal, resumoTempo, MOTIVOS_VISITA, erroDaVisita, visitaAberta } from "./visitaTecnica";




// ── Coleções por tema. "acesso" mantém a coleção LEGADA acesso_cco (retrocompatível).
const COLLECTIONS = {
  acesso:     "acesso_cco",
  intervalo:  "cco_intervalo",
  supervisao: "cco_supervisao",
  manutencao: "cco_manutencao",
  ronda:      "cco_ronda",        // ◀ NOVO — coleção própria, não toca as legadas
  bodycam:    "cco_bodycam",      // ◀ NOVO — descarregamento de bodycam (só P311A)
};

const TEMAS_BASE = [
  { key:"acesso",     label:"Acesso",     icon:<><Ico n="porta"/></>, color:"#0ea5e9" },
  { key:"intervalo",  label:"Intervalo",  icon:<><Ico n="cronometro"/></>, color:"#22c55e" },
  { key:"supervisao", label:"Supervisão", icon:<><Ico n="olho"/></>, color:"#a855f7" },
  { key:"ronda",      label:"Ronda Virtual", icon:<><Ico n="video"/></>, color:"#818cf8" }, // ◀ NOVO
  { key:"cftv",       label:"CFTV Gravação", icon:<><Ico n="video"/></>, color:"#0ea5e9" },
  { key:"manutencao", label:"Manutenção", icon:<><Ico n="ferramenta"/></>, color:"#f59e0b" },
];
const TEMAS = TEMAS_BASE; // mantém compatibilidade com o resto do arquivo (TemaForm, dots etc.)
// ◀ NOVO — Bodycam: só faz sentido no P311A (o P311B já é automático)
function temasDoProjeto(projectId, abasPermitidas){
  let base;
  if(projectId==="P311A") base = [...TEMAS_BASE, { key:"bodycam", label:"Bodycam", icon:<><Ico n="video"/></>, color:"#dc2626" }];
  else base = TEMAS_BASE;
  // Filtro opcional: mostra apenas as abas cujas chaves estão em abasPermitidas.
  // Sem filtro (null/undefined) => todas, comportamento original preservado.
  if(Array.isArray(abasPermitidas) && abasPermitidas.length){
    const set = new Set(abasPermitidas);
    return base.filter(t=>set.has(t.key));
  }
  return base;
}

const STATUS_MANUT = [
  { key:"concluida", label:"Concluída", color:"#22c55e", bg:"#021a0d", icon:<><Ico n="checkCirculo"/></> },
  { key:"parcial",   label:"Parcial",   color:"#f59e0b", bg:"#1a1000", icon:<><Ico n="alerta"/></> },
  { key:"pendente",  label:"Pendente",  color:"#ef4444", bg:"#1a0202", icon:<><Ico n="ampulheta"/></> },
];
// Cada colaborador faz 3 intervalos por plantão
const TIPOS_INTERVALO = [
  { key:"cafe1",    icon:"☕",  label:"Café 1" },
  { key:"refeicao", icon:"🍽️", label:"Almoço/Janta" },
  { key:"cafe2",    icon:"☕",  label:"Café 2" },
];
// Categorias de equipamentos (coleção equipamentos/{pid}) para cruzar na supervisão
const EQUIP_CATS = [
  { key:"outros", label:"Outros equipamentos" },
  { key:"smartphones", label:"Smartphone" },
  { key:"radiosHT",    label:"Rádio HT" },
  { key:"armamento",   label:"Armamento" },
  { key:"municao",     label:"Munição" },
  { key:"placas",      label:"Placa Balística" },
  { key:"lanternas",   label:"Lanterna" },
  { key:"ztrax",       label:"ZTRAX" },
  { key:"bodycam",     label:"Bodycam" },
];
function isDanificado(status){ return status==="inop"||status==="critico"||status==="parcial"||status==="baixo"; }
const TURNOS = [
  { key:"diurno",  label:"Diurno",  color:"#f59e0b", bg:"#1a1000", icon:<><Ico n="sol"/></> },
  { key:"noturno", label:"Noturno", color:"#818cf8", bg:"#0a0a2e", icon:<><Ico n="lua"/></> },
];

function todayStr() { return new Date().toLocaleDateString("sv-SE"); }
function nowTime() {
  const n = new Date();
  return `${String(n.getHours()).padStart(2,"0")}:${String(n.getMinutes()).padStart(2,"0")}`;
}
function fmtDate(d) {
  if(!d) return "--";
  try { return new Date(d+"T12:00:00").toLocaleDateString("pt-BR"); } catch { return d; }
}
function daysSince(d) {
  if(!d) return null;
  try { return Math.floor((Date.now()-new Date(d+"T12:00:00").getTime())/86400000); } catch { return null; }
}

// Leitura com prazo (30/10/2026, CCO P605): com sinal fraco o getDoc do Firestore pode ficar esperando sem fim,
// e a tela parava em "Carregando…". Após 8 s cai para a cópia local do aparelho.
const getDocPrazo = (ref, ms = 8000) => Promise.race([getDoc(ref), new Promise((_, rej) => setTimeout(() => rej(new Error("tempo esgotado")), ms))]);

// ── Firebase load/save por tema (registros guardados em array `registros`)
async function loadTema(tema, projectId) {
  const col = COLLECTIONS[tema];
  try {
    const snap = await getDocPrazo(doc(db,col,projectId));
    if(snap.exists()) {
      const data = snap.data();
      try { localStorage.setItem(`${col}_${projectId}`, JSON.stringify(data.registros||[])); } catch(e){}
      return data.registros || [];
    }
  } catch(e){}
  try {
    const local = localStorage.getItem(`${col}_${projectId}`);
    if(local) return JSON.parse(local);
  } catch(e){}
  return [];
}
async function saveTema(tema, projectId, registros) {
  const col = COLLECTIONS[tema];
  try { await setDoc(doc(db,col,projectId),{registros,updatedAt:new Date().toISOString()}); }
  catch(e){ console.error("Firebase save error:",e); }
  try { localStorage.setItem(`${col}_${projectId}`, JSON.stringify(registros)); }
  catch(e){ console.warn("localStorage save failed:",e); }
}

// Carrega colaboradores ativos da equipe do projeto (equipes/{pid})
async function loadEquipe(projectId) {
  try {
    const snap = await getDocPrazo(doc(db,"equipes",projectId));
    if(snap.exists()) {
      const data = snap.data();
      try { localStorage.setItem(`equipe_${projectId}`, JSON.stringify(data)); } catch(e){}
      return (data.colaboradores||[]).filter(c=>c.status!=="desligado" && (c.nome||"").trim());
    }
  } catch(e){}
  try {
    const local = localStorage.getItem(`equipe_${projectId}`);
    if(local){ const d=JSON.parse(local); return (d.colaboradores||[]).filter(c=>c.status!=="desligado" && (c.nome||"").trim()); }
  } catch(e){}
  return [];
}

// Carrega equipamentos danificados do projeto (equipamentos/{pid})
async function loadEquipDanificados(projectId) {
  let data = null;
  try {
    const snap = await getDocPrazo(doc(db,"equipamentos",projectId));
    if(snap.exists()) data = snap.data();
  } catch(e){}
  if(!data){ try { const local=localStorage.getItem(`equipamentos_${projectId}`); if(local) data=JSON.parse(local); } catch(e){} }
  if(!data) return [];
  const out = [];
  for(const cat of EQUIP_CATS){
    (data[cat.key]||[]).forEach(it=>{
      if(isDanificado(it.status)) out.push({ catKey:cat.key, catLabel:cat.label, id:it.id||"", identificacao:it.identificacao||"", status:it.status, justificativa:it.justificativa||"" });
    });
  }
  if(data.moto && isDanificado(data.moto.status)) out.push({ catKey:"moto", catLabel:"Motocicleta", id:data.moto.id||"", identificacao:data.moto.placa||data.moto.identificacao||"", status:data.moto.status, justificativa:data.moto.justificativa||"" });
  return out;
}

// ── Rascunho por tema + projeto
function draftKey(tema, projectId) { return `cco_draft_${tema}_${projectId}`; }
function loadDraft(tema, projectId) {
  try { const d = localStorage.getItem(draftKey(tema,projectId)); if(d) return JSON.parse(d); } catch(e){}
  return null;
}
function saveDraft(tema, projectId, form) {
  try { localStorage.setItem(draftKey(tema,projectId), JSON.stringify({form,savedAt:Date.now()})); } catch(e){}
}
function clearDraft(tema, projectId) {
  try { localStorage.removeItem(draftKey(tema,projectId)); } catch(e){}
}

// \u2500\u2500 Dots de atividade das abas (chips premium)
function computeCrudDot(registros, temDraft, hoje){
  const h = hoje || todayStr();
  const ativoHoje = (registros||[]).some(r=>!r.arquivado && r.data===h);
  if(ativoHoje) return {color:"#22c55e", pulse:true};   // registro ativo hoje
  if(temDraft)  return {color:"#f59e0b", pulse:false};  // rascunho pendente
  return null;
}
async function loadActivityDots(projectId){
  const hoje = todayStr();
  const out = {};
  const crud = ["acesso","intervalo","supervisao","manutencao"];
  await Promise.all([
    ...crud.map(async t=>{
      const regs = await loadTema(t, projectId);
      out[t] = computeCrudDot(regs, !!loadDraft(t, projectId), hoje);
    }),
    (async()=>{
      try{
        const snap = await getDocPrazo(doc(db,"cco_ronda",projectId));
        if(snap.exists() && (snap.data().turnos||[]).some(t=>t.dataInicio===hoje))
          out.ronda = {color:"#22c55e", pulse:true}; // turno registrado hoje
      }catch(e){}
    })(),
    (async()=>{
      try{
        const snap = await getDocPrazo(doc(db,"cftv_gravacao",projectId));
        if(snap.exists()){
          const cams = snap.data().cameras||[];
          const has = f => cams.some(c=>c.diasGravacao!==null&&c.diasGravacao!==undefined&&f(c.diasGravacao));
          if(has(d=>d<15))      out.cftv = {color:"#ef4444", pulse:true};   // camera critica
          else if(has(d=>d<30)) out.cftv = {color:"#f59e0b", pulse:false};  // camera em atencao
        }
      }catch(e){}
    })(),
  ]);
  return out;
}

function getStyles(dark) {
  return {
    page:    { minHeight:"100vh", background:dark?"#04080f":"#f1f5f9", display:"flex", justifyContent:"center", padding:"0 0 80px", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif" },
    wrap:    { width:"100%", maxWidth:480, display:"flex", flexDirection:"column" },
    card:    { background:dark?"#060c18":"#ffffff", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, borderRadius:12, padding:"14px 16px" },
    btn:     { background:"linear-gradient(135deg,#1d4ed8,#1e40af)", color:"#fff", border:"none", borderRadius:10, padding:"13px 16px", fontSize:14, fontWeight:700, cursor:"pointer", width:"100%", display:"flex", alignItems:"center", justifyContent:"center", gap:8 },
    btnSec:  { background:dark?"#060c18":"#f8fafc", color:dark?"#94a3b8":"#64748b", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, borderRadius:10, padding:"13px 16px", fontSize:14, fontWeight:600, cursor:"pointer", width:"100%", display:"flex", alignItems:"center", justifyContent:"center" },
    btnSm:   { background:dark?"#020510":"#f8fafc", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, color:dark?"#94a3b8":"#64748b", borderRadius:6, padding:"5px 10px", fontSize:11, cursor:"pointer", fontWeight:600 },
    backBtn: { minHeight:44, minWidth:44, background:"transparent", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, color:dark?"#94a3b8":"#94a3b8", borderRadius:7, padding:"7px 12px", fontSize:12, cursor:"pointer", flexShrink:0, fontWeight:600 },
    inp:     { width:"100%", background:dark?"#020510":"#ffffff", border:`1px solid ${dark?"#0f172a":"#cbd5e1"}`, borderRadius:7, color:dark?"#e2e8f0":"#1e293b", padding:"10px 12px", fontSize:13, boxSizing:"border-box", outline:"none" },
    lbl:     { display:"block", fontSize:11, color:dark?"#64748b":"#94a3b8", fontWeight:700, marginBottom:4, textTransform:"uppercase", letterSpacing:.5 },
    hdrBg:   { background:dark?"#04080f":"#f8fafc", borderBottom:`1px solid ${dark?"#0a0f1e":"#e2e8f0"}` },
    txt:     { color:dark?"#f1f5f9":"#0f172a" },
    txt2:    { color:dark?"#64748b":"#94a3b8" },
  };
}

// ════════════════════════════════════════════════════════════════════════
// PIN GATE
// ════════════════════════════════════════════════════════════════════════
function PinGate({ project, onSuccess, onBack, dark }) {
  const S = getStyles(dark);
  const [mode, setMode] = useState(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  const tryPin = async () => { const level=await checkPin(pin,{projectId:project?.id}); if(level) { onSuccess(level === 'demo' ? 'admin' : level); } else setErr(true); };
  return (
    <div style={{...S.page, alignItems:"center", justifyContent:"center"}}>
      <div style={{...S.card, maxWidth:320, width:"100%", margin:16, textAlign:"center"}}>
        <div style={{fontSize:32, marginBottom:8}}><Ico n="porta"/></div>
        <div style={{fontSize:16, fontWeight:800, ...S.txt, marginBottom:4}}>Acesso CCO</div>
        <div style={{fontSize:12, ...S.txt2, marginBottom:20}}>{project?.id||""} · {project?.name||""}</div>
        {!mode ? (
          <div style={{display:"flex", flexDirection:"column", gap:8}}>
            <button onClick={()=>setMode("lider")} style={{...S.btn, background:"linear-gradient(135deg,#0369a1,#0c4a6e)", fontSize:13}}><Ico n="porta"/> Acesso CCO / Vig CCO</button>
            <button onClick={()=>setMode("admin")} style={{...S.btnSec, fontSize:13, color:"#f59e0b", borderColor:"#f59e0b33"}}><Ico n="chave"/> Acesso Gerencial</button>
            <button onClick={onBack} style={{...S.btnSec, fontSize:13, marginTop:4}}>← Voltar</button>
          </div>
        ) : (
          <>
            <div style={{fontSize:12, ...S.txt2, marginBottom:12}}>{mode==="lider"?"PIN do projeto":"PIN gerencial"}</div>
            <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8}
              value={pin} onChange={e=>{setPin(e.target.value);setErr(false);}}
              onKeyDown={e=>{if(e.key==="Enter") tryPin();}}
              style={{...S.inp, textAlign:"center", fontSize:22, letterSpacing:10, marginBottom:8}}/>
            {err && <div style={{fontSize:12, color:"#ef4444", marginBottom:8}}>PIN incorreto</div>}
            <div style={{display:"flex", gap:8}}>
              <button onClick={()=>{setMode(null);setPin("");setErr(false);}} style={{...S.btnSec, flex:1, fontSize:13}}>← Voltar</button>
              <button onClick={tryPin} style={{...S.btn, flex:1, fontSize:13}}>Entrar</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════
// PDF POR TEMA
// ════════════════════════════════════════════════════════════════════════
function statusLabel(key){ const s=STATUS_MANUT.find(x=>x.key===key); return s?s.label:key||"--"; }
function turnoLabel(key){ const t=TURNOS.find(x=>x.key===key); return t?t.label:key||"--"; }

function gerarPDFTema(tema, project, registros, opts = {}) {
  // Padrão Moked (F2-2): período inclusivo, versão interna com conferência; nada é gravado.
  const { html } = montarRelatorioCCO(tema, project, registros, { agora: new Date(), interno: !!opts.interno, de: opts.de || null, ate: opts.ate || null,
    outros: opts.outros || null, comAnexo: !!opts.comAnexo });
  baixarHtml(html, `cco_${tema}_${project.id}_${opts.de || ""}_${opts.ate || ""}${opts.interno ? "_interno" : ""}.html`);
}

// Leitura só para a conferência cruzada: falha de leitura = null ("não verificado"), nunca lista vazia.
async function carregarParaConferencia(tema, projectId) {
  try { const snap = await getDocPrazo(doc(db, COLLECTIONS[tema], projectId)); return snap.exists() ? (snap.data().registros || []) : null; }
  catch (e) { return null; }
}

// ════════════════════════════════════════════════════════════════════════
// COMPONENTES COMPARTILHADOS
// ════════════════════════════════════════════════════════════════════════
function PillGroup({ options, value, onChange, dark }) {
  return (
    <div style={{display:"flex", gap:6, flexWrap:"wrap"}}>
      {options.map(o=>{
        const sel = value===o.key;
        return (
          <button key={o.key} onClick={()=>onChange(o.key)}
            style={{flex:1, minWidth:90, background:sel?o.bg:"transparent",
              border:`1px solid ${sel?o.color+"66":dark?"#0f172a":"#e2e8f0"}`,
              color:sel?o.color:dark?"#64748b":"#94a3b8",
              borderRadius:8, padding:"9px 8px", fontSize:12, cursor:"pointer",
              fontWeight:sel?700:500}}>
            {o.icon} {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── Cenário "Centro de Comando" (só visual; tema escuro) ───────────────────────
const CCO_CSS = `
.cco-room{position:relative;isolation:isolate}
.cco-room::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;
  background:radial-gradient(ellipse 80% 40% at 50% 0%,rgba(34,197,94,.17),transparent 70%),
  linear-gradient(rgba(34,197,94,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(34,197,94,.045) 1px,transparent 1px);
  background-size:auto,34px 34px,34px 34px}
.cco-room::after{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;
  background:repeating-linear-gradient(0deg,rgba(255,255,255,.016) 0 1px,transparent 1px 3px)}
.cco-room>*{position:relative;z-index:1}
.cco-status{position:relative;overflow:hidden;display:flex;align-items:center;gap:10px;margin:0 0 10px;padding:7px 12px;border-radius:10px;
  background:linear-gradient(90deg,rgba(34,197,94,.15),rgba(14,165,233,.07));border:1px solid rgba(34,197,94,.38);
  box-shadow:0 0 16px rgba(34,197,94,.14),inset 0 1px 0 rgba(255,255,255,.05);
  font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;letter-spacing:1.2px;color:#86efac}
.cco-status::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:0;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(134,239,172,.16),transparent);animation:ccoScan 4.5s linear infinite}
@keyframes ccoScan{0%{transform:translateX(-120%)}100%{transform:translateX(320%)}}
.cco-led{width:9px;height:9px;border-radius:50%;background:#22c55e;box-shadow:0 0 10px #22c55e;animation:ccoDot 1.6s ease-in-out infinite;flex-shrink:0}
.cco-room .cco-kpi{position:relative;overflow:hidden;background:linear-gradient(160deg,rgba(255,255,255,.04),rgba(2,8,16,.9))!important;
  border:1px solid color-mix(in srgb,var(--k) 38%,transparent)!important;box-shadow:0 0 16px color-mix(in srgb,var(--k) 16%,transparent),inset 0 1px 0 rgba(255,255,255,.05)}
.cco-room .cco-kpi::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,var(--k),transparent);box-shadow:0 0 10px var(--k)}
.cco-room .cco-kpi>div:first-child{font-size:28px!important;line-height:1.1;text-shadow:0 0 16px var(--k);font-variant-numeric:tabular-nums;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.cco-room .cco-kpi>div:last-child{font-size:10px!important;letter-spacing:1.6px}
.cco-room .cco-tab:hover{filter:brightness(1.18)}
.cco-room .cco-tab[data-sel="1"]::after{content:"";position:absolute;left:12px;right:12px;bottom:0;height:2px;border-radius:2px;background:currentColor;box-shadow:0 0 8px currentColor}
@media (prefers-reduced-motion:reduce){.cco-status::after,.cco-led{animation:none}}
`;
function CcoLogo({ size=30 }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return <Ico n="porta"/>;
  return <img src="/icones/modulos/cco.svg" alt="" width={size} height={size} draggable={false} onError={()=>setFalhou(true)}
    style={{ display:"inline-block", verticalAlign:"middle", filter:"drop-shadow(0 0 8px rgba(34,197,94,.55))" }}/>;
}
function CcoStatus({ project, hoje }) {
  const [agora, setAgora] = useState(()=>new Date());
  useEffect(()=>{ const t=setInterval(()=>setAgora(new Date()),1000); return ()=>clearInterval(t); },[]);
  const hh = agora.toLocaleTimeString("pt-BR",{hour12:false});
  return (
    <div className="cco-status">
      <span className="cco-led"/>
      <span style={{fontWeight:800}}>CCO ONLINE</span>
      <span style={{opacity:.65}}>{project?.id||""}</span>
      <span style={{flex:1}}/>
      <span style={{opacity:.8}}>HOJE {String(hoje).padStart(2,"0")}</span>
      <span style={{fontWeight:800,color:"#bbf7d0"}}>{hh}</span>
    </div>
  );
}

function KPI({ S, val, label, color }) {
  return (
    <div className="cco-kpi" style={{...S.card,textAlign:"center",padding:"10px 8px","--k":color}}>
      <div style={{fontSize:22,fontWeight:900,color}}>{val}</div>
      <div style={{fontSize:11,...S.txt2,fontWeight:700}}>{label}</div>
    </div>
  );
}

// Cartão genérico de registro com expandir + arquivar/desarquivar + excluir
function RegistroCard({ tema, r, dark, S, adminAuth, onContinuar, onArquivar, onDesarquivar, onExcluir }) {
  const [open, setOpen] = useState(false);
  const dias = daysSince(r.data);
  const st = tema==="manutencao" ? (STATUS_MANUT.find(s=>s.key===r.status)||STATUS_MANUT[0]) : null;
  const tn = (tema==="manutencao"||tema==="intervalo"||tema==="supervisao") ? (TURNOS.find(t=>t.key===r.turno)||TURNOS[0]) : null;
  const temaInfo = TEMAS.find(t=>t.key===tema)||TEMAS[0];

  // título e subtítulo por tema
  const titulo = {
    acesso: r.nome,
    intervalo: (r.colaboradores&&r.colaboradores.length)?`${r.colaboradores.length} colaborador(es)`:"Intervalo",
    supervisao: r.supervisor,
    manutencao: r.empresa,
  }[tema] || "—";
  const sub = {
    acesso: r.empresa, intervalo: "", supervisao: "", manutencao: r.sistema,
  }[tema] || "";
  const icon = { acesso:"👤", intervalo:"⏱️", supervisao:"👁️", manutencao:"🛠️" }[tema] || "•";
  const borderC = st ? st.color+"33" : (dark?"#0f172a":"#e2e8f0");

  return (
    <div style={{...S.card,border:`1px solid ${borderC}`,opacity:r.arquivado?0.7:1}}>
      <div style={{display:"flex",alignItems:"center",gap:10}} onClick={()=>setOpen(!open)}>
        <div style={{width:40,height:40,borderRadius:10,background:st?st.bg:(dark?"#0f172a":"#f1f5f9"),border:`1px solid ${borderC}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:18}}>
          {st?st.icon:icon}
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:700,...S.txt,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
            {titulo}
            {r.rascunho&&(tema==="manutencao"&&tecnicoNoLocal(r)
              ? <span data-testid="tecnico-no-local" style={{fontSize:11,color:"#f59e0b",fontWeight:800,marginLeft:6,background:dark?"#1a1000":"#fffbeb",border:"1px solid #f59e0b",padding:"1px 6px",borderRadius:6}}>● Técnico no local</span>
              : <span style={{fontSize:11,color:"#f59e0b",fontWeight:700,marginLeft:6,background:dark?"#1a1000":"#fffbeb",border:"1px solid #f59e0b55",padding:"1px 6px",borderRadius:6}}><Ico n="notas"/> Rascunho</span>)}
            {r.arquivado&&<span style={{fontSize:11,color:"#94a3b8",fontWeight:700,marginLeft:6,background:dark?"#0f172a":"#f1f5f9",padding:"1px 6px",borderRadius:6}}><Ico n="pacote"/> Arquivado</span>}
          </div>
          {sub&&<div style={{fontSize:11,...S.txt2}}>{sub}</div>}
          <div style={{display:"flex",gap:8,marginTop:3,flexWrap:"wrap"}}>
            <span style={{fontSize:11,...S.txt2}}><Ico n="calendario"/> {fmtDate(r.data)}</span>
            {tema==="acesso"&&r.horaEntrada&&<span style={{fontSize:11,color:"#22c55e"}}><Ico n="cronometro"/> {r.horaEntrada}</span>}
            {tema==="manutencao"&&r.chegadaEm&&<span data-testid="tempo-visita-lista" style={{fontSize:11,color:r.saidaEm?"#22c55e":"#f59e0b",fontWeight:700}}><Ico n="cronometro"/> {resumoTempo(r)}</span>}
            {tema==="supervisao"&&r.chegada&&<span style={{fontSize:11,color:"#22c55e"}}>↗ {r.chegada}</span>}
            {tema==="supervisao"&&r.saida&&<span style={{fontSize:11,color:"#f59e0b"}}>↘ {r.saida}</span>}
            {tn&&<span style={{fontSize:11,color:tn.color,fontWeight:700}}>{tn.icon} {tn.label}</span>}
            {st&&<span style={{fontSize:11,color:st.color,fontWeight:700}}>{st.label}</span>}
            {tema==="acesso"&&dias!==null&&<span style={{fontSize:11,color:dias===0?"#22c55e":dias>7?"#ef4444":"#94a3b8",fontWeight:700}}>{dias===0?"Hoje":dias===1?"Ontem":`${dias}d atrás`}</span>}
          </div>
        </div>
        <span style={{...S.txt2,fontSize:12}}>{open?"▲":"▼"}</span>
      </div>
      {open && (
        <div style={{marginTop:10,paddingTop:10,borderTop:`1px solid ${dark?"#0f172a":"#f1f5f9"}`}}>
          {tema==="intervalo"&&(r.colaboradores||[]).map((col,i)=>(
            <div key={i} style={{marginBottom:8}}>
              <div style={{fontSize:12,fontWeight:700,...S.txt}}>{col.nome}{col.cargo?` · ${col.cargo}`:""}</div>
              {TIPOS_INTERVALO.map(t=>{
                const iv=col.intervalos?.[t.key]; if(!iv||(!iv.saida&&!iv.retorno)) return null;
                return <div key={t.key} style={{fontSize:11,...S.txt2,marginLeft:8}}>{t.icon} {t.label}: {iv.saida||"--"} → {iv.retorno||"--"}</div>;
              })}
            </div>
          ))}
          {tema==="manutencao"&&r.tecnico&&<div style={{fontSize:12,...S.txt,marginBottom:4}}><strong>Técnico:</strong> {r.tecnico}</div>}
          {tema==="manutencao"&&r.motivo&&<div style={{fontSize:12,...S.txt,marginBottom:4}}><strong>Motivo:</strong> {(MOTIVOS_VISITA.find(m=>m.key===r.motivo)||{}).label||r.motivo}</div>}
          {tema==="manutencao"&&r.ocorrido&&<div style={{fontSize:12,...S.txt,marginBottom:4,lineHeight:1.5}}><strong>O que aconteceu:</strong> {r.ocorrido}</div>}
          {tema==="manutencao"&&r.ondeAtuou&&<div style={{fontSize:12,...S.txt,marginBottom:4}}><strong>Onde atuou:</strong> {r.ondeAtuou}</div>}
          {tema==="manutencao"&&r.servico&&<div style={{fontSize:12,...S.txt,marginBottom:6,lineHeight:1.5}}><strong>Serviço:</strong> {r.servico}</div>}
          {tema==="manutencao"&&r.proximoPasso&&<div style={{fontSize:12,color:"#f59e0b",marginBottom:6}}><strong>Pendente:</strong> {r.proximoPasso}</div>}
          {tema==="supervisao"&&r.resumo&&<div style={{fontSize:12,...S.txt,marginBottom:6,lineHeight:1.5}}><strong>Observação:</strong> {r.resumo}</div>}
          {tema==="supervisao"&&(r.equipamentos||[]).filter(e=>e.acao).length>0&&(
            <div style={{marginBottom:8}}>
              <div style={{fontSize:11,fontWeight:700,color:"#f59e0b",marginBottom:3}}><Ico n="escudo"/> Equipamentos:</div>
              {(r.equipamentos||[]).filter(e=>e.acao).map((e,i)=>(
                <div key={i} style={{fontSize:11,marginLeft:8,color:e.acao==="trocado"?"#22c55e":"#ef4444"}}>
                  {e.acao==="trocado"?<><Ico n="checkCirculo"/></>:<><Ico n="ampulheta"/></>} {e.catLabel}{e.identificacao?` (${e.identificacao})`:""} — {e.acao==="trocado"?(e.baixa==="feita"?"trocado/resolvido · baixado em Equipamentos":e.baixa==="pendente"?"trocado/resolvido · baixa pendente em Equipamentos":"trocado/resolvido"):"em aberto"}
                </div>
              ))}
            </div>
          )}
          {r.obs&&<div style={{fontSize:12,...S.txt2,marginBottom:8,lineHeight:1.5}}>{r.obs}</div>}
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {r.rascunho && onContinuar && (
              <button onClick={onContinuar} style={{...S.btnSm,color:"#f59e0b",border:"1px solid #f59e0b66",fontWeight:700}}><Ico n="editar"/> Continuar rascunho</button>
            )}
            {!r.arquivado
              ? <button onClick={onArquivar} style={{...S.btnSm,color:"#94a3b8",border:`1px solid ${dark?"#1e293b":"#cbd5e1"}`}}><Ico n="pacote"/> Arquivar</button>
              : <button onClick={onDesarquivar} style={{...S.btnSm,color:"#0ea5e9",border:"1px solid #0ea5e944"}}>↩ Desarquivar</button>}
            {adminAuth && <button onClick={onExcluir} style={{...S.btnSm,color:"#ef4444",border:"1px solid #ef444433"}}><Ico n="lixeira"/> Excluir</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════
// FORMULÁRIOS POR TEMA
// ════════════════════════════════════════════════════════════════════════
function emptyForm(tema) {
  const base = { id: crypto.randomUUID(), data: todayStr(), arquivado:false, obs:"", registradoEm:new Date().toISOString() };
  if(tema==="acesso")     return { ...base, nome:"", empresa:"", horaEntrada:nowTime() };
  if(tema==="intervalo")  return { ...base, turno:"diurno", colaboradores:[] }; // colaboradores:[{id,nome,cargo,intervalos:{cafe1:{saida,retorno},...}}]
  if(tema==="supervisao") return { ...base, supervisor:"", turno:"diurno", chegada:nowTime(), saida:"", resumo:"", equipamentos:[] }; // equipamentos:[{...,acao:"trocado"|"aberto"}]
  if(tema==="manutencao") return { ...base, empresa:"", tecnico:"", sistema:"", turno:"diurno", status:"concluida", servico:"", chegadaEm:"", saidaEm:"", motivo:"", ocorrido:"", ondeAtuou:"", proximoPasso:"" };
  return base;
}

// Cronômetro da visita técnica: só este pedaço re-renderiza a cada segundo.
function CronometroVisita({ chegadaEm }) {
  const [agora, setAgora] = useState(()=>new Date());
  useEffect(()=>{ const t=setInterval(()=>setAgora(new Date()),1000); return ()=>clearInterval(t); },[]);
  const s=Math.max(0,Math.floor((agora-new Date(chegadaEm))/1000));
  const p=n=>String(n).padStart(2,"0");
  return <div data-testid="cronometro-visita" style={{fontSize:30,fontWeight:900,color:"#f59e0b",fontVariantNumeric:"tabular-nums",letterSpacing:1}}>{p(Math.floor(s/3600))}:{p(Math.floor(s/60)%60)}:{p(s%60)}</div>;
}

function TemaForm({ tema, form, setF, S, dark, equipe, usados, onMarco }) {
  const sugNomes = listaSugestoes(equipe, (usados||[]).map(r=>r.nome));
  const sugSup = listaSugestoes(equipe, (usados||[]).map(r=>r.supervisor));
  const c = TEMAS.find(t=>t.key===tema).color;
  if(tema==="acesso") return (
    <>
      <div style={{...S.card,display:"flex",flexDirection:"column",gap:10}}>
        <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="usuario"/> Identificação</div>
        <div><label style={S.lbl}>Nome *</label><input list="sug-nomes" value={form.nome} onChange={e=>setF("nome",e.target.value)} onBlur={e=>setF("nome",padronizarNome(e.target.value))} placeholder="Nome completo..." style={S.inp}/><datalist id="sug-nomes">{sugNomes.map(n=><option key={n} value={n}/>)}</datalist></div>
        <div><label style={S.lbl}>Empresa / Setor</label><input value={form.empresa} onChange={e=>setF("empresa",e.target.value)} placeholder="Empresa ou setor..." style={S.inp}/></div>
      </div>
      <div style={S.card}>
        <div style={{fontSize:11,color:"#f59e0b",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:12}}><Ico n="cronometro"/> Data e Hora</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div><label style={S.lbl}>Data</label><CampoData value={form.data} onChange={(v,o)=>{setF("data",v);setF("retroativo",!!(o&&o.retroativo));}} style={S.inp}/></div>
          <div><label style={S.lbl}>Hora de Entrada</label>
            <div style={{display:"flex",gap:5}}>
              <input type="time" value={form.horaEntrada} onChange={e=>setF("horaEntrada",e.target.value)} style={{...S.inp,flex:1}}/>
              <button onClick={()=>setF("horaEntrada",nowTime())} style={{...S.btnSm,padding:"8px 10px",fontSize:14,flexShrink:0}}><Ico n="cronometro"/></button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
  if(tema==="intervalo") return (
    <>
      <div style={S.card}>
        <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:10}}><Ico n="calendario"/> Plantão</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
          <div><label style={S.lbl}>Data</label><CampoData value={form.data} onChange={(v,o)=>{setF("data",v);setF("retroativo",!!(o&&o.retroativo));}} style={S.inp}/></div>
        </div>
        <label style={S.lbl}>Turno</label>
        <PillGroup options={TURNOS} value={form.turno} onChange={v=>setF("turno",v)} dark={dark}/>
      </div>

      <div style={S.card}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
          <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="usuarios"/> Colaboradores ({(form.colaboradores||[]).length})</div>
        </div>
        {/* Seletor: puxa da equipe do projeto, oculta os já adicionados */}
        <select value="" onChange={e=>{
            if(!e.target.value) return;
            const col = (equipe||[]).find(x=>String(x.id)===e.target.value);
            if(!col) return;
            const novo = { id:col.id, nome:col.nome, cargo:col.cargo||"", intervalos:{} };
            TIPOS_INTERVALO.forEach(t=>{ novo.intervalos[t.key]={saida:"",retorno:""}; });
            setF("colaboradores",[...(form.colaboradores||[]), novo]);
          }} style={{...S.inp,marginBottom:6}}>
          <option value="">+ Adicionar colaborador da equipe...</option>
          {(equipe||[]).filter(col=>!(form.colaboradores||[]).some(c=>String(c.id)===String(col.id))).map(col=>(
            <option key={col.id} value={col.id}>{col.nome}{col.cargo?` — ${col.cargo}`:""}{col.turno?` · ${col.turno}`:""}</option>
          ))}
        </select>
        {(equipe||[]).length===0 && <div style={{fontSize:11,color:"#ef4444"}}>Nenhum colaborador cadastrado em equipes/{"{projeto}"}. Cadastre a equipe primeiro.</div>}

        {(form.colaboradores||[]).map((col,ci)=>(
          <div key={col.id} style={{background:dark?"#020510":"#f8fafc",border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`,borderRadius:10,padding:"10px 12px",marginTop:8}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
              <div style={{flex:1}}>
                <div style={{fontSize:13,fontWeight:700,...S.txt}}>{col.nome}</div>
                {col.cargo&&<div style={{fontSize:11,...S.txt2}}>{col.cargo}</div>}
              </div>
              <button onClick={()=>setF("colaboradores",(form.colaboradores||[]).filter((_,i)=>i!==ci))}
                style={{...S.btnSm,color:"#ef4444",border:"1px solid #ef444433"}}><Ico n="x"/></button>
            </div>
            {TIPOS_INTERVALO.map(t=>{
              const iv = col.intervalos?.[t.key] || {saida:"",retorno:""};
              const upd = (campo,val)=>{
                const novos=[...form.colaboradores];
                novos[ci]={...novos[ci],intervalos:{...novos[ci].intervalos,[t.key]:{...iv,[campo]:val}}};
                setF("colaboradores",novos);
              };
              return (
                <div key={t.key} style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}>
                  <span style={{fontSize:11,...S.txt2,width:90,flexShrink:0}}>{t.icon} {t.label}</span>
                  <input type="time" value={iv.saida} onChange={e=>upd("saida",e.target.value)} style={{...S.inp,flex:1,fontSize:12,padding:"7px 8px"}}/>
                  <button onClick={()=>upd("saida",nowTime())} style={{...S.btnSm,padding:"6px 8px",fontSize:12,flexShrink:0}}><Ico n="cronometro"/></button>
                  <span style={{...S.txt2,fontSize:11}}>→</span>
                  <input type="time" value={iv.retorno} onChange={e=>upd("retorno",e.target.value)} style={{...S.inp,flex:1,fontSize:12,padding:"7px 8px"}}/>
                  <button onClick={()=>upd("retorno",nowTime())} style={{...S.btnSm,padding:"6px 8px",fontSize:12,flexShrink:0}}><Ico n="cronometro"/></button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
  if(tema==="supervisao") return (
    <>
      <div style={{...S.card,display:"flex",flexDirection:"column",gap:10}}>
        <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="usuario"/> Supervisor</div>
        <div><label style={S.lbl}>Nome do Supervisor *</label><input list="sug-sup" value={form.supervisor} onChange={e=>setF("supervisor",e.target.value)} onBlur={e=>setF("supervisor",padronizarNome(e.target.value))} placeholder="Nome completo..." style={S.inp}/><datalist id="sug-sup">{sugSup.map(n=><option key={n} value={n}/>)}</datalist></div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
          <div><label style={S.lbl}>Data</label><CampoData value={form.data} onChange={(v,o)=>{setF("data",v);setF("retroativo",!!(o&&o.retroativo));}} style={S.inp}/></div>
          <div><label style={S.lbl}>Chegada</label>
            <div style={{display:"flex",gap:4}}>
              <input type="time" value={form.chegada} onChange={e=>setF("chegada",e.target.value)} style={{...S.inp,flex:1,padding:"8px 6px"}}/>
              <button onClick={()=>setF("chegada",nowTime())} style={{...S.btnSm,padding:"8px",fontSize:13,flexShrink:0}}><Ico n="cronometro"/></button>
            </div>
          </div>
          <div><label style={S.lbl}>Saída</label>
            <div style={{display:"flex",gap:4}}>
              <input type="time" value={form.saida} onChange={e=>setF("saida",e.target.value)} style={{...S.inp,flex:1,padding:"8px 6px"}}/>
              <button onClick={()=>setF("saida",nowTime())} style={{...S.btnSm,padding:"8px",fontSize:13,flexShrink:0}}><Ico n="cronometro"/></button>
            </div>
          </div>
        </div>
      </div>
      <div style={S.card}><label style={S.lbl}>Turno</label><PillGroup options={TURNOS} value={form.turno} onChange={v=>setF("turno",v)} dark={dark}/></div>

      {/* Cruzamento com equipamentos danificados */}
      <div style={S.card}>
        <div style={{fontSize:11,color:"#f59e0b",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}><Ico n="escudo"/> Equipamentos Danificados</div>
        {(form.equipamentos||[]).length===0 ? (
          <div style={{fontSize:12,color:"#22c55e"}}><Ico n="check"/> Nenhum equipamento danificado registrado no projeto.</div>
        ) : (
          <>
            <div style={{fontSize:11,...S.txt2,marginBottom:8}}>Marque a ação tomada nesta supervisão. O que for "Trocado/Resolvido" já volta para OK na aba Equipamentos ao concluir.</div>
            {(form.equipamentos||[]).map((eq,i)=>(
              <div key={i} style={{background:dark?"#020510":"#f8fafc",border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`,borderRadius:8,padding:"8px 10px",marginBottom:6}}>
                <div style={{fontSize:12,fontWeight:700,...S.txt}}>{eq.catLabel}{eq.identificacao?` — ${eq.identificacao}`:""}</div>
                <div style={{fontSize:11,color:"#ef4444",marginBottom:6}}>Status: {eq.status}{eq.justificativa?` · ${eq.justificativa}`:""}</div>
                <div style={{display:"flex",gap:6}}>
                  {[{k:"trocado",l:"✅ Trocado/Resolvido",col:"#22c55e"},{k:"aberto",l:"⏳ Continua em aberto",col:"#ef4444"}].map(opt=>{
                    const sel=eq.acao===opt.k;
                    return (
                      <button key={opt.k} onClick={()=>{
                        const novos=[...form.equipamentos]; novos[i]={...eq,acao:opt.k}; setF("equipamentos",novos);
                      }} style={{flex:1,background:sel?opt.col+"22":"transparent",border:`1px solid ${sel?opt.col+"66":dark?"#0f172a":"#e2e8f0"}`,color:sel?opt.col:dark?"#64748b":"#94a3b8",borderRadius:7,padding:"6px",fontSize:11,cursor:"pointer",fontWeight:sel?700:500}}>{opt.l}</button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div style={S.card}>
        <label style={{...S.lbl,marginBottom:8}}>Observação Operacional *</label>
        <textarea value={form.resumo} onChange={e=>setF("resumo",e.target.value)} placeholder="O que foi verificado / alinhado na supervisão..." style={{...S.inp,height:80,resize:"vertical",fontSize:12}}/>
      </div>
    </>
  );
  if(tema==="manutencao") return (
    <>
      {/* Tempo do técnico no local (10/12/2026): um toque na chegada, cronômetro, um toque na saída. */}
      <div data-testid="tempo-visita" style={{...S.card,display:"flex",flexDirection:"column",gap:10,border:`1px solid ${tecnicoNoLocal(form)?"#f59e0b88":(dark?"#0f172a":"#e2e8f0")}`}}>
        <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="cronometro"/> Tempo do técnico no local</div>
        {!form.chegadaEm ? (
          <button data-testid="tecnico-chegou" onClick={()=>onMarco&&onMarco({chegadaEm:new Date().toISOString(), data:form.data||new Date().toLocaleDateString("sv-SE")})}
            style={{background:"linear-gradient(135deg,#f59e0b,#d97706)",color:"#111",border:"none",borderRadius:10,padding:"14px",fontSize:15,fontWeight:900,cursor:"pointer"}}>▶ Técnico chegou</button>
        ) : (<>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            <div><label style={S.lbl}>Chegada</label><input type="time" aria-label="Hora de chegada do técnico" value={horaDe(form.chegadaEm)} onChange={e=>{const c2=horaParaIso(form.data,e.target.value); if(c2) setF("chegadaEm",c2);}} style={S.inp}/></div>
            <div><label style={S.lbl}>Saída</label>{form.saidaEm
              ? <input type="time" aria-label="Hora de saída do técnico" value={horaDe(form.saidaEm)} onChange={e=>{const s2=horaParaIso(form.data,e.target.value,form.chegadaEm); if(s2) setF("saidaEm",s2);}} style={S.inp}/>
              : <div style={{...S.inp,opacity:.6}}>no local</div>}</div>
          </div>
          {!form.saidaEm ? <>
            <CronometroVisita chegadaEm={form.chegadaEm}/>
            <button data-testid="tecnico-saiu" onClick={()=>onMarco&&onMarco({saidaEm:new Date().toISOString()})}
              style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:10,padding:"14px",fontSize:15,fontWeight:900,cursor:"pointer"}}>■ Técnico saiu</button>
            <div style={{fontSize:11,...S.txt2}}>A visita fica salva e aberta para toda a equipe. Pode sair desta tela e voltar depois por "Continuar".</div>
          </> : <div data-testid="duracao-visita" style={{fontSize:15,fontWeight:800,color:"#22c55e"}}>Tempo no local: {fmtDur(minutosNoLocal(form))}</div>}
        </>)}
      </div>
      <div style={{...S.card,display:"flex",flexDirection:"column",gap:10}}>
        <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="predio"/> Dados da Visita</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div><label style={S.lbl}>Data</label><CampoData value={form.data} onChange={(v,o)=>{setF("data",v);setF("retroativo",!!(o&&o.retroativo));}} style={S.inp}/></div>
          <div><label style={S.lbl}>Empresa *</label><input value={form.empresa} onChange={e=>setF("empresa",e.target.value)} placeholder="Empresa..." style={S.inp}/></div>
        </div>
        <div><label style={S.lbl}>Técnico(s)</label><input value={form.tecnico} onChange={e=>setF("tecnico",e.target.value)} placeholder="Nome do(s) técnico(s)..." style={S.inp}/></div>
        <div><label style={S.lbl}>Sistema</label><input value={form.sistema} onChange={e=>setF("sistema",e.target.value)} placeholder="Ex: CFTV, alarme, cancela..." style={S.inp}/></div>
      </div>
      <div style={S.card}><label style={S.lbl}>Turno</label><PillGroup options={TURNOS} value={form.turno} onChange={v=>setF("turno",v)} dark={dark}/></div>
      {/* Entrevista rápida com o técnico, feita pelo líder na própria visita. */}
      <div data-testid="entrevista-visita" style={{...S.card,display:"flex",flexDirection:"column",gap:10}}>
        <div style={{fontSize:11,color:c,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="notas"/> Entrevista com o técnico</div>
        <div><label style={S.lbl}>Motivo da visita</label><PillGroup options={MOTIVOS_VISITA} value={form.motivo} onChange={v=>setF("motivo",form.motivo===v?"":v)} dark={dark}/></div>
        <div><label style={S.lbl}>O que aconteceu / o que encontrou</label><textarea aria-label="O que aconteceu" value={form.ocorrido||""} onChange={e=>setF("ocorrido",e.target.value)} placeholder="Ex.: câmera 14 sem imagem, fonte queimada..." style={{...S.inp,height:56,resize:"vertical",fontSize:12}}/></div>
        <div><label style={S.lbl}>Onde atuou</label><input aria-label="Onde atuou" value={form.ondeAtuou||""} onChange={e=>setF("ondeAtuou",e.target.value)} placeholder="Ex.: doca 3, poste P12, rack da CCO..." style={S.inp}/></div>
        <div><label style={S.lbl}>O que fez (serviço realizado) *</label><textarea value={form.servico} onChange={e=>setF("servico",e.target.value)} placeholder="Descreva o serviço executado..." style={{...S.inp,height:70,resize:"vertical",fontSize:12}}/></div>
        <div><label style={S.lbl}>Ficou pendente / precisa voltar?</label><input aria-label="Próximo passo" value={form.proximoPasso||""} onChange={e=>setF("proximoPasso",e.target.value)} placeholder="Ex.: aguardando peça, volta na quinta..." style={S.inp}/></div>
      </div>
      <div style={S.card}><label style={{...S.lbl,marginBottom:8}}>Status</label><PillGroup options={STATUS_MANUT} value={form.status} onChange={v=>setF("status",v)} dark={dark}/></div>
    </>
  );
  return null;
}

function validarForm(tema, form) {
  if(tema==="acesso")     { if(!form.nome.trim()) return "Informe o nome"; }
  if(tema==="intervalo")  { if(!(form.colaboradores||[]).length) return "Adicione ao menos um colaborador da equipe"; }
  if(tema==="supervisao") { if(!form.supervisor.trim()) return "Informe o supervisor"; if(!form.resumo.trim()) return "Descreva a observação operacional"; }
  if(tema==="manutencao") { if(!form.empresa.trim()) return "Informe a empresa"; if(!form.servico.trim()) return "Descreva o serviço"; const ev=erroDaVisita(form); if(ev) return ev; }
  return null;
}

// ════════════════════════════════════════════════════════════════════════
// MÓDULO PRINCIPAL
// ════════════════════════════════════════════════════════════════════════
export default function AcessoCCO({ project, onBack, dark, onToggleTheme, sharedAuth, onAuthGranted, abasPermitidas, modoVisita = false }) {
  const S = getStyles(dark!==false);
  const [authLevel, setAuthLevel] = useState(()=>sharedAuth||getAccess(project?.id)||null);
  const [tema, setTema] = useState(()=>{
    const permitidas = temasDoProjeto(project?.id, abasPermitidas);
    return permitidas.length ? permitidas[0].key : "acesso";
  });
  const [screen, setScreen] = useState(()=>(sharedAuth||getAccess(project?.id))?"list":"pin"); // pin | list | form
  const [showArquivados, setShowArquivados] = useState(false);

  // registros de TODOS os temas (carregados sob demanda ao trocar de aba)
  const [dados, setDados] = useState({ acesso:[], intervalo:[], supervisao:[], manutencao:[] });
  const [loadingTema, setLoadingTema] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);

  const [dots, setDots] = useState({});
  const [form, setForm] = useState(emptyForm("acesso"));
  // refs de autosave (declarados cedo p/ setF marcar "tocado")
  const autosaveTimer = useRef(null);
  const formTocado = useRef(false); // vira true quando o usuário mexe no form nesta sessão
  const abriuVisita = useRef(false);
  const salvandoAuto = useRef(false);
  const formRef = useRef(form); // sempre aponta para o form mais recente (p/ autosave na saída)
  useEffect(()=>{ formRef.current = form; },[form]);
  const setF = (k,v) => { formTocado.current = true; setForm(f=>({...f,[k]:v})); };
  const [equipe, setEquipe] = useState([]);
  const [equipDan, setEquipDan] = useState([]);

  const adminAuth = authLevel==="admin";
  const registros = dados[tema] || [];
  const temaInfo = TEMAS.find(t=>t.key===tema) || TEMAS[0];
  const isRonda = tema==="ronda"; // ◀ NOVO — a aba ronda tem fluxo próprio (não usa o CRUD genérico)
  const isCftv = tema==="cftv"; // ◀ aba CFTV Tempo de Gravação — fluxo próprio
  // Relatórios (F2-2): período, versão interna e anexo do intervalo
  const [relDe, setRelDe] = useState(() => periodoUltimosDias(30).de);
  const [relAte, setRelAte] = useState(() => periodoUltimosDias(30).ate);
  const [relInterno, setRelInterno] = useState(false);
  const [relAnexo, setRelAnexo] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erroPdf, setErroPdf] = useState("");
  const isBodycam = tema==="bodycam"; // ◀ NOVO — aba Bodycam (só P311A), fluxo próprio

  // Carrega dots de atividade de todas as abas (1x na entrada)
  useEffect(()=>{
    if(!project?.id || screen==="pin") return;
    loadActivityDots(project.id).then(setDots);
  },[project?.id, screen==="pin"]);

  // Recalcula o dot da aba atual em tempo real (registros/rascunho)
  useEffect(()=>{
    if(screen==="pin" || isRonda || isCftv || isBodycam) return;
    setDots(prev=>({...prev, [tema]: computeCrudDot(dados[tema]||[], hasDraft)}));
  },[dados, hasDraft, tema, screen]);

  // Carrega o tema atual ao entrar / trocar de aba
  useEffect(()=>{
    if(!project?.id || screen==="pin") return;
    if(isRonda||isCftv||isBodycam){ setLoadingTema(false); setShowArquivados(false); return; } // ◀ ronda/cftv/bodycam gerenciam o próprio load
    setLoadingTema(true);
    let vivo = true; // ignora resposta atrasada de uma aba anterior
    loadTema(tema, project.id).then(r=>{
      if(!vivo) return;
      setDados(prev=>({...prev,[tema]:r||[]}));
      // Botão "Visita Técnica" da home (11/12/2026): abre direto a visita em andamento ou uma nova.
      if(modoVisita && tema==="manutencao" && !abriuVisita.current){
        abriuVisita.current=true; formTocado.current=false;
        const ab=visitaAberta(r);
        setForm(ab?{...emptyForm("manutencao"),...ab}:emptyForm("manutencao")); setScreen("form");
      }
    }).catch(()=>{}).finally(()=>{ if(vivo) setLoadingTema(false); });
    setHasDraft(!!loadDraft(tema, project.id));
    setShowArquivados(false);
    // Carrega equipe (para Intervalo) e equipamentos danificados (para Supervisão)
    if(["intervalo","acesso","supervisao"].includes(tema)) loadEquipe(project.id).then(setEquipe);
    if(tema==="supervisao") loadEquipDanificados(project.id).then(setEquipDan);
    return ()=>{ vivo = false; };
  },[tema, project?.id, screen==="pin"]);

  // ── AUTOSAVE automático do rascunho (compartilhado, no Firestore) ──
  // Assim que a pessoa começa a preencher, o rascunho passa a se salvar sozinho
  // (~3,5s após parar de digitar) como registro rascunho:true — visível para toda
  // a equipe e continuável de qualquer aparelho. Não precisa clicar em nada.
  // Debounce evita martelar o banco a cada tecla.
  // detecta se o form tem conteúdo que justifique um rascunho (evita salvar vazio)
  const formTemConteudo = (f) => {
    if(!f) return false;
    if(Array.isArray(f.colaboradores) && f.colaboradores.length>0) return true;
    if(Array.isArray(f.equipamentos) && f.equipamentos.some(e=>e && e.acao)) return true;
    const campos = ["nome","empresa","horaEntrada","observacao","obs","descricao","tipo","area","local","motivo","responsavel","supervisor","chegada","saida","chegadaEm","saidaEm","ocorrido","ondeAtuou"];
    return campos.some(k=>(f[k]||"").toString().trim().length>0);
  };
  const autosaveRascunho = async (fSnapshot) => {
    if(salvandoAuto.current) return;
    salvandoAuto.current = true;
    try {
      const atual = dados[tema] || [];
      const reg = {...fSnapshot, rascunho:true, arquivado:false,
        registradoEm: fSnapshot.registradoEm || new Date().toISOString(),
        updatedAt:new Date().toISOString(), autosave:true};
      const semEste = atual.filter(r=>r.id!==reg.id);
      const newList = [reg, ...semEste];
      setRegistros(newList);
      await saveTema(tema, project.id, newList);
    } catch(e){ console.error("autosave rascunho:", e); }
    salvandoAuto.current = false;
  };
  useEffect(()=>{
    if(screen!=="form" || isRonda || isCftv || isBodycam || !project?.id) return;
    if(!formTocado.current) return;          // só depois que o usuário mexeu
    if(!formTemConteudo(form)) return;       // não salva rascunho vazio
    if(autosaveTimer.current) clearTimeout(autosaveTimer.current);
    const snap = form;
    autosaveTimer.current = setTimeout(()=>{ autosaveRascunho(snap); }, 3500);
    return ()=>{ if(autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  },[form, screen, tema, project?.id]);
  // Ao SAIR da tela de preenchimento, grava imediatamente o que houver (sem esperar debounce).
  // Usa formRef p/ pegar o form mais recente; formTocado evita gravar após Concluir (que já zera a flag).
  useEffect(()=>{
    if(screen==="form") return; // só age quando DEIXA de estar no form
    if(formTocado.current && !isRonda && !isCftv && !isBodycam && project?.id && formTemConteudo(formRef.current)){
      autosaveRascunho(formRef.current);
      formTocado.current=false;
    }
  // eslint-disable-next-line
  },[screen]);

  const setRegistros = (novaLista) => setDados(prev=>({...prev,[tema]:novaLista}));

  const seedForm = (base) => {
    if(tema==="supervisao") {
      // pré-popula equipamentos danificados (sem ação definida ainda)
      const seeded = equipDan.map(e=>({...e, acao:""}));
      return { ...base, equipamentos: (base.equipamentos&&base.equipamentos.length)?base.equipamentos:seeded };
    }
    return base;
  };
  const novoLimpo = () => { formTocado.current=false; clearDraft(tema, project.id); setHasDraft(false); setForm(seedForm(emptyForm(tema))); setScreen("form"); };
  const continuarRascunho = () => { formTocado.current=false; const d=loadDraft(tema,project.id); setForm(seedForm(d?.form||emptyForm(tema))); setScreen("form"); };
  // Salvar rascunho AGORA grava no Firestore como registro real com rascunho:true.
  // Assim ele aparece para toda a equipe (qualquer dispositivo) e pode ser
  // continuado/arquivado/excluído por qualquer um — não fica preso no aparelho.
  const salvarRascunho = async () => {
    setSaving(true);
    try {
      const reg = {...form, rascunho:true, arquivado:false, registradoEm: form.registradoEm || new Date().toISOString(), updatedAt:new Date().toISOString()};
      // funde por id: se já existia (rascunho sendo re-salvo), substitui; senão entra novo
      const semEste = registros.filter(r=>r.id!==reg.id);
      const newList = [reg, ...semEste];
      setRegistros(newList);
      await saveTema(tema, project.id, newList);
      clearDraft(tema, project.id);   // limpa o rascunho local: a fonte da verdade agora é o Firestore
      setHasDraft(false);
      formTocado.current=false; if(autosaveTimer.current) clearTimeout(autosaveTimer.current);
      setForm(emptyForm(tema));
      setScreen("list");
    } catch(e){ console.error(e); alert("Erro ao salvar o rascunho. Verifique sua conexão."); }
    setSaving(false);
  };

  const salvar = async () => {
    const erro = validarForm(tema, form);
    if(erro) { alert(erro); return; }
    setSaving(true);
    try {
      // Se este form já existe como rascunho no Firestore (mesmo id), PROMOVE:
      // vira registro definitivo (rascunho:false) sem criar duplicata.
      const novo = {...form, ...(form.nome!==undefined?{nome:padronizarNome(form.nome)}:{}), ...(form.supervisor!==undefined?{supervisor:padronizarNome(form.supervisor)}:{}), rascunho:false, arquivado:false, registradoEm: form.registradoEm || new Date().toISOString(), updatedAt:new Date().toISOString()};
      // Supervisão: "Trocado/Resolvido" já dá baixa na pendência na aba Equipamentos (sem repetir o procedimento lá).
      let avisoBaixa="";
      if(tema==="supervisao" && (novo.equipamentos||[]).some(e=>e&&e.acao==="trocado")){
        const b=await baixarPendenciasDaVisita(project.id, novo.equipamentos, {
          ler: async()=>{ const snap=await getDocPrazo(doc(db,"equipamentos",project.id)); return snap.exists()?snap.data():{}; },
          gravar: gravarSecaoEquipamentos,
          por: `Visita da supervisão${novo.supervisor?` — ${novo.supervisor}`:""}`,
        });
        const falhou=new Set(b.falhas.map(f=>f.rotulo));
        novo.equipamentos=novo.equipamentos.map(e=>e&&e.acao==="trocado"?{...e,baixa:falhou.has(`${e.catLabel||e.catKey}${e.identificacao?` (${e.identificacao})`:""}`)?"pendente":"feita"}:e);
        if(b.doc){ try{localStorage.setItem(`equipamentos_${project.id}`,JSON.stringify(b.doc));}catch{} }
        if(b.falhas.length) avisoBaixa=`A visita foi salva, mas a baixa não foi feita em:\n${b.falhas.map(f=>`• ${f.rotulo}: ${f.erro}`).join("\n")}\n\nResolva estes itens na aba Equipamentos.`;
        loadEquipDanificados(project.id).then(setEquipDan).catch(()=>{});
      }
      const semEste = registros.filter(r=>r.id!==novo.id);
      const newList = [novo, ...semEste];
      setRegistros(newList);
      await saveTema(tema, project.id, newList);
      clearDraft(tema, project.id);
      setHasDraft(false);
      formTocado.current=false; if(autosaveTimer.current) clearTimeout(autosaveTimer.current);
      setForm(emptyForm(tema));
      setScreen("list");
      if(avisoBaixa) alert(avisoBaixa);
    } catch(e) { console.error(e); alert("Erro ao salvar. Verifique sua conexão."); }
    setSaving(false);
  };

  const arquivar = async (id) => {
    const newList = registros.map(r=>r.id===id?{...r,arquivado:true,arquivadoEm:new Date().toISOString()}:r);
    setRegistros(newList); await saveTema(tema, project.id, newList);
  };
  const desarquivar = async (id) => {
    const newList = registros.map(r=>r.id===id?{...r,arquivado:false}:r);
    setRegistros(newList); await saveTema(tema, project.id, newList);
  };
  const excluir = async (id) => {
    const newList = registros.filter(r=>r.id!==id);
    setRegistros(newList); await saveTema(tema, project.id, newList);
  };
  // Reabre um RASCUNHO já salvo no Firestore (registro com rascunho:true) para
  // continuar o preenchimento. Como é registro real, qualquer dispositivo abre.
  const continuarRegistro = (r) => { formTocado.current=false; setForm(seedForm({...emptyForm(tema), ...r})); setScreen("form"); };

  if(screen==="pin") return (
    <PinGate project={project||{}} dark={dark!==false} onBack={onBack}
      onSuccess={(level)=>{ grantSession(level, project.id); setAuthLevel(level); setScreen("list"); onAuthGranted?.(level); }}/>
  );

  // Barra de abas (temas) \u2014 chips premium com icon box, gradiente e dot de atividade
  const TabBar = () => (
    <div style={{display:"flex",flexWrap:"wrap",gap:6,padding:"0 16px 12px"}}>
      <style>{`@keyframes ccoDot{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.7)}}`}</style>
      {temasDoProjeto(project?.id, abasPermitidas).map(t=>{
        const sel = tema===t.key;
        const dot = dots[t.key];
        return (
          <button key={t.key} className="cco-tab" data-sel={sel?"1":"0"} onClick={()=>{setTema(t.key);setScreen("list");}}
            style={{flex:"1 1 30%",minWidth:104,position:"relative",display:"flex",alignItems:"center",gap:7,
              background:sel
                ? `linear-gradient(135deg, ${t.color}30, ${t.color}12)`
                : (dark?"#060c18":"#f8fafc"),
              border:`1px solid ${sel?t.color+"77":(dark?"#0f172a":"#e2e8f0")}`,
              boxShadow:sel?`0 0 14px ${t.color}30, inset 0 1px 0 ${t.color}22`:"none",
              color:sel?t.color:(dark?"#94a3b8":"#64748b"),
              borderRadius:11,padding:"8px 9px",fontSize:12,cursor:"pointer",fontWeight:sel?800:600,
              whiteSpace:"nowrap",textAlign:"left",transition:"all .18s ease"}}>
            <span style={{width:26,height:26,borderRadius:8,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,
              background:sel?t.color+"2a":(dark?"#0a0f1e":"#eef2f7"),
              border:`1px solid ${sel?t.color+"55":"transparent"}`}}>{t.icon}</span>
            <span style={{flex:1,overflow:"hidden",textOverflow:"ellipsis"}}>{t.label}</span>
            {dot&&(
              <span style={{position:"absolute",top:6,right:6,width:8,height:8,borderRadius:"50%",
                background:dot.color,boxShadow:`0 0 6px ${dot.color}`,
                animation:dot.pulse?"ccoDot 1.4s ease-in-out infinite":"none"}}/>
            )}
          </button>
        );
      })}
    </div>
  );

  // ── FORMULÁRIO (não se aplica à aba ronda)
  if(screen==="form" && !isRonda && !isBodycam) return (
    <div style={S.page}>
      <div style={S.wrap}>
        <div style={{position:"sticky",top:0,zIndex:10,...S.hdrBg,padding:"14px 16px"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <button onClick={()=>setScreen("list")} style={S.backBtn}>← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:15,fontWeight:800,...S.txt}}>{temaInfo.icon} Novo — {temaInfo.label}</div>
              <div style={{fontSize:11,...S.txt2}}>{project?.id||""} · {project?.name||""}</div>
            </div>
            <button onClick={onToggleTheme} style={{background:"transparent",border:`1px solid ${dark?"#1e293b":"#cbd5e1"}`,borderRadius:8,padding:"5px 10px",cursor:"pointer",fontSize:14,...S.txt2}}>{iconeTema()}</button>
          </div>
        </div>
        <div style={{padding:"14px 16px",display:"flex",flexDirection:"column",gap:12}}>
          <TemaForm tema={tema} form={form} setF={setF} S={S} dark={dark} equipe={equipe} usados={registros} onMarco={(patch)=>{ const f={...form,...patch}; formTocado.current=true; setForm(f); autosaveRascunho(f); }}/>
          <div style={S.card}>
            <label style={S.lbl}>Observação (opcional)</label>
            <textarea value={form.obs} onChange={e=>setF("obs",e.target.value)} placeholder="Observações..." style={{...S.inp,height:50,resize:"vertical",fontSize:12}}/>
          </div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={salvarRascunho} style={{...S.btnSec,flex:1,color:"#f59e0b",borderColor:"#f59e0b33"}}><Ico n="disquete"/> Salvar Rascunho</button>
            <button onClick={salvar} disabled={saving} style={{...S.btn,flex:1,opacity:saving?0.7:1}}>{saving?"⟳ Salvando...":<><Ico n="check"/>{" Registrar"}</>}</button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── LISTA
  const ativos = registros.filter(r=>!r.arquivado);
  const arquivados = registros.filter(r=>r.arquivado);
  const visiveis = showArquivados ? arquivados : ativos;
  const hoje = visiveis.filter(r=>r.data===todayStr());
  const anteriores = visiveis.filter(r=>r.data!==todayStr());

  const sala = dark!==false;
  return (
    <div style={S.page} className={sala?"cco-room":undefined}>
      {sala && <style>{CCO_CSS}</style>}
      <div style={S.wrap}>
        <div style={{position:"sticky",top:0,zIndex:10,...S.hdrBg,padding:"14px 16px 0"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
            <button onClick={onBack} style={S.backBtn}>← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:15,fontWeight:800,display:"flex",alignItems:"center",gap:8,...S.txt}}>{sala?<CcoLogo size={30}/>:<Ico n="porta"/>} CCO / Vig CCO</div>
              <div style={{fontSize:11,...S.txt2}}>{project?.id||""} · {project?.name||""}</div>
            </div>
            <button onClick={onToggleTheme} style={{background:"transparent",border:`1px solid ${dark?"#1e293b":"#cbd5e1"}`,borderRadius:8,padding:"5px 10px",cursor:"pointer",fontSize:14,...S.txt2}}>{iconeTema()}</button>
          </div>
          {sala && <CcoStatus project={project} hoje={hoje.length}/>}
          <TabBar/>
        </div>

        <div style={{padding:"12px 16px",display:"flex",flexDirection:"column",gap:10}}>
          {/* ◀ NOVO: aba ronda renderiza o componente próprio */}
          {isRonda ? (
            <RondaVirtual
              project={project} dark={dark!==false} S={S} adminAuth={adminAuth}
              loadEquipe={loadEquipe} db={db} doc={doc} setDoc={setDoc} getDoc={getDoc}/>
          ) : isCftv ? (
            <TempoGravacao
              project={project} dark={dark!==false} S={S} adminAuth={adminAuth}
              loadEquipe={loadEquipe} db={db} doc={doc} setDoc={setDoc} getDoc={getDoc}/>
          ) : isBodycam ? (
            <BodycamSection
              project={project} dark={dark!==false} S={S} adminAuth={adminAuth}
              db={db} doc={doc} setDoc={setDoc} getDoc={getDoc}/>
          ) : loadingTema ? (
            <div style={{textAlign:"center",padding:"40px 0"}}>
              <div style={{fontSize:28,marginBottom:8}}>{temaInfo.icon}</div>
              <div style={{fontSize:13,...S.txt2}}>Carregando {temaInfo.label.toLowerCase()}...</div>
            </div>
          ) : (
            <>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
                <KPI S={S} val={registros.length} label="TOTAL" color={temaInfo.color}/>
                <KPI S={S} val={ativos.length} label="ATIVOS" color="#22c55e"/>
                <KPI S={S} val={arquivados.length} label="ARQUIVADOS" color="#94a3b8"/>
              </div>

              {hasDraft && (
                <div style={{background:dark?"#1a1000":"#fffbeb",border:"1px solid #f59e0b55",borderRadius:10,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:16}}><Ico n="notas"/></span>
                  <div style={{flex:1}}>
                    <div style={{fontSize:12,fontWeight:700,color:"#f59e0b"}}>Rascunho salvo</div>
                    <div style={{fontSize:11,...S.txt2}}>Continue de onde parou</div>
                  </div>
                  <button onClick={continuarRascunho} style={{...S.btnSm,color:"#f59e0b",border:"1px solid #f59e0b44"}}>Continuar</button>
                </div>
              )}

              <div style={{display:"flex",gap:8}}>
                <button onClick={novoLimpo} style={{...S.btn,flex:2}}>+ Registrar {temaInfo.label}</button>
                <button onClick={async()=>{
                    if(gerandoPdf) return;
                    const erroPer = validarPeriodo(relDe, relAte); if(erroPer){ setErroPdf(erroPer); return; }
                    setErroPdf(""); setGerandoPdf(true);
                    try {
                      const outros = relInterno && (tema==="acesso"||tema==="manutencao") ? await carregarParaConferencia(tema==="acesso"?"manutencao":"acesso", project.id) : null;
                      gerarPDFTema(tema, project, registros.filter(r=>!r.rascunho), { interno: relInterno, de: relDe, ate: relAte, outros, comAnexo: relAnexo });
                    } catch(e){ setErroPdf("Não foi possível gerar o PDF. Tente novamente."); }
                    finally { setGerandoPdf(false); }
                  }} disabled={gerandoPdf || registros.filter(r=>!r.rascunho).length===0}
                  style={{...S.btnSec,flex:1,color:"#a855f7",borderColor:"#a855f733",opacity:(gerandoPdf||registros.filter(r=>!r.rascunho).length===0)?0.5:1}}>{gerandoPdf?"Gerando…":<><Ico n="arquivo"/> PDF</>}</button>
              </div>

              {/* Relatório: período, atalhos e versão interna (F2-2) */}
              <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center",fontSize:11}}>
                <span style={{...S.txt2,fontWeight:700}}>PDF do período:</span>
                <input type="date" value={relDe} max={relAte} onChange={e=>setRelDe(e.target.value)} style={{...S.btnSm,padding:"4px 8px"}} aria-label="Início do período"/>
                <input type="date" value={relAte} min={relDe} onChange={e=>setRelAte(e.target.value)} style={{...S.btnSm,padding:"4px 8px"}} aria-label="Fim do período"/>
                {[7,15,30].map(n=>(<button key={n} onClick={()=>{ const p=periodoUltimosDias(n); setRelDe(p.de); setRelAte(p.ate); }} style={{...S.btnSm,padding:"4px 8px",color:temaInfo.color,border:`1px solid ${temaInfo.color}44`}}>{n} dias</button>))}
                <label style={{display:"flex",alignItems:"center",gap:4,cursor:"pointer",...S.txt2}}><input type="checkbox" checked={relInterno} onChange={e=>setRelInterno(e.target.checked)}/> Versão interna</label>
                {erroPdf && <span role="alert" style={{color:"#ef4444",fontWeight:700,width:"100%"}}>{erroPdf}</span>}
                {tema==="intervalo" && <label style={{display:"flex",alignItems:"center",gap:4,cursor:"pointer",...S.txt2}}><input type="checkbox" checked={relAnexo} onChange={e=>setRelAnexo(e.target.checked)}/> Anexo detalhado</label>}
              </div>

              {/* Toggle ativos / arquivados */}
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>setShowArquivados(false)} style={{...S.btnSm,flex:1,padding:"7px",...(!showArquivados?{background:temaInfo.color+"22",border:`1px solid ${temaInfo.color}66`,color:temaInfo.color}:{})}}>Ativos ({ativos.length})</button>
                <button onClick={()=>setShowArquivados(true)} style={{...S.btnSm,flex:1,padding:"7px",...(showArquivados?{background:"#94a3b822",border:"1px solid #94a3b866",color:"#94a3b8"}:{})}}><Ico n="pacote"/> Arquivados ({arquivados.length})</button>
              </div>

              {visiveis.length===0 && (
                <div style={{textAlign:"center",padding:"36px 0"}}>
                  <div style={{fontSize:30,marginBottom:8}}>{showArquivados?<><Ico n="pacote"/></>:temaInfo.icon}</div>
                  <div style={{fontSize:13,...S.txt}}>{showArquivados?"Nenhum registro arquivado":`Nenhum registro de ${temaInfo.label.toLowerCase()}`}</div>
                </div>
              )}

              {hoje.length>0 && (<>
                <div style={{fontSize:11,color:temaInfo.color,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}>Hoje</div>
                <ListaCascata itens={hoje} campos={["registradoEm","criadoEm","data"]} dark={dark!==false} rotulo="de hoje" render={r=><RegistroCard key={r.id} tema={tema} r={r} dark={dark!==false} S={S} adminAuth={adminAuth}
                  onContinuar={()=>continuarRegistro(r)}
                  onArquivar={()=>arquivar(r.id)} onDesarquivar={()=>desarquivar(r.id)}
                  onExcluir={()=>{if(window.confirm("Excluir definitivamente?")) excluir(r.id);}}/>}/>
              </>)}
              {anteriores.length>0 && (<>
                <div style={{fontSize:11,...S.txt2,fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginTop:4}}>Anteriores</div>
                <ListaCascata itens={anteriores} campos={["data","registradoEm","criadoEm"]} dark={dark!==false} render={r=><RegistroCard key={r.id} tema={tema} r={r} dark={dark!==false} S={S} adminAuth={adminAuth}
                  onContinuar={()=>continuarRegistro(r)}
                  onArquivar={()=>arquivar(r.id)} onDesarquivar={()=>desarquivar(r.id)}
                  onExcluir={()=>{if(window.confirm("Excluir definitivamente?")) excluir(r.id);}}/>}/>
              </>)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
