import PainelProjeto from "./painelProjeto/PainelProjeto";
import { MAX_HISTORY, limitarHistorico } from "./historicoLimite";
import ResumoMes from "./resumoMes/ResumoMes";
import { movimentoSemanal, itensPorSistema } from "./relatorios/movimento";
import CartaoPainel from "./painelProjeto/CartaoPainel";
import { Ico, EMOJI_PARA_ICONE } from "./Icones";
import MokedSelo from "./MokedSimbolo";
import { temaMoked, badgeMoked, estadoMoked, ESTADOS_MOKED } from "./temaMoked";
import { getDocsSeguro } from "./lerServidor";
import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { aplicarTema, definirTema, temaSalvo, proximoTema, iconeTema } from "./temaClaro";
import { avisarFalhaServidor } from "./avisoSalvar";
import { PERIMETRAL_VIA_RONDAS, zonasRuinsProjeto } from "./v360Perimetral";
import AcessoApp from "./Acesso";
import KeyAccessFalha from "./KeyAccessFalha";
import ContadorEquipe from "./ContadorEquipeLazy";
import { useFotosEquipe, fotoDe, referenciasFotos } from "./fotosEquipe";
import BotaoVisitaTecnica from "./BotaoVisitaTecnica";
import VisitaTecnica from "./VisitaTecnica";
import ResumoFimDeSemana from "./fimDeSemana/ResumoFimDeSemana";
import BotaoFimDeSemana from "./fimDeSemana/BotaoFimDeSemana";
import AcessoCCO from "./AcessoCCO";
import Ocorrencias from "./Ocorrencias";
import EmpresaInfo from "./EmpresaInfo";
import Equipamentos, { ContadorEquipamentos } from "./Equipamentos";
import Bolsao from "./Bolsao";
import Inquilinos from "./Inquilinos";
import Ambulancia from "./Ambulancia";
import { grantSession, getAccess, getSession, hasGerencial, touchSession, isDemo, checkPin, getScopedProjectId, checkPinAnyProject, clearSession, setDivisaoAtiva, getDivisaoAtiva, gerencialNaDivisao } from "./session";
import { projetosNovasDivisoes, SEGMENTOS, DIVISOES, idsDoSegmento, divisaoDoProjeto, faixa as faixaIds } from "./divisoes";
import PainelLider from "./PainelLider";
import AuditoriaOperacional from "./AuditoriaOperacional";
import Entorno from "./entorno/Entorno";
import Localizacao from "./cliente/Localizacao";
import { gravacaoDoTeste, textoGravacao } from "./gravacaoSemanal";
import GravacaoBloco from "./GravacaoBloco";

import { listaProjetosUnica, loadEquipData, contarEquip } from "./equipData";
import { recursosHabilitados } from "./gerenciaisConfig";
import Iluminacao, { loadIluminacao, tqAlvoVigente, tqAlvoTimestamp } from "./Iluminacao";
import BolsaoInquilinos from "./BolsaoInquilinos";
import EnergiaOcorrencias, { loadEnergiaResumoParaPDF } from "./EnergiaOcorrencias";
import { ANALISE_RISCO_ELIGIBLE } from "./analiseRiscoElegiveis";
import GestaoFV from "./GestaoFV";
import { generatePDF, generateConsolidatedPDF, generateGroupComparativePDF, MOKED_LOGO } from "./generatePDF";
import { montarHTMLSis } from "./relatorios/sis/htmlSis";
import { itensDoEstado, falhasPorSistema, porCategoria } from "./relatorios/metricas";
import { relatorioAnterior } from "./relatorios/laudoEvolucao";
import { deltaSistema, situacaoItem, etiquetaItem, tendenciaContagem, resumoTendencia } from "./relatorios/tendenciaForm";
import { baixarHtml, abrirParaImpressao } from "./relatorios/padraoMoked";
import { gerarVisao360HTML } from "./relatorios/visao360Relatorio";
import PainelCliente from "./cliente/PainelCliente";
import MostradorSIS, { inclinarCard, soltarCard } from "./ui/MostradorSIS";
import { aberturaFria, lerRetomada, salvarLocal, marcarVisto } from "./retomar";
import Entrada from "./entrada/Entrada";
import PinMoklog from "./entrada/PinMoklog";
import AssistenteIA, { BotaoIA } from "./ia/AssistenteIA";
import DiagnosticoSituacional from "./diagnostico/DiagnosticoSituacional";
import { telaLazy } from "./lazyTela";
import { iniciarOffline } from "./registrarSW";
import { mostrarAvisoVersao } from "./avisoVersao";
import { waUrl } from "./whatsLink";
import ExportarOlam from "./ExportarOlam";
const RdApp=React.lazy(()=>import("./rd/RdApp"));
// Telas pesadas: só baixam quando abertas (A1 do upgrade). Troque por import direto se precisar voltar ao modelo antigo.
const RondaVSPP=telaLazy(()=>import("./RondaVSPP"),"Abrindo a Ronda VSPP…");
const Perimetral=telaLazy(()=>import("./Perimetral"),"Abrindo o Teste Perimetral…");
const AnaliseRisco=telaLazy(()=>import("./AnaliseRisco"),"Abrindo a Análise de Risco…");
// Mesma função async de antes; só baixa o módulo quando o Painel do Cliente pede o risco.
const calcularRiscoProjeto=(project,stored)=>import("./AnaliseRisco").then(m=>m.calcularRiscoProjeto(project,stored));
const EquipeApp=telaLazy(()=>import("./Equipe"),"Abrindo a Equipe…");
const RondaDiaria=telaLazy(()=>import("./RondaDiaria"),"Abrindo a Ronda Diária…");

// ── Hook de conectividade
function useOnlineStatus() {
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);
  React.useEffect(() => {
    const handleOnline  = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online",  handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online",  handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);
  return isOnline;
}

// ── Firebase save com retry automático (até 3 tentativas)
async function safeFirebaseSave(saveFn, maxRetries = 3) {
  let lastError;
  for(let attempt = 1; attempt <= maxRetries; attempt++) {
    if(!navigator.onLine) {
      await new Promise(resolve => {
        const timeout = setTimeout(resolve, 8000);
        window.addEventListener("online", () => { clearTimeout(timeout); resolve(); }, { once: true });
      });
    }
    try {
      await saveFn();
      return { ok: true };
    } catch(e) {
      lastError = e;
      console.warn(`Firebase save attempt ${attempt}/${maxRetries} failed:`, e.message);
      if(attempt < maxRetries) await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
  return { ok: false, error: lastError };
}

// ── Escudo de proteção global contra crashes
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError:false, error:null, errorInfo:null };
  }
  static getDerivedStateFromError(error) {
    return { hasError:true, error };
  }
  componentDidCatch(error, info) {
    console.error(`[MokLog ErrorBoundary] Módulo: ${this.props.moduleName||"desconhecido"}`, error, info);
    this.setState({ errorInfo: info });
    try {
      const log = JSON.parse(localStorage.getItem("moklog_errors")||"[]");
      log.unshift({ ts: new Date().toISOString(), module: this.props.moduleName||"?", msg: error?.message||"?", stack: error?.stack?.slice(0,300)||"?" });
      localStorage.setItem("moklog_errors", JSON.stringify(log.slice(0,10)));
    } catch(e){}
  }
  render() {
    if(this.state.hasError) {
      const isInline = this.props.inline;
      const moduleName = this.props.moduleName || "módulo";
      const errMsg = this.state.error?.message || "Erro desconhecido";
      const isNullErr = errMsg.includes("Cannot read") || errMsg.includes("null") || errMsg.includes("undefined");
      const friendlyMsg = isNullErr
        ? "Dado incompleto ou corrompido no banco de dados."
        : errMsg;

      if(isInline) {
        return (
          <div style={{background:"#1a0202",border:"1px solid #ef444444",borderRadius:10,padding:"10px 14px",margin:"4px 0"}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <span style={{fontSize:18}}><Ico n="alerta"/></span>
              <div style={{flex:1}}>
                <div style={{fontSize:12,color:"#ef4444",fontWeight:700}}>Erro em: {moduleName}</div>
                <div style={{fontSize:11,color:"#94a3b8"}}>{friendlyMsg}</div>
              </div>
              <button onClick={()=>this.setState({hasError:false,error:null,errorInfo:null})}
                style={{background:"#1d4ed8",color:"#fff",border:"none",borderRadius:6,padding:"5px 10px",fontSize:11,cursor:"pointer",fontWeight:700,flexShrink:0}}>
                <Ico n="atualizar"/> Tentar
              </button>
            </div>
          </div>
        );
      }

      return (
        <div style={{minHeight:"100vh",background:"#04080f",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif",padding:24}}>
          <div style={{background:"#1a0202",border:"2px solid #ef4444",borderRadius:16,padding:"28px 24px",maxWidth:360,width:"100%",textAlign:"center"}}>
            <div style={{fontSize:40,marginBottom:12}}><Ico n="alerta"/></div>
            <div style={{fontSize:16,fontWeight:800,color:"#f1f5f9",marginBottom:8}}>Algo deu errado</div>
            <div style={{fontSize:12,color:"#94a3b8",marginBottom:6}}>
              Módulo: <strong style={{color:"#f59e0b"}}>{moduleName}</strong>
            </div>
            <div style={{fontSize:11,color:"#94a3b8",marginBottom:20,background:"#0f0202",borderRadius:8,padding:"8px 12px",textAlign:"left",wordBreak:"break-word"}}>
              {friendlyMsg}
            </div>
            <button onClick={()=>this.setState({hasError:false,error:null,errorInfo:null})}
              style={{background:"linear-gradient(135deg,#1d4ed8,#1e40af)",color:"#fff",border:"none",borderRadius:10,padding:"12px 24px",fontSize:14,fontWeight:700,cursor:"pointer",width:"100%",marginBottom:8}}>
              <Ico n="atualizar"/> Tentar novamente
            </button>
            <button onClick={()=>window.location.reload()}
              style={{background:"transparent",color:"#94a3b8",border:"1px solid #1e293b",borderRadius:10,padding:"10px 24px",fontSize:13,fontWeight:600,cursor:"pointer",width:"100%"}}>
              ↩ Recarregar app
            </button>
            <div style={{fontSize:11,color:"#94a3b8",marginTop:12}}>
              Os dados salvos localmente estão protegidos.
            </div>
          </div>
        </div>
      );
    }
    return this.props.children || null;
  }
}

import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, onSnapshot } from "firebase/firestore";
import PainelMapasEquipe from "./mapaDiario/PainelMapasEquipe";
import PainelAvisos from "./avisos/PainelAvisos";
import SeloFalta from "./avisos/SeloFalta";
import { useFaltasDoDia, somarFaltas } from "./avisos/faltasDoDia";
import VerMapasProjeto from "./mapaDiario/VerMapasProjeto";
import { MAPA_DIARIO_ATIVO } from "./mapaDiario/ativo";
import Documentos from "./documentos/Documentos";
import { temDocumentos } from "./documentos/catalogo";
import { testesDoHistorico } from "./avisos/testeSemanal";
import MapaDiarioTela from "./mapaDiario/MapaDiarioTela";
import PainelConclusao from "./testeDoisPlantoes/PainelConclusao";
import { useLiberacao } from "./testeDoisPlantoes/useLiberacao";
import { aplicaRegra as regraDoisPlantoes, cargaTotalSeg, turnoAgora, registrarPlantao, plantaoDe, faltaParaArquivar, metaParaContinuar, arquivoValido, linhaPlantoes, quandoCurto } from "./testeDoisPlantoes/regras";
import { arquivarNoServidor, lerArquivo, apagarArquivo } from "./testeDoisPlantoes/dados";
import { setDoc } from "./fireGuard";
import { loadFollowups, addFollowup, canonicalFollowupKey, FOLLOWUP_STATUS, statusInfo, excluirEntrada, editarEntrada, concluirFollowup } from "./followups";
import GestaoLinks from "./followupLink/GestaoLinks";
import { montarExportacaoTesteSemanal, exportacaoEmCSV, baixarArquivo } from "./exportacaoTesteSemanal";
import BotaoRelatorioGeral from "./relatorioGeral/BotaoRelatorioGeral";
import { lerLinkApp, limparLinkApp, destinoEfetivo, SO_GERENCIAL } from "./relatorioGeral/linkApp";
import { useResumoFollowup } from "./followupLink/useResumoFollowup";
import { gerarLinksFaltantes } from "./followupLink/gerarTodos";
import { linkLiberado, comQuemInfo, semRetorno, diasSemRetorno, PROJETOS_LIBERADOS } from "./followupLink/config";
import { gerencial as chamarFollowupLink } from "./followupLink/api";
import { desligadosUnicos, ehTransferencia } from "./equipe/maturidade";
import { ocupacaoDoQuadro, totalQuadro, ORDEM_PROJETOS } from "./equipe/quadroPrevisto";
import { montarMatrizEfetivo } from "./relatorios/matrizEfetivo";
import { carregarOcupacoes } from "./equipe/carregarOcupacoes";
import LedVaga from "./equipe/LedVaga";
import { categoriaVigente, categoriasVigentes, semCategoriasRetiradas } from "./vigenciaCategorias";
import { getAuth, signInAnonymously, onAuthStateChanged } from "firebase/auth";

// Ícone de módulo: usa a arte 3D em /icones/modulos/<arq>.png quando existir (sem caixa, com brilho na cor do módulo);
// sem o arquivo, volta ao ícone de linha dentro da caixa atual.
const _semArte = new Set();
// Ícones sem halo ou animação contínua; pendências continuam identificadas por texto.
if (typeof document !== "undefined" && !document.getElementById("mk-modulos-css")) {
  const st = document.createElement("style"); st.id = "mk-modulos-css";
  st.textContent = `.module-icon-container{filter:none}`;
  document.head.appendChild(st);
}
// Arte 3D do cliente (public/icones/clientes/<chave>.svg); se não carregar, usa o ícone de linha informado
function IconeCliente({ arq, cor, fallback, ext = "svg" }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return fallback;
  return <img src={`/icones/clientes/${arq}.${ext}`} alt="" width={92} height={92} draggable={false} onError={()=>setFalhou(true)}
    style={{ display:"block", margin:"-4px 0 -2px", filter:"drop-shadow(0 6px 14px rgba(0,0,0,.55))" }}/>;
}

// Ícone 3D pequeno para botões cheios (Painel Gerencial); cai no ícone de linha se a arte não carregar
// Botão "vidro" do Painel Gerencial: ícone 3D grande, título + legenda, brilho
// sutil na cor do recurso (substitui as barras sólidas).
// Botão do topo da home: ícone 3D + rótulo, em "vidro" (substitui os botões chapados).
function TopoBtn({arq,fb,label,onClick,cor,aria,children,anim}){
  const [r,g,b]=cor||[148,163,184];
  const [ok,setOk]=useState(true);
  return (
    <button className="mk-navigation" onClick={onClick} aria-label={aria||label} style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,padding:"8px 4px 6px",borderRadius:14,cursor:"pointer",color:"#e2e8f0",fontSize:11,fontWeight:700,
      background:`radial-gradient(120% 130% at 50% 0%, rgba(${r},${g},${b},.22), rgba(${r},${g},${b},.04) 70%), #0a1322`,border:`1px solid rgba(${r},${g},${b},.4)`,
      boxShadow:"0 4px 14px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.07)",animation:anim||"none"}}>
      {ok?<img src={`/icones/modulos/${arq}.svg`} alt="" width={34} height={34} draggable={false} onError={()=>setOk(false)} style={{display:"block"}}/>:<span style={{fontSize:20,display:"flex"}}><Ico n={fb}/></span>}
      <span>{label}</span>
      {children}
    </button>
  );
}

function BtnVidro({cor,arq,fb,label,sub,onClick,style}){
  const [r,g,b]=cor;
  return (
    <button className="mk-navigation" onClick={onClick} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"12px 14px",borderRadius:16,cursor:"pointer",textAlign:"left",color:"#f1f5f9",
      background:`radial-gradient(120% 140% at 0% 0%, rgba(${r},${g},${b},.22), rgba(${r},${g},${b},.04) 55%), #0a1322`,
      border:`1px solid rgba(${r},${g},${b},.38)`,boxShadow:`0 6px 22px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.07), 0 0 0 1px rgba(${r},${g},${b},.05)`,...style}}>
      <span style={{flexShrink:0,display:"flex"}}><IconeModulo n={fb} arq={arq} cor={`rgb(${r},${g},${b})`} bg={`rgba(${r},${g},${b},.15)`} txt={`rgb(${r},${g},${b})`}/></span>
      <span style={{flex:1,minWidth:0}}>
        <span style={{display:"block",fontSize:14,fontWeight:800,letterSpacing:.2}}>{label}</span>
        {sub&&<span className="mk-caption" style={{display:"block",fontSize:11,color:"#94a3b8",marginTop:2}}>{sub}</span>}
      </span>
      <span style={{color:`rgb(${r},${g},${b})`,fontSize:18,fontWeight:700,flexShrink:0}}>›</span>
    </button>
  );
}

function IconeBotao({ arq, fb, size=30 }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return <Ico n={fb}/>;
  return <img src={`/icones/modulos/${arq}.svg`} alt="" width={size} height={size} draggable={false} onError={()=>setFalhou(true)}
    style={{ display:"inline-block", verticalAlign:"middle", marginRight:8, marginTop:-3, marginBottom:-3, filter:"drop-shadow(0 2px 6px rgba(0,0,0,.45))" }}/>;
}

function IconeModulo({ n, cor, arq, bg, txt }) {
  const [ext, setExt] = useState(()=>!arq || _semArte.has(arq) ? null : "svg");
  const falhou = ext === null;
  if (!falhou) return (
    <div className="module-icon-container" style={{ width:48, height:48, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, background:"transparent", "--cor-modulo":cor, "--cor-modulo-soft":`${cor}88` }}>
      <img src={`/icones/modulos/${arq}.${ext}`} alt="" draggable={false} onError={()=>{ if(ext==="svg") setExt("png"); else { _semArte.add(arq); setExt(null); } }} style={{ width:"100%", height:"100%", objectFit:"contain" }}/>
    </div>
  );
  return (
    <div style={{ width:44, height:44, borderRadius:12, background:`linear-gradient(145deg,rgba(255,255,255,.10),transparent 45%),${bg}`, border:"2px solid #94a3b8", boxShadow:"inset 0 1px 0 rgba(255,255,255,.35), inset 0 -2px 3px rgba(0,0,0,.35), 0 1px 3px rgba(0,0,0,.4)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
      <span style={{ fontSize:22, display:"flex", color:txt }}><Ico n={n}/></span>
    </div>
  );
}


const EMAILJS_SERVICE_ID  = "service_k7e0d0j";
const EMAILJS_TEMPLATE_ID = "template_dhncs7j";
const EMAILJS_PUBLIC_KEY  = "qnGBgZu7xNKnavJb7";

// Registro Situacional (RS) temporariamente trancado: só acessível via PIN gerencial.
// Para reativar o módulo para todos os acessos, trocar para false e recommitar.
const RS_TRANCADO = false; // desbloqueado para a equipe em 15/12/2026 (Marcio)

async function sendEmailJS(subject, message, fromName) {
  if (isDemo()) { console.log("🎭 demo: e-mail não enviado"); return true; } // demo: simula envio
  try {
    await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id: EMAILJS_PUBLIC_KEY,
        template_params: { subject, message, name: fromName || "Moked CheckTest", email: "moklog@moked.com.br" }
      })
    });
    return true;
  } catch(e) { console.error("EmailJS error:", e); return false; }
}

const firebaseConfig = {
  apiKey: "AIzaSyDLMwBqccgWDk7VFQdLYKuLNXWtkNn5WGA",
  authDomain: "moklog-checktest.firebaseapp.com",
  projectId: "moklog-checktest",
  storageBucket: "moklog-checktest.firebasestorage.app",
  messagingSenderId: "390165325023",
  appId: "1:390165325023:web:3147cd333503916b0d756a"
};
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const auth = getAuth(firebaseApp);

// Login anônimo: garante um "crachá" para o Firestore. Enquanto a regra for
// `if true` isto é inofensivo; passa a ser exigido só quando a regra virar
// `if request.auth != null`. Idempotente e à prova de falha (não trava o app).
let _anonTried = false;
function ensureAnonAuth(){
  if(_anonTried) return;
  _anonTried = true;
  try {
    if(!auth.currentUser){
      signInAnonymously(auth).catch(e=>console.warn("[auth] login anônimo falhou:", e?.code||e));
    }
  } catch(e){ console.warn("[auth] indisponível:", e); }
}
ensureAnonAuth();

// ── Puxa os inquilinos/galpões do projeto para anexar ao PDF do relatório
// semanal (mesma fonte do módulo Inquilinos — sem duplicar cadastro)
async function loadInquilinosParaPDF(projectId){
  try {
    const snap = await getDoc(doc(db,"inquilinos",projectId));
    if(snap.exists()) return snap.data().unidades||[];
  } catch(e){}
  try {
    const l = localStorage.getItem(`inquilinos_${projectId}`);
    if(l) return (JSON.parse(l).unidades)||[];
  } catch(e){}
  return [];
}

// Acesso de Ambulância (Marcio, 07/12/2026): em TODOS os projetos da MokLog (Golgi, Mega, Klog, Jatinox); antes só P311A e P311B.
const temAmbulancia = (pid) => divisaoDoProjeto(pid) === "moklog";
async function saveToFirebase(projectId, history) {
  const result = await safeFirebaseSave(async () => {
    await setDoc(doc(db,"projects",projectId),{history,updatedAt:new Date().toISOString()});
  });
  if(!result.ok) console.error("Firebase save failed after retries:", result.error);
  return result;
}
async function loadAllFromFirebase() {
  try { const snap=await getDocsSeguro(collection(db,"projects")); const data={}; snap.forEach(d=>{data[d.id]=d.data();}); return data; }
  catch(e){ return {}; }
}
async function deleteReportFromFirebase(projectId, newHistory) {
  try { await setDoc(doc(db,"projects",projectId),{history:newHistory,updatedAt:new Date().toISOString()}); }
  catch(e){ console.error("Firebase delete:",e); }
}

function generateViewToken(projectId) {
  return Math.random().toString(36).substring(2,10) + Math.random().toString(36).substring(2,10);
}


const JATINOX_SUBS = {
  P260A: { id:"P260A", name:"Jatinox Unidade A", hasAcesso:true,  hasEquipe:true,  hasCaoGuarda:false },
  P260B: { id:"P260B", name:"Jatinox Unidade B", hasAcesso:false, hasEquipe:true,  hasCaoGuarda:false },
  P260C: { id:"P260C", name:"Jatinox Unidade C", hasAcesso:false, hasEquipe:true,  hasCaoGuarda:true  },
};


// MAX_HISTORY e a trava de tamanho ficam em historicoLimite.js (52 testes = um ano; antes 26).
// Sessão de PIN centralizada em src/session.js (expiração por inatividade: gerencial 30min, equipe 5min)
const INOP_ALERT_WEEKS = 2;
const RECURRENCE_WARN = 2;
const RECURRENCE_CRIT = 3;

async function requestNotificationPermission() {
  if(!("Notification" in window)) return false;
  if(Notification.permission === "granted") return true;
  const result = await Notification.requestPermission();
  return result === "granted";
}

function sendNotification(title, body, icon="") {
  if(Notification.permission !== "granted") return;
  try { new Notification(title, { body, icon: "/favicon.ico" }); }
  catch(e){}
}


function checkPendingNotifications(stored) {
  try {
  if(!("Notification" in window)||Notification.permission !== "granted") return;
  const now = new Date();
  const isSunday = now.getDay() === 0;
  if(!isSunday) return;
  const lastCheck = localStorage.getItem("moklog_notif_lastcheck");
  const today = now.toDateString();
  if(lastCheck === today) return;
  localStorage.setItem("moklog_notif_lastcheck", today);
  const hour = now.getHours();
  Object.values(PROJECTS).forEach(p => {
    const hist = stored[p.id]?.history??[];
    const lastReport = hist.slice(-1)[0];
    const lastDate = lastReport?.meta?.date;
    const todayStr = now.toLocaleDateString("sv-SE");
    const filledToday = lastDate === todayStr;
    if(hour >= 8 && hour < 14) {
      sendNotification("Moked CheckTest", `${p.id} – ${p.name}: Lembrete do teste semanal de hoje!`);
    }
    if(hour >= 14 && !filledToday) {
      sendNotification("Moked CheckTest ⚠️", `${p.id} – Teste semanal ainda não registrado. Não esqueça!`);
    }
  });
  } catch(e){ console.log("Notif check error:",e); }
}

// Projetos elegíveis ao módulo de Fiscalização de Bolsão Externo — por ora só Mega CL (P311A/B)
const BOLSAO_ELIGIBLE = ["P311A","P311B"];
const PROJECTS = {
  P601: {
    id:"P601", name:"Golgi Cajamar", short:"Cajamar",
    categories:[
      {id:"fire",label:"01 - ALARME DE INC\u00caNDIO",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"perimeter",label:"02 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04","Zona 05"]},
      {id:"ac",label:"03 - AR-CONDICIONADO",type:"items",itemLabels:["CCO 01","CCO 02","CCO 03","Portaria 01"]},
      {id:"bollards",label:"04 - BOLLARDS / PINOS",type:"items",itemLabels:["01","02","03","04","05","06","07"]},
      {id:"cancelas_adm",label:"05 - CANCELAS ADM (ADMINISTRATIVAS)",type:"items",itemLabels:["Cancela 01","Cancela 02","Cancela 03","Cancela 04"]},
      {id:"cancelas_as",label:"06 - CANCELAS AS (ALTA SEGURAN\u00c7A)",type:"items",itemLabels:["Acesso 01","Acesso 02","Acesso 03","Acesso 04","Acesso 05"]},
      {id:"cftv",label:"07 - CFTV",type:"count",total:71},
      {id:"interfone",label:"08 - INTERFONES",type:"items",itemLabels:["CCO","Apoio Motorista"]},
      {id:"internet",label:"09 - INTERNET",type:"single"},
      {id:"joystick",label:"10 - JOYSTICK",type:"items",itemLabels:["CCO"]},
      {id:"qr_cancelas",label:"11 - LEITORES QR CANCELAS",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Entrada 04","Entrada 05","Entrada 06","Entrada 07","Entrada 08","Entrada 09","Entrada 10","Sa\u00edda 01","Sa\u00edda 02","Sa\u00edda 03","Sa\u00edda 04","Sa\u00edda 05","Sa\u00edda 06","Sa\u00edda 07","Sa\u00edda 08","Sa\u00edda 09","Sa\u00edda 10"]},
      {id:"mesa",label:"12 - MESA CONTROLADORA / BOTOEIRA",type:"items",itemLabels:["Mesa 01","Mesa 02"]},
      {id:"mon_cda",label:"13 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01"]},
      {id:"mon_cftv",label:"14 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03"]},
      {id:"mon_portaria",label:"15 - MONITOR PORTARIA",type:"notes"},
      {id:"nobreaks",label:"16 - NOBREAKS",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"paradox",label:"17 - PARADOX",type:"items",itemLabels:["CCO"]},
      {id:"reverso",label:"18 - PICTOGRAMA REVERSIVO",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Entrada 04","Entrada 05","Sa\u00edda 01","Sa\u00edda 02","Sa\u00edda 03","Sa\u00edda 04","Sa\u00edda 05"]},
      {id:"portas_cco",label:"19 - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},
      {id:"panic_fix",label:"20 - P\u00c2NICO FIXO",type:"items",itemLabels:["CCO 01","CCO 02"]},
      {id:"panic_mob",label:"21 - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["L\u00edder","Ronda 01","Ronda 02","Reserva"]},
      {id:"semaforos",label:"22 - SEM\u00c1FOROS",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Entrada 04","Entrada 05","Sa\u00edda 01","Sa\u00edda 02","Sa\u00edda 03","Sa\u00edda 04","Sa\u00edda 05"]},
      {id:"sensores",label:"23 - SENSORES ANTI-ESMAGAMENTO",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Entrada 04","Entrada 05","Sa\u00edda 01","Sa\u00edda 02","Sa\u00edda 03","Sa\u00edda 04","Sa\u00edda 05"]},
      {id:"telefone",label:"24 - TELEFONE CCO",type:"items",itemLabels:["CCO"]},
      {id:"torniquetes",label:"25 - TORNIQUETES / QR CODE",type:"items",itemLabels:["Entrada 01","Entrada 02","Sa\u00edda 01","Sa\u00edda 02","Entrada 03","Sa\u00edda 03","Entrada 04","Sa\u00edda 04"]},
      {id:"totem_mot",label:"26 - TOTEM MOTORISTA",type:"items",itemLabels:["Totem 01"]},
      {id:"totem_vis",label:"27 - TOTEM VISITANTES",type:"items",itemLabels:["Totem 01"]},
      {id:"manutencao",label:"28 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"29 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]
  },
  P602: {id:"P602",name:"Golgi Mau\u00e1",short:"Mau\u00e1",categories:[
      {id:"fire",label:"01 - ALARME DE INC\u00caNDIO",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"perimeter",label:"02 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04"]},
      {id:"ac",label:"03 - AR-CONDICIONADO",type:"items",itemLabels:["CCO 01","Portaria 01"]},
      {id:"cco_equip_v2",label:"04 - CCO (EQUIPAMENTOS)",type:"items",itemLabels:["Ar-Condicionado","Mesa Gatbox","Joystick","CPU 01","CPU 02","CPU 03"]},
      {id:"cftv",label:"05 - CFTV",type:"count",total:42},
      // 01/01/2027 (Marcio): no P602 o número identifica o equipamento físico e Entrada/Saída é só o sentido. Referência: visto de fora
      // para dentro — 01 = lado esquerdo, 02 = lado direito (o torniquete 02 é o do cone). Só os rótulos mudaram; a ordem dos itens é a mesma.
      {id:"garras",label:"06 - GARRAS (ECLUSAS)",type:"items",itemLabels:["Entrada \u2014 Via 01 (esq.)","Entrada \u2014 Via 02 (dir.)","Sa\u00edda \u2014 Via 01 (esq.)","Sa\u00edda \u2014 Via 02 (dir.)"]},
      {id:"internet",label:"07 - INTERNET",type:"single"},
      {id:"mon_cda",label:"08 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01"]},
      {id:"mon_cftv",label:"09 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02"]},
      {id:"mon_portaria",label:"10 - MONITOR PORTARIA",type:"notes"},
      {id:"portaria",label:"11 - PORTARIA",type:"items",itemLabels:["Tablet","Joystick","Ar-Condicionado","Transformador"]},
      {id:"portoes_eclusa",label:"12 - PORT\u00d5ES ECLUSA",type:"items",itemLabels:["Entrada \u2014 Via 01 (esq.)","Entrada \u2014 Via 02 (dir.)","Sa\u00edda \u2014 Via 01 (esq.)","Sa\u00edda \u2014 Via 02 (dir.)"]},{id:"panic_fix",label:"14 - P\u00c2NICO FIXO",type:"items",itemLabels:["Fixo 01"]},{id:"eclusa_cco",label:"15 - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},
      {id:"qr_eclusas",label:"13 - QR ECLUSAS",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Entrada 04","Sa\u00edda 01","Sa\u00edda 02","Sa\u00edda 03","Sa\u00edda 04"]},
      {id:"qr_torn",label:"14 - QR TORNIQUETES",type:"items",itemLabels:["Entrada \u2014 Torniquete 01 (esq.)","Entrada \u2014 Torniquete 02 (dir.)","Sa\u00edda \u2014 Torniquete 01 (esq.)","Sa\u00edda \u2014 Torniquete 02 (dir.)"]},
      {id:"torniquetes",label:"15 - TORNIQUETES",type:"items",itemLabels:["Torniquete 01 \u2014 lado esquerdo (visto de fora)","Torniquete 02 \u2014 lado direito (o do cone)"]},
      {id:"token",label:"16 - TOTEM ATM",type:"items",itemLabels:["Entrada","Sa\u00edda"]},
      {id:"manutencao",label:"17 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"18 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P604: {id:"P604",name:"Golgi Jundia\u00ed",short:"Jundia\u00ed",categories:[
      {id:"fire",label:"01 - ALARME DE INC\u00caNDIO (REPETIDORAS)",type:"items",itemLabels:["Repetidora 01","Repetidora 02","Repetidora 03","Repetidora 04"]},{id:"panic_fix",label:"01B - P\u00c2NICO FIXO",type:"items",itemLabels:["Fixo 01"]},{id:"panic_mob",label:"01C - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["M\u00f3vel 01","M\u00f3vel 02","M\u00f3vel 03"]},{id:"eclusa_cco",label:"01D - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},
      {id:"perimeter",label:"02 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04","Zona 05","Zona 06","Zona 07"]},
      {id:"ac",label:"03 - AR-CONDICIONADO",type:"items",itemLabels:["CCO 01","CCO 02","Recep\u00e7\u00e3o"]},
      // 16/11/2026 (Marcio): "04 - CANCELAS ADM" (id cancelas_estac, 2 cancelas) saiu do teste semanal do P604. Os números dos outros itens
      // NÃO foram renumerados de propósito: o rótulo é a chave das tratativas (follow-up). Para voltar, basta recolocar a linha com o mesmo id.
      {id:"cancelas_baia",label:"05 - CANCELAS AS (ALTA SEGURAN\u00c7A)",type:"items",itemLabels:["Cancela 01","Cancela 02","Cancela 03","Cancela 04"]},
      {id:"cftv",label:"06 - CFTV",type:"count",total:73},
      {id:"interfone",label:"07 - INTERFONE / INTERCOMUNICADOR",type:"items",itemLabels:["CCO","Recep\u00e7\u00e3o"]},
      {id:"internet",label:"08 - INTERNET",type:"single"},
      {id:"qr_baia",label:"09 - LEITORES QR (BAIA)",type:"items",itemLabels:["QR 01","QR 02","QR 03","QR 04","QR 05","QR 06","QR 07","QR 08"]},
      {id:"qr_torn",label:"10 - LEITORES QR (TORNIQUETES)",type:"items",itemLabels:["QR 01","QR 02","QR 03","QR 04","QR 05","QR 06","QR 07","QR 08"]},
      {id:"mesa_cco",label:"11 - MESA CONTROLE / BOTOEIRAS CCO",type:"items",itemLabels:["CCO"]},
      {id:"mesa_rec",label:"12 - MESA CONTROLE / BOTOEIRAS RECEP\u00c7\u00c3O",type:"items",itemLabels:["Recep\u00e7\u00e3o"]},
      {id:"joystick",label:"13 - MESA JOYSTICK",type:"items",itemLabels:["CCO"]},
      {id:"mon_cda",label:"14 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01"]},
      {id:"mon_cftv",label:"15 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03","Monitor 04"]},
      {id:"mon_portaria",label:"16 - MONITOR PORTARIA",type:"notes"},
      {id:"monitores_rec",label:"17 - MONITORES RECEP\u00c7\u00c3O",type:"items",itemLabels:["Monitor 01","Monitor 02"]},
      {id:"nobreak",label:"18 - NOBREAK",type:"items",itemLabels:["CCO"]},
      {id:"paradox",label:"19 - PARADOX",type:"items",itemLabels:["CCO","Recep\u00e7\u00e3o"]},
      {id:"bollards",label:"20 - PINOS BOLLARDS",type:"items",itemLabels:["Pino 01","Pino 02","Pino 03","Pino 04","Pino 05","Pino 06","Pino 07","Pino 08"]},
      {id:"semaforos",label:"21 - SEM\u00c1FOROS (BAIA)",type:"items",itemLabels:["Sem\u00e1foro 01","Sem\u00e1foro 02","Sem\u00e1foro 03","Sem\u00e1foro 04"]},
      {id:"sensores",label:"22 - SENSORES ANTI-ESMAGAMENTO",type:"items",itemLabels:["Sensor 01","Sensor 02","Sensor 03","Sensor 04"]},
      {id:"telefone",label:"23 - TELEFONE",type:"items",itemLabels:["CCO","Recep\u00e7\u00e3o"]},
      {id:"torniquetes",label:"24 - TORNIQUETES",type:"items",itemLabels:["Torniquete 01","Torniquete 02","Torniquete 03","Torniquete 04"]},
      {id:"totem_motorista",label:"25 - TOTEM MOTORISTA",type:"items",itemLabels:["Totem 01"]},
      {id:"totens_pedestre",label:"26 - TOTENS AUTO ATENDIMENTO (PEDESTRES)",type:"items",itemLabels:["Totem 01","Totem 02","Totem 03","Totem 04"]},
      {id:"totens_baia",label:"27 - TOTENS CONTROLE VEICULAR",type:"items",itemLabels:["Totem 01","Totem 02","Totem 03","Totem 04"]},
      {id:"manutencao",label:"28 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"29 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P605: {id:"P605",name:"Golgi Dutra",short:"Dutra",categories:[
      {id:"perimeter",label:"01 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04"]},
      {id:"fire",label:"02 - ALARME SDAI",type:"items",itemLabels:["Galp\u00e3o A","Galp\u00e3o B"]},
      {id:"ac",label:"03 - AR-CONDICIONADO",type:"items",itemLabels:["CCO Servidores","CCO Monitores","Portaria"]},
      {id:"bollards",label:"04 - BOLLARDS / PINOS",type:"items",itemLabels:["Entrada 01 \u2013 Pino 01","Entrada 01 \u2013 Pino 02","Reversiva 02 \u2013 Pino 03","Reversiva 02 \u2013 Pino 04","Sa\u00edda 04 \u2013 Pino 05","Sa\u00edda 04 \u2013 Pino 06"]},
      {id:"cancelas",label:"05 - CANCELAS AS (ALTA SEGURAN\u00c7A)",type:"items",itemLabels:["Entrada 01","Entrada 02 Reversa","Sa\u00edda 03 Reversa","Sa\u00edda 04"]},
      {id:"cftv",label:"06 - CFTV",type:"count",total:54},
      {id:"cofres",label:"07 - COFRES",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"eclusas",label:"08 - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},
      {id:"giroflex",label:"09 - GIROFLEX ECLUSAS",type:"items",itemLabels:["Entrada 01","Entrada 02","Sa\u00edda 03 Reversa","Sa\u00edda 04"]},
      {id:"intercomunicador",label:"10 - INTERCOMUNICADORES",type:"items",itemLabels:["CCO","CDA","Elevador"]},
      {id:"internet",label:"11 - INTERNET",type:"items",itemLabels:["ADM","Visitantes"]},
      {id:"joystick",label:"12 - JOYSTICK DIGIFORT",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"qr_cancelas",label:"13 - LEITORES QR CANCELAS",type:"items",itemLabels:["Entrada 01 \u2013 Sup","Entrada 01 \u2013 Inf","Entrada 02 \u2013 Sup","Entrada 02 \u2013 Inf","Sa\u00edda 03 \u2013 Sup","Sa\u00edda 03 \u2013 Inf","Sa\u00edda 04 \u2013 Sup","Sa\u00edda 04 \u2013 Inf"]},
      {id:"mesa",label:"14 - MESA CONTROLADORA",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"mon_cda",label:"15 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01"]},
      {id:"mon_cftv",label:"16 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03","Monitor 04","Monitor 05"]},
      {id:"mon_portaria",label:"17 - MONITOR PORTARIA",type:"notes"},
      {id:"nobreak",label:"18 - NOBREAK CCO",type:"items",itemLabels:["CCO"]},
      {id:"pictogramas",label:"19 - PICTOGRAMAS / FAR\u00d3IS",type:"items",itemLabels:["Farol 01","Farol 02","Farol 03","Farol 04","Farol 05","Farol 06"]},
      {id:"panic_fix",label:"20 - P\u00c2NICO FIXO",type:"items",itemLabels:["CCO"]},
      {id:"panic_mob",label:"21 - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["GA L\u00edder 01"]},
      {id:"semaforos",label:"22 - SEM\u00c1FOROS / L\u00c2MPADAS PILOTO",type:"items",itemLabels:["Entrada 01","Entrada 02 Reversa","Sa\u00edda 03 Reversa","Sa\u00edda 04"]},
      {id:"telefone",label:"23 - TELEFONES",type:"items",itemLabels:["CCO Ramal","CCO Emergencial","CCO Fixo","Portaria 01","Portaria 02"]},
      {id:"torniquetes",label:"24 - TORNIQUETES",type:"items",itemLabels:["Torniquete 01 E/S","Torniquete 02 E/S","Torniquete 03 E/S","Torniquete 04 E/S"]},
      {id:"totens",label:"25 - TOTENS",type:"items",itemLabels:["Visitantes","Motorista (CDA)"]},
      {id:"manutencao",label:"26 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"27 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P606: {id:"P606",name:"Golgi Duque de Caxias",short:"Duque",categories:[
      {id:"fire",label:"01 - ALARME DE INC\u00caNDIO",type:"items",itemLabels:["CCO","Galp\u00e3o 01","Galp\u00e3o 02","Galp\u00e3o 03","Galp\u00e3o 04","Galp\u00e3o 05","Galp\u00e3o 06","Galp\u00e3o 07","Galp\u00e3o 08","Galp\u00e3o 09","Galp\u00e3o 10"]},{id:"eclusa_cco",label:"01B - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},
      {id:"perimeter",label:"02 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03"]},
      {id:"panic_fix",label:"03 - P\u00c2NICO FIXO",type:"items",itemLabels:["Fixo CCO","Fixo Recep\u00e7\u00e3o","Fixo Guarita"]},{id:"panic_mob",label:"03B - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["M\u00f3vel 01","M\u00f3vel 02"]},
      {id:"cancela",label:"04 - CANCELA",type:"items",itemLabels:["Entrada Principal"]},
      {id:"cftv",label:"05 - CFTV",type:"count",total:72},
      {id:"dilaceradores",label:"06 - DILACERADORES",type:"items",itemLabels:["Entrada 01","Reversiva 02","Sa\u00edda 03"]},
      {id:"interfone",label:"07 - INTERFONES",type:"items",itemLabels:["Portaria 01","Portaria 02","Portaria 03","Guarita Entrada"]},
      {id:"joystick",label:"08 - JOYSTICK CFTV",type:"items",itemLabels:["CCO"]},
      {id:"qr_eclusas",label:"09 - LEITORAS QR ECLUSAS",type:"items",itemLabels:["QR 01","QR 02","QR 03","QR 04","QR 05","QR 06","QR 07","QR 08","QR 09","QR 10","QR 11","QR 12"]},
      {id:"qr_torn",label:"10 - LEITORAS QR TORNIQUETES",type:"items",itemLabels:["QR 01","QR 02","QR 03","QR 04"]},
      {id:"mesa",label:"11 - MESA CONTROLADORA",type:"items",itemLabels:["Portaria","CFTV"]},
      {id:"mon_cda",label:"12 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01","Monitor 02"]},
      {id:"mon_cftv",label:"13 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02"]},
      {id:"mon_portaria",label:"14 - MONITOR PORTARIA",type:"notes"},
      {id:"portoes_balanca",label:"15 - PORT\u00d5ES BALAN\u00c7A HUBLOG",type:"items",itemLabels:["Port\u00e3o 01","Port\u00e3o 02","Port\u00e3o 03","Port\u00e3o 04"]},
      {id:"portoes_portaria",label:"16 - PORT\u00d5ES PORTARIA",type:"items",itemLabels:["Port\u00e3o 01","Port\u00e3o 02","Port\u00e3o 03","Port\u00e3o 04","Port\u00e3o 05","Port\u00e3o 06"]},
      {id:"telefone",label:"17 - TELEFONE FIXO CCO",type:"items",itemLabels:["CCO"]},
      {id:"televisores",label:"18 - TELEVISORES",type:"items",itemLabels:["Apoio Caminhoneiro","Recep\u00e7\u00e3o"]},
      {id:"totens",label:"19 - TOTENS KEYACCESS",type:"items",itemLabels:["\u00c1rea Externa","\u00c1rea Interna"]},
      {id:"manutencao",label:"20 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"21 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P607: {id:"P607",name:"Golgi Bras\u00edlia",short:"Bras\u00edlia",categories:[
      {id:"fire",label:"01 - ALARME DE INC\u00caNDIO",type:"items",itemLabels:["Painel CCO","Painel Guarita","Painel ADM"]},{id:"eclusa_cco",label:"01B - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota"]},
      {id:"perimeter",label:"02 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04"]},
      {id:"anti_esmag",label:"03 - ANTI-ESMAGAMENTO",type:"items",itemLabels:["Eclusa Ent 1 \u2013 AE 01","Eclusa Ent 1 \u2013 AE 02","Eclusa Ent 2 \u2013 AE 01","Eclusa Ent 2 \u2013 AE 02"]},
      {id:"ac",label:"04 - AR-CONDICIONADO CCO",type:"items",itemLabels:["Aparelho 01"]},
      {id:"botoeiras",label:"05 - BOTOEIRAS PORT\u00d5ES",type:"items",itemLabels:["Entrada 01","Entrada 02","Sa\u00edda 01","Sa\u00edda 02"]},
      {id:"cftv",label:"06 - CFTV",type:"count",total:44},
      {id:"guarita",label:"07 - GUARITA / RECEP\u00c7\u00c3O",type:"items",itemLabels:["Computador","Monitor 01","Monitor 02","Modem Internet"]},
      {id:"joystick",label:"08 - JOYSTICK",type:"items",itemLabels:["CCO"]},
      {id:"qr_leitores",label:"09 - LEITORES QR CODE",type:"items",itemLabels:["Torniquete 1 Entrada","Torniquete 1 Sa\u00edda","Torniquete 2 Entrada","Torniquete 2 Sa\u00edda","Eclusa Ent 1 \u2013 QR 01","Eclusa Ent 1 \u2013 QR 02","Eclusa Ent 2 \u2013 QR 01","Eclusa Ent 2 \u2013 QR 02","Eclusa Sa\u00ed 1 \u2013 QR 01","Eclusa Sa\u00ed 1 \u2013 QR 02","Eclusa Sa\u00ed 2 \u2013 QR 01","Eclusa Sa\u00ed 2 \u2013 QR 02"]},
      {id:"mon_cda",label:"10 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01"]},
      {id:"mon_cftv",label:"11 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03"]},
      {id:"monitor_ka",label:"12 - MONITOR KEYACCESS",type:"items",itemLabels:["Monitor 01"]},
      {id:"mon_portaria",label:"13 - MONITOR PORTARIA",type:"notes"},
      {id:"motores",label:"14 - MOTORES DOS PORT\u00d5ES",type:"items",itemLabels:["Ent 1 \u2013 M01","Ent 1 \u2013 M02","Ent 1 \u2013 M03","Ent 2 \u2013 M01","Ent 2 \u2013 M02","Ent 2 \u2013 M03","Sa\u00ed 1 \u2013 M01","Sa\u00ed 1 \u2013 M02","Sa\u00ed 1 \u2013 M03","Sa\u00ed 1 \u2013 M04","Sa\u00ed 2 \u2013 M01","Sa\u00ed 2 \u2013 M02","Sa\u00ed 2 \u2013 M03","Sa\u00ed 2 \u2013 M04"]},
      {id:"nobreak",label:"15 - NOBREAK",type:"items",itemLabels:["CCO"]},
      {id:"portoes",label:"16 - PORT\u00d5ES",type:"items",itemLabels:["Eclusa Ent 1 \u2013 P01","Eclusa Ent 1 \u2013 P02","Eclusa Ent 2 \u2013 P01","Eclusa Ent 2 \u2013 P02","Eclusa Sa\u00ed 1 \u2013 P01","Eclusa Sa\u00ed 1 \u2013 P02","Eclusa Sa\u00ed 2 \u2013 P01","Eclusa Sa\u00ed 2 \u2013 P02"]},
      {id:"panic_fix",label:"17 - P\u00c2NICO FIXO",type:"items",itemLabels:["Fixo 01","Fixo 02"]},{id:"panic_mob",label:"17B - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["Ronda"]},
      {id:"sensores",label:"18 - SENSORES DOS PORT\u00d5ES",type:"items",itemLabels:["Ent 1 \u2013 S01","Ent 1 \u2013 S02","Ent 1 \u2013 S03","Ent 1 \u2013 S04","Ent 2 \u2013 S01","Ent 2 \u2013 S02","Ent 2 \u2013 S03","Ent 2 \u2013 S04","Sa\u00ed 1 \u2013 S01","Sa\u00ed 1 \u2013 S02","Sa\u00ed 1 \u2013 S03","Sa\u00ed 1 \u2013 S04","Sa\u00ed 2 \u2013 S01","Sa\u00ed 2 \u2013 S02","Sa\u00ed 2 \u2013 S03","Sa\u00ed 2 \u2013 S04"]},
      {id:"tablets",label:"19 - TABLETS KEYACCESS",type:"items",itemLabels:["Tablet 01","Tablet 02"]},
      {id:"totens",label:"20 - TOTENS",type:"items",itemLabels:["Entrada","Sa\u00edda"]},
      {id:"manutencao",label:"21 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"22 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P311A: {id:"P311A",name:"Mega CL Curitiba",short:"Curitiba",categories:[
      {id:"perimeter",label:"01 - ALARME CERCA ELÉTRICA",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Alambrado/Gradil"]},
      {id:"perimeter_alphasense",label:"01B - ALARME ALPHA SENSE",type:"items",itemLabels:["Alpha Zona 01","Alpha Zona 02","Alpha Zona 03","Alpha Zona 04","Alpha Zona 05","Alpha Zona 06","Alpha Zona 07","Alpha Zona 08"]},
      {id:"ac",label:"02 - AR-CONDICIONADO",type:"items",itemLabels:["CCO","Sala T\u00e9cnica","Sala Gest\u00e3o"]},
      {id:"botoeiras",label:"03 - BOTOEIRAS / PORT\u00d5ES DE ACESSO",type:"items",itemLabels:["Bot\u00e3o 01","Bot\u00e3o 02","Bot\u00e3o 03","Bot\u00e3o 04","Bot\u00e3o 05","Bot\u00e3o 06"]},
      {id:"panic_fix",label:"04 - P\u00c2NICO FIXO",type:"items",itemLabels:["CCO"]},{id:"panic_mob",label:"04B - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["L\u00edder"]},
      {id:"cancelas",label:"05 - CANCELAS DE ACESSO",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Sa\u00edda 01","Sa\u00edda 02"]},
      {id:"portas_cco",label:"06 - ECLUSA CCO (ABERTURA)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},
      {id:"cftv",label:"07 - CFTV",type:"count",total:140},
      {id:"computadores",label:"08 - COMPUTADORES / CCO",type:"items",itemLabels:["Computador 01","Computador 02","Internet/Rede"]},
      {id:"dilaceradores",label:"09 - DILACERADORES",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Sa\u00edda 04","Sa\u00edda 05"]},
      {id:"intercomunicadores",label:"10 - INTERCOMUNICADORES",type:"items",itemLabels:["Intercomunicador 01","Intercomunicador 02","Intercomunicador 03"]},
      {id:"intercom_totem",label:"11 - INTERCOMUNICADORES DE TOTEM",type:"items",itemLabels:["Totem Superior 01","Totem Superior 02","Totem Superior 03","Totem Superior 04","Totem Superior 05","Totem Superior 06","Totem Inferior 01","Totem Inferior 02","Totem Inferior 03","Totem Inferior 04","Totem Inferior 05","Totem Inferior 06"]},
      {id:"qr_code",label:"12 - LEITORES DE QR CODE",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Sa\u00edda 01","Sa\u00edda 02","Sa\u00edda 03"]},
      {id:"materiais",label:"13 - MATERIAIS OPERACIONAIS",ate:"2026-11-21",type:"items",itemLabels:["Smartphone (x3)","Lanterna (x2)","Armamento (x2)","Muni\u00e7\u00e3o (x36)","R\u00e1dio HT (x3)","Bodycam (x3)","Moto de Ronda","P\u00e2nico ZTRAX (x2)"]},
      {id:"mon_cda",label:"14 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03"]},
      {id:"mon_cftv",label:"15 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02"]},
      {id:"portoes",label:"16 - PORT\u00d5ES",type:"items",itemLabels:["Entrada 01","Entrada 02","Entrada 03","Sa\u00edda 01","Sa\u00edda 02"]},
      {id:"alertas",label:"17 - RECEBIMENTO DE ALERTAS EXTERNOS",type:"items",itemLabels:["Central Moked","Central Auxiliar"]},
      {id:"sdai",label:"18 - SDAI (INC\u00caNDIO)",type:"items",itemLabels:["Central 01","Central 02","Central 03","Central 04","Central 05"]},
      {id:"keyaccess",label:"19 - SISTEMA KEYACCESS",type:"items",itemLabels:["Torniquete 01","Torniquete 02","Torniquete 03"]},
      {id:"totens",label:"20 - TOTENS DE AUTOATENDIMENTO",type:"items",itemLabels:["Entrada","Sa\u00edda"]},
      {id:"video_porteiro",label:"21 - V\u00cdDEO PORTEIRO",type:"items",itemLabels:["V\u00eddeo Porteiro 01","V\u00eddeo Porteiro 02","V\u00eddeo Porteiro 03","V\u00eddeo Porteiro 04"]},
      {id:"manutencao",label:"22 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"23 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P311B: {id:"P311B",name:"Mega CL Itaja\u00ed",short:"Itaja\u00ed",categories:[
      {id:"perimeter",label:"01 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04","Zona 05","Zona 06"]},
      {id:"ac",label:"02 - AR-CONDICIONADO",type:"items",itemLabels:["CCO","Sala T\u00e9cnica"]},
      {id:"botoeiras",label:"03 - BOTOEIRAS DO DILACERADOR",type:"items",itemLabels:["Botoeira 01","Botoeira 02","Botoeira 03"]},
      {id:"panic_fix",label:"04 - P\u00c2NICO FIXO",type:"items",itemLabels:["CCO Fixo"]},{id:"panic_mob",label:"04B - P\u00c2NICO M\u00d3VEL",type:"items",itemLabels:["Ronda M\u00f3vel"]},
      {id:"portas_cco",label:"05 - CCO / CONTROLE DE ACESSO",type:"items",itemLabels:["Porta 01 Externa \u2013 Local","Porta 01 Externa \u2013 Remota","Porta 02 Interna \u2013 Local","Porta 02 Interna \u2013 Remota"]},
      {id:"cftv",label:"06 - CFTV",type:"count",total:114},
      {id:"computadores",label:"07 - COMPUTADORES / CCO",type:"items",itemLabels:["Computador Principal","Computador Secund\u00e1rio","Internet"]},
      {id:"dilaceradores",label:"08 - DILACERADORES",type:"items",itemLabels:["Cancela 01","Cancela 02","Cancela 03","Cancela 04"]},
      // 16/11/2026 (Marcio, com o líder do P311B): faltavam as 4 cancelas na lista. "Cancela / Haste" = a cancela do local e a haste dela
      // (colisão, dano na haste). Rótulo "08B" para não renumerar os demais, que são a chave das tratativas.
      {id:"cancelas",label:"08B - CANCELAS / HASTE",type:"items",itemLabels:["Cancela 01","Cancela 02","Cancela 03","Cancela 04"]},
      {id:"qr_code",label:"09 - LEITORES QR CODE",type:"items",itemLabels:["Cancela 01 Sup","Cancela 01 Inf","Cancela 02 Sup","Cancela 02 Inf","Cancela 04 Sup","Cancela 04 Inf","Sa\u00edda Cancela 02 Sup","Sa\u00edda Cancela 02 Inf","Sa\u00edda Cancela 03 Sup","Sa\u00edda Cancela 03 Inf","Sa\u00edda Cancela 04 Sup","Sa\u00edda Cancela 04 Inf"]},
      // 22/11/2026 (Marcio): materiais operacionais saem do teste semanal do P311B (cada equipamento tem relatório próprio, no módulo Equipamentos).
      // `ate`: relatórios até 21/11 seguem com a categoria; de 22/11 em diante ela não existe. Rótulos dos demais não mudam (chave das tratativas).
      {id:"materiais",label:"10 - MATERIAIS OPERACIONAIS",ate:"2026-11-21",type:"items",itemLabels:["Smartphone (x3)","Lanterna (x2)","Armamento (x2)","Muni\u00e7\u00e3o (x36)","R\u00e1dio HT (x3)","Bodycam (x2)","Moto de Ronda","P\u00e2nico ZTRAX (x2)"]},
      {id:"mon_cda",label:"11 - MONITOR CCO CDA (CONTROLE DE ACESSO)",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03","Monitor 04"]},
      {id:"mon_cftv",label:"12 - MONITOR CCO CFTV",type:"items",itemLabels:["Monitor 01","Monitor 02"]},
      {id:"portoes",label:"13 - PORT\u00d5ES",type:"items",itemLabels:["Port\u00e3o 01","Port\u00e3o 02","Port\u00e3o 03","Port\u00e3o 04"]},
      {id:"sdai",label:"14 - SDAI (INC\u00caNDIO)",type:"items",itemLabels:["Central Portaria","Central Casa de Bombas","Central Sala T\u00e9cnica"]},
      {id:"keyaccess",label:"15 - SISTEMA KEYACCESS",type:"items",itemLabels:["Catraca 01","Catraca 02","Catraca 03"]},
      {id:"totens_cancela",label:"16 - TOTENS NAS CANCELAS",type:"items",itemLabels:["Totem Cancela 01","Totem Cancela 02","Totem Cancela 03","Totem Cancela 04","Totem Cancela 05","Totem Cancela 06"]},
      {id:"manutencao",label:"17 - VISITA DE MANUTEN\u00c7\u00c3O",type:"maintenance"},
      {id:"infra",label:"18 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P505: {id:"P505",name:"Klog Guarulhos",short:"Guarulhos",categories:[
      {id:"perimeter",label:"01 - ALARME PERIMETRAL",type:"items",itemLabels:["Zona 01","Zona 02","Zona 03","Zona 04","Zona 05","Zona 06","Zona 07","Zona 08","Zona 09","Zona 10","Zona 11","Zona 12"]},
      {id:"sdai",label:"02 - ALARME SDAI PORTARIA",type:"items",itemLabels:["G100","G200"]},
      {id:"ac",label:"03 - AR-CONDICIONADO",type:"items",itemLabels:["CCO","Portaria Aparelho 01"]},
      {id:"panic_fix",label:"04 - PÂNICO FIXO",type:"items",itemLabels:["Fixo CCO","Unidade 02"]},
      {id:"panic_mob",label:"04B - PÂNICO MÓVEL",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03"]},
      {id:"cancelas",label:"05 - CANCELAS, HASTES E MECANISMOS",type:"items",itemLabels:["Entrada 01","Entrada 02","Saída 03 Reversiva","Saída 04","Unidade 05","Unidade 06","Unidade 07","Unidade 08"]},
      {id:"cftv",label:"06 - CFTV FIXAS",type:"count",total:65},
      {id:"speed_dome",label:"06B - CFTV SPEED DOME",type:"count",total:8},
      {id:"eclusas",label:"07 - ECLUSA CCO (PORTAS/ABERTURA)",type:"items",itemLabels:["Porta 01 — Local","Porta 01 — Remota","Porta 02 — Local","Porta 02 — Remota"]},
      // Marcio, 26/10/2026: as duas eclusas (Portaria e CCO) têm duas portas com eletroímã cada. IDs preservam o histórico (Portaria = -1, CCO = -2).
      {id:"eletroima",label:"08 - ELETROÍMÃS DAS ECLUSAS CCO E PORTARIA",type:"items",itemLabels:["Portaria — Porta 01","Portaria — Porta 02","CCO — Porta 01","CCO — Porta 02"],itemIds:["eletroima-1","eletroima-4","eletroima-2","eletroima-5"]},
      {id:"farois",label:"09 - FARÓIS/LED DAS CANCELAS",type:"items",itemLabels:["Cancela 01","Cancela 02","Cancela 03","Cancela 04","Cancela 05","Cancela 06","Cancela 07","Cancela 08"]},
      {id:"garra",label:"10 - GARRA DE TIGRE (DILACERADORES)",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03","Unidade 04"]},
      {id:"giroflex",label:"11 - GIROFLEX DAS ECLUSAS",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03","Unidade 04"]},
      {id:"internet",label:"12 - INTERNET (LINK DE DADOS)",type:"single"},
      {id:"facial_vias",label:"13 - LEITORES FACIAIS — VIAS VEICULARES (SUBSOLO)",type:"count",total:19},
      {id:"mesa",label:"14 - MESA CONTROLADORA (CCO 32 BOTÕES)",type:"items",itemLabels:["CCO","Portaria"]},
      {id:"mon_portaria_dispositivos",label:"15 - MONITORES CONTROLE DE ACESSO PORTARIA",type:"items",itemLabels:["Unidade 01","Unidade 02"]},
      {id:"mon_cda",label:"16 - MONITOR CONTROLE DE ACESSO CCO",type:"items",itemLabels:["Unidade 01"]},
      {id:"mon_cftv",label:"17 - MONITORES CFTV CCO (MURAL/TELAS)",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03","Unidade 04","Unidade 05"]},
      {id:"portoes_controle",label:"18 - PORTÕES (FOLHAS)",type:"count",total:16},
      {id:"motores",label:"19 - MOTORES DE PORTÕES",type:"count",total:16},
      {id:"sensores",label:"20 - SENSORES ANTI-ESMAGAMENTO",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03","Unidade 04","Unidade 05","Unidade 06","Unidade 07","Unidade 08"]},
      {id:"telefone",label:"21 - TELEFONE FIXO CCO E PORTARIA",type:"items",itemLabels:["Ramal CCO","Ramal Portaria"]},
      {id:"torniquetes",label:"22 - TORNIQUETES (ESTRUTURA MECÂNICA)",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03","Unidade 04"]},
      {id:"facial_torniquetes",label:"23 - LEITORES FACIAIS DOS TORNIQUETES",type:"items",itemLabels:["Unidade 01","Unidade 02","Unidade 03","Unidade 04","Unidade 05","Unidade 06","Unidade 07","Unidade 08"]},
      {id:"totens",label:"24 - TOTENS VISITANTES/MOTORISTAS",type:"items",itemLabels:["Totem Visitantes","Totem Motoristas"]},
      // Bolsão/subsolo (Marcio, 26/10/2026): conjunto novo no teste semanal; entra operante.
      {id:"bolsao_subsolo",label:"24B - BOLSÃO / SUBSOLO — CANCELAS, LEITORES FACIAIS E INTERCOMUNICADORES",type:"items",itemLabels:["Cancela 01 — Entrada","Cancela 02 — Saída","Leitor Facial 01 — Entrada","Leitor Facial 02 — Saída","Intercomunicador 01 — Entrada","Intercomunicador 02 — Saída"]},
      {id:"intercomunicadores",label:"LEGADO (HISTÓRICO) — INTERCOMUNICADORES",type:"items",itemLabels:["Portaria","CCO","Torniquetes","Cancelas"]},
      {id:"facial",label:"LEGADO (HISTÓRICO) — LEITORES FACIAIS ECLUSAS/CANCELAS",type:"items",itemLabels:["Eclusa Entrada 01","Eclusa Entrada 02","Eclusa Saída 03 Reversiva","Eclusa Saída 04"]},
      {id:"portoes",label:"LEGADO (HISTÓRICO) — PORTÕES / ANTI-ESMAGAMENTO",type:"items",itemLabels:["Eclusa 01 Externa","Eclusa 01 Interna","Eclusa 02 Externa","Eclusa 02 Interna","Eclusa 03 Externa","Eclusa 03 Interna","Eclusa 04 Externa","Eclusa 04 Interna"]},
      {id:"mon_portaria_legacy",label:"LEGADO (HISTÓRICO) — MONITOR PORTARIA",type:"notes"},
      {id:"manutencao",label:"25 - VISITA DE MANUTENÇÃO",type:"maintenance"},
      {id:"infra",label:"26 - INFRAESTRUTURA / OBS.",type:"notes"}
    ]},
  P260A: {id:"P260A",name:"Jatinox Unidade A",short:"Jatinox A",categories:[{id:"panic_fix",label:"01 - Bot\u00f5es de P\u00e2nico Fixos",type:"items",itemLabels:["CCO","P1","P2","P3","P5"]},{id:"panic_mob",label:"01B - P\u00e2nico M\u00f5veis",type:"items",itemLabels:["M\u00f3vel 01","M\u00f3vel 02"]},{id:"cerca",label:"02 - Cerca El\u00e9trica",type:"items",itemLabels:["Zona 07","Zona 08"]},{id:"eclusa_cco",label:"03 - Eclusa CCO (Abertura)",type:"items",itemLabels:["Porta 01 \u2014 Local","Porta 01 \u2014 Remota","Porta 02 \u2014 Local","Porta 02 \u2014 Remota"]},{id:"eclusa_p3",label:"04 - Port\u00e3o Eclusa P3",type:"items",itemLabels:["Externa (com interfone)","Interna (com interfone)"]},{id:"telefonia",label:"05 - Telefonia",type:"items",itemLabels:["Smartphone CCO/L\u00edder 01","Smartphone CCO/L\u00edder 02","Ramal P1","Ramal P2"]},{id:"cftv",label:"06 - Imagens CFTV",type:"count",total:65},{id:"campainhas",label:"07 - Campainhas",type:"items",itemLabels:["Port\u00e3o 01","Port\u00e3o 02"]},{id:"sala_cftv",label:"08 - Sala de CFTV CCO",type:"items",itemLabels:["Monitor 01","Monitor 02","Monitor 03","Monitor 04","Monitor 05","Monitor 06","Monitor 07","Teclado 01","Teclado 02","Teclado 03","RAC","Telefone Fixo 01","Telefone Fixo 02"]},{id:"cam_sistema",label:"09 - C\u00e2meras Sistema Sala",type:"count",total:132},{id:"recepcao_p3",label:"10 - Recep\u00e7\u00e3o P3",type:"items",itemLabels:["Monitor 01","Monitor 02","Teclado 01","Teclado 02","CPU 01","CPU 02","Telefone Fixo 01","Telefone Fixo 02","Impressora","Intercomunicador de Guich\u00ea","DVR 01","DVR 02"]},{id:"sirenes",label:"11 - Sirenes c/ Ilumina\u00e7\u00e3o",type:"items",itemLabels:["Roberto Koch (s/ ilum.)","Presidente Wilson 01 (c/ ilum.)","Presidente Wilson 02 (c/ ilum.)","Ubarana 01 (c/ ilum.)","Ubarana 02 (c/ ilum.)","Ubarana 03 (c/ ilum.)","Ubarana 04 (c/ ilum.)","Ubarana 05 (c/ ilum.)"]},{id:"manutencao",label:"12 - Visita de Manuten\u00e7\u00e3o",type:"maintenance"},{id:"infra",label:"13 - Infraestrutura / Obs.",type:"notes"}]},
};
// MokPat (11/11/2026): projetos patrimoniais (Residencial / Comercial) entram no mesmo cadastro, marcados com div "mokpat".
// Nascem sem checklist — o inventário de equipamentos é alimentado pelo líder de cada projeto.
Object.assign(PROJECTS, projetosNovasDivisoes()); // MokPat e MokImp
// Só os projetos da divisão aberta (MokLog | MokPat): listas gerais (painel, pendências, registros, avisos) nunca misturam divisões.
const projetosDaDivisao = (div) => Object.fromEntries(Object.entries(PROJECTS).filter(([id]) => divisaoDoProjeto(id) === div));
const projetosAtivos = () => projetosDaDivisao(getDivisaoAtiva());
const GRUPOS_HOME = {
  moklog: [
    {key:"golgi",   label:"Projetos Golgi", sub:"P601 — P607",    color:"#559ba4", ids:["P601","P602","P604","P605","P606","P607"]},
    {key:"mega",    label:"Projetos Mega",  sub:"P311A, P311B",   color:"#f97316", ids:["P311A","P311B"]},
    {key:"klog",    label:"Projetos Klog",  sub:"P505",           color:"#3b82f6", ids:["P505"]},
    {key:"jatinox", label:"Jatinox",        sub:"P260A · B · C",  color:"#dc2626", ids:["P260A"]},
  ],
  // Divisões novas: um card por segmento que já tem projeto (MokImp abre vazio até a lista chegar).
  ...Object.fromEntries(Object.values(DIVISOES).map(d=>[d.id,d.segmentos.map(k=>({key:k,label:SEGMENTOS[k].label,sub:faixaIds(idsDoSegmento(k,d.id)),color:SEGMENTOS[k].cor,ids:idsDoSegmento(k,d.id),ext:"png"})).filter(g=>g.ids.length)])),
};

function daysSince(dateStr) {
  if(!dateStr) return null;
  try {
    const d = new Date(dateStr + "T12:00:00");
    const now = new Date();
    return Math.floor((now - d) / (1000 * 60 * 60 * 24));
  } catch { return null; }
}

// AUD-007: FONTE ÚNICA DA VERDADE para o status de um item/registro.
// Doutrina: o campo `status` MANDA quando presente e não-vazio; `ok` é apenas
// fallback legado quando `status` está ausente OU vazio ("").
// O operador `??` antigo tratava "" como valor válido, deixando itens marcados
// inoperantes serem contados como OK. Aqui "" é normalizado para ausente.
// Retorna sempre um de: "ok" | "partial" | "inop".
function resolveStatus(obj) {
  if(!obj || typeof obj !== "object") return "ok";
  const raw = (obj.status ?? "").toString().trim().toLowerCase();
  if(raw === "ok" || raw === "partial" || raw === "inop") return raw;
  // status ausente/vazio/desconhecido: usa o campo legado `ok`
  if(obj.ok === false) return "inop";
  return "ok";
}

// AUD-010: FONTE ÚNICA para a idade de um CTMK off-line. Antes o cálculo era
// duplicado em 4 lugares com regras diferentes (uns permitiam "0 dias", outro
// forçava mínimo 1), então a mesma central aparecia como "0 dias" numa tela e
// "1 dia" em outra. Aqui: < 24h mostra horas; a partir daí, dias.
// Retorna { ms, horas, dias, label } ou null quando não está offline.
function ctmkOfflineIdade(offlineSince) {
  if(!offlineSince) return null;
  const ms = Date.now() - new Date(offlineSince).getTime();
  if(isNaN(ms) || ms < 0) return { ms:0, horas:0, dias:0, label:"há poucos minutos" };
  const horas = Math.floor(ms/3600000);
  const dias = Math.floor(ms/86400000);
  let label;
  if(horas < 1) label = "há poucos minutos";
  else if(horas < 24) label = `há ${horas} ${horas===1?"hora":"horas"}`;
  else label = `há ${dias} ${dias===1?"dia":"dias"}`;
  return { ms, horas, dias, label };
}

function getProjectScore(project, history) {
  if(!history || history.length === 0) return null;
  const last6 = history.slice(-6);
  const avg = Math.round(last6.reduce((a, r) => a + computeHealth(project, r.state).pct, 0) / last6.length);
  const consistency = last6.every(r => computeHealth(project, r.state).pct >= 90);
  if(avg >= 95 && consistency) return {grade:"A", color:"#22c55e", label:"Excelente"};
  if(avg >= 88) return {grade:"B", color:"#3b82f6", label:"Bom"};
  if(avg >= 75) return {grade:"C", color:"#f59e0b", label:"Regular"};
  return {grade:"D", color:"#ef4444", label:"Cr\u00edtico"};
}


function getAllPendencies(stored) {
  const result = [];
  Object.values(projetosAtivos()).forEach(project => {
    const hist = stored[project.id]?.history ?? [];
    if(!hist.length) return;
    const last = hist[hist.length - 1];
    for(const cat of project.categories) {
      const s = last.state[cat.id]; if(!s) continue;
      if(cat.type === "single") {
        const st = resolveStatus(s);
        if(st !== "ok") {
          const days = daysSince(s.since);
          result.push({project, cat: cat.label, item: "\u2014", status: st, since: s.since, days, note: s.note});
        }
      } else if(cat.type === "items") {
        s.forEach((v, i) => {
          const st = resolveStatus(v);
          if(st !== "ok") {
            const days = daysSince(v.since);
            result.push({project, cat: cat.label, item: cat.itemLabels[i], status: st, since: v.since, days, note: v.note});
          }
        });
      } else if(cat.type === "count") {
        (s.inoperative ?? []).forEach(it => {
          const days = daysSince(it.since);
          result.push({project, cat: cat.label, item: it.id||"?", status:"inop", since: it.since, days, note: it.note});
        });
      }
    }
  });
  return result.sort((a,b) => (b.days||0) - (a.days||0));
}

const todayStr = () => new Date().toLocaleDateString("sv-SE");
const isSunday = () => new Date().getDay() === 0; // domingo: dia do teste semanal — botão pisca
function proximoDomingo(){
  const d = new Date(); d.setHours(23,59,59,999);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return d;
}
function ContagemProximoDomingo({ light }){
  const [agora, setAgora] = useState(()=>Date.now());
  useEffect(()=>{
    const t = setInterval(()=>setAgora(Date.now()), 30000);
    return ()=>clearInterval(t);
  },[]);
  const alvo = proximoDomingo();
  const diff = Math.max(0, alvo.getTime() - agora);
  const dias = Math.floor(diff/86400000);
  const horas = Math.floor((diff%86400000)/3600000);
  const minutos = Math.floor((diff%3600000)/60000);
  const dataFmt = alvo.toLocaleDateString("pt-BR");
  const cor = light ? "#bfdbfe" : "#94a3b8";
  return (
    <>
      <div style={{fontSize:12,color:cor,marginTop:2,fontWeight:600}}>Próximo relatório: domingo, {dataFmt}</div>
      <div style={{fontSize:11,color:cor,marginTop:1,fontWeight:700}}><Ico n="ampulheta"/> {dias}d {horas}h {minutos}min</div>
    </>
  );
}
const fmtDate = (d) => { if(!d)return"\u2014"; const[y,m,day]=d.split("-"); return`${day}/${m}/${y}`; };

// Contador regressivo do Teste Quinzenal de Iluminação — mostrado no bloco da home.
// Lê o alvo vigente de iluminacao/{pid} (lazy, sem travar a home). Zera às 21h do
// domingo-alvo e NÃO avança sozinho: fica "pendente" até a equipe concluir o teste
// dentro do módulo. Formato igual ao contador do relatório semanal (Xd Xh Xmin).
function ContadorIluminacao({ projectId }){
  const [tq, setTq] = useState(undefined); // undefined = carregando; null = sem registro
  const [agora, setAgora] = useState(()=>Date.now());
  useEffect(()=>{
    let vivo = true;
    loadIluminacao(projectId).then(d=>{ if(vivo) setTq(d?.testeQuinzenal||null); }).catch(()=>{ if(vivo) setTq(null); });
    return ()=>{ vivo=false; };
  },[projectId]);
  useEffect(()=>{
    const t = setInterval(()=>setAgora(Date.now()), 30000);
    return ()=>clearInterval(t);
  },[]);
  if(tq===undefined) return null; // ainda carregando — não pisca
  const alvo = tqAlvoVigente(tq);
  const limite = tqAlvoTimestamp(alvo);
  const diff = limite - agora;
  const pendente = diff <= 0;
  if(pendente){
    return <div data-pendente="1" style={{fontSize:10,color:"#f87171",marginTop:3,fontWeight:700}}><Ico n="alerta"/> Teste pendente — concluir</div>;
  }
  const dias = Math.floor(diff/86400000);
  const horas = Math.floor((diff%86400000)/3600000);
  const minutos = Math.floor((diff%3600000)/60000);
  return <div className="mk-caption" style={{fontSize:11,color:"var(--mk-muted)",marginTop:3,fontWeight:700}}><Ico n="ampulheta"/> {dias}d {horas}h {minutos}min · dom {fmtDate(alvo)} 21h</div>;
}
const calcPct = (ok,total) => total===0?100:Math.round((ok/total)*100);

function getWeekLabel(dateStr) {
  if(!dateStr) return "S?";
  try {
    const d = new Date(dateStr+"T12:00:00");
    const months = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
    const year = d.getFullYear();
    const monthIdx = d.getMonth();
    const day = d.getDate();
    let firstSun = new Date(year, monthIdx, 1);
    while(firstSun.getDay() !== 0) firstSun.setDate(firstSun.getDate()+1);
    const firstSunDay = firstSun.getDate();
    const diff = day - firstSunDay;
    let week;
    if(diff < 0) { week = 1; }
    else { week = Math.min(Math.floor(diff/7) + 1, 5); }
    return "S"+week+" "+months[monthIdx];
  } catch { return "S?"; }
}

function buildBlank(project) {
  const st = {};
  for(const cat of project.categories){
    if(!categoriaVigente(cat)) continue; // categoria retirada (ver vigenciaCategorias.js)
    if(cat.type==="single") st[cat.id]={status:"ok",note:"",since:""};
    else if(cat.type==="items") st[cat.id]=cat.itemLabels.map((_,i)=>{
      const unitId=getUnitId(project.id,cat,i);
      return {...(unitId?{unitId}:{}),status:"ok",note:"",since:""};
    });
    else if(cat.type==="count") st[cat.id]={total:cat.total,inoperative:[]};
    else if(cat.type==="notes") st[cat.id]={items:[]};
    else if(cat.type==="maintenance") st[cat.id]={visits:[]};
  }
  return st;
}

// Identidade estável da unidade para relatórios novos. Categorias legadas sem
// itemIds explícito mantêm o ID derivado da posição original; o leitor abaixo
// conserva compatibilidade com históricos que ainda não o possuem.
function getUnitId(projectId, cat, index) {
  if(projectId!=="P505") return null;
  return cat.itemIds?.[index] || (cat.id+"-"+(index+1));
}

function buildFromLast(project, lastState) {
  if(!lastState) return buildBlank(project);
  const st = {};
  for(const cat of project.categories){
    if(!categoriaVigente(cat)) continue; // categoria retirada: não herda do relatório anterior
    if(cat.type==="single"){
      const prev=lastState[cat.id];
      const prevSt=resolveStatus(prev);
      st[cat.id]={status:prevSt, note:prev?.note||"", since:prevSt!=="ok"?prev?.since||todayStr():""};
    } else if(cat.type==="items"){
      const prev=lastState[cat.id]??cat.itemLabels.map(()=>({status:"ok",note:"",since:""}));
      // normaliza para array (compat com estados antigos salvos como objeto)
      const prevArr=Array.isArray(prev)?prev:Object.keys(prev).sort((a,b)=>(+a)-(+b)).map(k=>prev[k]);
      const prevPorId=new Map(prevArr.filter(p=>p?.unitId).map(p=>[p.unitId,p]));
      st[cat.id]=cat.itemLabels.map((_,i)=>{
        // Prioriza ID estável dos relatórios novos; histórico sem ID continua
        // sendo lido pela posição, sem migração nem alteração do registro.
        const unitId=getUnitId(project.id,cat,i);
        const p=(unitId?prevPorId.get(unitId):null)??prevArr[i]??{status:"ok"};
        const pSt=resolveStatus(p);
        return {...(unitId?{unitId}:{}), status:pSt, note:p.note||"", since:pSt!=="ok"?p.since||todayStr():""};
      });
    } else if(cat.type==="count"){
      st[cat.id]={total:lastState[cat.id]?.total??cat.total, inoperative:[...(lastState[cat.id]?.inoperative??[])]};
    } else if(cat.type==="notes") st[cat.id]={items:[]};
    else if(cat.type==="maintenance") st[cat.id]={visits:[]};
  }
  return st;
}

function extractChronicItems(project, state) {
  if(!state) return [];
  const CHRONIC_DAYS = 150;
  const out = [];
  const calcDays = (since) => since ? Math.floor((Date.now()-new Date(since+"T12:00:00").getTime())/86400000) : null;
  for(const cat of project.categories){
    const s = state[cat.id]; if(!s) continue;
    if(cat.type==="single" && s.status && s.status!=="ok" && s.since){
      const days = calcDays(s.since);
      if(days!==null && days>CHRONIC_DAYS) out.push({label:cat.label, since:s.since, days, note:s.note||""});
    } else if(cat.type==="items" && Array.isArray(s)){
      s.forEach((v,i)=>{
        if(v?.status && v.status!=="ok" && v.since){
          const days = calcDays(v.since);
          if(days!==null && days>CHRONIC_DAYS) out.push({label:`${cat.label} — ${cat.itemLabels?.[i]||`Item ${i+1}`}`, since:v.since, days, note:v.note||""});
        }
      });
    } else if(cat.type==="count" && Array.isArray(s.inoperative)){
      s.inoperative.forEach(it=>{
        if(it?.since){
          const days = calcDays(it.since);
          if(days!==null && days>CHRONIC_DAYS) out.push({label:`${cat.label} — ${it.id||"Item"}`, since:it.since, days, note:it.note||""});
        }
      });
    }
  }
  return out;
}

function computeHealth(project, state) {
  let total=0, okCount=0, partial=0, inop=0;
  if(!state || typeof state!=="object") return { total:0, ok:0, partial:0, inop:0, pct:100 };
  for(const cat of project.categories){
    const s=state[cat.id]; if(!s) continue;
    if(cat.type==="single"){
      total++;
      const st=resolveStatus(s);
      if(st==="ok") okCount++; else if(st==="partial"){okCount+=0.5;partial++;} else inop++;
    } else if(cat.type==="items"){
      const arr=Array.isArray(s)?s:[];
      total+=arr.length;
      arr.forEach(v=>{
        const st=resolveStatus(v);
        if(st==="ok") okCount++; else if(st==="partial"){okCount+=0.5;partial++;} else inop++;
      });
    } else if(cat.type==="count"){
      const t=s.total??cat.total??0; total+=t;
      const inopN=Array.isArray(s.inoperative)?s.inoperative.length:0; okCount+=t-inopN; inop+=inopN;
    }
  }
  return { total, ok:Math.round(okCount), partial, inop, pct:calcPct(Math.round(okCount),total) };
}

function analyzeRecurrence(project, history) {
  const recurrence = {};
  history.forEach(r => {
    for(const cat of project.categories){
      const s=r.state[cat.id]; if(!s) continue;
      if(cat.type==="single"){
        const st=resolveStatus(s);
        if(st!=="ok"){ const key=`${cat.id}_0`; recurrence[key]=(recurrence[key]||0)+1; }
      } else if(cat.type==="items"){
        s.forEach((v,i)=>{
          const st=resolveStatus(v);
          if(st!=="ok"){ const key=`${cat.id}_${i}`; recurrence[key]=(recurrence[key]||0)+1; }
        });
      } else if(cat.type==="count"){
        const inopArr=s.inoperative??[];
        if(inopArr.length>0){ const aggKey=`${cat.id}_count`; recurrence[aggKey]=(recurrence[aggKey]||0)+1; }
        inopArr.forEach(it=>{
          const itemId=(it.id||"").trim();
          if(itemId){ const key=`${cat.id}_id_${itemId}`; recurrence[key]=(recurrence[key]||0)+1; }
        });
      }
    }
  });
  return recurrence;
}

function getRecurrenceBadge(count) {
  if(count>=RECURRENCE_CRIT) return {label:"CR\u00cdTICO",color:"#dc2626",bg:"#fee2e2"};
  if(count>=RECURRENCE_WARN) return {label:"REINCIDENTE",color:"#d97706",bg:"#fef3c7"};
  return null;
}

// Mescla histórico local com o do servidor, em vez de substituir.
// Para cada DATA, prioriza a versão do servidor (já sincronizada); mas mantém
// qualquer relatório que exista SÓ localmente (ainda não enviado) — nunca o descarta.
function mergeHistory(local, server) {
  const byDate = new Map();
  (server||[]).forEach(r => { if(r?.meta?.date) byDate.set(r.meta.date, r); });
  (local||[]).forEach(r => {
    const d = r?.meta?.date;
    if(d && !byDate.has(d)) byDate.set(d, r); // relatório local ainda não sincronizado: preserva
  });
  return Array.from(byDate.values()).sort((a,b)=> (a.meta?.date||"").localeCompare(b.meta?.date||""));
}

function getConsecutiveInopWeeks(project, history, catId, itemIdx) {
  let count = 0;
  const reversed = [...history].reverse();
  for(const r of reversed){
    const s=r.state[catId]; if(!s) break;
    let isInop = false;
    if(typeof itemIdx === "number" && Array.isArray(s)){
      const v=s[itemIdx]; if(!v) break;
      const st=resolveStatus(v);
      isInop = st!=="ok";
    } else if(catId && !Array.isArray(s)){
      const st=resolveStatus(s);
      isInop = st!=="ok";
    }
    if(isInop) count++; else break;
  }
  return count;
}

function generateReportText(project, state, meta, photos) {
  const L=[];
  L.push("="+"=".repeat(49));
  L.push("  MOKLOG CHECKTEST - RELATORIO DE TESTE SEMANAL");
  L.push("="+"=".repeat(49));
  L.push(`Projeto : ${project.id} - ${project.name}`);
  L.push(`Data    : ${fmtDate(meta.date)}`);
  L.push(`Inicio  : ${meta.start||"--"}  |  Termino: ${meta.end||"--"}`);
  L.push(`Lider   : ${meta.leader||"--"}`);
  L.push(`CCO     : ${meta.cco||"--"}`);
  L.push(`Moked 24h: ${meta.moked||"--"}  |  Contato: ${meta.mokedContact?"Realizado":"Nao realizado"}  ${meta.mokedTime?`as ${meta.mokedTime}`:""}`);
  if(meta.signature) L.push(`Assinatura: ${meta.signature}`);
  L.push("-".repeat(50));
  for(const cat of project.categories){
    const s=state[cat.id]; if(!s) continue;
    if(cat.type==="maintenance"){
      const visits=s.visits??[];
      L.push(`\n${cat.label}`);
      if(!visits.length) L.push("  Sem visitas registradas na semana.");
      visits.forEach((v,i)=>L.push(`  Visita ${i+1}: ${fmtDate(v.date)} | ${v.empresa||"--"} | Tec: ${v.tec1||"--"} | ${v.servico||"--"}`));
      continue;
    }
    if(cat.type==="notes"){
      const items=s.items??[];
      L.push(`\n${cat.label}`);
      if(!items.length) L.push("  Sem pendencias.");
      items.forEach(it=>L.push(`  > ${it.label}${it.since?` (desde ${fmtDate(it.since)})`:""} ${it.note?`- ${it.note}`:""}`));
      continue;
    }
    L.push(`\n${cat.label}`);
    const stLabel=(st,ok)=>{const s2=resolveStatus({status:st,ok});return s2==="ok"?"OK":s2==="partial"?"PARCIAL":"INOPERANTE";};
    if(cat.type==="single") L.push(`  ${stLabel(s.status,s.ok)}${s.status!=="ok"&&s.since?` desde ${fmtDate(s.since)}`:""} ${s.note?`- ${s.note}`:""}`);
    else if(cat.type==="items") s.forEach((v,i)=>L.push(`  ${cat.itemLabels[i]}: ${stLabel(v.status,v.ok)}${v.status!=="ok"&&v.since?` desde ${fmtDate(v.since)}`:""} ${v.note?`- ${v.note}`:""}`));
    else if(cat.type==="count"){
      const t=s.total??cat.total; const inop=s.inoperative??[];
      L.push(`  Total: ${t} | OK: ${t-inop.length} | Inoperantes: ${inop.length}`);
      inop.forEach(it=>L.push(`    > ${it.id||"?"}${it.since?` (desde ${fmtDate(it.since)})`:""} ${it.note?`- ${it.note}`:""}`));
      if(cat.id==="cftv"){const g=gravacaoDoTeste({categories:[cat]},state);if(g)L.push(`  ${textoGravacao(g)}`);}
    }
  }
  const h=computeHealth(project,state);
  L.push(`\n${"=".repeat(50)}`);
  L.push(`SAUDE GERAL: ${h.pct}%  (${h.ok}/${h.total} unidades OK)`);
  if(meta.obs) L.push(`Observacoes gerais: ${meta.obs}`);
  if(photos?.length) L.push(`Fotos: ${photos.length} foto(s) registrada(s)`);
  L.push("=".repeat(50));
  return L.join("\n");
}

// 12/11/2026: o "alvo" redondo saiu; o cabeçalho usa o símbolo oficial Moked (src/MokedSimbolo.jsx).
const MoklogLogo = MokedSelo;

function HealthRing({ pct, size=56 }) {
  const r=22, circ=2*Math.PI*r, dash=circ*(pct/100);
  const color=pct>=90?ESTADOS_MOKED.ok:pct>=70?ESTADOS_MOKED.parcial:ESTADOS_MOKED.falha;
  return(
    <svg width={size} height={size} viewBox="0 0 56 56">
      <circle cx="28" cy="28" r={r} fill="none" stroke={_themeDark?"#1e293b":"#cbd5e1"} strokeWidth="5"/>
      <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="5"
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 28 28)" style={{transition:"stroke-dasharray .5s ease"}}/>
      <text x="28" y="33" textAnchor="middle" fontSize="11" fontWeight="800" fill={_themeDark?"#F3F4F6":"#111827"}>{pct}%</text>
    </svg>
  );
}

// Aviso de follow-up nos cards: só aparece quando há algo que pede a atenção da Moked.
function FuChip({ r, onClick }) {
  if (!r || (!r.novos && !r.parados)) return null;
  const base = { fontSize:10, fontWeight:800, borderRadius:20, padding:"3px 9px", border:"1px solid" };
  return (
    <div onClick={onClick} style={{ marginTop:8, display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
      {r.novos>0 && <span style={{ ...base, color:"#4ade80", background:"rgba(34,197,94,.12)", borderColor:"rgba(34,197,94,.45)" }}>● {r.novos} retorno{r.novos>1?"s":""} de follow-up</span>}
      {r.parados>0 && <span style={{ ...base, color:"#fbbf24", background:"rgba(245,158,11,.1)", borderColor:"rgba(245,158,11,.4)" }}>{r.parados} sem retorno</span>}
      <span style={{ fontSize:10, color:"#38bdf8", fontWeight:700 }}>abrir ›</span>
    </div>
  );
}

function CtmkBadge({ info, onToggle, size="normal" }) {
  const status = info?.status || "online";
  const isOff = status === "offline";
  const idade = isOff && info?.offlineSince ? ctmkOfflineIdade(info.offlineSince) : null;
  const small = size==="small";
  return (
    <div onClick={(e)=>{ e.stopPropagation(); onToggle(); }}
      style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2,cursor:"pointer",userSelect:"none"}}
      title="Tocar para alternar status CTMK">
      <div style={{display:"flex",alignItems:"center",gap:5}}>
        <span style={{...badgeMoked(isOff?"falha":"ok"),fontSize:11,letterSpacing:.3}}>
          CTMK {isOff?"Off-line":"Online"}
        </span>
        <span style={{fontSize:small?14:16,color:_themeDark?"#CBD5E1":"#475569"}}>
          {isOff?<Ico n="xCirculo"/>:<Ico n="camera"/>}
        </span>
      </div>
      {isOff && idade && (
        <span style={{fontSize:small?9:10,fontWeight:700,color:"#ef4444"}}>off-line {idade.label}</span>
      )}
    </div>
  );
}

function CtmkConfirmModal({ confirm, project, onCancel, onConfirm }) {
  const [customDate, setCustomDate] = useState(()=>new Date().toLocaleDateString("sv-SE"));
  const [countdown, setCountdown] = useState(10);
  const [palavra, setPalavra] = useState("");
  useEffect(()=>{
    setPalavra("");
  },[confirm]);
  useEffect(()=>{
    if(!confirm) return;
    setCountdown(10);
    const t = setInterval(()=>setCountdown(c=>c>0?c-1:0), 1000);
    return ()=>clearInterval(t);
  },[confirm]);
  if(!confirm) return null;
  const goingOffline = confirm.status!=="offline"; // status atual antes do toque
  const label = project?.id || confirm.pid;
  const idadeOff = confirm.status==="offline" ? ctmkOfflineIdade(confirm.offlineSince) : null;
  return (
    <div onClick={onCancel} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:9999,padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#060c18",border:`1px solid ${goingOffline?"#ef444444":"#22c55e44"}`,borderRadius:14,padding:"20px 18px",maxWidth:360,width:"100%"}}>
        <div style={{fontSize:28,textAlign:"center",marginBottom:10}}>{goingOffline?<Ico n="xCirculo"/>:<Ico n="camera"/>}</div>
        <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9",textAlign:"center",marginBottom:6}}>
          {goingOffline ? `Confirmar CTMK Off-line — ${label}?` : `Confirmar volta do CTMK — ${label}?`}
        </div>
        <div style={{fontSize:12,color:"#94a3b8",textAlign:"center",lineHeight:1.5,marginBottom:8}}>
          {goingOffline
            ? "Isso vai marcar a central de monitoramento remoto como sem imagem e começar a contar os dias offline."
            : `Isso vai zerar o contador de tempo offline${idadeOff?` (off-line ${idadeOff.label})`:""} e guardar o período anterior no histórico.`}
        </div>

        <div style={{background:goingOffline?"#1a020233":"#021a0d33",border:`1px solid ${goingOffline?"#ef444433":"#22c55e33"}`,borderRadius:8,padding:"10px 12px",marginBottom:14,textAlign:"center"}}>
          <div style={{fontSize:13,fontWeight:800,color:goingOffline?"#ef4444":"#22c55e",marginBottom:4}}>
            {goingOffline ? <><Ico n="alerta"/>{" Você certificou que a central está sem imagem?"}</> : <><Ico n="alerta"/>{" Você certificou que a central voltou a operar?"}</>}
          </div>
          <div style={{fontSize:11,color:"#94a3b8",lineHeight:1.4}}>
            {goingOffline
              ? "Confirme apenas se realmente verificou que as imagens estão indisponíveis na central de monitoramento."
              : `Confirme apenas se realmente verificou que as imagens estão funcionando normalmente.${idadeOff?` O registro (off-line ${idadeOff.label}) será arquivado.`:""}`}
          </div>
        </div>

        {goingOffline && confirm.allowDateEdit && (
          <div style={{marginBottom:16}}>
            <div style={{fontSize:11,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.5,marginBottom:5}}>Desde quando está off-line?</div>
            <input type="date" value={customDate} max={new Date().toLocaleDateString("sv-SE")}
              onChange={e=>setCustomDate(e.target.value)}
              style={{width:"100%",background:"#020510",border:"1px solid #1e293b",borderRadius:8,color:"#f1f5f9",padding:"10px 12px",fontSize:14,boxSizing:"border-box"}}/>
            <div style={{fontSize:11,color:"#94a3b8",marginTop:4}}>Deixe como hoje se a queda acabou de acontecer. Mude a data se já está sem imagem há mais tempo.</div>
          </div>
        )}
        <div style={{marginBottom:14}}>
          <div style={{fontSize:11,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.5,marginBottom:5}}>
            Digite <span style={{color:goingOffline?"#ef4444":"#22c55e"}}>CONFIRMAR</span> para prosseguir
          </div>
          <input value={palavra} onChange={e=>setPalavra(e.target.value)} placeholder="CONFIRMAR" autoCapitalize="characters"
            style={{width:"100%",background:"#020510",border:"1px solid #1e293b",borderRadius:8,color:"#f1f5f9",padding:"10px 12px",fontSize:14,fontWeight:700,letterSpacing:1,textAlign:"center",boxSizing:"border-box"}}/>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={onCancel} style={{flex:1,background:"#0f172a",border:"1px solid #1e293b",color:"#94a3b8",borderRadius:8,padding:"11px",fontSize:13,fontWeight:700,cursor:"pointer"}}>Cancelar</button>
          <button onClick={()=>{ if(countdown>0||palavra.trim().toUpperCase()!=="CONFIRMAR") return; onConfirm(goingOffline&&confirm.allowDateEdit?customDate:undefined); }}
            disabled={countdown>0||palavra.trim().toUpperCase()!=="CONFIRMAR"}
            style={{flex:1,background:(countdown>0||palavra.trim().toUpperCase()!=="CONFIRMAR")?"#1e293b":(goingOffline?"linear-gradient(135deg,#dc2626,#991b1b)":"linear-gradient(135deg,#16a34a,#15803d)"),border:"none",color:(countdown>0||palavra.trim().toUpperCase()!=="CONFIRMAR")?"#475569":"#fff",borderRadius:8,padding:"11px",fontSize:13,fontWeight:700,cursor:(countdown>0||palavra.trim().toUpperCase()!=="CONFIRMAR")?"not-allowed":"pointer",opacity:(countdown>0||palavra.trim().toUpperCase()!=="CONFIRMAR")?.6:1}}>
            {countdown>0 ? `Aguarde ${countdown}s...` : "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SmartPhotoUpload({catId, catLabel, itemLabel, photos, setPhotos}) {
  const key = itemLabel ? `${catId}_${itemLabel}` : catId;
  const existing = photos.filter(p=>p.photoKey===key);
  const handlePhoto = (e) => {
    try {
      const file = e.target.files?.[0]; if(!file) return;
      if(file.size > 10 * 1024 * 1024) { alert("Foto muito grande. Use uma imagem menor que 10MB."); return; }
      const r = new FileReader();
      r.onerror = () => {
        console.error("Error reading file");
        alert("N\u00e3o foi poss\u00edvel ler a foto. Tente novamente.");
      };
      r.onload = ev => {
        try {
          const img = new Image();
          img.onload = () => {
            try {
              const MAX = 300;
              let w = img.width, h = img.height;
              if(w > h && w > MAX) { h = Math.round(h*MAX/w); w = MAX; }
              else if(h >= w && h > MAX) { w = Math.round(w*MAX/h); h = MAX; }
              const canvas = document.createElement("canvas");
              canvas.width = w; canvas.height = h;
              const ctx = canvas.getContext("2d");
              if(!ctx) throw new Error("Canvas context unavailable");
              ctx.drawImage(img, 0, 0, w, h);
              let compressed = canvas.toDataURL("image/jpeg", 0.6);
              if(compressed.length > 100*1024) {
                canvas.width = Math.min(w, 200);
                canvas.height = Math.min(h, 200);
                canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
                compressed = canvas.toDataURL("image/jpeg", 0.45);
              }
              if(compressed.length > 150*1024) {
                alert("Foto muito pesada mesmo ap\u00f3s compress\u00e3o. Relat\u00f3rio ser\u00e1 salvo sem ela.");
                return;
              }
              const filtered = photos.filter(p=>p.photoKey!==key);
              setPhotos([...filtered, {photoKey:key, catId, catLabel, itemLabel, name:file.name, url:compressed}]);
            } catch(compressErr) {
              console.error("Compression error:", compressErr);
              alert("Erro ao processar foto. Relat\u00f3rio ser\u00e1 salvo sem ela.");
            }
          };
          img.onerror = () => {
            alert("N\u00e3o foi poss\u00edvel carregar a foto. Relat\u00f3rio ser\u00e1 salvo sem ela.");
          };
          img.src = ev.target.result;
        } catch(err) {
          console.error("Photo save error:", err);
          alert("Erro inesperado na foto. Prosseguindo sem ela.");
        }
      };
      r.readAsDataURL(file);
    } catch(err) { console.error("Photo handle error:", err); }
  };
  const removePhoto = () => setPhotos(photos.filter(p=>p.photoKey!==key));
  if(existing.length>0) return (
    <div style={{display:"flex",alignItems:"center",gap:8,marginTop:6,padding:"6px 8px",background:"#020510",borderRadius:6,border:"1px solid #0f172a"}}>
      <img src={existing[0].url} alt="" style={{width:52,height:40,objectFit:"cover",borderRadius:4,border:"1px solid #1e293b"}}/>
      <div style={{flex:1,fontSize:11,color:"#94a3b8",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{itemLabel||catLabel}</div>
      <button onClick={removePhoto} style={{...S.iconBtn,color:"#ef4444",flexShrink:0}} aria-label="Remover"><Ico n="x"/></button>
    </div>
  );
  return (
    <label style={{display:"flex",alignItems:"center",gap:6,marginTop:6,cursor:"pointer",color:"#94a3b8",fontSize:11,padding:"4px 0"}}>
      <span style={{fontSize:14}}><Ico n="camera"/></span>
      <span>Foto: {itemLabel||catLabel} (câmera ou galeria)</span>
      <input type="file" accept="image/*" style={{position:"absolute",opacity:0,width:0,height:0}} onChange={handlePhoto}/>
    </label>
  );
}

// 06/12/2026 (Marcio): etiqueta ▲/▼ do item contra o teste anterior, na tela do líder.
function TagTendencia({atual, anterior, temAnterior, since, hoje, situacao}){
  const sit = situacao!==undefined ? situacao : situacaoItem(atual, anterior, temAnterior);
  const e = etiquetaItem(sit, since, hoje);
  if(!e) return null;
  return <span data-testid="tag-tendencia" style={{fontSize:10,fontWeight:700,color:e.cor,border:`1px solid ${e.cor}55`,background:`${e.cor}14`,padding:"1px 6px",borderRadius:8,whiteSpace:"nowrap"}}>{e.texto}</span>;
}

function SingleCat({cat, value, onChange, photos, setPhotos, recurrence, anterior, temAnterior, hoje}){
  const st = resolveStatus(value);
  const recKey = `${cat.id}_0`;
  const badge = recurrence ? getRecurrenceBadge(recurrence[recKey]||0) : null;
  return(
    <div style={S.catCard}>
      <div style={S.catHeader}>
        <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
          <span style={S.catLabel}>{cat.label}</span>
          {badge&&<span style={{fontSize:11,fontWeight:700,color:badge.color,background:badge.bg,padding:"1px 5px",borderRadius:8}}>{badge.label}</span>}
          <TagTendencia atual={value} anterior={anterior} temAnterior={temAnterior} since={value.since} hoje={hoje}/>
        </div>
        <div style={{display:"flex",gap:4,flexShrink:0}}>
          <button onClick={()=>onChange({...value,status:"ok",note:"",since:""})} style={{...S.sm,...(st==="ok"?S.smOk:{})}}>OK</button>
          <button onClick={()=>onChange({...value,status:"partial"})} style={{...S.sm,...(st==="partial"?S.smPartial:{})}}>Parc.</button>
          <button onClick={()=>onChange({...value,status:"inop"})} style={{...S.sm,...(st==="inop"?S.smBad:{})}}>Inop.</button>
        </div>
      </div>
      {st!=="ok"&&<div style={S.subRow}>
        <input placeholder="Descricao do problema..." value={value.note||""} onChange={e=>onChange({...value,note:e.target.value})} style={{...S.inp,fontSize:12}}/>
        <div style={{display:"flex",alignItems:"center",gap:6,marginTop:4}}>
          <span style={S.lbl}>Desde:</span>
          <input type="date" value={value.since||""} onChange={e=>onChange({...value,since:e.target.value})} style={{...S.inp,maxWidth:160,fontSize:12}}/>
        </div>
        {setPhotos&&<SmartPhotoUpload catId={cat.id} catLabel={cat.label} photos={photos} setPhotos={setPhotos}/>}
      </div>}
    </div>
  );
}

function ItemsCat({cat, values, onChange, photos, setPhotos, recurrence, anterior, temAnterior, hoje}){
  const upd=(i,patch)=>{const n=[...values];n[i]={...n[i],...patch};onChange(n);};
  const okN=values.filter(v=>(v.status??"ok")==="ok").length;
  const partN=values.filter(v=>v.status==="partial").length;
  const p=calcPct(okN+(partN*0.5|0),values.length);
  const dotColor=p===100?"#22c55e":p>=50?"#f59e0b":"#ef4444";
  return(
    <div style={S.catCard}>
      <div style={S.catHeader}>
        <span style={S.catLabel}>{cat.label}</span>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:13,fontWeight:800,color:dotColor}}>{p}%</span>
          <span style={{fontSize:11,color:"#64748b"}}>{okN}/{values.length}</span>
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:10}}>
        {values.map((v,i)=>{
          const st=v.status??"ok";
          const recKey=`${cat.id}_${i}`;
          const badge=recurrence?getRecurrenceBadge(recurrence[recKey]||0):null;
          return(
            <div key={i}>
              <div style={{...S.itemRow,flexWrap:"wrap"}}>
                <div style={{display:"flex",alignItems:"center",gap:4,minWidth:80,flexShrink:0}}>
                  <span style={{...S.iLabel,fontSize:12}}>{cat.itemLabels[i]}</span>
                  {badge&&<span style={{fontSize:8,fontWeight:700,color:badge.color,background:badge.bg,padding:"1px 4px",borderRadius:6,whiteSpace:"nowrap"}}>{badge.label}</span>}
                  <TagTendencia atual={v} anterior={Array.isArray(anterior)?anterior[i]:undefined} temAnterior={!!temAnterior&&Array.isArray(anterior)&&i<anterior.length} since={v.since} hoje={hoje}/>
                </div>
                <div style={{display:"flex",gap:4,flexShrink:0}}>
                  <button onClick={()=>upd(i,{status:"ok",note:"",since:""})} style={{...S.sm,...(st==="ok"?S.smOk:{})}}>OK</button>
                  <button onClick={()=>upd(i,{status:"partial"})} style={{...S.sm,...(st==="partial"?S.smPartial:{})}}>Parc.</button>
                  <button onClick={()=>upd(i,{status:"inop"})} style={{...S.sm,...(st==="inop"?S.smBad:{})}}>Inop.</button>
                </div>
                {st!=="ok"&&<>
                  <input placeholder="Problema..." value={v.note||""} onChange={e=>upd(i,{note:e.target.value})} style={{...S.inp,flex:1,minWidth:100,fontSize:12}}/>
                  <input type="date" value={v.since||""} onChange={e=>upd(i,{since:e.target.value})} style={{...S.inp,maxWidth:145,fontSize:12}}/>
                </>}
              </div>
              {st!=="ok"&&setPhotos&&<SmartPhotoUpload catId={cat.id} catLabel={cat.label} itemLabel={cat.itemLabels[i]} photos={photos} setPhotos={setPhotos}/>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CountCat({cat, value, onChange, photos, setPhotos, recurrence, pid, anterior, temAnterior, hoje}){
  const total=value.total??cat.total;
  const inop=value.inoperative??[];
  const p=calcPct(total-inop.length,total);
  const add=()=>onChange({...value,inoperative:[...inop,{id:"",note:"",since:todayStr()}]});
  const rem=(i)=>onChange({...value,inoperative:inop.filter((_,idx)=>idx!==i)});
  const upd=(i,patch)=>onChange({...value,inoperative:inop.map((it,idx)=>idx===i?{...it,...patch}:it)});
  const recKey=`${cat.id}_count`;
  const badge=recurrence?getRecurrenceBadge(recurrence[recKey]||0):null;
  const tend=tendenciaContagem(value, temAnterior?(anterior||{inoperative:[]}):null);
  return(
    <div style={S.catCard}>
      <div style={S.catHeader}>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
          <span style={S.catLabel}>{cat.label}</span>
          {badge&&<span style={{fontSize:11,fontWeight:700,color:badge.color,background:badge.bg,padding:"1px 5px",borderRadius:8}}>{badge.label}</span>}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:13,fontWeight:800,color:p===100?"#22c55e":"#ef4444"}}>{p}%</span>
          <span style={{fontSize:11,color:"#64748b"}}>{total-inop.length}/{total} OK</span>
          <button onClick={()=>onChange({...value,total:total+1})} style={S.iconBtn}>+</button>
          {total>1&&<button onClick={()=>onChange({...value,total:total-1})} style={S.iconBtn}>-</button>}
        </div>
      </div>
      <div style={{marginTop:8}}>
        {inop.map((it,i)=>{
          const itemId=(it.id||"").trim();
          const itemBadge=recurrence&&itemId?getRecurrenceBadge(recurrence[`${cat.id}_id_${itemId}`]||0):null;
          return(
          <div key={i}>
            <div style={{...S.itemRow,flexWrap:"wrap",gap:6,marginBottom:5}}>
              <div style={{display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
                <input placeholder="ID (ex: CF-32)" value={it.id} onChange={e=>upd(i,{id:e.target.value})} style={{...S.inp,width:105,fontSize:12}}/>
                {itemBadge&&<span style={{fontSize:8,fontWeight:700,color:itemBadge.color,background:itemBadge.bg,padding:"1px 4px",borderRadius:6,whiteSpace:"nowrap"}}>{itemBadge.label}</span>}
                <TagTendencia situacao={tend.situacoes[i]} since={it.since} hoje={hoje}/>
              </div>
              <input placeholder="Problema..." value={it.note} onChange={e=>upd(i,{note:e.target.value})} style={{...S.inp,flex:1,minWidth:100,fontSize:12}}/>
              <input type="date" value={it.since} onChange={e=>upd(i,{since:e.target.value})} style={{...S.inp,maxWidth:145,fontSize:12}}/>
              <button onClick={()=>rem(i)} style={{...S.iconBtn,color:"#ef4444"}} aria-label="Remover"><Ico n="x"/></button>
            </div>
            {setPhotos&&<SmartPhotoUpload catId={cat.id} catLabel={cat.label} itemLabel={it.id||`Item ${i+1}`} photos={photos} setPhotos={setPhotos}/>}
          </div>
          );
        })}
        {tend.voltaram.length>0&&<div data-testid="cameras-voltaram" style={{fontSize:11,fontWeight:700,color:"#22c55e",background:"#22c55e14",border:"1px solid #22c55e55",borderRadius:8,padding:"5px 9px",marginBottom:6}}>▲ Voltaram a operar ({tend.voltaram.length}): <span style={{fontWeight:500}}>{tend.voltaram.join(", ")}</span></div>}
        <button onClick={add} style={S.addBtn}>+ Registrar inoperante</button>
      </div>
      {cat.id==="cftv"&&<GravacaoBloco S={S} pid={pid} total={total} value={value.gravacao||null} onChange={g=>onChange({...value,gravacao:g})}/>}
    </div>
  );
}

function NotesCat({cat,value,onChange}){
  const items=value.items??[];
  const add=()=>onChange({items:[...items,{label:"",note:"",since:todayStr()}]});
  const rem=(i)=>onChange({items:items.filter((_,idx)=>idx!==i)});
  const upd=(i,p)=>onChange({items:items.map((it,idx)=>idx===i?{...it,...p}:it)});
  return(
    <div style={S.catCard}>
      <div style={S.catHeader}>
        <span style={S.catLabel}>{cat.label}</span>
        <span style={{fontSize:11,color:items.length?"#ef4444":"#22c55e",fontWeight:700}}>{items.length?`${items.length} pendencia(s)`:"Sem pendencias"}</span>
      </div>
      <div style={{marginTop:8}}>
        {items.map((it,i)=>(
          <div key={i} style={{...S.itemRow,flexWrap:"wrap",gap:6,marginBottom:5}}>
            <input placeholder="Item..." value={it.label} onChange={e=>upd(i,{label:e.target.value})} style={{...S.inp,width:140,fontSize:12}}/>
            <input placeholder="Observacao..." value={it.note} onChange={e=>upd(i,{note:e.target.value})} style={{...S.inp,flex:1,minWidth:100,fontSize:12}}/>
            <input type="date" value={it.since} onChange={e=>upd(i,{since:e.target.value})} style={{...S.inp,maxWidth:145,fontSize:12}}/>
            <button onClick={()=>rem(i)} style={{...S.iconBtn,color:"#ef4444"}} aria-label="Remover"><Ico n="x"/></button>
          </div>
        ))}
        <button onClick={add} style={S.addBtn}>+ Adicionar item</button>
      </div>
    </div>
  );
}

function MaintenanceCat({cat,value,onChange}){
  const visits=value.visits??[];
  const add=()=>onChange({visits:[...visits,{date:todayStr(),empresa:"",tec1:"",tec2:"",servico:"",obs:""}]});
  const rem=(i)=>onChange({visits:visits.filter((_,idx)=>idx!==i)});
  const upd=(i,p)=>onChange({visits:visits.map((v,idx)=>idx===i?{...v,...p}:v)});
  return(
    <div style={S.catCard}>
      <div style={S.catHeader}>
        <span style={S.catLabel}>{cat.label}</span>
        <span style={{fontSize:11,color:visits.length?"#f59e0b":"#64748b",fontWeight:700}}>{visits.length?`${visits.length} visita(s)`:"Nenhuma visita"}</span>
      </div>
      <div style={{marginTop:10,display:"flex",flexDirection:"column",gap:12}}>
        {visits.map((v,i)=>(
          <div key={i} style={{background:"#020510",borderRadius:8,padding:"10px 12px",border:"1px solid #1e293b"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
              <span style={{fontSize:12,fontWeight:700,color:"#f59e0b"}}>Visita {i+1}</span>
              <button onClick={()=>rem(i)} style={{...S.iconBtn,color:"#ef4444"}} aria-label="Remover"><Ico n="x"/></button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:7}}>
              <div><label style={S.lbl}>Data</label><input type="date" value={v.date} onChange={e=>upd(i,{date:e.target.value})} style={S.inp}/></div>
              <div><label style={S.lbl}>Empresa</label><input placeholder="Empresa..." value={v.empresa} onChange={e=>upd(i,{empresa:e.target.value})} style={S.inp}/></div>
              <div><label style={S.lbl}>Tecnico 01</label><input placeholder="Nome..." value={v.tec1} onChange={e=>upd(i,{tec1:e.target.value})} style={S.inp}/></div>
              <div><label style={S.lbl}>Tecnico 02</label><input placeholder="Opcional" value={v.tec2} onChange={e=>upd(i,{tec2:e.target.value})} style={S.inp}/></div>
            </div>
            <div style={{marginTop:7}}><label style={S.lbl}>Servico Realizado</label><input placeholder="Descreva..." value={v.servico} onChange={e=>upd(i,{servico:e.target.value})} style={S.inp}/></div>
          </div>
        ))}
        <button onClick={add} style={{...S.addBtn,borderStyle:"solid",borderColor:"#f59e0b",color:"#f59e0b"}}>+ Registrar Visita de Manutencao</button>
      </div>
    </div>
  );
}

function ProjectPinGate({project, onSuccess, onBack}) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  
  // PIN do projeto entra como líder; PIN master (gerencial) entra como admin em qualquer projeto
  const try_ = async () => { const lv = await checkPin(pin, { projectId: project?.id }); if(lv) onSuccess(lv==="lider"?"lider":lv==="demo"?"demo":"admin"); else setErr(true); };
  return (
    <div style={{...S.page,alignItems:"center",justifyContent:"center"}}>
      <div style={{background:_themeDark?"#060c18":"#ffffff",border:`1px solid ${_themeDark?"#1e293b":"#e2e8f0"}`,boxShadow:_themeDark?"none":"0 4px 16px rgba(15,23,42,.08)",borderRadius:16,padding:"32px 28px",maxWidth:340,width:"100%",textAlign:"center",margin:16}}>
        <MoklogLogo size={48}/>
        <div style={{fontSize:17,fontWeight:800,color:_themeDark?"#f1f5f9":"#0f172a",marginTop:10,marginBottom:2}}>MokLog <span style={{color:"#cc2222"}}>CheckTest</span></div>
        <div style={{fontSize:13,color:"#94a3b8",marginBottom:4}}>{project.id} - {project.name}</div>
        <div style={{fontSize:12,color:"#64748b",marginBottom:20}}>Insira o PIN do projeto</div>
        <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={pin}
          onChange={e=>{setPin(e.target.value);setErr(false);}}
          onKeyDown={e=>{if(e.key==="Enter") try_();}}
          style={{...S.inp,textAlign:"center",fontSize:22,letterSpacing:10,marginBottom:10}}/>
        {err&&<div role="alert" style={{fontSize:12,color:"#ef4444",marginBottom:8}}>PIN incorreto</div>}
        <button onClick={try_} style={{...S.primaryBtn,width:"100%",marginBottom:10,fontSize:14}}>Entrar</button>
        <button onClick={onBack} style={{...S.secBtn,width:"100%",fontSize:14}} aria-label="Voltar">← Voltar</button>
      </div>
    </div>
  );
}


// ── VISÃO 360 — score composto de saúde operacional por planta, cruzando todos os módulos.
// Pesos transparentes e calibráveis:
const SCORE360_CFG = {
  ctmkPorDia: 2,   ctmkMax: 20,      // CTMK offline: -2/dia, teto -20
  keyAccess: 5,    keyAccessMax: 15, // falha de acesso aberta: -5 cada, teto -15
  bolsaoCritico: 3, bolsaoMax: 12,   // placa crítica no bolsão: -3 cada, teto -12
  perimetralZona: 2, perimetralMax: 10, // zona não-OK no último teste: -2 cada, teto -10
  rondaBaixa: 10, rondaMedia: 5,     // ronda VSPP do último dia <60%: -10; 60–89%: -5
};

function computeScore360(base, ex) {
  const c = SCORE360_CFG;
  const pen = [];
  if(ex.ctmkDias>0) pen.push({label:`CTMK ${ex.ctmkDias}d off-line`, val:Math.min(c.ctmkMax, ex.ctmkDias*c.ctmkPorDia), tipo:"ctmk", qtd:ex.ctmkDias});
  if(ex.keyAbertas>0) pen.push({label:`${ex.keyAbertas} falha(s) KeyAccess aberta(s)`, val:Math.min(c.keyAccessMax, ex.keyAbertas*c.keyAccess), tipo:"keyaccess", qtd:ex.keyAbertas});
  if(ex.bolsaoCriticos>0) pen.push({label:`${ex.bolsaoCriticos} placa(s) crítica(s) no bolsão`, val:Math.min(c.bolsaoMax, ex.bolsaoCriticos*c.bolsaoCritico), tipo:"bolsao", qtd:ex.bolsaoCriticos});
  if(ex.perimetralZonasRuins>0) pen.push({label:`${ex.perimetralZonasRuins} zona(s) perimetral(is) com problema`, val:Math.min(c.perimetralMax, ex.perimetralZonasRuins*c.perimetralZona), tipo:"perimetro", qtd:ex.perimetralZonasRuins});
  if(ex.rondaPct!==null && ex.rondaPct!==undefined && ex.rondaPct<90) pen.push({label:`Ronda VSPP ${ex.rondaPct}% no último dia`, val:ex.rondaPct<60?c.rondaBaixa:c.rondaMedia, tipo:"ronda", qtd:ex.rondaPct});
  const totalPen = pen.reduce((a,p)=>a+p.val,0);
  return { score: Math.max(0, Math.round(base - totalPen)), base: Math.round(base), penalidades: pen };
}

function gerarPDFVisao360(rows, mediaGeral, grupoLabel) {
  const hoje = new Date();
  const html = gerarVisao360HTML({ rows, media: mediaGeral, grupoLabel, cfg: SCORE360_CFG, hoje });
  abrirParaImpressao(html, `visao360_${grupoLabel?grupoLabel.toLowerCase()+"_":""}${hoje.toLocaleDateString("sv-SE")}.html`);
}

// Computa o score 360 de UM projeto (para a Auditoria Operacional), reusando
// computeScore360/computeHealth. Só leitura; mesmos insumos do carregarVisao360,
// escopados a um projeto. Retorna {score, base, penalidades, vulnerabilidades} ou null.
function score360Calcular(pid, insumos, ctx){
  const { stored, ctmkData } = ctx;
  const p = PROJECTS[pid];
  if (!p) return null;
  const hist = stored?.[pid]?.history ?? [];
  const last = hist[hist.length-1];
  const base = last ? computeHealth(p,last.state).pct : 0;
  const c = ctmkData?.[pid];
  const ctmkIdade = c?.status==="offline" ? ctmkOfflineIdade(c.offlineSince) : null;
  const ctmkDias = ctmkIdade ? Math.max(1, ctmkIdade.dias) : 0;
  return computeScore360(base, { ctmkDias, keyAbertas: insumos.keyAbertas||0, bolsaoCriticos: insumos.bolsaoCriticos||0, perimetralZonasRuins: insumos.perimetralZonasRuins||0, rondaPct: insumos.rondaPct!==undefined ? insumos.rondaPct : null });
}

async function computeScore360Projeto(pid, ctx) {
  try {
    const { stored, ctmkData } = ctx;
    const p = PROJECTS[pid]; if(!p) return null;
    const [keySnap, bolsaoSnap, periSnap, rondasSnap] = await Promise.all([
      getDoc(doc(db,"keyaccess_falhas",pid)).catch(()=>null),
      (pid==="P311A"||pid==="P311B") ? getDoc(doc(db,"bolsao",pid)).catch(()=>null) : Promise.resolve(null),
      getDoc(doc(db,"perimetral",pid)).catch(()=>null),
      PERIMETRAL_VIA_RONDAS.includes(pid) ? getDoc(doc(db,"rondas",pid)).catch(()=>null) : Promise.resolve(null),
    ]);
    const keyAbertas = keySnap?.exists() ? (keySnap.data().registros||[]).filter(r=>!r.horaFim).length : 0;
    const bolsaoCriticos = bolsaoSnap?.exists() ? Object.values(bolsaoSnap.data().placas||{}).filter(x=>x.status==="critico").length : 0;
    const perimetralZonasRuins = zonasRuinsProjeto(pid, periSnap?.exists()?periSnap.data():null, rondasSnap?.exists()?rondasSnap.data():null);
    const r = score360Calcular(pid, { keyAbertas, bolsaoCriticos, perimetralZonasRuins, rondaPct:null }, { stored, ctmkData });
    if (!r) return null;
    // vulnerabilidades = as próprias penalidades (o que derruba a nota).
    return { score:r.score, base:r.base, penalidades:r.penalidades, vulnerabilidades:r.penalidades.map(x=>x.label) };
  } catch(e){ return null; }
}

function Dashboard({stored, ctmkData={}, onToggleCtmk, onBack, onDeleteReport, onEditReport, onGestaoFV, dark=true, acaoInicial=null, onAcaoFeita}) {
  const [ctmkConfirm, setCtmkConfirm] = useState(null);
  const [v360, setV360] = useState(null); // null | "loading" | {rows, media, erro}
  const [showAuditoria,setShowAuditoria]=useState(false);
  const [showEntorno,setShowEntorno]=useState(false);
  const [analiseRiscoPacote, setAnaliseRiscoPacote] = useState(null); // "golgi" | "mega" | "klog" | null
  const [gerandoExec, setGerandoExec] = useState(false); // HTML Executivo: leitura das fontes em andamento
  const [v360Grupo, setV360Grupo] = useState("todos"); // todos | golgi | mega | klog — "todos" é uso interno Moked; PDF por cliente nunca mistura
  const V360_GRUPOS = { golgi:{label:"Golgi",ids:["P601","P602","P604","P605","P606","P607"]}, mega:{label:"Mega",ids:["P311A","P311B"]}, klog:{label:"Klog",ids:["P505"]} };
  const carregarVisao360 = async () => {
    setV360("loading");
    try {
      const ids = Object.keys(projetosAtivos());
      // Busca em paralelo os módulos que não estão em memória (KeyAccess, Bolsão, Perimetral, Ronda VSPP)
      const [keySnaps, bolsaoSnaps, periSnaps, rondasIdxSnaps, rondaSnap, ilumSnaps, energiaSnaps] = await Promise.all([
        Promise.all(ids.map(pid=>getDoc(doc(db,"keyaccess_falhas",pid)).catch(()=>null))),
        Promise.all(["P311A","P311B"].map(pid=>getDoc(doc(db,"bolsao",pid)).catch(()=>null))),
        Promise.all(ids.map(pid=>getDoc(doc(db,"perimetral",pid)).catch(()=>null))),
        Promise.all(ids.map(pid=>PERIMETRAL_VIA_RONDAS.includes(pid)?getDoc(doc(db,"rondas",pid)).catch(()=>null):Promise.resolve(null))),
        getDoc(doc(db,"ronda_vspp","P601")).catch(()=>null),
        Promise.all(ids.map(pid=>getDoc(doc(db,"iluminacao",pid)).catch(()=>null))),
        Promise.all(ids.map(pid=>getDoc(doc(db,"energia_ocorrencias",pid)).catch(()=>null))),
      ]);
      const keyAbertasBy = {}; ids.forEach((pid,i)=>{ const regs=keySnaps[i]?.exists()?(keySnaps[i].data().registros||[]):[]; keyAbertasBy[pid]=regs.filter(r=>!r.horaFim).length; });
      const bolsaoBy = {}; ["P311A","P311B"].forEach((pid,i)=>{ const placas=bolsaoSnaps[i]?.exists()?(bolsaoSnaps[i].data().placas||{}):{}; bolsaoBy[pid]=Object.values(placas).filter(p=>p.status==="critico").length; });
      const periBy = {}; ids.forEach((pid,i)=>{ periBy[pid]=zonasRuinsProjeto(pid, periSnaps[i]?.exists()?periSnaps[i].data():null, rondasIdxSnaps[i]?.exists()?rondasIdxSnaps[i].data():null); });
      const ilumBy = {}; ids.forEach((pid,i)=>{
        const quads = ilumSnaps[i]?.exists()?(ilumSnaps[i].data().quadrantes||[]):[];
        const total = quads.reduce((a,q)=>a+(Number(q.total)||0),0);
        const def = quads.reduce((a,q)=>a+(Number(q.deficientes)||0),0);
        ilumBy[pid] = { total, def };
      });
      const energiaBy = {}; ids.forEach((pid,i)=>{
        const eventos = energiaSnaps[i]?.exists()?(energiaSnaps[i].data().eventos||[]):[];
        const corte = Date.now()-7*86400000;
        const doPeriodo = eventos.filter(e=>e.inicioQueda && new Date(e.inicioQueda).getTime()>=corte);
        const aberto = eventos.some(e=>!e.concluido);
        energiaBy[pid] = { quedas7d: doPeriodo.length, aberto, temDados: !!energiaSnaps[i]?.exists() };
      });
      let rondaPct = null;
      if(rondaSnap?.exists()){ const regs=(rondaSnap.data().registros||[]).slice().sort((a,b)=>(b.data||"").localeCompare(a.data||"")); const ult=regs[0]; if(ult){ const slots=ult.slots||[]; const f=slots.filter(h=>ult.marcacoes?.[h]?.status==="feito").length; rondaPct = slots.length?Math.round((f/slots.length)*100):null; } }
      const rows = ids.map(pid=>{
        const p=PROJECTS[pid];
        const last=(stored[pid]?.history??[]).slice(-1)[0];
        const mv360=movimentoSemanal(p,stored[pid]?.history);
        const r = score360Calcular(pid, {
          keyAbertas: keyAbertasBy[pid]||0,
          bolsaoCriticos: bolsaoBy[pid]||0,
          perimetralZonasRuins: periBy[pid]||0,
          rondaPct: pid==="P601"?rondaPct:null,
        }, { stored, ctmkData });
        if (!r) return null;
        return { id:pid, name:p.name, ...r, mov: mv360.ultimo?{data:mv360.ultimo.data,entraram:mv360.ultimo.entraram.length,voltaram:mv360.ultimo.voltaram.length,salto:mv360.salto?{n:mv360.salto.entraram.length,de:mv360.salto.anterior,ate:mv360.salto.data}:null}:null, semChecklist: !last, ilumDeficientes: ilumBy[pid]?.def||0, ilumTotal: ilumBy[pid]?.total||0, energiaQuedas7d: energiaBy[pid]?.quedas7d||0, energiaAberta: energiaBy[pid]?.aberto||false, energiaTemDados: energiaBy[pid]?.temDados===true };
      }).filter(Boolean).sort((a,b)=>b.score-a.score);
      const media = rows.length?Math.round(rows.reduce((a,r)=>a+r.score,0)/rows.length):0;
      setV360({rows, media});
    } catch(e){ setV360({rows:[], media:0, erro:true}); }
  };
  const ctmkInfoFor = (pid) => {
    try {
      const c = ctmkData[pid]; if(!c) return undefined;
      const idade = c.status==="offline" ? ctmkOfflineIdade(c.offlineSince) : null;
      // days permanece número (consumido pelo generatePDF); label é o texto padronizado.
      return { status: c.status, days: idade ? idade.dias : null, offlineLabel: idade ? idade.label : null };
    } catch(e) { return undefined; }
  };
  const [pin,setPin]=useState(""); const [auth,setAuth]=useState(()=>hasGerencial()); const [err,setErr]=useState(false);
  const [selProject,setSelProject]=useState(null); const [viewReport,setViewReport]=useState(null);
  const [mesRel,setMesRel]=useState(null);           // "AAAA-MM" do mês escolhido na lista de relatórios (null = mais recente)
  const [verMaisRel,setVerMaisRel]=useState(false);  // cascata: 4 do mês à vista, "ver mais" abre o resto
  const [pendScreen,setPendScreen]=useState(false);
  const [confirmDel,setConfirmDel]=useState(null); const [selReports,setSelReports]=useState({});
  const GOLGI_IDS=["P601","P602","P604","P605","P606","P607"], MEGA_IDS=["P311A","P311B"];
  const buildGroupComparativeData = (ids, selectedDates) => ids.map(id=>{
    const p=PROJECTS[id]; if(!p) return null;
    const hist=stored[id]?.history??[]; if(!hist.length) return null;
    const filtered = selectedDates ? hist.filter(r=>selectedDates.has(r.meta?.date)) : hist;
    if(!filtered.length) return null;
    const weeks=filtered.map(r=>{const h=computeHealth(p,r.state);return{date:r.meta?.date,pct:h.pct,inop:h.inop};});
    const lastReport=filtered[filtered.length-1];
    const chronicItems = extractChronicItems(p, lastReport.state);
    return {id, name:p.name, weeks, chronicItems};
  }).filter(Boolean);
  const getAvailableDates = (ids) => {
    const set=new Set();
    ids.forEach(id=>(stored[id]?.history??[]).forEach(r=>{if(r.meta?.date) set.add(r.meta.date);}));
    return [...set].sort().reverse(); // mais recente primeiro
  };
  const [groupCompScreen,setGroupCompScreen]=useState(null); const [selWeeks,setSelWeeks]=useState(new Set());
  const [sessionTime,setSessionTime]=useState(Date.now());
  const [fuPainelPid,setFuPainelPid]=useState(null);
  const pendFu=useMemo(()=>hasGerencial()?getAllPendencies(stored).filter(x=>linkLiberado(x.project.id)):[],[stored]);
  const {resumo:fuResumo,recarregar:recarregarFuResumo}=useResumoFollowup({db,pendencias:pendFu,ativo:hasGerencial()});
  const fecharFuPainel=()=>{setFuPainelPid(null);recarregarFuResumo();};
  const modalFu=fuPainelPid&&linkLiberado(fuPainelPid)?<GestaoLinks db={db} project={PROJECTS[fuPainelPid]||{id:fuPainelPid}} pendencias={getAllPendencies(stored).filter(x=>x.project.id===fuPainelPid)} onFechar={fecharFuPainel}/>:null;
  const [viewLinks,setViewLinks]=useState(()=>{try{return JSON.parse(localStorage.getItem("moklog_viewlinks")||"{}");}catch{return{};}});
  const [v360Mes,setV360Mes]=useState(null); // Visão 360: projeto com o "Resumo do mês" aberto (informativo, não altera a nota)
  useEffect(()=>{
    const loadVL = async () => {
      try {
        const { getDoc:gd, doc:dc } = await import("firebase/firestore");
        const snap = await gd(dc(db,"config","viewlinks"));
        if(snap.exists()) {
          const data = snap.data();
          setViewLinks(prev => ({...data,...prev}));
          localStorage.setItem("moklog_viewlinks", JSON.stringify({...data}));
        }
      } catch(e){}
    };
    loadVL();
  },[]);
  useEffect(()=>{
    if(!auth) return;
    const t=setInterval(()=>{if(!hasGerencial()){setAuth(false);setPin("");}},30000);
    return ()=>clearInterval(t);
  },[auth]);
  // Link vindo do Relatório Geral (tecla R): só depois do PIN gerencial, abre direto a Análise de Risco do pacote ou a Visão 360.
  useEffect(()=>{
    if(!auth||!acaoInicial) return;
    const a=acaoInicial; onAcaoFeita&&onAcaoFeita();
    if(a.destino==="analise-risco"&&a.pacote&&ANALISE_RISCO_ELIGIBLE.includes(a.pid)) setAnaliseRiscoPacote(a.pacote);
    else if(a.destino==="visao-360") carregarVisao360();
  },[auth,acaoInicial]);
  const resetSess=()=>{setSessionTime(Date.now());touchSession();};
  const toggleViewLink=async(pid)=>{
    const cur=viewLinks[pid]; const next={...viewLinks};
    if(cur) delete next[pid]; else next[pid]=generateViewToken(pid);
    setViewLinks(next);
    localStorage.setItem("moklog_viewlinks",JSON.stringify(next));
    try { await setDoc(doc(db,"config","viewlinks"), next); } catch(e){ avisarFalhaServidor("Link de Manutenção", e); }
  };
  if(!auth) return(
    <div style={{...S.page,alignItems:"center",justifyContent:"center"}} onClick={resetSess}>
      <div style={{background:_themeDark?"#060c18":"#ffffff",border:`1px solid ${_themeDark?"#1e293b":"#e2e8f0"}`,boxShadow:_themeDark?"none":"0 4px 16px rgba(15,23,42,.08)",borderRadius:16,padding:"32px 28px",maxWidth:340,width:"100%",textAlign:"center",margin:16}}>
        <MoklogLogo size={48}/>
        <h1 style={{position:"absolute",width:1,height:1,overflow:"hidden"}}>Painel Gerencial</h1>
        <div style={{fontSize:17,fontWeight:800,color:_themeDark?"#f1f5f9":"#0f172a",marginTop:10,marginBottom:2}}>MokLog <span style={{color:"#cc2222"}}>CheckTest</span></div>
        <div style={{fontSize:13,color:"#cc2222",fontWeight:700,marginBottom:4}}>Painel Gerencial</div>
        <div style={{fontSize:12,color:"#64748b",marginBottom:20}}>Acesso restrito</div>
        <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={pin}
          onChange={e=>{setPin(e.target.value);setErr(false);}}
          onKeyDown={async e=>{if(e.key==="Enter"){if(await checkPin(pin,{})){setAuth(true);resetSess();}else setErr(true);}}}
          style={{...S.inp,textAlign:"center",fontSize:22,letterSpacing:10,marginBottom:10}}/>
        {err&&<div role="alert" style={{fontSize:12,color:"#ef4444",marginBottom:8}}>PIN incorreto</div>}
        <button onClick={async ()=>{if(await checkPin(pin,{})){setAuth(true);resetSess();}else setErr(true);}} style={{...S.primaryBtn,width:"100%",marginBottom:10,fontSize:14}}>Entrar</button>
        <button onClick={onBack} style={{...S.secBtn,width:"100%",fontSize:14}} aria-label="Voltar">← Voltar</button>
      </div>
    </div>
  );
  if(analiseRiscoPacote) {
    const elegiveis = {};
    Object.keys(PROJECTS).forEach(id=>{ if(ANALISE_RISCO_ELIGIBLE.includes(id)) elegiveis[id]=PROJECTS[id]; });
    return <AnaliseRisco projects={elegiveis} stored={stored} pacote={analiseRiscoPacote} onBack={()=>setAnaliseRiscoPacote(null)} />;
  }
  if(showEntorno) return <Entorno onBack={()=>setShowEntorno(false)} />;
  if(showAuditoria) {
    return <AuditoriaOperacional dark={dark} projectId="P311A"
      carregarScore360={(pid)=>computeScore360Projeto(pid, { stored, ctmkData })}
      onBack={()=>setShowAuditoria(false)} />;
  }

  if(v360) {
    const loadingV = v360==="loading";
    const allRows = loadingV?[]:(v360.rows||[]);
    const grupoSel = v360Grupo!=="todos" ? V360_GRUPOS[v360Grupo] : null;
    const rows = grupoSel ? allRows.filter(r=>grupoSel.ids.includes(r.id)) : allRows;
    const mediaGrupo = rows.length?Math.round(rows.reduce((a,r)=>a+r.score,0)/rows.length):0;
    const tituloGrupo = grupoSel ? grupoSel.label : "Todos (interno Moked)";
    const scoreColor = (s)=> s>=90?"#22c55e":s>=75?"#f59e0b":"#ef4444";
    const medal = (i)=> i===0?"🥇":i===1?"🥈":i===2?"🥉":`${i+1}º`;
    return (
      <div style={S.page}>
        <div style={S.formWrap}>
          <div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:8}}>
            <button onClick={()=>setV360(null)} style={S.backBtn}>← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}><Ico n="alvo"/> Visão 360 — {tituloGrupo}</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>Saúde operacional consolidada — todos os módulos</div>
            </div>
            <button data-testid="exportar-teste-semanal" title="Baixa a lista de itens e o histórico dos testes semanais (JSON e CSV)" onClick={()=>{
                // Exportação para o OLAM: só leitura do que já está carregado; a saúde vem da mesma conta do app.
                const exp=montarExportacaoTesteSemanal({projetos:Object.values(PROJECTS).filter(p=>divisaoDoProjeto(p.id)==="moklog"&&(p.categories||[]).length>0),stored,computeHealth,getWeekLabel,resolveStatus,maxHistorico:MAX_HISTORY});
                const dia=todayStr();
                baixarArquivo(`checktest-teste-semanal-${dia}.json`,JSON.stringify(exp,null,1),"application/json");
                setTimeout(()=>baixarArquivo(`checktest-teste-semanal-percentuais-${dia}.csv`,exportacaoEmCSV(exp),"text/csv;charset=utf-8"),600);
              }} style={{...S.secBtn,fontSize:12,color:"#34d399",borderColor:"#05966944",padding:"8px 12px"}}><Ico n="arquivo"/> Exportar teste semanal</button>
            {!loadingV&&rows.length>0&&<button onClick={()=>gerarPDFVisao360(rows, mediaGrupo, grupoSel?grupoSel.label:null)}
              style={{...S.secBtn,fontSize:12,color:"#60a5fa",borderColor:"#1d4ed844",padding:"8px 12px"}}><Ico n="arquivo"/> PDF Executivo</button>}
            {!loadingV&&rows.length>0&&grupoSel&&<button disabled={gerandoExec} onClick={async()=>{
                // HTML Visão 360 com SIS⁺: mesmas linhas da Visão 360 + resumos de cada relatório, lidos SÓ NO CLIQUE (somente leitura).
                // Fonte que falhar = null ("não aferido" no arquivo); documento inexistente = [] (sem registros).
                if(gerandoExec) return; setGerandoExec(true);
                try {
                  const ler = async (col, pid, campo) => { try { const sn = await getDoc(doc(db, col, pid)); return sn.exists() ? (sn.data()[campo] || []) : []; } catch(e){ return null; } };
                  // Ambulâncias: formato antigo (array no doc) + formato novo (subcoleção registros/), sem duplicar por id
                  const lerAmbulancias = async (pid) => { try {
                    const sn = await getDoc(doc(db, "ambulancias", pid)); const mapa = new Map();
                    for(const r of (sn.exists() ? (sn.data().registros||[]) : [])) mapa.set(r.id, r);
                    try { const sub = await getDocsSeguro(collection(db, "ambulancias", pid, "registros")); sub.docs.forEach(d=>mapa.set(d.id, {...d.data(), id:d.id})); } catch(e){}
                    return [...mapa.values()];
                  } catch(e){ return null; } };
                  const extras = {};
                  await Promise.all(rows.map(async r=>{
                    const p = PROJECTS[r.id]; const hist = stored[r.id]?.history ?? [];
                    const ex = {};
                    if(p && hist.length){
                      const ult = hist[hist.length-1]; const h = computeHealth(p, ult.state);
                      ex.ultimo = { pct:h.pct, total:h.total, ok:h.ok, partial:h.partial, inop:h.inop, data:ult.meta?.date||null };
                      ex.tendencia = hist.slice(-6).map(x=>({ pct: computeHealth(p, x.state).pct, data: x.meta?.date||null }));
                      try { const itens = itensDoEstado(p, ult.state); ex.falhasSistemas = falhasPorSistema(itens); ex.categorias = porCategoria(itens); } catch(e){ ex.falhasSistemas = []; ex.categorias = []; }
                    }
                    const mega = temAmbulancia(r.id); // ambulância vale para todos os projetos MokLog (07/12/2026), não só os Mega
                    const [key, en, rv, cams, man, ilum, amb] = await Promise.all([
                      ler("keyaccess_falhas", r.id, "registros"), ler("energia_ocorrencias", r.id, "eventos"), ler("cco_ronda", r.id, "turnos"),
                      ler("cftv_gravacao", r.id, "cameras"), ler("cco_manutencao", r.id, "registros"), ler("iluminacao", r.id, "quadrantes"),
                      mega ? lerAmbulancias(r.id) : Promise.resolve(undefined),
                    ]);
                    Object.assign(ex, { keyaccess:key, energia:en, rondaTurnos:rv, cameras:cams, manutencao:man, iluminacao:ilum });
                    if(mega) ex.ambulancia = amb;
                    extras[r.id] = ex;
                  }));
                  const html = montarHTMLSis({ rows, grupoLabel: grupoSel.label, agora: new Date(), extras, logoSrc: MOKED_LOGO });
                  baixarHtml(html, `visao360_sis_${grupoSel.label.toLowerCase()}_${new Date().toLocaleDateString("sv-SE")}.html`);
                } catch(e){ alert("Não foi possível gerar o HTML Visão 360. Tente novamente."); }
                finally { setGerandoExec(false); }
              }}
              style={{...S.secBtn,fontSize:12,color:"#e2e8f0",borderColor:"#b21e2766",padding:"8px 12px",opacity:gerandoExec?0.6:1}}>{gerandoExec?"Gerando…":"HTML 360 · SIS⁺"}</button>}
          </div>

          {/* Relatório Geral (04/12/2026): um clique por projeto MokLog, apresentação no padrão do kit Moked + PDF irmão */}
          {!loadingV&&<BotaoRelatorioGeral projetos={Object.values(PROJECTS).filter(p=>divisaoDoProjeto(p.id)==="moklog")} stored={stored} computeHealth={computeHealth} ctmkData={ctmkData}/>}

          {!loadingV&&<div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:8}}>
            {[["todos","Todos"],["golgi","Golgi"],["mega","Mega"],["klog","Klog"]].map(([k,l])=>(
              <button key={k} onClick={()=>setV360Grupo(k)}
                style={{background:v360Grupo===k?"#1d4ed822":"transparent",border:`1px solid ${v360Grupo===k?"#1d4ed866":"#0f172a"}`,color:v360Grupo===k?"#60a5fa":"#94a3b8",borderRadius:8,padding:"9px 4px",fontSize:12,fontWeight:700,cursor:"pointer"}}>
                {l}
              </button>
            ))}
          </div>}
          {!loadingV&&v360Grupo==="todos"&&<div style={{fontSize:11,color:"#f59e0b",background:"#1a1000",border:"1px solid #f59e0b33",borderRadius:8,padding:"8px 12px",marginBottom:8}}>
            <Ico n="alerta"/> Visão "Todos" é de uso interno Moked. Para enviar a um cliente, selecione o grupo dele — o PDF nunca mistura clientes.
          </div>}

          {loadingV&&<div style={{textAlign:"center",padding:"50px 0"}}>
            <div style={{fontSize:28,marginBottom:10}}><Ico n="alvo"/></div>
            <div style={{fontSize:13,color:"#94a3b8"}}>Cruzando dados de todos os módulos...</div>
          </div>}

          {!loadingV&&v360.erro&&<div style={{textAlign:"center",padding:"40px 0",color:"#ef4444",fontSize:13}}>Erro ao carregar. Tente novamente.</div>}

          {!loadingV&&rows.length>0&&<>
            <div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:12,padding:"14px 16px",marginBottom:8,display:"flex",alignItems:"center",gap:14}}>
              <div style={{fontSize:34,fontWeight:900,color:scoreColor(mediaGrupo)}}>{mediaGrupo}<span style={{fontSize:14,color:"#94a3b8"}}>/100</span></div>
              <div style={{flex:1}}>
                <div style={{fontSize:12,fontWeight:800,color:"#f1f5f9"}}>Média — {tituloGrupo}</div>
                <div style={{fontSize:11,color:"#94a3b8"}}>Checklist + CTMK + KeyAccess + Bolsão + Perimetral + Ronda VSPP</div>
              </div>
            </div>

            {rows.map((r,i)=>(
              <div key={r.id} style={{background:"#060c18",border:`1px solid ${r.score<75?"#ef444433":"#0f172a"}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:r.penalidades.length?8:0}}>
                  <span style={{fontSize:16,minWidth:32,textAlign:"center"}}>{medal(i)}</span>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:800,color:"#f1f5f9"}}>{r.id} <span style={{fontWeight:400,color:"#94a3b8",fontSize:11}}>· {r.name}</span></div>
                    <div style={{fontSize:11,color:"#94a3b8"}}>Checklist base: {r.semChecklist?"sem relatório":r.base+"%"}{r.ilumTotal>0&&<span style={{color:r.ilumDeficientes>0?"#ef4444":"#22c55e",fontWeight:700}}> · <Ico n="lampada"/> {r.ilumDeficientes} deficiente{r.ilumDeficientes===1?"":"s"}</span>}{(r.energiaAberta||r.energiaQuedas7d>0)&&<span style={{color:r.energiaAberta?"#ef4444":"#f59e0b",fontWeight:700}}> · <Ico n="raio"/> {r.energiaAberta?"em aberto":`${r.energiaQuedas7d} queda${r.energiaQuedas7d===1?"":"s"} (7d)`}</span>}</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:22,fontWeight:900,color:scoreColor(r.score)}}>{r.score}</div>
                    <div style={{fontSize:11,color:"#94a3b8"}}>/100</div>
                  </div>
                </div>
                {r.penalidades.length>0&&<div style={{borderTop:"1px solid #0a0f1e",paddingTop:8,display:"flex",flexDirection:"column",gap:3}}>
                  {r.penalidades.map((p,j)=>(
                    <div key={j} style={{fontSize:11,color:"#f59e0b",display:"flex",justifyContent:"space-between"}}>
                      <span><Ico n="alerta"/> {p.label}</span><span style={{fontWeight:800,color:"#ef4444"}}>−{p.val}</span>
                    </div>
                  ))}
                </div>}
                {r.penalidades.length===0&&!r.semChecklist&&<div style={{fontSize:11,color:"#22c55e",marginTop:2}}><Ico n="check"/> Sem pendências ativas em nenhum módulo</div>}
                {(()=>{ const mv=movimentoSemanal(PROJECTS[r.id],stored[r.id]?.history); const u=mv.ultimo; if(!u) return null; const dm=(d)=>`${d.slice(8,10)}/${d.slice(5,7)}`;
                  return <div data-testid={`v360-mov-${r.id}`} style={{marginTop:8,fontSize:11.5,color:"#94a3b8",lineHeight:1.5}}>
                    <span style={{color:"#cbd5e1",fontWeight:700}}>Teste de {dm(u.data)} vs. anterior:</span>{" "}
                    <b style={{color:u.entraram.length?"#ef4444":"#64748b"}}>▼ {u.entraram.length} {u.entraram.length===1?"entrou":"entraram"} em falha</b>{" · "}
                    <b style={{color:u.voltaram.length?"#22c55e":"#64748b"}}>▲ {u.voltaram.length} {u.voltaram.length===1?"voltou":"voltaram"} a operar</b>
                    {u.entraram.length>0&&<div>Entraram: {itensPorSistema(u.entraram,{negrito:false,max:8})}</div>}
                    {u.voltaram.length>0&&<div>Voltaram: {itensPorSistema(u.voltaram,{negrito:false,max:8})}</div>}
                    {mv.salto&&<div style={{color:"#f59e0b"}}>Maior salto de falhas no histórico: {mv.salto.entraram.length} itens entre {dm(mv.salto.anterior)} e {dm(mv.salto.data)}.</div>}
                  </div>; })()}
                <button type="button" data-testid={`v360-mes-${r.id}`} aria-expanded={v360Mes===r.id} onClick={()=>setV360Mes(v360Mes===r.id?null:r.id)} style={{marginTop:8,width:"100%",textAlign:"left",background:"none",border:"1px solid #1e293b",borderRadius:8,padding:"7px 10px",fontSize:12,fontWeight:700,color:"#cbd5e1",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span>Resumo do mês <span style={{fontWeight:400,color:"#94a3b8"}}>· faltas, FT, equipamentos e visitas</span></span><span aria-hidden="true" style={{color:"#64748b"}}>{v360Mes===r.id?"▾":"▸"}</span>
                </button>
                {v360Mes===r.id&&<div style={{marginTop:8}}><ResumoMes pid={r.id} dark/></div>}
              </div>
            ))}

            <div style={{fontSize:11,color:"#94a3b8",lineHeight:1.6,padding:"8px 4px"}}>
              O score parte do último checklist semanal e desconta pendências ativas: CTMK off-line, falhas KeyAccess abertas, placas críticas no bolsão, zonas perimetrais com problema e ronda VSPP abaixo da meta. Pesos documentados no PDF.
            </div>
          </>}
        </div>
      </div>
    );
  }

  if(pendScreen) return <PendenciesScreen stored={stored} onBack={()=>setPendScreen(false)}/>;
  if(groupCompScreen){
    const {label,ids}=groupCompScreen;
    const availDates=(()=>{const set=new Set();ids.forEach(id=>(stored[id]?.history??[]).forEach(r=>{if(r.meta?.date)set.add(r.meta.date);}));return [...set].sort().reverse();})();
    const countForDate=(d)=>ids.filter(id=>(stored[id]?.history??[]).some(r=>r.meta?.date===d)).length;
    const toggleWeek=(d)=>setSelWeeks(prev=>{const next=new Set(prev);next.has(d)?next.delete(d):next.add(d);return next;});
    const applyPreset=(preset)=>{
      if(preset==="hoje") setSelWeeks(new Set(availDates.slice(0,1)));
      else if(preset==="mes") setSelWeeks(new Set(availDates.slice(0,4)));
      else if(preset==="tudo") setSelWeeks(new Set(availDates));
    };
    const gerar=()=>{
      if(selWeeks.size===0) return;
      const data=buildGroupComparativeData(ids, selWeeks);
      const n=selWeeks.size;
      const periodLabel = n===1?`Semana de ${fmtDate([...selWeeks][0])}`:n===availDates.length?`Período completo (${n} semanas)`:`${n} semanas selecionadas`;
      generateGroupComparativePDF(label, data, periodLabel);
    };
    return(
      <div style={S.page} onClick={resetSess}>
        <div style={S.formWrap}>
          <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:12}}>
            <button onClick={()=>setGroupCompScreen(null)} style={S.backBtn} aria-label="Voltar">← Painel</button>
            <div style={{flex:1}}><div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}><Ico n="grafico"/> Comparativo {label}</div><div style={{fontSize:11,color:"#94a3b8"}}>Escolha o período a comparar</div></div>
          </div>
          <div style={{display:"flex",gap:8,marginBottom:14}}>
            <button onClick={()=>applyPreset("hoje")} style={{...S.secBtn,flex:1,fontSize:12,padding:"10px 6px"}}><Ico n="calendario"/> Última semana</button>
            <button onClick={()=>applyPreset("mes")} style={{...S.secBtn,flex:1,fontSize:12,padding:"10px 6px"}}><Ico n="calendario"/> Último mês</button>
            <button onClick={()=>applyPreset("tudo")} style={{...S.secBtn,flex:1,fontSize:12,padding:"10px 6px"}}><Ico n="pasta"/> Tudo</button>
          </div>
          <div style={{fontSize:11,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}>Ou selecione manualmente ({selWeeks.size} selecionada{selWeeks.size===1?"":"s"})</div>
          <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:90}}>
            {availDates.length===0&&<div style={{fontSize:12,color:"#94a3b8",textAlign:"center",padding:20}}>Nenhum relatório encontrado para este grupo ainda.</div>}
            {availDates.map(d=>{
              const sel=selWeeks.has(d); const cnt=countForDate(d);
              return(
                <div key={d} onClick={()=>toggleWeek(d)} style={{display:"flex",alignItems:"center",gap:10,background:sel?"#0c1f3d":"#060c18",border:`1.5px solid ${sel?"#3b82f6":"#0f172a"}`,borderRadius:10,padding:"10px 12px",cursor:"pointer"}}>
                  <div style={{width:22,height:22,borderRadius:6,border:`2px solid ${sel?"#3b82f6":"#64748b"}`,background:sel?"#3b82f6":"transparent",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,color:"#fff",flexShrink:0}}>{sel?<><Ico n="check"/></>:""}</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:13,fontWeight:700,color:"#f1f5f9"}}>{getWeekLabel(d)} <span style={{fontSize:11,color:"#94a3b8",fontWeight:400}}>{fmtDate(d)}</span></div>
                  </div>
                  <div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>{cnt}/{ids.length} projetos</div>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{position:"fixed",bottom:0,left:0,right:0,background:"#020510",borderTop:"1px solid #0f172a",padding:14}}>
          <button onClick={gerar} disabled={selWeeks.size===0} style={{...S.primaryBtn,width:"100%",background:selWeeks.size===0?"#1e293b":"linear-gradient(135deg,#1d4ed8,#1e3a8a)",fontSize:14,opacity:selWeeks.size===0?0.6:1,maxWidth:480,margin:"0 auto",display:"block"}}>
            <Ico n="grafico"/> Gerar Comparativo ({selWeeks.size} semana{selWeeks.size===1?"":"s"})
          </button>
        </div>
      </div>
    );
  }
  if(viewReport) return(
    <div style={S.page} onClick={resetSess}>
      <div style={S.formWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:8}}>
          <button onClick={()=>setViewReport(null)} style={S.backBtn} aria-label="Voltar">← Voltar</button>
          <div style={{flex:1}}>
            <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}>{viewReport.project.id} — {getWeekLabel(viewReport.report.meta?.date)}</div>
            <div style={{fontSize:11,color:"#94a3b8"}}>{fmtDate(viewReport.report.meta?.date)} · Lider: {viewReport.report.meta?.leader||"—"}</div>
          </div>
          <HealthRing pct={computeHealth(viewReport.project,viewReport.report.state).pct} size={46}/>
        </div>
        {viewReport.project.categories.map(cat=>{
          const sv=viewReport.report.state[cat.id]; if(!sv) return null;
          let cp=100;
          if(cat.type==="single"){const st=resolveStatus(sv);cp=st==="ok"?100:st==="partial"?50:0;}
          else if(cat.type==="items"){const okN=sv.filter(v=>(v.status??"ok")==="ok").length;const partN=sv.filter(v=>v.status==="partial").length;cp=calcPct(okN+(partN*0.5|0),sv.length);}
          else if(cat.type==="count"){const t=sv.total??cat.total;cp=calcPct(t-(sv.inoperative?.length??0),t);}
          const dotColor=cp===100?"#22c55e":cp>=50?"#f59e0b":"#ef4444";
          return(
            <div key={cat.id} style={{background:"#060c18",border:`1px solid ${dotColor}22`,borderRadius:8,padding:"10px 12px",marginBottom:6}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{width:8,height:8,borderRadius:"50%",background:dotColor,flexShrink:0}}/>
                <span style={{fontSize:12,fontWeight:700,color:"#cbd5e1",flex:1}}>{cat.label}</span>
                {cat.type!=="maintenance"&&cat.type!=="notes"&&<span style={{fontSize:11,fontWeight:800,color:dotColor}}>{cp}%</span>}
              </div>
              {cp<100&&cat.type==="items"&&sv.filter(v=>(v.status??"ok")!=="ok").map((v,idx)=>{
                const i=sv.indexOf(v); const st=v.status??"ok";
                return <div key={idx} style={{fontSize:11,color:st==="partial"?"#f59e0b":"#ef4444",marginLeft:16,marginTop:2}}>
                  ↳ {cat.itemLabels[i]}: {st==="partial"?"PARCIAL":"INOP"}{v.since?` desde ${fmtDate(v.since)}`:""}{v.note?` — ${v.note}`:""}
                </div>;
              })}
              {cp<100&&cat.type==="count"&&(sv.inoperative??[]).map((it,i)=>(
                <div key={i} style={{fontSize:11,color:"#ef4444",marginLeft:16,marginTop:2}}>↳ {it.id||"?"}{it.since?` desde ${fmtDate(it.since)}`:""}{it.note?` — ${it.note}`:""}</div>
              ))}
              {cat.id==="cftv"&&(()=>{const g=gravacaoDoTeste({categories:[cat]},viewReport.report.state);return g?<div style={{fontSize:11,color:g.cor,marginLeft:16,marginTop:4,fontWeight:700}}>⏺ {textoGravacao(g)}</div>:null;})()}
              {cat.type==="notes"&&(sv.items??[]).map((it,i)=>(
                <div key={i} style={{fontSize:11,color:"#f59e0b",marginLeft:16,marginTop:2}}>▸ {it.label}{it.note?` — ${it.note}`:""}</div>
              ))}
            </div>
          );
        })}
        <div style={{display:"flex",gap:8,marginTop:8,flexWrap:"wrap"}}>
          <button onClick={async ()=>{
              const proj = viewReport.project||viewReport;
              const [inquilinosInfo, energiaInfo, followupsInfo] = await Promise.all([loadInquilinosParaPDF(proj.id), loadEnergiaResumoParaPDF(proj.id), loadFollowups(db,proj.id).catch(()=>({}))]);
              await generatePDF(
                proj,
                viewReport.report?.state||viewReport.state,
                viewReport.report?.meta||viewReport.meta,
                [],
                ctmkInfoFor(proj.id),
                inquilinosInfo,
                energiaInfo,
                followupsInfo,
                stored[proj.id]?.history
              );
            }}
            style={{...S.primaryBtn,flex:1,background:"linear-gradient(135deg,#7c3aed,#6d28d9)",fontSize:13}}><Ico n="arquivo"/> PDF</button>
          {onEditReport&&<button onClick={()=>onEditReport(viewReport.project,viewReport.report,viewReport.idx)}
            style={{...S.primaryBtn,flex:1,background:"linear-gradient(135deg,#0369a1,#0c4a6e)",fontSize:13}}><Ico n="editar"/> Editar</button>}
          <button onClick={()=>{setConfirmDel({projectId:viewReport.project.id,idx:viewReport.idx,date:viewReport.report.meta?.date});setViewReport(null);}}
            style={{...S.secBtn,flex:1,color:"#ef4444",borderColor:"#ef444433",fontSize:13}} aria-label="Excluir relatório"><Ico n="lixeira"/> Excluir</button>
        </div>
      </div>
    </div>
  );
  if(selProject){
    const p=selProject; const hist=stored[p.id]?.history??[]; const sel=selReports[p.id]??[];
    // Organização por mês (ajuste 20/10): os testes são semanais → chips de mês; mês escolhido mostra até 4 (mais recente primeiro) e "ver mais".
    const MESES_PT=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
    const mesDe=(r)=>String(r.meta?.date||"").slice(0,7);
    const mesesDisp=[...new Set(hist.map(mesDe).filter(m=>/^\d{4}-\d{2}$/.test(m)))].sort().reverse();
    const mesAtivo=mesRel&&mesesDisp.includes(mesRel)?mesRel:(mesesDisp[0]||null);
    const rotuloMes=(m)=>m?`${MESES_PT[+m.slice(5,7)-1]}/${m.slice(2,4)}`:"";
    const listaMes=hist.map((r,i)=>({r,realIdx:i})).filter(x=>!mesAtivo||mesDe(x.r)===mesAtivo).reverse();
    const listaVisivel=verMaisRel?listaMes:listaMes.slice(0,4);
    const toggleSel=(idx)=>{const cur=selReports[p.id]??[];const next=cur.includes(idx)?cur.filter(i=>i!==idx):(cur.length<6?[...cur,idx]:cur);setSelReports(prev=>({...prev,[p.id]:next}));};
    const viewToken=viewLinks[p.id];
    const viewUrl=viewToken?`${window.location.origin}${window.location.pathname}?view=${p.id}_${viewToken}`:"";
    return(
      <div style={S.page} onClick={resetSess}>
        <div style={S.formWrap}>
          <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:8}}>
            <button onClick={()=>{setSelProject(null);setSelReports({});}} style={S.backBtn} aria-label="Voltar ao Painel">← Painel</button>
            <MoklogLogo size={32}/>
            <div style={{flex:1}}>
              <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}>{p.id} – {p.name}</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>{hist.length}/{MAX_HISTORY} relatorios</div>
            </div>
          </div>
          <div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:10,padding:"10px 14px",marginBottom:8}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
              <div>
                <div style={{fontSize:12,fontWeight:700,color:"#f1f5f9"}}><Ico n="elo"/> Link Manutencao</div>
                <div style={{fontSize:11,color:"#94a3b8"}}>{viewToken?"Ativo":"Inativo"}</div>
              </div>
              <button onClick={()=>toggleViewLink(p.id)} style={{...S.sm,...(viewToken?S.smBad:S.smOk),fontSize:11,padding:"5px 10px"}}>
                {viewToken?"Desativar":"Ativar"}
              </button>
            </div>
            {viewToken&&<div style={{marginTop:8}}>
              <div style={{fontSize:11,color:"#94a3b8",wordBreak:"break-all",background:"#020510",padding:"5px 8px",borderRadius:5,marginBottom:5}}>{viewUrl}</div>
              <button onClick={()=>navigator.clipboard.writeText(viewUrl)} style={{...S.sm,fontSize:11,width:"100%"}}><Ico n="prancheta"/> Copiar Link</button>
            </div>}
          </div>
          {linkLiberado(p.id)&&hasGerencial()&&<div style={{background:"#060c18",border:"1px solid #1d4ed8",borderRadius:10,padding:"10px 14px",marginBottom:8,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
            <div><div style={{fontSize:12,fontWeight:700,color:"#f1f5f9"}}><Ico n="elo"/> Follow-up externo</div><div style={{fontSize:11,color:"#94a3b8"}}>Link para manutenção e administração preencherem as tratativas</div></div>
            <button onClick={()=>setFuPainelPid(p.id)} style={{...S.sm,fontSize:11,padding:"6px 12px",background:"#1d4ed8",border:"1px solid #1d4ed8",color:"white"}}>Abrir</button>
          </div>}
          {modalFu}
          {sel.length>=2&&<>
            <button onClick={async()=>{const fu=await loadFollowups(db,p.id).catch(()=>({}));generateConsolidatedPDF(p,sel.map(i=>hist[i]).sort((a,b)=>(a.meta?.date||"").localeCompare(b.meta?.date||"")),{followups:fu,historico:hist});}}
            style={{...S.primaryBtn,width:"100%",background:"linear-gradient(135deg,#7c3aed,#6d28d9)",marginBottom:6,fontSize:14}}>
            <Ico n="grafico"/> {(()=>{const nm=new Set(sel.map(i=>mesDe(hist[i]))).size;return nm>1?`Gerar consolidado único (${sel.length} testes · ${nm} meses)`:`Gerar Consolidado (${sel.length} semanas)`;})()}</button>
            <button onClick={async()=>{const fu=await loadFollowups(db,p.id).catch(()=>({}));generateConsolidatedPDF(p,sel.map(i=>hist[i]).sort((a,b)=>(a.meta?.date||"").localeCompare(b.meta?.date||"")),{followups:fu,historico:hist,interno:true});}}
            style={{...S.sm,width:"100%",marginBottom:8,fontSize:12}}>
            <Ico n="busca"/> Versão interna (com conferência de divergências)</button></>}
          {/* Atalhos do consolidado (06/12/2026): escolhe os últimos testes de uma vez, mesmo de meses diferentes (a lista abaixo mostra um mês por vez). */}
          {hist.length>=2&&<div data-testid="consolidado-atalhos" style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginBottom:8}}>
            <span style={{fontSize:11,color:"#94a3b8"}}>Consolidado dos últimos:</span>
            {[2,3,4,6].filter(q=>q<=hist.length).map(q=>{const alvo=hist.map((_,i)=>i).slice(-q);const ativo=sel.length===q&&alvo.every(i=>sel.includes(i));
              return <button key={q} aria-pressed={ativo} onClick={()=>setSelReports(prev=>({...prev,[p.id]:ativo?[]:alvo}))} style={{background:ativo?"#6d28d9":"#060c18",border:`1px solid ${ativo?"#6d28d9":"#1e293b"}`,color:ativo?"#fff":"#cbd5e1",borderRadius:8,padding:"5px 12px",fontSize:12,fontWeight:700,cursor:"pointer"}}>{q} testes</button>;})}
            {sel.length>0&&<button onClick={()=>setSelReports(prev=>({...prev,[p.id]:[]}))} style={{background:"none",border:"none",color:"#94a3b8",fontSize:11,textDecoration:"underline",cursor:"pointer"}}>limpar</button>}
          </div>}
          {/* Consolidado único por mês (10/12/2026): marca meses inteiros (ou todos) e gera um consolidado só, no padrão do teste semanal. */}
          {mesesDisp.length>=1&&hist.length>=2&&<div data-testid="consolidado-meses" style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginBottom:8}}>
            <span style={{fontSize:11,color:"#94a3b8"}}>Consolidado único por mês:</span>
            {(()=>{const todos=hist.map((_,i)=>i);const ativo=sel.length===todos.length&&todos.length>0;return <button aria-pressed={ativo} data-testid="cons-todos" onClick={()=>setSelReports(prev=>({...prev,[p.id]:ativo?[]:todos}))} style={{background:ativo?"#6d28d9":"#060c18",border:`1px solid ${ativo?"#6d28d9":"#7c3aed"}`,color:ativo?"#fff":"#c4b5fd",borderRadius:8,padding:"5px 12px",fontSize:12,fontWeight:800,cursor:"pointer"}}>Todos os meses ({hist.length})</button>;})()}
            {[...mesesDisp].reverse().map(m=>{const idx=hist.map((r,i)=>mesDe(r)===m?i:-1).filter(i=>i>=0);const ativo=idx.length>0&&idx.every(i=>sel.includes(i));
              return <button key={m} aria-pressed={ativo} data-testid={`cons-mes-${m}`} onClick={()=>setSelReports(prev=>{const cur=prev[p.id]??[];return {...prev,[p.id]:ativo?cur.filter(i=>!idx.includes(i)):[...new Set([...cur,...idx])]};})} style={{background:ativo?"#6d28d9":"#060c18",border:`1px solid ${ativo?"#6d28d9":"#1e293b"}`,color:ativo?"#fff":"#cbd5e1",borderRadius:8,padding:"5px 10px",fontSize:12,fontWeight:700,cursor:"pointer"}}>{rotuloMes(m)} <span style={{opacity:.7,fontWeight:500}}>({idx.length})</span></button>;})}
          </div>}
          {sel.length===0&&hist.length>0&&<div style={{background:"#0f172a",borderRadius:8,padding:"8px",textAlign:"center",fontSize:12,color:"#94a3b8",marginBottom:8}}><Ico n="quadradoCheck"/> Toque num atalho ou nos meses acima, ou selecione de 2 a 6 relatórios na lista</div>}
          {sel.length===1&&<div style={{fontSize:11,color:"#94a3b8",textAlign:"center",marginBottom:8}}>1 relatório selecionado — escolha mais um para gerar o consolidado.</div>}
          {mesesDisp.length>0&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
            {mesesDisp.map(m=>{const n=hist.filter(r=>mesDe(r)===m).length;return <button key={m} aria-pressed={m===mesAtivo} onClick={()=>{setMesRel(m);setVerMaisRel(false);}} style={{background:m===mesAtivo?"#1d4ed8":"#060c18",border:`1px solid ${m===mesAtivo?"#1d4ed8":"#0f172a"}`,color:m===mesAtivo?"#fff":"#94a3b8",borderRadius:9,padding:"6px 10px",fontSize:11.5,fontWeight:700,cursor:"pointer"}}>{rotuloMes(m)} <span style={{opacity:.7,fontWeight:500}}>({n})</span></button>;})}
          </div>}
          {mesAtivo&&<div style={{fontSize:11,color:"#64748b",marginBottom:6}}>{rotuloMes(mesAtivo)} · {listaMes.length} relatório(s) · mais recente primeiro</div>}
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {listaVisivel.map(({r,realIdx})=>{
              const h=computeHealth(p,r.state);
              const color=h.pct>=90?"#22c55e":h.pct>=70?"#f59e0b":"#ef4444";
              const isSelected=sel.includes(realIdx);
              return(
                <div key={realIdx} style={{background:"#060c18",border:`2px solid ${isSelected?color:"#0f172a"}`,borderRadius:12,padding:"12px 14px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <button onClick={()=>toggleSel(realIdx)}
                      style={{width:30,height:30,borderRadius:6,border:`2px solid ${isSelected?color:"#94a3b8"}`,background:isSelected?color+"22":"transparent",flexShrink:0,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,color:isSelected?color:"#94a3b8"}}>
                      {isSelected?<><Ico n="check"/></>:""}
                    </button>
                    <HealthRing pct={h.pct} size={44}/>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:13,fontWeight:800,color:"#f1f5f9"}}>{getWeekLabel(r.meta?.date)} <span style={{fontSize:11,color:"#94a3b8",fontWeight:400}}>{fmtDate(r.meta?.date)}</span></div>
                      <div style={{fontSize:11,color:"#64748b"}}>Lider: {r.meta?.leader||"—"} · CCO: {r.meta?.cco||"—"}{r.meta?.tempoPreenchimentoSeg?` · ⏱️ ${Math.floor(r.meta.tempoPreenchimentoSeg/60)}min`:""}</div>
                      {r.meta?.signature&&<div style={{fontSize:11,color:"#94a3b8"}}><Ico n="editar"/> {r.meta.signature}</div>}
                      <div style={{fontSize:11,color:h.inop>0?"#ef4444":"#22c55e",fontWeight:600}}>{h.inop>0?`${h.inop} inop`:<><Ico n="check"/>{" OK"}</>}</div>
                    </div>
                  </div>
                  <div style={{marginTop:8,height:3,background:"#0f172a",borderRadius:2,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${h.pct}%`,background:color,borderRadius:2}}/>
                  </div>
                  <div style={{display:"flex",gap:6,marginTop:10}}>
                    <button onClick={()=>setViewReport({project:p,report:r,idx:realIdx})} style={{...S.secBtn,flex:1,padding:"9px",fontSize:12}}><Ico n="olho"/> Ver</button>
                    <button onClick={async ()=>{ const [inquilinosInfo, energiaInfo, followupsInfo] = await Promise.all([loadInquilinosParaPDF(p.id), loadEnergiaResumoParaPDF(p.id), loadFollowups(db,p.id).catch(()=>({}))]); await generatePDF(p,r.state,r.meta,[],ctmkInfoFor(p.id),inquilinosInfo,energiaInfo,followupsInfo,stored[p.id]?.history); }} style={{...S.primaryBtn,flex:1,padding:"9px",fontSize:12,background:"linear-gradient(135deg,#7c3aed,#6d28d9)"}}><Ico n="arquivo"/> PDF</button>
                    <button onClick={()=>setConfirmDel({projectId:p.id,idx:realIdx,date:r.meta?.date})} style={{...S.secBtn,padding:"9px 12px",fontSize:12,color:"#ef4444",borderColor:"#ef444433"}} aria-label="Excluir relatório"><Ico n="lixeira"/></button>
                  </div>
                </div>
              );
            })}
          </div>
          {listaMes.length>4&&<button onClick={()=>setVerMaisRel(v=>!v)} style={{...S.secBtn,width:"100%",fontSize:13,padding:"10px",marginTop:10}}>{verMaisRel?"▴ Mostrar só os 4 últimos":`▾ Ver mais ${listaMes.length-4} relatório(s) de ${rotuloMes(mesAtivo)}`}</button>}
        </div>
        {confirmDel&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:999,padding:16}}>
            <div style={{background:"#060c18",border:"1px solid #ef4444",borderRadius:14,padding:"24px 20px",maxWidth:320,width:"100%",textAlign:"center"}}>
              <div style={{fontSize:15,fontWeight:700,color:"#f1f5f9",marginBottom:6}}>Excluir relatorio?</div>
              <div style={{fontSize:12,color:"#94a3b8",marginBottom:20}}>{confirmDel.projectId} — {fmtDate(confirmDel.date)}</div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>{onDeleteReport(confirmDel.projectId,confirmDel.idx);setConfirmDel(null);setSelProject(null);}}
                  style={{...S.primaryBtn,flex:1,background:"linear-gradient(135deg,#b91c1c,#991b1b)",fontSize:14}}>Excluir</button>
                <button onClick={()=>setConfirmDel(null)} style={{...S.secBtn,flex:1,fontSize:14}}>Cancelar</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
  const allProjects=Object.values(projetosAtivos());
  const valid=allProjects.map(p=>{const hist=stored[p.id]?.history??[];if(!hist.length)return null;const last=hist[hist.length-1];const h=computeHealth(p,last.state);return{...p,pct:h.pct,date:last.meta?.date,inopN:h.inop,hist};}).filter(Boolean);
  const avgPct=valid.length?Math.round(valid.reduce((a,b)=>a+b.pct,0)/valid.length):null;
  const totalInopAll=valid.reduce((a,b)=>a+b.inopN,0);
  const criticalAlerts=[];
  allProjects.forEach(p=>{const hist=stored[p.id]?.history??[];if(!hist.length)return;for(const cat of p.categories){if(cat.type==="items"){const lastState=hist[hist.length-1].state[cat.id];if(!lastState)continue;lastState.forEach((v,i)=>{const st=resolveStatus(v);if(st!=="ok"){const wks=getConsecutiveInopWeeks(p,hist,cat.id,i);if(wks>=2)criticalAlerts.push({project:p.id,label:`${cat.label} — ${cat.itemLabels[i]}`,weeks:wks});}});}}});
  criticalAlerts.sort((a,b)=>b.weeks-a.weeks);
  return(
    <div style={S.page} onClick={resetSess}>
      <div style={S.formWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:8}}>
          <button onClick={onBack} style={S.backBtn} aria-label="Voltar ao Início">← Inicio</button>
          <MoklogLogo size={34}/>
          <div style={{flex:1}}><div style={{fontSize:14,fontWeight:900,color:"#f1f5f9"}}>MokLog <span style={{color:"#cc2222"}}>CheckTest</span></div><div style={{fontSize:11,color:"#94a3b8"}}>Painel Gerencial</div></div>
          {avgPct!==null&&<HealthRing pct={avgPct} size={52}/>}
        </div>
        {avgPct!==null&&<div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:12,padding:"14px 16px",marginBottom:8}}>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
            <div style={{textAlign:"center"}}><div style={{fontSize:26,fontWeight:900,color:avgPct>=90?"#22c55e":"#ef4444"}}>{avgPct}%</div><div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>SAÚDE GERAL</div></div>
            <div style={{textAlign:"center"}}><div style={{fontSize:26,fontWeight:900,color:totalInopAll>0?"#ef4444":"#22c55e"}}>{totalInopAll}</div><div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>INOP TOTAL</div></div>
            <div style={{textAlign:"center"}}><div style={{fontSize:26,fontWeight:900,color:criticalAlerts.length>0?"#ef4444":"#22c55e"}}>{criticalAlerts.length}</div><div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>ALERTAS</div></div>
          </div>
        </div>}

        {(getAvailableDates(GOLGI_IDS).length>0||getAvailableDates(MEGA_IDS).length>0)&&<div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:8}}>
          <div style={{fontSize:11,color:"#94a3b8",fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}><Ico n="prancheta"/> Análise de Risco por Grupo</div>
          <BtnVidro cor={[16,185,129]} arq="analise-risco" fb="prancheta" label="Análise de Risco Golgi" sub="Pacote do grupo" onClick={()=>setAnaliseRiscoPacote("golgi")}/>
          <BtnVidro cor={[16,185,129]} arq="analise-risco" fb="prancheta" label="Análise de Risco Mega" sub="Pacote do grupo" onClick={()=>setAnaliseRiscoPacote("mega")}/>
          <BtnVidro cor={[16,185,129]} arq="analise-risco" fb="prancheta" label="Análise de Risco Klog" sub="Pacote do grupo" onClick={()=>setAnaliseRiscoPacote("klog")}/>
          <BtnVidro cor={[56,189,248]} arq="gestao-fv" fb="moeda" label="Gestão FV" sub="Financeiro e faturamento" onClick={onGestaoFV} style={{marginTop:8}}/>
        </div>}
        {/* Recursos gerenciais renderizados a partir do registro único
            (gerenciaisConfig.js). Evita que um recurso — como a Visão 360 —
            fique órfão por remoção acidental do botão. */}
        <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:8}}>
          {recursosHabilitados().map(r=>{
            const acao = r.id==="visao-360" ? carregarVisao360 : r.id==="auditoria-operacional" ? (()=>setShowAuditoria(true)) : r.id==="entorno" ? (()=>setShowEntorno(true)) : null;
            if(!acao) return null; // sem ação → não renderiza (o teste acusa órfão)
            return (
              <BtnVidro key={r.id} cor={r.id==="visao-360"?[56,189,248]:r.id==="entorno"?[239,68,68]:[139,92,246]} arq={r.id==="visao-360"?"visao-360":r.id==="entorno"?"entorno":"auditoria"} fb={r.id==="entorno"?"globo":EMOJI_PARA_ICONE[String(r.icone).replace(/\uFE0F/g,"")]||"prancheta"} label={r.label} sub={r.id==="visao-360"?"Panorama de todos os projetos":r.id==="entorno"?"Notícias de segurança e mercado no entorno":"Auditoria operacional"} onClick={acao}/>
            );
          })}
        </div>
        {(()=>{const allPend=getAllPendencies(stored);return allPend.length>0?(<div style={{background:"radial-gradient(120% 160% at 0% 0%, rgba(239,68,68,.2), rgba(239,68,68,.03) 60%), #0a1322",border:"1px solid rgba(239,68,68,.4)",boxShadow:"inset 0 1px 0 rgba(255,255,255,.06)",borderRadius:14,padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer",marginBottom:8}} onClick={()=>setPendScreen(true)}><div style={{fontSize:12,fontWeight:700,color:"#ef4444"}}><Ico n="pontoVermelho"/> {allPend.filter(p=>p.status==="inop").length} Inop · <Ico n="alerta"/> {allPend.filter(p=>p.status==="partial").length} Parcial</div><span style={{color:"#ef4444",fontSize:14,fontWeight:700}}>Ver →</span></div>):null;})()}
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {allProjects.map(p=>{const hist=stored[p.id]?.history??[];const last=hist.length?hist[hist.length-1]:null;const h=last?computeHealth(p,last.state):null;const color=h?h.pct>=90?"#22c55e":h.pct>=70?"#f59e0b":"#ef4444":"#334155";return(<div key={p.id} onClick={()=>setSelProject(p)} style={{background:"#060c18",border:`1px solid ${h?color+"44":"#0f172a"}`,borderRadius:12,padding:"14px 16px",cursor:"pointer"}}><div style={{display:"flex",alignItems:"center",gap:12}}>{h?<HealthRing pct={h.pct} size={50}/>:<div style={{width:50,height:50,borderRadius:"50%",border:"2px solid #1e293b",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"#94a3b8"}}>—</div>}<div style={{flex:1}}><div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}>{p.id} – {p.name}</div>{h?<div style={{fontSize:11,color:"#64748b",marginTop:2}}>Ultimo: {fmtDate(last.meta?.date)} · {h.inop} inop</div>:<div style={{fontSize:11,color:"#94a3b8"}}>Sem registros</div>}</div><CtmkBadge info={ctmkData[p.id]} onToggle={()=>setCtmkConfirm({pid:p.id, status: ctmkData[p.id]?.status||"online", allowDateEdit:true, offlineSince:ctmkData[p.id]?.offlineSince||null})} size="small"/></div>{h&&<div style={{marginTop:8,height:4,background:"#0f172a",borderRadius:2,overflow:"hidden"}}><div style={{height:"100%",width:`${h.pct}%`,background:color,borderRadius:2}}/></div>}{hasGerencial()&&linkLiberado(p.id)&&<FuChip r={fuResumo[p.id]} onClick={(e)=>{e.stopPropagation();setFuPainelPid(p.id);}}/>}</div>);})}
        </div>
      </div>
      {modalFu}
      {confirmDel&&(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:999,padding:16}}><div style={{background:"#060c18",border:"1px solid #ef4444",borderRadius:14,padding:"24px 20px",maxWidth:320,width:"100%",textAlign:"center"}}><div style={{fontSize:15,fontWeight:700,color:"#f1f5f9",marginBottom:6}}>Excluir relatorio?</div><div style={{fontSize:12,color:"#94a3b8",marginBottom:20}}>{confirmDel.projectId} — {fmtDate(confirmDel.date)}</div><div style={{display:"flex",gap:8}}><button onClick={()=>{onDeleteReport(confirmDel.projectId,confirmDel.idx);setConfirmDel(null);}} style={{...S.primaryBtn,flex:1,background:"linear-gradient(135deg,#b91c1c,#991b1b)",fontSize:14}}>Excluir</button><button onClick={()=>setConfirmDel(null)} style={{...S.secBtn,flex:1,fontSize:14}}>Cancelar</button></div></div></div>)}
      {ctmkConfirm&&<CtmkConfirmModal confirm={ctmkConfirm} project={{id:ctmkConfirm.pid}} onCancel={()=>setCtmkConfirm(null)} onConfirm={(date)=>{onToggleCtmk(ctmkConfirm.pid,date);setCtmkConfirm(null);}}/>}
    </div>
  );
}

function PendenciesScreen({stored, onBack}) {
  const [filter, setFilter] = useState("all");
  const [openProj, setOpenProj] = useState({});
  const [followups, setFollowups] = useState({});
  const [fuOpen, setFuOpen] = useState(null);
  const [fuForm, setFuForm] = useState({status:"aguardando", texto:"", link:""});
  const [fuSaving, setFuSaving] = useState(false);
  const [fuEdit, setFuEdit] = useState(null); // {id, texto, status} — edição inline de uma tratativa
  const podeGerenciar = hasGerencial();
  const toggleProj = (pid) => setOpenProj(o=>({...o,[pid]:!o[pid]}));

  useEffect(()=>{
    let vivo = true;
    const pids = [...new Set(getAllPendencies(stored).map(p=>p.project.id))];
    Promise.all(pids.map(pid=>loadFollowups(db,pid).then(m=>[pid,m]).catch(()=>[pid,{}])))
      .then(pares=>{
        if(!vivo) return;
        const obj = {};
        pares.forEach(([pid,m])=>{ obj[pid]=m; });
        setFollowups(obj);
      });
    return ()=>{ vivo=false; };
  },[stored]);

  const getFuKey = (p) => canonicalFollowupKey(p.project.id, p.cat, p.item||"—");
  const getFu = (p) => followups[p.project.id]?.[getFuKey(p)] || null;
  const abrirFollowup = (p) => {
    const panelKey = `${p.project.id}:${getFuKey(p)}`;
    if(fuOpen===panelKey){ setFuOpen(null); return; }
    const atual = getFu(p);
    setFuForm({status:atual?.statusAtual||"aguardando",texto:"",link:""});
    setFuOpen(panelKey);
  };
  const salvarFollowup = async (p) => {
    if(!podeGerenciar || fuSaving) return;
    if(!fuForm.texto.trim() && !fuForm.link.trim()){
      alert("Informe a tratativa ou um link antes de salvar.");
      return;
    }
    setFuSaving(true);
    try{
      const key=getFuKey(p);
      const atualizado=await addFollowup(db,p.project.id,key,{
        status:fuForm.status,
        texto:fuForm.texto.trim(),
        link:fuForm.link.trim(),
        responsavel:"Gerencial"
      });
      setFollowups(prev=>({...prev,[p.project.id]:atualizado}));
      setFuForm(prev=>({...prev,texto:"",link:""}));
    }catch(e){
      console.error("Falha ao salvar follow-up:",e);
      alert(`Não foi possível salvar o follow-up. ${e?.message||e}`);
    }finally{
      setFuSaving(false);
    }
  };
  const recarregarFu = async (pid) => { const m = await loadFollowups(db, pid).catch(()=>null); if(m) setFollowups(prev=>({...prev,[pid]:m})); };
  const rodarFu = async (pid, fn) => {
    setFuSaving(true);
    try{ const novo = await fn(); if(novo && typeof novo==="object") setFollowups(prev=>({...prev,[pid]:novo})); else await recarregarFu(pid); }
    catch(e){ alert(`Não foi possível concluir a ação. ${e?.message||e}`); }
    finally{ setFuSaving(false); }
  };
  const all = getAllPendencies(stored);
  const filtered = filter === "all" ? all : filter === "critical" ? all.filter(p => p.status === "inop") : all.filter(p => p.status === "partial");
  const critCount = all.filter(p => p.status === "inop").length;
  const partCount = all.filter(p => p.status === "partial").length;
  return(
    <div style={S.page}>
      <div style={S.formWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:8}}>
          <button onClick={onBack} style={S.backBtn} aria-label="Voltar">← Voltar</button>
          <div style={{flex:1}}>
            <h1 style={{position:"absolute",width:1,height:1,overflow:"hidden"}}>Pendências Globais</h1>
            <div style={{fontSize:15,fontWeight:800,color:"#f1f5f9"}}>Pendências Globais</div><div style={{fontSize:11,color:"#94a3b8"}}>Todos os projetos · {all.length} itens</div></div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:10}}>
          <div style={{background:"#060c18",border:"1px solid #ef444433",borderRadius:10,padding:"10px",textAlign:"center"}}><div style={{fontSize:22,fontWeight:900,color:"#ef4444"}}>{critCount}</div><div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>INOP</div></div>
          <div style={{background:"#060c18",border:"1px solid #f59e0b33",borderRadius:10,padding:"10px",textAlign:"center"}}><div style={{fontSize:22,fontWeight:900,color:"#f59e0b"}}>{partCount}</div><div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>PARCIAL</div></div>
          <div style={{background:"#060c18",border:"1px solid #1e293b",borderRadius:10,padding:"10px",textAlign:"center"}}><div style={{fontSize:22,fontWeight:900,color:"#94a3b8"}}>{all.length}</div><div style={{fontSize:11,color:"#94a3b8",fontWeight:700}}>TOTAL</div></div>
        </div>
        <div style={{display:"flex",gap:6,marginBottom:10}}>
          {[["all","Todos",all.length],["critical","Inop",critCount],["partial","Parcial",partCount]].map(([key,label,count])=>(
            <button key={key} onClick={()=>setFilter(key)} style={{...S.sm,flex:1,padding:"7px",fontSize:11,...(filter===key?{background:"#1d4ed8",border:"1px solid #1d4ed8",color:"white"}:{})}}>{label} ({count})</button>
          ))}
        </div>
        {filtered.length===0&&<div style={{textAlign:"center",padding:"30px 0",color:"#22c55e",fontSize:14}}><div style={{fontSize:28,marginBottom:8}}><Ico n="checkCirculo"/></div>Nenhuma pendência encontrada!</div>}
        {(()=>{
          // Agrupa por projeto preservando a ordem (mais antiga primeiro, pois filtered já vem ordenado por dias desc)
          const grupos=[]; const gIdx={};
          filtered.forEach(p=>{
            const pid=p.project.id;
            if(gIdx[pid]===undefined){ gIdx[pid]=grupos.length; grupos.push({project:p.project,itens:[]}); }
            grupos[gIdx[pid]].itens.push(p);
          });
          const todosAbertos = grupos.length>0 && grupos.every(g=>openProj[g.project.id]);
          return (<>
          {grupos.length>1&&(
            <button onClick={()=>{
                const novo={}; if(!todosAbertos) grupos.forEach(g=>{novo[g.project.id]=true;});
                setOpenProj(novo);
              }}
              style={{...S.sm,width:"100%",padding:"7px",fontSize:11,marginBottom:8}}>
              {todosAbertos?"▲ Recolher todos":"▼ Expandir todos"}
            </button>
          )}
          <style>{`@keyframes mkFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}@keyframes mkBadgePulse{0%,100%{opacity:1}50%{opacity:.55}}`}</style>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {grupos.map((g,gi)=>{
              const pid=g.project.id;
              const aberto=!!openProj[pid];
              const nInop=g.itens.filter(p=>p.status==="inop").length;
              const nParc=g.itens.length-nInop;
              const maisAntiga=g.itens.reduce((m,p)=>(p.days||0)>m?(p.days||0):m,0);
              const corBorda=nInop>0?"#ef4444":"#f59e0b";
              return (
                <div key={pid} style={{background:"#060c18",border:`1px solid ${corBorda}33`,borderRadius:12,overflow:"hidden",animation:"mkFadeIn .3s ease both",animationDelay:`${Math.min(gi*45,400)}ms`}}>
                  <div onClick={()=>toggleProj(pid)} role="button"
                    style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",cursor:"pointer",
                      background:aberto?`linear-gradient(135deg, ${corBorda}14, transparent)`:"transparent"}}>
                    <span style={{fontSize:12,color:"#94a3b8",flexShrink:0,transform:aberto?"rotate(90deg)":"none",transition:"transform .15s ease"}}>▶</span>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:13,fontWeight:800,color:"#f1f5f9"}}>{pid} <span style={{fontWeight:600,color:"#64748b",fontSize:11}}>— {g.project.name}</span></div>
                      <div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>
                        {g.itens.length} pendência{g.itens.length!==1?"s":""}{maisAntiga>0?` · mais antiga: ${maisAntiga} dia${maisAntiga!==1?"s":""}`:""}
                      </div>
                    </div>
                    <div style={{display:"flex",gap:5,flexShrink:0}}>
                      {nInop>0&&<span style={{fontSize:10,fontWeight:800,color:"#ef4444",background:"#ef444422",border:"1px solid #ef444444",padding:"3px 8px",borderRadius:6,animation:"mkBadgePulse 1.8s ease-in-out infinite"}}>{nInop} inop</span>}
                      {nParc>0&&<span style={{fontSize:10,fontWeight:800,color:"#f59e0b",background:"#f59e0b22",border:"1px solid #f59e0b44",padding:"3px 8px",borderRadius:6}}>{nParc} parc</span>}
                    </div>
                  </div>
                  <div style={{display:"grid",gridTemplateRows:aberto?"1fr":"0fr",transition:"grid-template-rows .3s ease"}}><div style={{overflow:"hidden",minHeight:0}}>
                  {aberto&&(
                    <div style={{display:"flex",flexDirection:"column",gap:6,padding:"0 10px 10px"}}>
                      {g.itens.map((p,i)=>{
                        const color = p.status==="inop" ? "#ef4444" : "#f59e0b";
                        const urgency = p.days && p.days >= 30 ? "🔴" : p.days && p.days >= 14 ? "🟡" : "⚪";
                        const fu = getFu(p);
                        const fuInfo = fu ? statusInfo(fu.statusAtual) : null;
                        const panelKey = `${p.project.id}:${getFuKey(p)}`;
                        const painelAberto = fuOpen===panelKey;
                        return(
                          <div key={i} style={{background:"#04080f",border:`1px solid ${color}33`,borderRadius:10,padding:"10px 12px"}}>
                            <div style={{display:"flex",alignItems:"flex-start",gap:8}}>
                              <span style={{fontSize:14,flexShrink:0,marginTop:1}}>{urgency}</span>
                              <div style={{flex:1,minWidth:0}}>
                                <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginBottom:3}}>
                                  <span style={{fontSize:11,fontWeight:700,color:color,background:color+"22",padding:"2px 6px",borderRadius:5}}>{p.status==="inop"?"INOP":"PARCIAL"}</span>
                                  {p.days!==null&&<span style={{fontSize:11,color:p.days>=30?"#ef4444":p.days>=14?"#f59e0b":"#94a3b8",fontWeight:700}}>há {p.days} dia{p.days!==1?"s":""}</span>}
                                </div>
                                <div style={{fontSize:12,fontWeight:600,color:"#cbd5e1",marginBottom:2}}>{p.cat}</div>
                                {p.item&&p.item!=="—"&&<div style={{fontSize:11,color:"#94a3b8"}}>↳ {p.item}</div>}
                                {p.note&&<div style={{fontSize:11,color:"#94a3b8",marginTop:2,fontStyle:"italic"}}>{p.note}</div>}
                                <div style={{fontSize:11,color:"#94a3b8",marginTop:3}}>Desde: {fmtDate(p.since)||"—"}</div>
                              </div>
                            </div>
                            <button type="button" onClick={()=>abrirFollowup(p)} style={{...S.sm,width:"100%",marginTop:8,padding:"7px 9px",fontSize:11,textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                              <span><Ico n="prancheta"/> {fu?"Atualizar / ver tratativas":"Registrar follow-up"}</span>
                              {fuInfo&&<span style={{color:fuInfo.color,fontWeight:800}}>{fuInfo.label}</span>}
                            </button>
                            {fu?.comQuem&&!fu.resolvido&&<div style={{marginTop:5,fontSize:10,fontWeight:800,color:comQuemInfo(fu.comQuem).fundo}}>● {comQuemInfo(fu.comQuem).label}{fu.pendenteValidacao?" — aguardando sua conferência":""}{semRetorno(fu.comQuem,fu)?` — sem retorno há ${diasSemRetorno(fu)} dias`:""}</div>}
                            {painelAberto&&<div style={{marginTop:8,padding:"10px",border:"1px solid #1e293b",borderRadius:8,background:"#060c18"}}>
                              {podeGerenciar?<>
                                <label style={{display:"block",fontSize:10,color:"#94a3b8",fontWeight:700,marginBottom:4}}>STATUS DA TRATATIVA</label>
                                <select value={fuForm.status} onChange={e=>setFuForm(f=>({...f,status:e.target.value}))} style={{...S.inp,width:"100%",marginBottom:7}}>
                                  {FOLLOWUP_STATUS.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
                                </select>
                                <textarea value={fuForm.texto} onChange={e=>setFuForm(f=>({...f,texto:e.target.value}))} placeholder="Descreva a tratativa, responsável e próximo passo..." rows={3} style={{...S.inp,width:"100%",resize:"vertical",marginBottom:7}}/>
                                <input value={fuForm.link} onChange={e=>setFuForm(f=>({...f,link:e.target.value}))} placeholder="Link de evidência, chamado ou orçamento (opcional)" style={{...S.inp,width:"100%",marginBottom:7}}/>
                                <button type="button" disabled={fuSaving} onClick={()=>salvarFollowup(p)} style={{...S.primaryBtn,width:"100%",fontSize:11,opacity:fuSaving?.65:1}}>{fuSaving?"Salvando...":<><Ico n="disquete"/>{" Salvar follow-up"}</>}</button>
                                {fu&&!fu.resolvido&&<div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:7}}>
                                  {linkLiberado(p.project.id)&&fu.comQuem!=="administracao"&&<button type="button" disabled={fuSaving} onClick={()=>rodarFu(p.project.id,async()=>{await chamarFollowupLink("mover",{pid:p.project.id,key:getFuKey(p),para:"administracao"});})} style={{...S.sm,fontSize:11}}>Encaminhar à administração</button>}
                                  {linkLiberado(p.project.id)&&fu.comQuem&&fu.comQuem!=="manutencao"&&<button type="button" disabled={fuSaving} onClick={()=>rodarFu(p.project.id,async()=>{await chamarFollowupLink("mover",{pid:p.project.id,key:getFuKey(p),para:"manutencao"});})} style={{...S.sm,fontSize:11}}>Devolver à manutenção</button>}
                                  <button type="button" disabled={fuSaving} onClick={()=>{ if(window.confirm("Marcar este item como concluído?")) rodarFu(p.project.id,()=>concluirFollowup(db,p.project.id,getFuKey(p))); }} style={{...S.sm,fontSize:11,color:"#4ade80"}}>Marcar como concluído</button>
                                </div>}
                              </>:<div style={{fontSize:11,color:"#94a3b8"}}>Somente o perfil gerencial pode registrar tratativas.</div>}
                              <div style={{fontSize:10,color:"#94a3b8",fontWeight:800,marginTop:10,marginBottom:5}}><Ico n="prancheta"/> Tratativas registradas ({fu?.entries?.length||0})</div>
                              {(fu?.entries||[]).length===0?<div style={{fontSize:11,color:"#64748b"}}>Nenhuma tratativa registrada.</div>:(fu.entries||[]).map((entry,idx)=>{
                                const info=statusInfo(entry.status);
                                return <div key={entry.id||idx} style={{borderTop:"1px solid #0f172a",padding:"7px 0"}}>
                                  <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><span style={{fontSize:10,fontWeight:800,color:info.color}}>{info.label}</span><span style={{fontSize:10,color:"#64748b"}}>{entry.em?new Date(entry.em).toLocaleString("pt-BR"):"—"}</span></div>
                                  {entry.proposta&&<div style={{fontSize:11,color:"#38bdf8",marginTop:3}}>Proposta nº {entry.proposta.numero}{entry.proposta.valor?` · ${entry.proposta.valor}`:""}{entry.previsao?` · previsão ${entry.previsao}`:""}</div>}
                                  {entry.origem==="link"&&<div style={{fontSize:10,color:"#64748b"}}>Informado pelo link — {entry.responsavel||"externo"}</div>}
                                  {fuEdit&&fuEdit.id===entry.id?<div style={{marginTop:5}}>
                                    <select value={fuEdit.status} onChange={e=>setFuEdit(f=>({...f,status:e.target.value}))} style={{...S.inp,width:"100%",marginBottom:5}}>{FOLLOWUP_STATUS.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select>
                                    <textarea value={fuEdit.texto} onChange={e=>setFuEdit(f=>({...f,texto:e.target.value}))} rows={3} style={{...S.inp,width:"100%",marginBottom:5}}/>
                                    <div style={{display:"flex",gap:6}}>
                                      <button type="button" disabled={fuSaving} onClick={()=>rodarFu(p.project.id,async()=>{const r=await editarEntrada(db,p.project.id,getFuKey(p),entry.id,{texto:fuEdit.texto.trim(),status:fuEdit.status});setFuEdit(null);return r;})} style={{...S.sm,fontSize:11}}>Salvar edição</button>
                                      <button type="button" onClick={()=>setFuEdit(null)} style={{...S.sm,fontSize:11}}>Cancelar</button>
                                    </div>
                                  </div>:entry.texto&&<div style={{fontSize:11,color:"#cbd5e1",marginTop:3,whiteSpace:"pre-wrap"}}>{entry.texto}</div>}
                                  {podeGerenciar&&entry.id&&!(fuEdit&&fuEdit.id===entry.id)&&<div style={{display:"flex",gap:10,marginTop:4}}>
                                    <button type="button" onClick={()=>setFuEdit({id:entry.id,texto:entry.texto||"",status:entry.status||"aguardando"})} style={{background:"none",border:0,color:"#94a3b8",fontSize:10,cursor:"pointer",padding:0}}>Editar</button>
                                    <button type="button" disabled={fuSaving} onClick={()=>{ if(window.confirm("Excluir esta tratativa?")) rodarFu(p.project.id,()=>excluirEntrada(db,p.project.id,getFuKey(p),entry.id)); }} style={{background:"none",border:0,color:"#f87171",fontSize:10,cursor:"pointer",padding:0}}>Excluir</button>
                                  </div>}
                                  {entry.link&&<a href={entry.link} target="_blank" rel="noreferrer" style={{fontSize:11,color:"#38bdf8",wordBreak:"break-all"}}>Abrir evidência ↗</a>}
                                </div>;
                              })}
                            </div>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  </div></div>
                </div>
              );
            })}
          </div>
          </>);
        })()}
      </div>
    </div>
  );
}

function HistoryScreen({project, stored, onBack, onEdit, onDelete, canManage, abrirUltimo=false, onAbriuUltimo}) {
  const [viewReport, setViewReport] = useState(null);
  const hist=(stored[project.id]?.history??[]).slice().reverse();   // mais recente primeiro
  // Link vindo do Relatório Geral (tecla R): já abre o último teste semanal. Sem laudo ainda, fica na lista.
  useEffect(()=>{
    if(!abrirUltimo) return;
    if(hist.length){ setViewReport({project,report:hist[0],idx:hist.length-1}); onAbriuUltimo&&onAbriuUltimo(); }
  },[abrirUltimo,hist.length]);
  // Cascata (ajuste 20/10): 3 últimos à vista, "ver mais" abre o resto; filtro por data (dd/mm, mm/aaaa ou aaaa-mm-dd).
  const [filtroData,setFiltroData]=useState("");
  const [verTodos,setVerTodos]=useState(false);
  const [abertos,setAbertos]=useState({});
  const normData=(iso)=>{ if(!iso) return ""; const [a,m,d]=String(iso).slice(0,10).split("-"); return `${d}/${m}/${a} ${m}/${a} ${a}-${m}-${d} ${d}/${m}`; };
  const q=filtroData.trim().toLowerCase();
  const filtrados=q?hist.filter(r=>normData(r.meta?.date).includes(q)):hist;
  const visiveis=(q||verTodos)?filtrados:filtrados.slice(0,3);

  if(viewReport) return((()=>{
    const rep = viewReport.report || viewReport;
    const repMeta = rep.meta || {};
    const repState = rep.state || {};
    const reportProject = project;
    const ultimos = hist.slice(0,4).map(r=>({ wk:getWeekLabel(r.meta?.date), data:fmtDate(r.meta?.date), leader:r.meta?.leader||"—", cco:r.meta?.cco||"—", sig:r.meta?.signature||"" }));
    return(
    <div style={S.page}>
      <div style={S.formWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:8}}>
          <button onClick={()=>setViewReport(null)} style={S.backBtn} aria-label="Voltar">← Voltar</button>
          <div style={{flex:1}}>
            <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}>{project.id} — {getWeekLabel(repMeta.date)}</div>
            <div style={{fontSize:11,color:"#94a3b8"}}>{fmtDate(repMeta.date)}{repMeta.tempoPreenchimentoSeg?` · ⏱️ ${Math.floor(repMeta.tempoPreenchimentoSeg/60)}min`:""}{canManage?"":" · somente leitura"}</div>
          </div>
          <HealthRing pct={computeHealth(reportProject,repState).pct} size={46}/>
        </div>
        {canManage&&(
          <div style={{display:"flex",gap:8,marginBottom:8}}>
            <button onClick={()=>onEdit&&onEdit(project,rep,viewReport.idx)} style={{...S.secBtn,flex:1,fontSize:13,color:"#f59e0b",border:"1px solid #f59e0b44"}}><Ico n="editar"/> Editar este relatório</button>
            <button onClick={()=>{if(window.confirm("Excluir definitivamente o relatório de "+fmtDate(repMeta.date)+"? Essa ação não pode ser desfeita.")){onDelete&&onDelete(project.id,viewReport.idx);setViewReport(null);}}} style={{...S.secBtn,flex:1,fontSize:13,color:"#ef4444",border:"1px solid #ef444444"}}><Ico n="lixeira"/> Excluir</button>
          </div>
        )}
        <div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:10,padding:"12px 14px",marginBottom:8}}>
          <div style={{fontSize:11,color:"#0ea5e9",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}><Ico n="pasta"/> Últimos testes</div>
          {ultimos.map((u,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 0",borderBottom:i<ultimos.length-1?"1px solid #0a0f1e":"none"}}>
              <span style={{fontSize:11,fontWeight:800,color:"#cbd5e1",minWidth:54}}>{u.wk}</span>
              <span style={{fontSize:11,color:"#64748b",minWidth:74}}>{u.data}</span>
              <span style={{fontSize:11,color:"#94a3b8",flex:1}}>Líder: {u.leader} · CCO: {u.cco}</span>
            </div>
          ))}
        </div>
        <div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:10,padding:"12px 14px",marginBottom:8}}>
          <div style={{fontSize:11,color:"#f59e0b",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}><Ico n="prancheta"/> Cabeçalho</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[
              ["Data",        fmtDate(repMeta.date)],
              ["Início",      repMeta.start||"—"],
              ["Término",     repMeta.end||"—"],
              ["Líder VSPP",  repMeta.leader||"—"],
              ["CCO",         repMeta.cco||"—"],
              ["Moked 24h",   repMeta.moked||"—"],
              ["Assinatura",  repMeta.signature||"—"],
            ].map(([label,val])=>(
              <div key={label}>
                <div style={{fontSize:11,color:"#64748b",fontWeight:700,textTransform:"uppercase",marginBottom:2}}>{label}</div>
                <div style={{fontSize:12,color:"#f1f5f9",fontWeight:600}}>{val}</div>
              </div>
            ))}
          </div>
        </div>
        {reportProject.categories.map(cat=>{
          const sv=repState[cat.id]; if(!sv) return null;
          const itemLabels=Array.isArray(cat.itemLabels)?cat.itemLabels:[];
          let cp=100;
          if(cat.type==="single"){const st=resolveStatus(sv);cp=st==="ok"?100:st==="partial"?50:0;}
          else if(cat.type==="items"){const arr=Array.isArray(sv)?sv:[];const okN=arr.filter(v=>(v?.status??"ok")==="ok").length;const partN=arr.filter(v=>v?.status==="partial").length;cp=calcPct(okN+(partN*0.5|0),arr.length||1);}
          else if(cat.type==="count"){const t=sv.total??cat.total??0;cp=calcPct(t-(sv.inoperative?.length??0),t||1);}
          const dotColor=cp===100?"#22c55e":cp>=50?"#f59e0b":"#ef4444";
          return(
            <div key={cat.id} style={{background:"#060c18",border:`1px solid ${dotColor}22`,borderRadius:8,padding:"10px 12px",marginBottom:6}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{width:8,height:8,borderRadius:"50%",background:dotColor,flexShrink:0}}/>
                <span style={{fontSize:12,fontWeight:700,color:"#cbd5e1",flex:1}}>{cat.label}</span>
                {cat.type!=="maintenance"&&cat.type!=="notes"&&<span style={{fontSize:11,fontWeight:800,color:dotColor}}>{cp}%</span>}
              </div>
              {cp<100&&cat.type==="items"&&Array.isArray(sv)&&sv.filter(v=>(v?.status??"ok")!=="ok").map((v,idx)=>{
                const i=sv.indexOf(v);const st=v?.status??"ok";
                return<div key={idx} style={{fontSize:11,color:st==="partial"?"#f59e0b":"#ef4444",marginLeft:16,marginTop:3}}>
                  ↳ {itemLabels[i]||`Item ${i+1}`}: {st==="partial"?"PARCIAL":"INOP"}{v?.since?` desde ${fmtDate(v.since)}`:""}{v?.note?` — ${v.note}`:""}
                </div>;
              })}
              {cp<100&&cat.type==="count"&&Array.isArray(sv.inoperative)&&sv.inoperative.map((it,i)=>(
                <div key={i} style={{fontSize:11,color:"#ef4444",marginLeft:16,marginTop:3}}>↳ {it?.id||"?"}{it?.since?` desde ${fmtDate(it.since)}`:""}{it?.note?` — ${it.note}`:""}</div>
              ))}
              {cat.id==="cftv"&&(()=>{const g=gravacaoDoTeste({categories:[cat]},repState);return g?<div style={{fontSize:11,color:g.cor,marginLeft:16,marginTop:4,fontWeight:700}}>⏺ {textoGravacao(g)}</div>:null;})()}
              {cat.type==="notes"&&Array.isArray(sv.items)&&sv.items.map((it,i)=>(
                <div key={i} style={{fontSize:11,color:"#f59e0b",marginLeft:16,marginTop:3}}>▸ {it?.label}{it?.note?` — ${it.note}`:""}</div>
              ))}
              {cat.type==="maintenance"&&Array.isArray(sv.visits)&&sv.visits.map((v,i)=>(
                <div key={i} style={{fontSize:11,color:"#94a3b8",marginLeft:16,marginTop:3}}><Ico n="ferramenta"/> {fmtDate(v?.date)} · {v?.empresa||"—"} · {v?.tec1||"—"}</div>
              ))}
            </div>
          );
        })}
        {repMeta.obs&&(
          <div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:8,padding:"10px 14px",marginTop:4}}>
            <div style={{fontSize:11,color:"#64748b",fontWeight:700,marginBottom:4}}>OBSERVAÇÕES</div>
            <div style={{fontSize:12,color:"#94a3b8"}}>{repMeta.obs}</div>
          </div>
        )}
        <div style={{fontSize:11,color:"#94a3b8",textAlign:"center",marginTop:8}}><Ico n="olho"/> Somente leitura — sem PDF neste acesso</div>
      </div>
    </div>
    );
  })());

  return(
    <div style={S.page}>
      <div style={S.formWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a",marginBottom:4}}>
          <button onClick={onBack} style={S.backBtn} aria-label="Voltar">← Voltar</button>
          <div><div style={{fontSize:15,fontWeight:800,color:"#f1f5f9"}}>Historico — {project.id}</div><div style={{fontSize:11,color:"#94a3b8"}}>{project.name} · {hist.length} relatório(s)</div></div>
        </div>
        {!hist.length&&<div style={{textAlign:"center",padding:"40px 0",color:"#94a3b8",fontSize:14}}><div style={{fontSize:28,marginBottom:8}}><Ico n="pasta"/></div>Nenhum relatorio salvo ainda.</div>}
        {hist.length>0&&<div style={{display:"flex",gap:8,alignItems:"center",margin:"8px 0 10px"}}>
          <input aria-label="Buscar relatório por data" value={filtroData} onChange={e=>setFiltroData(e.target.value)} placeholder="Buscar por data (ex.: 18/10, 10/2026)" style={{flex:1,background:"#020510",border:"1px solid #1e293b",borderRadius:9,color:"#f1f5f9",padding:"9px 12px",fontSize:13}}/>
          {filtroData&&<button onClick={()=>setFiltroData("")} style={{...S.secBtn,fontSize:12,padding:"8px 12px"}}>Limpar</button>}
        </div>}
        {q&&!filtrados.length&&<div style={{textAlign:"center",padding:"16px 0",color:"#94a3b8",fontSize:13}}>Nenhum relatório com essa data.</div>}
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {visiveis.map((r,i)=>{
            const h=computeHealth(project,r.state);
            const color=h.pct>=90?"#22c55e":h.pct>=70?"#f59e0b":"#ef4444";
            const chave=r.meta?.date||String(i); const aberto=!!abertos[chave];
            return(
              <div key={chave+i} style={{background:"#060c18",border:`1px solid ${color}22`,borderRadius:12,padding:"12px 14px"}}>
                <div role="button" aria-expanded={aberto} aria-label={`Relatório de ${fmtDate(r.meta?.date)}`} onClick={()=>setAbertos(a=>({...a,[chave]:!aberto}))} style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer"}}>
                  <HealthRing pct={h.pct} size={46}/>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}>{getWeekLabel(r.meta?.date)} <span style={{fontSize:11,color:"#94a3b8",fontWeight:400}}>{fmtDate(r.meta?.date)}</span></div>
                    <div style={{fontSize:11,color:"#64748b"}}>Lider: {r.meta?.leader||"—"} · CCO: {r.meta?.cco||"—"}</div>
                    {r.meta?.signature&&<div style={{fontSize:11,color:"#94a3b8"}}><Ico n="editar"/> {r.meta.signature}</div>}
                    <div style={{fontSize:11,color:h.inop>0?"#ef4444":"#22c55e",fontWeight:600}}>{h.inop>0?`${h.inop} inoperante(s)`:<><Ico n="check"/>{" Tudo OK"}</>}</div>
                  </div>
                  <span style={{color:"#64748b",fontSize:12}}>{aberto?"▴":"▾"}</span>
                </div>
                <div style={{marginTop:8,height:3,background:"#0f172a",borderRadius:2,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${h.pct}%`,background:color,borderRadius:2}}/>
                </div>
                {aberto&&<div style={{marginTop:10}}>
                  <div style={{fontSize:11,color:"#94a3b8",marginBottom:8}}>{h.total} itens testados · {h.ok} ok · {h.partial} parcial(is) · {h.inop} inoperante(s){r.meta?.obs?` · Obs.: ${r.meta.obs}`:""}</div>
                  <button onClick={()=>setViewReport({project,report:r,idx:hist.indexOf(r)>=0?hist.length-1-hist.indexOf(r):0})}
                    style={{...S.secBtn,width:"100%",fontSize:13,padding:"10px"}}>
                    <Ico n="olho"/> Ver Relatório Completo
                  </button>
                </div>}
              </div>
            );
          })}
        </div>
        {!q&&filtrados.length>3&&<button onClick={()=>setVerTodos(v=>!v)} style={{...S.secBtn,width:"100%",fontSize:13,padding:"10px",marginTop:10}}>{verTodos?"▴ Mostrar só os 3 últimos":`▾ Ver mais ${filtrados.length-3} relatório(s) anteriores`}</button>}
      </div>
    </div>
  );
}

function ReportScreen({project, state, meta, photos, ctmkData={}, historico=[], onBack, onHome}) {
  const ctmkInfo = (()=>{
    try {
      const c = ctmkData[project.id]; if(!c) return undefined;
      const idade = c.status==="offline" ? ctmkOfflineIdade(c.offlineSince) : null;
      return { status: c.status, days: idade ? idade.dias : null, offlineLabel: idade ? idade.label : null };
    } catch(e) { return undefined; }
  })();
  const [copied,setCopied]=useState(false);
  const [emailSent,setEmailSent]=useState(false);
  const [sending,setSending]=useState(false);
  const text=generateReportText(project,state,meta,photos);
  const subject=`[${project.id}] Moked CheckTest – Teste Semanal – ${fmtDate(meta.date)}`;
  const handleWhatsApp=()=>{
    const h=computeHealth(project,state);
    const waIssues=[];
    for(const cat of project.categories){const s=state[cat.id];if(!s)continue;if(cat.type==="single"){const st=resolveStatus(s);if(st!=="ok")waIssues.push(`• ${cat.label}: ${st==="partial"?"Parcial":"Inop"}`);}else if(cat.type==="items"){s.forEach((v,i)=>{const st=resolveStatus(v);if(st!=="ok")waIssues.push(`• ${cat.itemLabels[i]}: ${st==="partial"?"Parcial":"Inop"}`);});}else if(cat.type==="count"){const inopN=s.inoperative?.length??0;if(inopN>0)waIssues.push(`• ${cat.label}: ${inopN} inop`);}}
    const inopText=waIssues.length>0?`\n\n*Itens com problema:*\n${waIssues.slice(0,10).join("\n")}${waIssues.length>10?`\n...+${waIssues.length-10} mais`:""}`:"\n\n✅ Todos os itens operando normalmente.";
    const msg=encodeURIComponent(`*[${project.id}] Moked CheckTest – ${fmtDate(meta.date)}*\n📍 ${project.name}\n📊 Saúde: *${h.pct}%* | ✅ ${h.ok} OK | ⚠️ ${h.partial} Parcial | 🔴 ${h.inop} Inop\n👤 Líder: ${meta.leader||"—"} · CCO: ${meta.cco||"—"}\n✍️ Assinatura: ${meta.signature||"—"}`+inopText+`\n\n🔗 https://moked-checktest.vercel.app\n_Moked CheckTest © Moked Security_`);
    window.open(waUrl(msg),"_blank");
  };
  const handleEmail=async()=>{
    setSending(true);
    const h=computeHealth(project,state);
    const issues=[];
    for(const cat of project.categories){const s=state[cat.id];if(!s)continue;if(cat.type==="single"){const st=resolveStatus(s);if(st!=="ok")issues.push(`  • ${cat.label}: ${st==="partial"?"PARCIAL":"INOPERANTE"}${s.since?` desde ${fmtDate(s.since)}`:""} ${s.note?`- ${s.note}`:""}`);}else if(cat.type==="items"){s.forEach((v,i)=>{const st=resolveStatus(v);if(st!=="ok")issues.push(`  • ${cat.label} / ${cat.itemLabels[i]}: ${st==="partial"?"PARCIAL":"INOPERANTE"}${v.since?` desde ${fmtDate(v.since)}`:""} ${v.note?`- ${v.note}`:""}`);});}else if(cat.type==="count"){(s.inoperative??[]).forEach(it=>issues.push(`  • ${cat.label} [${it.id||"?"}]${it.since?` desde ${fmtDate(it.since)}`:""} ${it.note?`- ${it.note}`:""}`));}}
    const msg=[`================================================`,"  MOKED CHECKTEST - RELATORIO DE TESTE SEMANAL","================================================",`Projeto  : ${project.id} - ${project.name}`,`Data     : ${fmtDate(meta.date)}`,`Lider    : ${meta.leader||"--"}`,`CCO      : ${meta.cco||"--"}`,`Assinatura: ${meta.signature||"--"}`,`Saude: ${h.pct}% | OK: ${h.ok} | Parcial: ${h.partial} | Inop: ${h.inop}`,issues.length>0?`\nProblemas:\n${issues.join("\n")}`:"Todos OK","\nhttps://moked-checktest.vercel.app","================================================"].join("\n");
    const success=await sendEmailJS(subject,msg,`Moked CheckTest – ${project.id}`);
    setSending(false);
    if(success)setEmailSent(true);else alert("Erro ao enviar. Verifique a conexao.");
  };
  return(
    <div style={S.page}>
      <div style={S.formWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
          <button onClick={onBack} style={S.backBtn} aria-label="Voltar">← Voltar</button>
          <h2 style={{color:"#f1f5f9",fontSize:16,fontWeight:800,margin:0}}>Relatorio — {project.id}</h2>
          <HealthRing pct={computeHealth(project,state).pct} size={44}/>
        </div>
        <div style={{background:"#021a0d",border:"1px solid #22c55e",borderRadius:10,padding:"10px 14px",marginBottom:12,display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:18}}><Ico n="checkCirculo"/></span>
          <div><div style={{fontSize:13,fontWeight:700,color:"#22c55e"}}>Relatorio finalizado!</div><div style={{fontSize:11,color:"#64748b"}}>Salvo · {fmtDate(meta.date)} · Assinado por {meta.signature||"—"}{linhaPlantoes(meta)?` · ${linhaPlantoes(meta)}`:""}{meta.tempoPreenchimentoSeg?` · ⏱️ ${Math.floor(meta.tempoPreenchimentoSeg/60)}min${meta.tempoPreenchimentoSeg%60>0?String(meta.tempoPreenchimentoSeg%60).padStart(2,"0")+"s":""}`:""}</div></div>
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
          <button onClick={async ()=>{ const [inquilinosInfo, energiaInfo, followupsInfo] = await Promise.all([loadInquilinosParaPDF(project.id), loadEnergiaResumoParaPDF(project.id), loadFollowups(db,project.id).catch(()=>({}))]); await generatePDF(project,state,meta,photos,ctmkInfo,inquilinosInfo,energiaInfo,followupsInfo,historico); }} style={{...S.primaryBtn,flex:1,background:"linear-gradient(135deg,#7c3aed,#6d28d9)",fontSize:13}}><Ico n="arquivo"/> Exportar PDF</button>
          <button onClick={()=>{navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),2000);}} style={{...S.primaryBtn,flex:1,fontSize:13}}>{copied?<><Ico n="check"/>{" Copiado!"}</>:<><Ico n="prancheta"/>{" Copiar Texto"}</>}</button>
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
          <button onClick={handleEmail} disabled={sending||emailSent} style={{...S.primaryBtn,flex:1,background:emailSent?"linear-gradient(135deg,#16a34a,#15803d)":"linear-gradient(135deg,#059669,#047857)",fontSize:13,opacity:sending?0.7:1}}>{sending?"⟳ Enviando...":emailSent?<><Ico n="check"/>{" Email Enviado!"}</>:"✉ Enviar Email"}</button>
          <button onClick={handleWhatsApp} style={{...S.primaryBtn,flex:1,background:"linear-gradient(135deg,#16a34a,#15803d)",fontSize:13}}><Ico n="mensagem"/> WhatsApp</button>
        </div>
        <button onClick={onHome} style={{...S.secBtn,width:"100%",fontSize:13}}><Ico n="casa"/> Inicio</button>
        <div style={{background:"#f8fafc",borderRadius:10,padding:"14px 16px",border:"1px solid #e2e8f0",maxHeight:"45vh",overflowY:"auto",marginTop:12}}>
          <pre style={{margin:0,fontFamily:"'Courier New',monospace",fontSize:11,whiteSpace:"pre-wrap",color:"#1e293b",lineHeight:1.7}}>{text}</pre>
        </div>
      </div>
    </div>
  );
}

function ViewScreen({projectId, token, stored}) {
  const project = PROJECTS[projectId];
  const [validToken, setValidToken] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(()=>{
    const checkToken = async () => {
      try {
        const local = JSON.parse(localStorage.getItem("moklog_viewlinks")||"{}");
        if(local[projectId]) { setValidToken(local[projectId]); setChecking(false); return; }
      } catch(e){}
      try {
        const snap = await getDoc(doc(db,"config","viewlinks"));
        if(snap.exists()) {
          const data = snap.data();
          localStorage.setItem("moklog_viewlinks", JSON.stringify(data));
          setValidToken(data[projectId] || null);
        }
      } catch(e){}
      setChecking(false);
    };
    checkToken();
  },[projectId]);

  if(checking) return (
    <div style={{minHeight:"100vh",background:"#04080f",display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{fontSize:13,color:"#94a3b8"}}>Verificando acesso...</div>
    </div>
  );
  if(!project || !validToken || (token !== validToken && token !== (projectId+"_"+validToken) && token !== validToken.split("_").pop())) {
    return(<div style={{...S.page,alignItems:"center",justifyContent:"center"}}><div style={{textAlign:"center",padding:32,color:"#94a3b8"}}><div style={{fontSize:40,marginBottom:12}}><Ico n="cadeado"/></div><div style={{fontSize:16,fontWeight:700,color:"#f1f5f9",marginBottom:8}}>Link invalido ou expirado</div><div style={{fontSize:13,color:"#94a3b8"}}>Solicite um novo link ao gestor.</div></div></div>);
  }
  const hist = stored[projectId]?.history??[];
  const last = hist.slice(-1)[0];
  if(!last) return(<div style={{...S.page,alignItems:"center",justifyContent:"center"}}><div style={{textAlign:"center",padding:32,color:"#94a3b8"}}><div style={{fontSize:40,marginBottom:12}}><Ico n="pasta"/></div><div style={{fontSize:16,color:"#f1f5f9"}}>Sem relatorios disponíveis ainda.</div></div></div>);
  const h = computeHealth(project, last.state);
  const issues = [];
  for(const cat of project.categories){const s=last.state[cat.id];if(!s)continue;if(cat.type==="single"){const st=resolveStatus(s);if(st!=="ok")issues.push({cat:cat.label,item:"—",status:st,since:s.since,note:s.note});}else if(cat.type==="items"){s.forEach((v,i)=>{const st=resolveStatus(v);if(st!=="ok")issues.push({cat:cat.label,item:cat.itemLabels[i],status:st,since:v.since,note:v.note});});}else if(cat.type==="count"){(s.inoperative??[]).forEach(it=>issues.push({cat:cat.label,item:it.id||"?",status:"inop",since:it.since,note:it.note}));}}
  return(
    <div style={S.page}>
      <div style={S.formWrap}>
        <div style={{background:"#060c18",border:"1px solid #0f172a",borderRadius:12,padding:"16px",marginBottom:12}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <MoklogLogo size={40}/>
            <div style={{flex:1}}><div style={{fontSize:15,fontWeight:800,color:"#f1f5f9"}}>Moked CheckTest</div><div style={{fontSize:12,color:"#cc2222",fontWeight:700}}>{project.id} – {project.name}</div><div style={{fontSize:11,color:"#64748b"}}>Pendencias para manutencao · {fmtDate(last.meta?.date)}</div></div>
            <HealthRing pct={h.pct} size={52}/>
          </div>
        </div>
        <div style={{fontSize:12,fontWeight:700,color:"#f1f5f9",marginBottom:8}}>Itens com Pendencia ({issues.length})</div>
        {issues.length===0&&<div style={{textAlign:"center",padding:"20px",color:"#22c55e",fontSize:13}}><Ico n="check"/> Nenhuma pendencia ativa</div>}
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {issues.map((iss,i)=>(
            <div key={i} style={{background:"#060c18",border:`1px solid ${iss.status==="partial"?"#f59e0b33":"#ef444433"}`,borderRadius:8,padding:"10px 12px"}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                <span style={{fontSize:11,fontWeight:700,color:iss.status==="partial"?"#f59e0b":"#ef4444",background:iss.status==="partial"?"#fef3c7":"#fee2e2",padding:"2px 6px",borderRadius:8}}>{iss.status==="partial"?"PARCIAL":"INOP"}</span>
                <span style={{fontSize:12,fontWeight:700,color:"#f1f5f9"}}>{iss.cat}</span>
              </div>
              {iss.item&&iss.item!=="—"&&<div style={{fontSize:11,color:"#94a3b8",marginBottom:2}}>Item: {iss.item}</div>}
              {iss.since&&<div style={{fontSize:11,color:"#94a3b8"}}>Desde: {fmtDate(iss.since)}</div>}
              {iss.note&&<div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>{iss.note}</div>}
            </div>
          ))}
        </div>
        <div style={{marginTop:16,fontSize:11,color:"#94a3b8",textAlign:"center"}}>Moked CheckTest © Moked Security Consulting · Somente leitura</div>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────


function EquipamentosListagem({ dark, onBack, onToggleTheme, onOpenEquip }) {
  const bg=dark?"#04080f":"#f1f5f9";
  const cardBg=dark?"#060c18":"#ffffff";
  const border=dark?"#0f172a":"#e2e8f0";
  const txt=dark?"#f1f5f9":"#0f172a";
  const txt2=dark?"#64748b":"#94a3b8";
  const hdrBg=dark?"#04080f":"#f8fafc";
  const hdrBorder=dark?"#0a0f1e":"#e2e8f0";
  const backBtn={background:"transparent",border:`1px solid ${border}`,color:txt2,borderRadius:7,padding:"7px 12px",fontSize:12,cursor:"pointer",flexShrink:0,fontWeight:600};

  // Lista única de projetos (Jatinox já está em PROJECTS — sem append manual).
  const allProjects = listaProjetosUnica(projetosAtivos());

  const [equipData, setEquipData] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(()=>{
    const loadAll = async () => {
      const results = {};
      // Firestore prioritário; cache local só como fallback (helper compartilhado
      // com o dashStats — mesma fonte, nunca divergem).
      const getCache = (pid)=>{ try{ const l=localStorage.getItem(`equipamentos_${pid}`); return l?JSON.parse(l):null; }catch(e){ return null; } };
      await Promise.all(allProjects.map(async p=>{
        const { data } = await loadEquipData(p.id, { db, doc, getDoc, getCache });
        if(data) results[p.id] = data;
      }));
      setEquipData(results);
      setLoading(false);
    };
    loadAll();
  },[]);

  const countProblemas = (data) => contarEquip(data);

  return (
    <div style={{minHeight:"100vh",background:bg,display:"flex",justifyContent:"center",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif",paddingBottom:60}}>
      <div style={{width:"100%",maxWidth:480}}>
        <div style={{position:"sticky",top:0,zIndex:10,background:hdrBg,borderBottom:`1px solid ${hdrBorder}`,padding:"14px 16px"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <button onClick={onBack} style={backBtn} aria-label="Voltar">← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:15,fontWeight:800,color:txt}}><Ico n="escudo"/> Equipamentos</div>
              <div style={{fontSize:11,color:txt2}}>Todos os projetos</div>
            </div>
            <button onClick={onToggleTheme} style={{background:"transparent",border:`1px solid ${border}`,borderRadius:8,padding:"5px 10px",cursor:"pointer",fontSize:14,color:txt2}} aria-label="Alternar tema claro/escuro">{iconeTema()}</button>
          </div>
        </div>

        <div style={{padding:"12px 16px",display:"flex",flexDirection:"column",gap:8}}>
          {loading ? (
            <div style={{textAlign:"center",padding:"40px 0",color:txt2}}>Carregando...</div>
          ) : (
            allProjects.map(p => {
              const d = equipData[p.id];
              const {inop,parcial,total} = countProblemas(d);
              const hasProb = inop>0||parcial>0;
              return (
                <button key={p.id} onClick={()=>onOpenEquip(p)}
                  style={{background:cardBg,border:`2px solid ${hasProb?inop>0?"#ef444444":"#f59e0b44":border}`,borderRadius:12,padding:"14px 16px",cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",gap:12}}>
                  <div style={{width:44,height:44,borderRadius:10,background:hasProb?inop>0?"#1a0202":"#1a1000":"#021a0d",border:`1px solid ${hasProb?inop>0?"#ef444433":"#f59e0b33":"#22c55e33"}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:20}}>
                    <Ico n="escudo"/>
                  </div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:13,fontWeight:800,color:txt}}>{p.id}</div>
                    <div style={{fontSize:11,color:txt2}}>{p.name}</div>
                    {total>0?(
                      <div style={{display:"flex",gap:6,marginTop:4,flexWrap:"wrap"}}>
                        <span style={{fontSize:11,fontWeight:700,color:"#0ea5e9",background:"#001a2e",padding:"1px 6px",borderRadius:4}}>{total} itens</span>
                        {inop>0&&<span style={{fontSize:11,fontWeight:700,color:"#ef4444",background:"#1a0202",padding:"1px 6px",borderRadius:4}}><Ico n="pontoVermelho"/> {inop} inop</span>}
                        {parcial>0&&<span style={{fontSize:11,fontWeight:700,color:"#f59e0b",background:"#1a1000",padding:"1px 6px",borderRadius:4}}><Ico n="alerta"/> {parcial} parcial</span>}
                        {!hasProb&&<span style={{fontSize:11,fontWeight:700,color:"#22c55e",background:"#021a0d",padding:"1px 6px",borderRadius:4}}><Ico n="checkCirculo"/> OK</span>}
                      </div>
                    ):(
                      <div style={{fontSize:11,color:txt2,marginTop:3}}>Inventário de equipamentos não preenchido</div>
                    )}
                  </div>
                  <span style={{color:txt2,fontSize:16}}>›</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function RegistrosMenu({ dark, stored, onToggleTheme, onAcessos, onEquipe, onEquipamentos, onBack, onRd }) {
  const [subScreen, setSubScreen] = useState(null);
  const [liderNonce, setLiderNonce] = useState(0); // força remontar no login de líder
  const [gerVerProjeto, setGerVerProjeto] = useState(null); // gerencial abre Painel do Líder de um projeto
  const [entradaPin, setEntradaPin] = useState("");
  const [entradaErr, setEntradaErr] = useState(false);
  const [selProject, setSelProject] = useState(null);
  const [pinAuth, setPinAuth] = useState(()=>hasGerencial());
  const [pinInput, setPinInput] = useState("");
  const [pinErr, setPinErr] = useState(false);
  const [equipPinAuth, setEquipPinAuth] = useState(()=>hasGerencial());
  const [equipPinInput, setEquipPinInput] = useState("");
  const [equipPinErr, setEquipPinErr] = useState(false);

  const bg   = dark ? "#04080f" : "#f1f5f9";
  const cardBg = dark ? "#060c18" : "#ffffff";
  const border = dark ? "#0f172a" : "#e2e8f0";
  const txt  = dark ? "#f1f5f9" : "#0f172a";
  const txt2 = dark ? "#64748b" : "#94a3b8";
  const hdrBg = dark ? "#04080f" : "#f8fafc";
  const hdrBorder = dark ? "#0a0f1e" : "#e2e8f0";
  const backBtn = { background:"transparent", border:`1px solid ${border}`, color:txt2, borderRadius:7, padding:"7px 12px", fontSize:12, cursor:"pointer", flexShrink:0, fontWeight:600 };

  // Lista única de projetos (Jatinox já está em PROJECTS — sem append manual).
  // Antes, JATINOX_LIST re-adicionava P260B/P260C, contando-os em dobro.
  const allProjects = listaProjetosUnica(projetosAtivos());

  // Estatísticas do dashboard (Colaboradores + Equipamentos) — Firestore com fallback localStorage
  const [dashStats, setDashStats] = useState(null);
  const [colabCounts, setColabCounts] = useState({});
  // Controla quais listas expansíveis da Central de Recursos estão abertas.
  const [rhExpand, setRhExpand] = useState({ mat:true }); // cascata de pendências já abre ao entrar
  const toggleRh = (k)=> setRhExpand(o=>({...o, [k]:!o[k]}));
  const [viaCascata, setViaCascata] = useState(false); // abriu Colaboradores pela lista recolhível → voltar cai no Registros
  const [fuPid, setFuPid] = useState(null);
  const [fuGerando, setFuGerando] = useState(false);
  const [matrizGerando, setMatrizGerando] = useState(false);
  const [fuMsg, setFuMsg] = useState("");
  const pendFuReg = useMemo(()=> hasGerencial() ? getAllPendencies(stored).filter(x=>linkLiberado(x.project.id)) : [], [stored]);
  const { resumo: fuResumoReg, totalNovos: fuTotalNovos, recarregar: recarregarFuReg } = useResumoFollowup({ db, pendencias: pendFuReg, ativo: hasGerencial() });
  useEffect(()=>{
    let alive = true;
    // BARREIRA DE ESCOPO: a varredura consolidada (todos os projetos) só roda
    // para quem enxerga a visão global (gerencial/demo). Sem sessão ou sessão
    // de líder, NÃO carrega dados globais — o líder já foi desviado para o
    // PainelLider, e sessão ausente cai na tela de PIN antes de qualquer render.
    if(!hasGerencial()){ return ()=>{ alive=false; }; }
    (async()=>{
      const hoje = new Date().toLocaleDateString("sv-SE");
      const hojeMs = Date.now();
      const DIA = 86400000;
      const RECICLAGEM_MESES = 24;
      // Reciclagem é obrigatória apenas para funções de VIGILÂNCIA.
      // NÃO fazem reciclagem: CDA, Porteiro/Porteiro CCO, Recepção/Recepcionista, AGP e AGP CCO.
      const NAO_RECICLA = ["cda","porteiro","porteiro cco","recepção","recepcao","recepcionista","agp","agp cco"];
      const fazReciclagem = (cargo)=>{
        const c=String(cargo||"").trim().toLowerCase();
        if(!c) return false;                       // sem cargo definido não entra na conta
        return !NAO_RECICLA.includes(c);
      };
      let ativos=0, feriasHoje=0, projsColab=0, inop=0, parcial=0, totalEquip=0, projsEquip=0;
      const veteranos=[];
      const estabilidade=[];
      let advNoHistorico=0, reciclagemVencida=0, reciclagemSemData=0, voltamFerias=0, materialPendente=0, projsSemEquipe=0;
      const voltamDetalhe=[];
      const colabCountsAcc={};
      const equipPorProj={};
      // Detalhes para as listas expansíveis (lote B)
      const feriasDetalhe=[];        // {nome, projeto, retorno}
      const reciclVencidaNomes=[];   // {nome, projeto, cargo, ultima}
      const reciclSemDataNomes=[];   // {nome, projeto, cargo}
      const materialDetalhe={};      // { [pid]: qtd }
      await Promise.all(allProjects.map(async p=>{
        let eqData=null;
        try{ const snap=await getDoc(doc(db,"equipes",p.id)); if(snap.exists()) eqData=snap.data(); }catch(e){}
        if(!eqData){ try{ const l=localStorage.getItem(`equipe_${p.id}`); if(l) eqData=JSON.parse(l); }catch(e){} }
        if(eqData){
          const cols=(eqData.colaboradores||[]).filter(c=>c.status==="ativo");
          colabCountsAcc[p.id]=cols.length;
          if(cols.length>0) projsColab++; else projsSemEquipe++;
          ativos+=cols.length;
          (Array.isArray(eqData.ferias)?eqData.ferias:[]).forEach(f=>{
            if(f&&f.dataInicio&&f.dataRetorno&&f.dataInicio<=hoje&&hoje<=f.dataRetorno){
              feriasHoje++;
              const cc=cols.find(c=>c.id===f.colabId);
              feriasDetalhe.push({nome:cc?.nome||f.nome||"Colaborador", projeto:p.id, retorno:f.dataRetorno});
            }
            if(f&&f.dataRetorno){
              const ret=new Date(f.dataRetorno+"T12:00:00").getTime();
              if(!isNaN(ret)){ const dd=Math.round((ret-hojeMs)/DIA); if(dd>=0&&dd<=7){ voltamFerias++; voltamDetalhe.push({projeto:p.id, quando:f.dataRetorno}); } }
            }
          });
          cols.forEach(c=>{
            if(c.dataContratacao){
              const ini=new Date(c.dataContratacao+"T12:00:00").getTime();
              if(!isNaN(ini) && ini<=hojeMs){ const meses=Math.floor((hojeMs-ini)/(DIA*30.44)); if(meses>=0) veteranos.push({nome:c.nome||"—", projeto:p.id, cargo:c.cargo||"", turno:c.turno||"", meses}); }
            }
            if(fazReciclagem(c.cargo)){
              if(c.ultimaReciclagem){
                const ur=new Date(c.ultimaReciclagem+"T12:00:00").getTime();
                if(!isNaN(ur)){
                  if((hojeMs-ur) > RECICLAGEM_MESES*30.44*DIA){ reciclagemVencida++; reciclVencidaNomes.push({nome:c.nome||"—", projeto:p.id, cargo:c.cargo||"", ultima:c.ultimaReciclagem}); }
                } else { reciclagemSemData++; reciclSemDataNomes.push({nome:c.nome||"—", projeto:p.id, cargo:c.cargo||""}); }
              } else { reciclagemSemData++; reciclSemDataNomes.push({nome:c.nome||"—", projeto:p.id, cargo:c.cargo||""}); }
            }
            const hist=Array.isArray(c.historico)?c.historico:[];
            if(hist.some(h=>h && h.tipo==="Medida Disciplinar" && (h.detalhe==="Advertência"||h.detalhe==="Suspensão"))) advNoHistorico++;
            // Material/uniforme: solicitações ficam em colaborador.uniforme.solicitacoes (status "pendente").
            const solic = c.uniforme && Array.isArray(c.uniforme.solicitacoes) ? c.uniforme.solicitacoes : [];
            const qtdSolic = solic.filter(x=>x && x.status==="pendente").length;
            if(qtdSolic>0){ materialPendente += qtdSolic; materialDetalhe[p.id]=(materialDetalhe[p.id]||0)+qtdSolic; }
          });
          // Estabilidade: só desligamentos com data VÁLIDA e não-futura, nos últimos 90 dias.
          const temDesligadosField = Array.isArray(eqData.desligados);
          const desl90 = temDesligadosField ? desligadosUnicos(eqData.desligados, cols).unicos.filter(d=>{
            if(!d||!d.desligadoEm||ehTransferencia(d)) return false; // transferência não entra na estabilidade
            const de=new Date(d.desligadoEm).getTime();
            return !isNaN(de) && de<=hojeMs && (hojeMs-de) <= 90*DIA;
          }).length : 0;
          // Projetos sem efetivo ativo ficam FORA do ranking de estabilidade.
          if(cols.length>0) estabilidade.push({pid:p.id, nome:p.name||p.id, desligados90d:desl90, ativos:cols.length, temDados:temDesligadosField});
        } else {
          projsSemEquipe++;
        }
        const getCacheEqp = (pid)=>{ try{ const l=localStorage.getItem(`equipamentos_${pid}`); return l?JSON.parse(l):null; }catch(e){ return null; } };
        const { data: eqpData } = await loadEquipData(p.id, { db, doc, getDoc, getCache: getCacheEqp });
        if(eqpData){
          const c = contarEquip(eqpData);
          if(c.total>0){ totalEquip += c.total; inop += c.inop; parcial += c.parcial; projsEquip++; equipPorProj[p.id] = { total:c.total, inop:c.inop, parcial:c.parcial }; }
        }
      }));
      veteranos.sort((a,b)=>b.meses-a.meses);
      estabilidade.forEach(e=>{ e.taxa = e.ativos>0 ? e.desligados90d/e.ativos : 0; });
      estabilidade.sort((a,b)=> (a.taxa-b.taxa) || (a.desligados90d-b.desligados90d));
      if(alive) setColabCounts(colabCountsAcc);
      if(alive) setDashStats({
        ativos, feriasHoje, projsColab, inop, parcial, totalEquip, projsEquip, equipPorProj,
        veteranos,                                  // lista completa (cascata mostra todos)
        estabilidade,
        advNoHistorico, reciclagemVencida, reciclagemSemData, voltamFerias, materialPendente, projsSemEquipe,
        voltamDetalhe: voltamDetalhe.slice(0,5),
        feriasDetalhe, reciclVencidaNomes, reciclSemDataNomes, materialDetalhe,
      });
    })();
    return ()=>{ alive=false; };
  },[]);

  // ── Bifurcação de acesso ──────────────────────────────────────────────
  // Sessão de LÍDER (nível "equipe"): abre o Painel do Líder escopado ao
  // próprio projeto — sem seletor, sem PIN novo, sem métricas globais.
  // Gerencial/demo NÃO entram aqui (getScopedProjectId retorna null) e
  // seguem para a visão global abaixo, byte a byte inalterada.
  const _liderPid = getScopedProjectId();
  if(_liderPid && !hasGerencial()) {
    return <PainelLider projectId={_liderPid} dark={dark}
      onBack={onBack} onToggleTheme={onToggleTheme}
      onEquipe={(pid)=>onEquipe(PROJECTS[pid] || { id:pid })}
      onEquipamentos={(pid)=>onEquipamentos(PROJECTS[pid] || { id:pid })}/>;
  }

  // BARREIRA DE SESSÃO: sem sessão gerencial/demo E sem sessão de líder, a aba
  // Registros NÃO abre a visão global. Pede o PIN (gerencial, demo ou de
  // projeto). PIN de projeto cria sessão de líder → remonta no PainelLider.
  if(!hasGerencial() && !getScopedProjectId()) {
    const bg=dark?"#04080f":"#f1f5f9";
    const cardBg=dark?"#060c18":"#ffffff";
    const border=dark?"#0f172a":"#e2e8f0";
    const txt=dark?"#f1f5f9":"#0f172a";
    const txt2=dark?"#64748b":"#94a3b8";
    const tentar=async ()=>{ const r=await checkPinAnyProject(entradaPin); if(r){ setEntradaPin(""); setEntradaErr(false); setLiderNonce(n=>n+1); } else setEntradaErr(true); };
    return (
      <div style={{minHeight:"100vh",background:bg,display:"flex",justifyContent:"center",alignItems:"center",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif"}}>
        <div style={{background:cardBg,border:`1px solid ${border}`,borderRadius:16,padding:"28px 24px",maxWidth:320,width:"100%",textAlign:"center",margin:16}}>
          <div style={{marginBottom:8,display:"flex",justifyContent:"center"}}><img src="/icones/modulos/pin.svg" alt="" width={72} height={72} draggable={false}/></div>
          <div style={{fontSize:16,fontWeight:800,color:txt,marginBottom:4}}>Registros</div>
          <div style={{fontSize:12,color:txt2,marginBottom:20}}>Insira o PIN gerencial ou o PIN do seu projeto</div>
          <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={entradaPin}
            onChange={e=>{setEntradaPin(e.target.value);setEntradaErr(false);}}
            onKeyDown={e=>{ if(e.key==="Enter") tentar(); }}
            style={{width:"100%",background:dark?"#020510":"#fff",border:`1px solid ${entradaErr?"#ef4444":border}`,borderRadius:7,color:txt,padding:"12px",fontSize:22,letterSpacing:10,textAlign:"center",boxSizing:"border-box",outline:"none",marginBottom:8}}/>
          {entradaErr && <div role="alert" style={{fontSize:12,color:"#ef4444",marginBottom:8}}>PIN incorreto</div>}
          <div style={{display:"flex",gap:8}}>
            <button onClick={onBack} style={{flex:1,background:dark?"#060c18":"#f8fafc",color:txt2,border:`1px solid ${border}`,borderRadius:10,padding:"12px",fontSize:13,fontWeight:600,cursor:"pointer"}}>← Início</button>
            <button onClick={tentar} style={{flex:1,background:"linear-gradient(135deg,#1d4ed8,#1e40af)",color:"#fff",border:"none",borderRadius:10,padding:"12px",fontSize:13,fontWeight:700,cursor:"pointer"}}>Entrar</button>
          </div>
        </div>
      </div>
    );
  }

  // Gerencial escolheu um projeto na lista de material: abre o MESMO Painel do
  // Líder daquele projeto (mesma visão que o líder vê), com botão de PDF em lote.
  if(gerVerProjeto && hasGerencial()) {
    return <PainelLider projectId={gerVerProjeto} dark={dark}
      onBack={()=>setGerVerProjeto(null)} onToggleTheme={onToggleTheme}
      onEquipe={(pid)=>onEquipe(PROJECTS[pid] || { id:pid })}
      onEquipamentos={(pid)=>onEquipamentos(PROJECTS[pid] || { id:pid })}/>;
  }

  if(subScreen==="colaboradores" && selProject) {
    return (
      <EquipeReadOnly project={selProject} dark={dark} stored={stored}
        onBack={()=>{ setSelProject(null); if(viaCascata){ setSubScreen(null); setViaCascata(false); } }}
        onToggleTheme={onToggleTheme}
        onOpenFull={()=>onEquipe(selProject)}/>
    );
  }

  if(subScreen==="equipamentos" && !equipPinAuth && !hasGerencial()) {
    const bg=dark?"#04080f":"#f1f5f9";
    const cardBg=dark?"#060c18":"#ffffff";
    const border=dark?"#0f172a":"#e2e8f0";
    const txt=dark?"#f1f5f9":"#0f172a";
    const txt2=dark?"#64748b":"#94a3b8";
    return (
      <div style={{minHeight:"100vh",background:bg,display:"flex",justifyContent:"center",alignItems:"center",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif"}}>
        <div style={{background:cardBg,border:`1px solid ${border}`,borderRadius:16,padding:"28px 24px",maxWidth:320,width:"100%",textAlign:"center",margin:16}}>
          <div style={{fontSize:32,marginBottom:8}}><Ico n="escudo"/></div>
          <div style={{fontSize:16,fontWeight:800,color:txt,marginBottom:4}}>Equipamentos</div>
          <div style={{fontSize:12,color:txt2,marginBottom:20}}>PIN gerencial ou o PIN do seu projeto</div>
          <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={equipPinInput}
            onChange={e=>{setEquipPinInput(e.target.value);setEquipPinErr(false);}}
            onKeyDown={async e=>{if(e.key==="Enter"){const r=await checkPinAnyProject(equipPinInput); if(r){ if(r.level==="lider"){ setEquipPinInput(""); setLiderNonce(n=>n+1); } else { setEquipPinAuth(true); } } else setEquipPinErr(true);}}}
            style={{width:"100%",background:dark?"#020510":"#fff",border:`1px solid ${equipPinErr?"#ef4444":border}`,borderRadius:7,color:txt,padding:"12px",fontSize:22,letterSpacing:10,textAlign:"center",boxSizing:"border-box",outline:"none",marginBottom:8}}/>
          {equipPinErr && <div role="alert" style={{fontSize:12,color:"#ef4444",marginBottom:8}}>PIN incorreto</div>}
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>{setSubScreen(null);setEquipPinInput("");setEquipPinErr(false);}}
              style={{flex:1,background:dark?"#060c18":"#f8fafc",color:txt2,border:`1px solid ${border}`,borderRadius:10,padding:"12px",fontSize:13,fontWeight:600,cursor:"pointer"}} aria-label="Voltar">
              ← Voltar
            </button>
            <button onClick={async ()=>{const r=await checkPinAnyProject(equipPinInput); if(r){ if(r.level==="lider"){ setEquipPinInput(""); setLiderNonce(n=>n+1); } else { setEquipPinAuth(true); } } else setEquipPinErr(true);}}
              style={{flex:1,background:"linear-gradient(135deg,#1d4ed8,#1e40af)",color:"#fff",border:"none",borderRadius:10,padding:"12px",fontSize:13,fontWeight:700,cursor:"pointer"}}>
              Entrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if(subScreen==="equipamentos" && (equipPinAuth||hasGerencial())) {
    return <EquipamentosListagem dark={dark} stored={stored} onToggleTheme={onToggleTheme}
      onBack={()=>{setSubScreen(null);setEquipPinAuth(false);setEquipPinInput("");}}
      onOpenEquip={onEquipamentos}/>;
  }

  if(subScreen==="colaboradores" && !pinAuth && !hasGerencial()) {
    return (
      <div style={{ minHeight:"100vh", background:bg, display:"flex", justifyContent:"center", alignItems:"center", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif" }}>
        <div style={{ background:cardBg, border:`1px solid ${border}`, borderRadius:16, padding:"28px 24px", maxWidth:320, width:"100%", textAlign:"center", margin:16 }}>
          <div style={{ marginBottom:8, display:"flex", justifyContent:"center" }}><img src="/icones/modulos/pin.svg" alt="" width={72} height={72} draggable={false}/></div>
          <div style={{ fontSize:16, fontWeight:800, color:txt, marginBottom:4 }}>Área Restrita</div>
          <div style={{ fontSize:12, color:txt2, marginBottom:20 }}>Insira o PIN gerencial ou o PIN do seu projeto</div>
          <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={pinInput}
            onChange={e=>{ setPinInput(e.target.value); setPinErr(false); }}
            onKeyDown={async e=>{ if(e.key==="Enter"){ const r=await checkPinAnyProject(pinInput); if(r){ if(r.level==="lider"){ setPinInput(""); setLiderNonce(n=>n+1); } else { setPinAuth(true); } } else setPinErr(true); } }}
            style={{ width:"100%", background:dark?"#020510":"#fff", border:`1px solid ${pinErr?"#ef4444":border}`, borderRadius:7, color:txt, padding:"12px", fontSize:22, letterSpacing:10, textAlign:"center", boxSizing:"border-box", outline:"none", marginBottom:8 }}/>
          {pinErr && <div role="alert" style={{ fontSize:12, color:"#ef4444", marginBottom:8 }}>PIN incorreto</div>}
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={()=>{ setSubScreen(null); setPinInput(""); setPinErr(false); }}
              style={{ flex:1, background:dark?"#060c18":"#f8fafc", color:txt2, border:`1px solid ${border}`, borderRadius:10, padding:"12px", fontSize:13, fontWeight:600, cursor:"pointer" }} aria-label="Voltar">
              ← Voltar
            </button>
            <button onClick={async ()=>{ const r=await checkPinAnyProject(pinInput); if(r){ if(r.level==="lider"){ setPinInput(""); setLiderNonce(n=>n+1); } else { setPinAuth(true); } } else setPinErr(true); }}
              style={{ flex:1, background:"linear-gradient(135deg,#1d4ed8,#1e40af)", color:"#fff", border:"none", borderRadius:10, padding:"12px", fontSize:13, fontWeight:700, cursor:"pointer" }}>
              Entrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if(subScreen==="colaboradores") {
    return (
      <div style={{ minHeight:"100vh", background:bg, display:"flex", justifyContent:"center", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif" }}>
        <div style={{ width:"100%", maxWidth:480, display:"flex", flexDirection:"column" }}>
          <div style={{ position:"sticky", top:0, zIndex:10, background:hdrBg, borderBottom:`1px solid ${hdrBorder}`, padding:"14px 16px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <button onClick={()=>setSubScreen(null)} style={backBtn} aria-label="Voltar">← Voltar</button>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:15, fontWeight:800, color:txt }}><Ico n="usuarios"/> Colaboradores</div>
                <div style={{ fontSize:11, color:txt2 }}>Selecione o projeto</div>
              </div>
              <button onClick={onToggleTheme} style={{ background:"transparent", border:`1px solid ${border}`, borderRadius:8, padding:"5px 10px", cursor:"pointer", fontSize:14, color:txt2 }} aria-label="Alternar tema claro/escuro">{iconeTema()}</button>
            </div>
          </div>
          <div style={{ padding:"14px 16px", display:"flex", flexDirection:"column", gap:8 }}>
            {allProjects.map(p => {
              const hist = stored[p.id]?.history ?? [];
              const colabCount = (p.id in colabCounts) ? colabCounts[p.id] : null;
              return (
                <button key={p.id} onClick={()=>{ setSelProject(p); }}
                  style={{ background:cardBg, border:`1px solid ${colabCount>0?"#0ea5e944":border}`, borderRadius:12, padding:"14px 16px", cursor:"pointer", textAlign:"left", display:"flex", alignItems:"center", gap:12 }}>
                  <div style={{ width:42, height:42, borderRadius:10, background: dark?"#0f172a":"#f1f5f9", border:`1px solid ${border}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                    <span style={{ fontSize:18 }}><Ico n="usuarios"/></span>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:800, color:txt }}>{p.id}</div>
                    <div style={{ fontSize:11, color:txt2 }}>{p.name||""}</div>
                  </div>
                  {colabCount!==null && colabCount>0
                    ? <span style={{ fontSize:11, fontWeight:700, color:"#0ea5e9", background:"#001a2e", padding:"3px 10px", borderRadius:8, flexShrink:0 }}>{colabCount} ativo(s)</span>
                    : <span style={{ color:txt2, fontSize:16 }}>›</span>
                  }
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight:"100vh", background:bg, display:"flex", justifyContent:"center", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif" }}>
      <div style={{ width:"100%", maxWidth:480, display:"flex", flexDirection:"column" }}>
        <div style={{ position:"sticky", top:0, zIndex:10, background:hdrBg, borderBottom:`1px solid ${hdrBorder}`, padding:"14px 16px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <button onClick={onBack} style={backBtn} aria-label="Voltar ao início">← Início</button>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:15, fontWeight:800, color:txt }}><Ico n="prancheta"/> Registros</div>
              <div style={{ fontSize:11, color:txt2 }}>Colaboradores e Acessos</div>
            </div>
            <button onClick={onToggleTheme} style={{ background:"transparent", border:`1px solid ${border}`, borderRadius:8, padding:"5px 10px", cursor:"pointer", fontSize:14, color:txt2 }} aria-label="Alternar tema claro/escuro">{iconeTema()}</button>
          </div>
        </div>

        <div style={{ padding:"16px", display:"flex", flexDirection:"column", gap:12 }}>
          <style>{`@keyframes regPulse{0%,100%{opacity:1}50%{opacity:.4}}@keyframes mkFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}@keyframes mkBadgePulse{0%,100%{opacity:1}50%{opacity:.55}}`}</style>
          {(()=>{
            const st = dashStats;
            const disp = st&&st.ativos>0 ? Math.round(((st.ativos-st.feriasHoje)/st.ativos)*100) : null;
            const okPct = st&&st.totalEquip>0 ? Math.round(((st.totalEquip-st.inop-st.parcial)/st.totalEquip)*100) : null;
            const Badge = ({cor,pulse,children}) => (
              <span style={{fontSize:11,fontWeight:800,color:cor,background:cor+"1c",border:`1px solid ${cor}44`,padding:"3px 10px",borderRadius:7,animation:pulse?"mkBadgePulse 1.8s ease-in-out infinite":"none"}}>{children}</span>
            );
            const Bar = ({pct,cor}) => (
              <div style={{width:"100%",height:5,borderRadius:3,background:dark?"#0a0f1e":"#e2e8f0",overflow:"hidden",marginTop:9}}>
                <div style={{width:`${pct}%`,height:"100%",borderRadius:3,background:`linear-gradient(90deg,${cor}99,${cor})`,boxShadow:`0 0 8px ${cor}55`,transition:"width .5s ease"}}/>
              </div>
            );
            return (<>
            {hasGerencial() && <PainelMapasEquipe dark={dark} nomeProj={(pid)=>PROJECTS[pid]?.name?`${pid} · ${PROJECTS[pid].name}`:pid}/>}
            {hasGerencial() && onRd && (
              <button onClick={onRd} style={{ width:"100%", textAlign:"left", background:dark?"linear-gradient(135deg,#1c1407,#060c18)":cardBg, border:`2px solid ${dark?"#b4530955":"#f59e0b55"}`, borderRadius:16, padding:"14px 18px", cursor:"pointer", display:"flex", alignItems:"center", gap:12, animation:"mkFadeIn .35s ease both" }}>
                <div style={{ fontSize:22, color:"#f59e0b", display:"flex" }}><Ico n="calendario"/></div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:15, fontWeight:800, color:txt }}>MK RD · Relatório Diário</div>
                  <div style={{ fontSize:11, color:txt2, marginTop:1 }}>Trechos do dia · km · pedágios · visitas com GPS</div>
                </div>
                <span style={{ color:txt2, fontSize:18 }}>›</span>
              </button>
            )}
            {hasGerencial() && <ExportarOlam dark={dark}/>}
            {hasGerencial() && (()=>{
              const GRUPOS_PROJ = [
                { key:"golgi",   label:"Golgi",   cor:"#1d4ed8", ids:["P601","P602","P604","P605","P606","P607"] },
                { key:"mega",    label:"Mega",    cor:"#0ea5e9", ids:["P311A","P311B"] },
                { key:"klog",    label:"Klog",    cor:"#16a34a", ids:["P505"] },
                { key:"jatinox", label:"Jatinox", cor:"#7c3aed", ids:["P260A","P260B","P260C"] },
              ];
              const nomeProj = (pid)=> (PROJECTS[pid]?.name || pid);
              const rowBorderP = `1px solid ${dark?"#0f172a":"#eef2f7"}`;
              return (
                <div style={{ background:dark?"linear-gradient(135deg,#07101f,#060c18)":cardBg, border:`2px solid ${dark?"#334155":"#e2e8f0"}`, borderRadius:16, padding:"14px 18px", animation:"mkFadeIn .35s ease both" }}>
                  <div onClick={()=>toggleRh("projetos")} style={{ display:"flex", alignItems:"center", gap:10, cursor:"pointer" }}>
                    <div style={{ fontSize:22, color:dark?"#94a3b8":"#475569", display:"flex" }}><Ico n="pasta"/></div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:15, fontWeight:800, color:txt }}>Projetos</div>
                      <div style={{ fontSize:11, color:txt2, marginTop:1 }}>Abrir o painel de um projeto (visão do líder)</div>
                    </div>
                    <span style={{ fontSize:11, color:txt2, display:"inline-block", transform:rhExpand.projetos?"rotate(90deg)":"none", transition:"transform .15s", flexShrink:0 }}>▶</span>
                  </div>
                  {rhExpand.projetos && (
                    <div style={{ marginTop:10 }}>
                      {GRUPOS_PROJ.map(g=>(
                        <div key={g.key} style={{ marginBottom:8 }}>
                          <div style={{ fontSize:9, fontWeight:800, color:g.cor, textTransform:"uppercase", letterSpacing:.8, marginBottom:4 }}>{g.label}</div>
                          {g.ids.map(pid=>(
                            <div key={pid} onClick={()=>setGerVerProjeto(pid)}
                              style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 8px", borderBottom:rowBorderP, cursor:"pointer", borderRadius:8 }}>
                              <span style={{ width:7, height:7, borderRadius:"50%", background:g.cor, flexShrink:0 }}/>
                              <div style={{ flex:1, fontSize:12.5, color:txt, fontWeight:600 }}>{pid} <span style={{ color:txt2, fontWeight:400 }}>— {nomeProj(pid)}</span></div>
                              <span style={{ color:txt2, fontSize:16 }}>›</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {(()=>{
              const ger = hasGerencial();
              const aberto = ger && !!rhExpand.colab;
              const abrirLista = ()=>{ setViaCascata(false); setPinAuth(false); setPinInput(""); setPinErr(false); setSubScreen("colaboradores"); };
              const resumo = st ? `${st.ativos} ativo(s) · ${st.feriasHoje} em férias${disp!==null?` · ${disp}% disponível`:""}` : "Carregando equipes...";
              return (
                <div style={{ background:dark?"linear-gradient(135deg,#07101f,#060c18)":cardBg, border:`2px solid ${dark?"#0ea5e94d":"#bae6fd"}`, borderRadius:16, padding:"14px 18px",
                  boxShadow:dark?"0 0 16px #0ea5e918, inset 0 1px 0 #0ea5e922":"none", animation:"mkFadeIn .35s ease both" }}>
                  <div onClick={ger?()=>toggleRh("colab"):abrirLista} style={{display:"flex",alignItems:"center",gap:14,cursor:"pointer"}}>
                    <IconeModulo n="usuarios" cor="#0ea5e9" arq="equipe" bg={dark?"#001a2e":"#e0f2fe"} txt={dark?"#38bdf8":"#0369a1"}/>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:16, fontWeight:800, color:dark?"#0ea5e9":"#0369a1" }}>Colaboradores</div>
                      <div style={{ fontSize:11, color:txt2, marginTop:2 }}>{ger?resumo:(st?`${st.projsColab} projeto(s) com equipe cadastrada`:"Carregando equipes...")}</div>
                    </div>
                    {ger
                      ? <span style={{ fontSize:11, color:txt2, display:"inline-block", transform:aberto?"rotate(90deg)":"none", transition:"transform .15s", flexShrink:0 }}>▶</span>
                      : <span style={{ color:txt2, fontSize:20, flexShrink:0 }}>›</span>}
                  </div>
                  {aberto && st && (
                    <div style={{ marginTop:11 }}>
                      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                        <Badge cor="#22c55e"><Ico n="pontoVerde"/> {st.ativos} ativo(s)</Badge>
                        <Badge cor="#0ea5e9"><Ico n="guardachuva"/> {st.feriasHoje} em férias</Badge>
                      </div>
                      {disp!==null && (<>
                        <Bar pct={disp} cor="#0ea5e9"/>
                        <div style={{display:"flex",justifyContent:"space-between",marginTop:3,marginBottom:8}}>
                          <span style={{fontSize:9,color:txt2,fontWeight:700}}>DISPONIBILIDADE HOJE</span>
                          <span style={{fontSize:9,fontWeight:800,color:"#0ea5e9"}}>{disp}%</span>
                        </div>
                      </>)}
                      {allProjects.map(p=>{
                        const n = (p.id in colabCounts) ? colabCounts[p.id] : null;
                        return (
                          <div key={p.id} onClick={()=>{ setViaCascata(true); setSelProject(p); setSubScreen("colaboradores"); }}
                            style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 8px", borderBottom:`1px solid ${dark?"#0f172a":"#eef2f7"}`, cursor:"pointer" }}>
                            <span style={{ width:7, height:7, borderRadius:"50%", background:n>0?"#0ea5e9":"#334155", flexShrink:0 }}/>
                            <div style={{ flex:1, fontSize:12.5, color:txt, fontWeight:600 }}>{p.id} <span style={{ color:txt2, fontWeight:400 }}>— {p.name||""}</span></div>
                            {totalQuadro(p.id)>0
                              ? <span style={{ fontSize:10.5, fontWeight:700, color:(n||0)<totalQuadro(p.id)?"#f59e0b":"#0ea5e9" }}><LedVaga vagas={totalQuadro(p.id)-(n||0)} tamanho={7}/>{n||0}/{totalQuadro(p.id)}{(n||0)<totalQuadro(p.id)?` · ${totalQuadro(p.id)-(n||0)} vaga(s)`:""}</span>
                              : (n>0 ? <span style={{ fontSize:10.5, fontWeight:700, color:"#0ea5e9" }}>{n} ativo(s)</span> : null)}
                            <span style={{ color:txt2, fontSize:16 }}>›</span>
                          </div>
                        );
                      })}
                      <button type="button" disabled={matrizGerando} onClick={async()=>{
                        setMatrizGerando(true);
                        try{
                          const ocupacoes=await carregarOcupacoes(async pid=>{
                            try{ const snap=await getDoc(doc(db,"equipes",pid)); if(snap.exists()) return snap.data(); }catch(e){}
                            try{ const l=localStorage.getItem(`equipe_${pid}`); if(l) return JSON.parse(l); }catch(e){}
                            return null;
                          });
                          const nomes=Object.fromEntries(ORDEM_PROJETOS.map(pid=>[pid,PROJECTS[pid]?.name||""]));
                          const hoje=new Date();
                          abrirParaImpressao(montarMatrizEfetivo({ nomes, ocupacoes, hoje }), `matriz_efetivo_${hoje.toLocaleDateString("sv-SE")}.html`);
                        } finally { setMatrizGerando(false); }
                      }} style={{ width:"100%", marginTop:10, background:"#0369a1", color:"#fff", border:"none", borderRadius:10, padding:"11px", fontSize:13, fontWeight:700, cursor:"pointer", opacity:matrizGerando?.6:1 }}>{matrizGerando?"Gerando...":"Matriz de efetivo (PDF) — postos, escalas e vagas"}</button>
                    </div>
                  )}
                </div>
              );
            })()}

{/* ══ CENTRAL DE RECURSOS — RH (somente leitura, atrás do PIN gerencial) ══ */}
            {hasGerencial() && st && (st.advNoHistorico>0||st.reciclagemVencida>0||st.reciclagemSemData>0||st.voltamFerias>0||st.materialPendente>0||st.projsSemEquipe>0) && (()=>{
              const rowBorder=`1px solid ${dark?"#0c1524":"#eef2f7"}`;
              const chev=(open)=>(<span style={{fontSize:11,color:txt2,transition:"transform .15s",display:"inline-block",transform:open?"rotate(90deg)":"none",flexShrink:0}}>▶</span>);
              const subItem=(nome,proj,extra)=>(<div style={{display:"flex",alignItems:"baseline",gap:8,padding:"4px 0 4px 16px",fontSize:11}}>
                <span style={{color:txt,fontWeight:600,flex:1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{nome}</span>
                <span style={{color:txt2,fontSize:10,flexShrink:0}}>{proj}{extra?` · ${extra}`:""}</span>
              </div>);
              return (
              <div style={{background:dark?"#070d18":cardBg,border:`1px solid ${dark?"#0ea5e922":"#bae6fd"}`,borderRadius:14,padding:"14px 16px"}}>
                <div style={{fontSize:9,color:txt2,fontWeight:800,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}><Ico n="raio"/> Requer atenção</div>

                {st.voltamFerias>0&&<div style={{borderBottom:rowBorder}}>
                  <div onClick={()=>toggleRh("volta")} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",cursor:"pointer"}}>
                    <span style={{width:7,height:7,borderRadius:"50%",background:"#38bdf8",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>{st.voltamFerias} volta(m) de férias em 7 dias</b><div style={{fontSize:10,color:txt2,marginTop:1}}>{[...new Set((st.voltamDetalhe||[]).map(v=>v.projeto))].join(" · ")} — planejar escala</div></div>{chev(rhExpand.volta)}</div>
                  {rhExpand.volta&&<div style={{paddingBottom:6}}>{(st.voltamDetalhe||[]).map((v,i)=>subItem("Retorno "+new Date(v.quando+"T12:00:00").toLocaleDateString("pt-BR"),v.projeto,null))}</div>}
                </div>}

                {st.feriasHoje>0&&<div style={{borderBottom:rowBorder}}>
                  <div onClick={()=>toggleRh("ferias")} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",cursor:"pointer"}}>
                    <span style={{width:7,height:7,borderRadius:"50%",background:"#38bdf8",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>{st.feriasHoje} em férias hoje</b><div style={{fontSize:10,color:txt2,marginTop:1}}>toque para ver quem</div></div>{chev(rhExpand.ferias)}</div>
                  {rhExpand.ferias&&<div style={{paddingBottom:6}}>{(st.feriasDetalhe||[]).map((f,i)=>subItem(f.nome,f.projeto,"volta "+new Date(f.retorno+"T12:00:00").toLocaleDateString("pt-BR")))}</div>}
                </div>}

                {st.advNoHistorico>0&&<div style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",borderBottom:rowBorder}}>
                  <span style={{width:7,height:7,borderRadius:"50%",background:"#f59e0b",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>{st.advNoHistorico} colaborador(es) com medida disciplinar no histórico</b><div style={{fontSize:10,color:txt2,marginTop:1}}>registro histórico — verificar vigência caso a caso</div></div><span style={{fontSize:13,fontWeight:800,color:"#f59e0b"}}>{st.advNoHistorico}</span></div>}

                {st.reciclagemVencida>0&&<div style={{borderBottom:rowBorder}}>
                  <div onClick={()=>toggleRh("recV")} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",cursor:"pointer"}}>
                    <span style={{width:7,height:7,borderRadius:"50%",background:"#ef4444",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>{st.reciclagemVencida} reciclagem(ns) vencida(s)</b><div style={{fontSize:10,color:txt2,marginTop:1}}>+24 meses da última (ciclo legal de 2 anos) — só vigilantes — agendar</div></div>{chev(rhExpand.recV)}<span style={{fontSize:13,fontWeight:800,color:"#ef4444",marginLeft:6}}>{st.reciclagemVencida}</span></div>
                  {rhExpand.recV&&<div style={{paddingBottom:6}}>{(st.reciclVencidaNomes||[]).map((r,i)=>subItem(r.nome,r.projeto,r.cargo))}</div>}
                </div>}

                {st.reciclagemSemData>0&&<div style={{borderBottom:rowBorder}}>
                  <div onClick={()=>toggleRh("recS")} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",cursor:"pointer"}}>
                    <span style={{width:7,height:7,borderRadius:"50%",background:"#64748b",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>{st.reciclagemSemData} sem data de reciclagem</b><div style={{fontSize:10,color:txt2,marginTop:1}}>vigilantes sem registro — agendar</div></div>{chev(rhExpand.recS)}<span style={{fontSize:13,fontWeight:800,color:"#64748b",marginLeft:6}}>{st.reciclagemSemData}</span></div>
                  {rhExpand.recS&&<div style={{paddingBottom:6}}>{(st.reciclSemDataNomes||[]).map((r,i)=>subItem(r.nome,r.projeto,r.cargo))}</div>}
                </div>}

                {st.materialPendente>0&&<div style={{borderBottom:rowBorder}}>
                  <div onClick={()=>toggleRh("mat")} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0",cursor:"pointer"}}>
                    <span style={{width:7,height:7,borderRadius:"50%",background:"#f59e0b",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>Material tático pendente</b><div style={{fontSize:10,color:txt2,marginTop:1}}>{st.materialPendente} solicitação(ões) de uniforme/material em aberto</div></div>{chev(rhExpand.mat)}<span style={{fontSize:13,fontWeight:800,color:"#f59e0b",marginLeft:6}}>{st.materialPendente}</span></div>
                  {rhExpand.mat&&<div style={{paddingBottom:6}}>{Object.entries(st.materialDetalhe||{}).sort((a,b)=>b[1]-a[1]).map(([pid,q],i)=>(<div key={i} onClick={()=>onEquipe({...(PROJECTS[pid]||{id:pid}),abrirEm:"aprovacoes"})} style={{cursor:"pointer"}}>{subItem(pid,"",q+" solicitação(ões) ›")}</div>))}</div>}
                </div>}

                {st.projsSemEquipe>0&&<div style={{display:"flex",alignItems:"center",gap:9,padding:"8px 0"}}>
                  <span style={{width:7,height:7,borderRadius:"50%",background:"#ef4444",flexShrink:0}}/><div style={{flex:1,fontSize:12,color:txt}}><b>{st.projsSemEquipe} projeto(s) sem efetivo ativo</b><div style={{fontSize:10,color:txt2,marginTop:1}}>nenhum colaborador ativo cadastrado</div></div></div>}
              </div>);
            })()}

            {hasGerencial() && st && st.veteranos?.length>0 && (()=>{
              const lista = rhExpand.vetAll ? st.veteranos : st.veteranos.slice(0,8);
              return (
              <div style={{background:dark?"#070d18":cardBg,border:`1px solid ${dark?"#0ea5e922":"#bae6fd"}`,borderRadius:14,padding:"14px 16px"}}>
                <div style={{fontSize:9,color:txt2,fontWeight:800,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}><Ico n="estrela"/> Veteranos — tempo de casa</div>
                {lista.map((v,i)=>{
                  const anos=Math.floor(v.meses/12), resto=v.meses%12;
                  const tempo=anos>0?`${anos}a ${resto}m`:`${resto}m`;
                  const estrelas=v.meses>=60?"⭐⭐⭐":v.meses>=36?"⭐⭐":v.meses>=12?"⭐":"";
                  return (<div key={i} onClick={()=>{ const pj=allProjects.find(x=>x.id===v.projeto); if(pj){ setSelProject(pj); setSubScreen("colaboradores"); } }} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:i<lista.length-1?`1px solid ${dark?"#0c1524":"#eef2f7"}`:"none",cursor:"pointer"}}>
                    <div style={{width:26,height:26,borderRadius:"50%",background:dark?"#0c1a2e":"#e0f2fe",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:txt2,flexShrink:0,fontWeight:700}}>{i+1}</div>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:600,color:txt,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{v.nome}</div><div style={{fontSize:10,color:txt2}}>{v.projeto}{v.cargo?` · ${v.cargo}`:""}{v.turno?` · ${v.turno}`:""}</div></div>
                    <span style={{fontSize:11,letterSpacing:1,flexShrink:0}}>{estrelas}</span>
                    <span style={{fontSize:10,color:txt2,width:46,textAlign:"right",flexShrink:0,fontVariantNumeric:"tabular-nums"}}>{tempo}</span>
                  </div>);
                })}
                {st.veteranos.length>8&&<div onClick={()=>toggleRh("vetAll")} style={{textAlign:"center",fontSize:11,color:"#38bdf8",fontWeight:700,cursor:"pointer",padding:"7px 0 2px"}}>{rhExpand.vetAll?"▲ ver menos":`▼ ver todos (${st.veteranos.length})`}</div>}
                <div style={{fontSize:9,color:txt2,marginTop:8,fontStyle:"italic"}}><Ico n="estrela"/> 1 ano+ · <Ico n="estrela"/><Ico n="estrela"/> 3 anos+ · <Ico n="estrela"/><Ico n="estrela"/><Ico n="estrela"/> 5 anos+ · toque num nome para abrir o arquivo pessoal</div>
              </div>);
            })()}

            {hasGerencial() && st && st.estabilidade?.some(e=>e.temDados) && (()=>{
              const comDados = st.estabilidade.filter(e=>e.temDados);
              const piorPrimeiro = [...comDados].sort((a,b)=> (b.taxa-a.taxa) || (b.desligados90d-a.desligados90d));
              const lista = rhExpand.movPior ? piorPrimeiro : comDados.slice(0,8);
              return (
              <div style={{background:dark?"#070d18":cardBg,border:`1px solid ${dark?"#0ea5e922":"#bae6fd"}`,borderRadius:14,padding:"14px 16px"}}>
                <div style={{fontSize:9,color:txt2,fontWeight:800,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}><Ico n="escudo"/> Movimentação de equipe (90d) — {rhExpand.movPior?"maior no topo":"menor no topo"}</div>
                {lista.map((e,i)=>{
                  const cor=e.desligados90d===0?"#22c55e":e.taxa<=0.1?"#84cc16":e.taxa<=0.25?"#f59e0b":"#ef4444";
                  const pctBar=100-Math.min(80,Math.round(e.taxa*160));
                  return (<div key={i} style={{display:"flex",alignItems:"center",gap:9,padding:"5px 0"}}>
                    <span style={{fontSize:11,fontWeight:800,color:cor,width:52,flexShrink:0}}>{e.pid}</span>
                    <div style={{flex:1,height:7,background:dark?"#0c1524":"#e2e8f0",borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${pctBar}%`,background:cor,borderRadius:4}}/></div>
                    <span style={{fontSize:10,color:txt2,width:110,textAlign:"right",flexShrink:0}}>{e.desligados90d} desligam. / {e.ativos} ativos</span>
                  </div>);
                })}
                <div onClick={()=>toggleRh("movPior")} style={{textAlign:"center",fontSize:11,color:"#38bdf8",fontWeight:700,cursor:"pointer",padding:"7px 0 2px"}}>{rhExpand.movPior?"▲ ver menor movimentação":"▼ ver maior movimentação (turnover)"}</div>
                {st.estabilidade.some(e=>!e.temDados)&&<div style={{fontSize:9,color:txt2,marginTop:6}}>Sem registro de desligamentos: {st.estabilidade.filter(e=>!e.temDados).map(e=>e.pid).join(", ")}</div>}
                <div style={{fontSize:9,color:txt2,marginTop:6,fontStyle:"italic"}}>Desligamentos registrados ÷ efetivo ativo, últimos 90 dias. Não representa rotatividade histórica completa.</div>
              </div>);
            })()}

            {(()=>{
              const ger = hasGerencial();
              const aberto = ger && !!rhExpand.equip;
              const abrirLista = ()=>{setEquipPinAuth(false);setEquipPinInput("");setEquipPinErr(false);setSubScreen("equipamentos");};
              const corOk = okPct===null?"#22c55e":okPct>=90?"#22c55e":okPct>=70?"#f59e0b":"#ef4444";
              const resumoEq = !st ? "Carregando inventário..." : ger
                ? `${st.totalEquip} equipamento(s) · ${st.inop>0||st.parcial>0?`${st.inop} inop · ${st.parcial} parcial`:"tudo operacional"}${okPct!==null?` · ${okPct}%`:""}`
                : `${st.projsEquip} projeto(s) com inventário · ${st.totalEquip} equipamento(s) cadastrado(s)`;
              return (
                <div style={{ background:dark?"linear-gradient(135deg,#120d02,#060c18)":cardBg, border:`2px solid ${st&&st.inop>0?"#ef444466":(dark?"#f59e0b4d":"#fde68a")}`, borderRadius:16, padding:"14px 18px",
                  boxShadow:st&&st.inop>0?"0 0 16px #ef444433":(dark?"0 0 16px #f59e0b14, inset 0 1px 0 #f59e0b22":"none"), animation:"mkFadeIn .35s ease both", animationDelay:"60ms" }}>
                  <div onClick={ger?()=>toggleRh("equip"):abrirLista} style={{display:"flex",alignItems:"center",gap:14,cursor:"pointer"}}>
                    <div style={{ width:48, height:48, borderRadius:14, background:"transparent", border:"none", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, boxShadow:"none", position:"relative" }}>
                      <IconeModulo n="escudo" cor="#f59e0b" arq="equipamentos" bg={dark?"#1a1000":"#fffbeb"} txt={dark?"#fbbf24":"#b45309"}/>
                      {st&&st.inop>0&&<span style={{position:"absolute",top:-3,right:-3,width:10,height:10,borderRadius:"50%",background:"#ef4444",boxShadow:"0 0 6px #ef4444",animation:"regPulse 1.4s ease-in-out infinite"}}/>}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:16, fontWeight:800, color:dark?"#f59e0b":"#d97706" }}>Equipamentos</div>
                      <div style={{ fontSize:11, color:txt2, marginTop:2 }}>{resumoEq}</div>
                    </div>
                    {ger
                      ? <span style={{ fontSize:11, color:txt2, display:"inline-block", transform:aberto?"rotate(90deg)":"none", transition:"transform .15s", flexShrink:0 }}>▶</span>
                      : <span style={{ color:txt2, fontSize:20, flexShrink:0 }}>›</span>}
                  </div>
                  {aberto && st && (
                    <div style={{ marginTop:11 }}>
                      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                        {st.inop===0&&st.parcial===0
                          ? <Badge cor="#22c55e"><Ico n="checkCirculo"/> Tudo operacional</Badge>
                          : (<>
                              {st.inop>0&&<Badge cor="#ef4444" pulse><Ico n="pontoVermelho"/> {st.inop} inop</Badge>}
                              {st.parcial>0&&<Badge cor="#f59e0b"><Ico n="alerta"/> {st.parcial} parcial</Badge>}
                            </>)}
                      </div>
                      {okPct!==null && (<>
                        <Bar pct={okPct} cor={corOk}/>
                        <div style={{display:"flex",justifyContent:"space-between",marginTop:3,marginBottom:8}}>
                          <span style={{fontSize:9,color:txt2,fontWeight:700}}>OPERACIONAIS</span>
                          <span style={{fontSize:9,fontWeight:800,color:corOk}}>{okPct}%</span>
                        </div>
                      </>)}
                      {Object.entries(st.equipPorProj||{}).map(([pid,c])=>(
                        <div key={pid} onClick={()=>onEquipamentos(PROJECTS[pid]||{id:pid})}
                          style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 8px", borderBottom:`1px solid ${dark?"#0f172a":"#eef2f7"}`, cursor:"pointer" }}>
                          <span style={{ width:7, height:7, borderRadius:"50%", background:c.inop>0?"#ef4444":c.parcial>0?"#f59e0b":"#22c55e", flexShrink:0 }}/>
                          <div style={{ flex:1, fontSize:12.5, color:txt, fontWeight:600 }}>{pid} <span style={{ color:txt2, fontWeight:400 }}>— {PROJECTS[pid]?.name||""}</span></div>
                          {c.inop>0 && <span style={{ fontSize:10.5, fontWeight:800, color:"#ef4444" }}>{c.inop} inop</span>}
                          {c.parcial>0 && <span style={{ fontSize:10.5, fontWeight:800, color:"#f59e0b" }}>{c.parcial} parcial</span>}
                          {c.inop===0&&c.parcial===0 && <span style={{ fontSize:10.5, color:txt2 }}>{c.total} ok</span>}
                          <span style={{ color:txt2, fontSize:16 }}>›</span>
                        </div>
                      ))}
                      <div onClick={abrirLista} style={{ textAlign:"center", fontSize:11, color:"#38bdf8", fontWeight:700, cursor:"pointer", padding:"9px 0 1px" }}>Ver listagem completa ›</div>
                    </div>
                  )}
                </div>
              );
            })()}

            {hasGerencial() && PROJETOS_LIBERADOS.length>0 && (()=>{
              const aberto = !!rhExpand.fu;
              return (
                <div style={{ background:dark?"linear-gradient(135deg,#04140c,#060c18)":cardBg, border:`2px solid ${fuTotalNovos>0?"#22c55e66":(dark?"#16a34a4d":"#bbf7d0")}`, borderRadius:16, padding:"14px 18px",
                  boxShadow:fuTotalNovos>0?"0 0 16px #22c55e33":"none", animation:"mkFadeIn .35s ease both", animationDelay:"90ms" }}>
                  <div onClick={()=>toggleRh("fu")} style={{display:"flex",alignItems:"center",gap:14,cursor:"pointer"}}>
                    <div style={{ width:48, height:48, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:26, color:"#22c55e", position:"relative" }}>
                      <Ico n="elo"/>
                      {fuTotalNovos>0&&<span style={{position:"absolute",top:-3,right:-3,width:10,height:10,borderRadius:"50%",background:"#22c55e",boxShadow:"0 0 6px #22c55e",animation:"regPulse 1.4s ease-in-out infinite"}}/>}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:16, fontWeight:800, color:dark?"#4ade80":"#15803d" }}>Follow-up — devolutiva</div>
                      <div style={{ fontSize:11, color:txt2, marginTop:2 }}>{fuTotalNovos>0?`${fuTotalNovos} retorno(s) novo(s) das empresas`:"Retorno das empresas por projeto"}</div>
                    </div>
                    <span style={{ fontSize:11, color:txt2, display:"inline-block", transform:aberto?"rotate(90deg)":"none", transition:"transform .15s", flexShrink:0 }}>▶</span>
                  </div>
                  {aberto && (
                    <div style={{ marginTop:11 }}>
                      {PROJETOS_LIBERADOS.map(pid=>{
                        const r = fuResumoReg[pid] || { novos:0, parados:0, comMoked:0, comAdm:0, comManut:0 };
                        const chip = (n, rot, cor)=> n>0 ? <span key={rot} style={{ fontSize:10, fontWeight:800, color:cor, background:cor+"1c", border:`1px solid ${cor}44`, padding:"2px 8px", borderRadius:20 }}>{n} {rot}</span> : null;
                        return (
                          <div key={pid} onClick={()=>setFuPid(pid)}
                            style={{ padding:"9px 8px", borderBottom:`1px solid ${dark?"#0f172a":"#eef2f7"}`, cursor:"pointer" }}>
                            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                              <span style={{ width:7, height:7, borderRadius:"50%", background:r.novos>0?"#22c55e":"#334155", flexShrink:0 }}/>
                              <div style={{ flex:1, fontSize:12.5, color:txt, fontWeight:600 }}>{pid} <span style={{ color:txt2, fontWeight:400 }}>— {PROJECTS[pid]?.name||""}</span></div>
                              <span style={{ color:txt2, fontSize:16 }}>›</span>
                            </div>
                            <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginTop:5, paddingLeft:15 }}>
                              {chip(r.novos,"retorno(s) novo(s)","#22c55e")}
                              {chip(r.parados,"sem retorno","#f59e0b")}
                              {chip(r.comMoked,"com a Moked","#a78bfa")}
                              {chip(r.comAdm,"com a administração","#38bdf8")}
                              {chip(r.comManut,"com a manutenção","#94a3b8")}
                              {r.novos+r.parados+r.comMoked+r.comAdm+r.comManut===0 && <span style={{ fontSize:10, color:txt2 }}>nenhum item em aberto</span>}
                            </div>
                          </div>
                        );
                      })}
                      <button type="button" disabled={fuGerando} onClick={async()=>{ setFuGerando(true); setFuMsg(""); try{ const r=await gerarLinksFaltantes({ pendencias:getAllPendencies(stored), nomeDe:(pid)=>PROJECTS[pid]?.name||pid }); setFuMsg(r.criados?`${r.criados} link(s) gerado(s) em ${r.projetos.length} projeto(s). Abra o projeto para copiar o link ou o QR.`:"Todos os projetos já têm os dois links."); }catch(e){ setFuMsg(e.message||"Não foi possível gerar."); } finally{ setFuGerando(false); } }}
                        style={{ width:"100%", marginTop:10, background:"#1d4ed8", color:"#fff", border:"none", borderRadius:10, padding:"11px", fontSize:13, fontWeight:700, cursor:"pointer", opacity:fuGerando?.6:1 }}>{fuGerando?"Gerando…":"Gerar links que faltam (todos os projetos)"}</button>
                      {fuMsg && <div style={{ fontSize:11, color:txt2, marginTop:6 }}>{fuMsg}</div>}
                      <div style={{ fontSize:9, color:txt2, marginTop:7, fontStyle:"italic" }}>Cada projeto tem seus próprios links (empresas diferentes). Link próprio da manutenção e da administração em cada projeto.</div>
                    </div>
                  )}
                </div>
              );
            })()}
            </>);
          })()}
        </div>
      </div>
      {fuPid && linkLiberado(fuPid) && <GestaoLinks db={db} project={PROJECTS[fuPid]||{id:fuPid}} pendencias={getAllPendencies(stored).filter(x=>x.project.id===fuPid)} onFechar={()=>{ setFuPid(null); recarregarFuReg(); }}/>}
    </div>
  );
}

function EquipeReadOnly({ project, dark, stored, onBack, onToggleTheme, onOpenFull }) {
  const [equipeData, setEquipeData] = useState(null);
  const fotosEq = useFotosEquipe(project.id, referenciasFotos(equipeData?.colaboradores));
  const [loading, setLoading] = useState(true);

  const bg   = dark ? "#04080f" : "#f1f5f9";
  const cardBg = dark ? "#060c18" : "#ffffff";
  const border = dark ? "#0f172a" : "#e2e8f0";
  const txt  = dark ? "#f1f5f9" : "#0f172a";
  const txt2 = dark ? "#64748b" : "#94a3b8";
  const hdrBg = dark ? "#04080f" : "#f8fafc";
  const hdrBorder = dark ? "#0a0f1e" : "#e2e8f0";
  const backBtn = { background:"transparent", border:`1px solid ${border}`, color:txt2, borderRadius:7, padding:"7px 12px", fontSize:12, cursor:"pointer", flexShrink:0, fontWeight:600 };

  const TURNO_CONFIG = {
    "Diurno":    { bg:"#1a2e1a", border:"#22c55e33", badge:"#22c55e", icon:<><Ico n="sol"/></> },
    "Noturno":   { bg:"#0a0a2e", border:"#6366f133", badge:"#818cf8", icon:<><Ico n="lua"/></> },
    "Folguista": { bg:"#1a1a10", border:"#f59e0b33", badge:"#f59e0b", icon:<><Ico n="sol"/><Ico n="lua"/></> },
    "Diurno A":  { bg:"#1a2e1a", border:"#22c55e33", badge:"#22c55e", icon:<><Ico n="sol"/></> },
    "Noturno A": { bg:"#0a0a2e", border:"#6366f133", badge:"#818cf8", icon:<><Ico n="lua"/></> },
    "Diurno B":  { bg:"#1a2a10", border:"#84cc1633", badge:"#a3e635", icon:"🌤️" },
    "Noturno B": { bg:"#0f0a2a", border:"#a855f733", badge:"#c084fc", icon:"🌃" },
  };
  const TURNOS = ["Diurno","Noturno","Folguista","Diurno A","Noturno A","Diurno B","Noturno B"];

  useEffect(()=>{
    const load = async () => {
      try {
        const { initializeApp, getApps } = await import("firebase/app");
        const { getFirestore, doc, getDoc } = await import("firebase/firestore");
        const firebaseConfig = {
          apiKey:"AIzaSyDLMwBqccgWDk7VFQdLYKuLNXWtkNn5WGA",
          authDomain:"moklog-checktest.firebaseapp.com",
          projectId:"moklog-checktest",
          storageBucket:"moklog-checktest.firebasestorage.app",
          messagingSenderId:"390165325023",
          appId:"1:390165325023:web:3147cd333503916b0d756a"
        };
        const fbApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
        const db = getFirestore(fbApp);
        const snap = await getDoc(doc(db,"equipes",project.id));
        if(snap.exists()) { setEquipeData(snap.data()); setLoading(false); return; }
      } catch(e){}
      try {
        const local = localStorage.getItem(`equipe_${project.id}`);
        if(local) { setEquipeData(JSON.parse(local)); setLoading(false); return; }
      } catch(e){}
      setEquipeData({ colaboradores:[], desligados:[] });
      setLoading(false);
    };
    load();
  },[project.id]);

  if(loading) return (
    <div style={{ minHeight:"100vh", background:bg, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:28, marginBottom:8 }}><Ico n="usuarios"/></div>
        <div style={{ fontSize:13, color:txt2 }}>Carregando equipe...</div>
      </div>
    </div>
  );

  const ativos = (equipeData?.colaboradores||[]).filter(c=>c.status==="ativo");
  const turnos = TURNOS.filter(t=>ativos.some(c=>c.turno===t));

  const fmtDate = (d) => { if(!d) return "--"; try { return new Date(d+"T12:00:00").toLocaleDateString("pt-BR"); } catch { return d; } };

  return (
    <div style={{ minHeight:"100vh", background:bg, display:"flex", justifyContent:"center", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif", paddingBottom:60 }}>
      <div style={{ width:"100%", maxWidth:480 }}>
        <div style={{ position:"sticky", top:0, zIndex:10, background:hdrBg, borderBottom:`1px solid ${hdrBorder}`, padding:"14px 16px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <button onClick={onBack} style={backBtn} aria-label="Voltar">← Voltar</button>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:15, fontWeight:800, color:txt }}><Ico n="usuarios"/> {project.id}</div>
              <div style={{ fontSize:11, color:txt2 }}>{project.name} · {ativos.length} ativo(s)</div>
            </div>
            <button onClick={onToggleTheme} style={{ background:"transparent", border:`1px solid ${border}`, borderRadius:8, padding:"5px 10px", cursor:"pointer", fontSize:14, color:txt2 }} aria-label="Alternar tema claro/escuro">{iconeTema()}</button>
          </div>
        </div>

        <div style={{ padding:"12px 16px", display:"flex", flexDirection:"column", gap:10 }}>

          {turnos.length > 0 && (
            <div style={{ display:"grid", gridTemplateColumns:`repeat(${Math.min(turnos.length,3)},1fr)`, gap:8 }}>
              {turnos.map(t=>{
                const tc = TURNO_CONFIG[t] || TURNO_CONFIG["Diurno"];
                const count = ativos.filter(c=>c.turno===t).length;
                return (
                  <div key={t} style={{ background:tc.bg, border:`1px solid ${tc.border}`, borderRadius:10, padding:"10px 12px", textAlign:"center" }}>
                    <div style={{ fontSize:16, marginBottom:2 }}>{tc.icon}</div>
                    <div style={{ fontSize:11, fontWeight:700, color:tc.badge }}>{t}</div>
                    <div style={{ fontSize:11, color:txt2, marginTop:2 }}>{count}</div>
                  </div>
                );
              })}
            </div>
          )}

          {ativos.length === 0 ? (
            <div style={{ textAlign:"center", padding:"40px 0" }}>
              <div style={{ fontSize:36, marginBottom:10 }}><Ico n="usuarios"/></div>
              <div style={{ fontSize:14, color:txt }}>Equipe vazia</div>
              <div style={{ fontSize:12, color:txt2, marginTop:4 }}>Nenhum colaborador cadastrado</div>
            </div>
          ) : (
            <>
              {turnos.map(turno=>{
                const tc = TURNO_CONFIG[turno] || TURNO_CONFIG["Diurno"];
                const cols = ativos.filter(c=>c.turno===turno);
                if(!cols.length) return null;
                return (
                  <div key={turno} style={{ borderRadius:12, overflow:"hidden", border:`1px solid ${tc.border}` }}>
                    <div style={{ background:tc.bg, padding:"10px 14px", display:"flex", alignItems:"center", gap:8 }}>
                      <span style={{ fontSize:15 }}>{tc.icon}</span>
                      <span style={{ fontSize:13, fontWeight:700, color:tc.badge }}>{turno}</span>
                      <span style={{ fontSize:11, color:txt2, background: dark?"#0a0f1e":"#f1f5f9", padding:"2px 8px", borderRadius:10 }}>{cols.length}</span>
                    </div>
                    <div style={{ background: dark?"#04080f":"#f8fafc", padding:"8px" }}>
                      {cols.map(c=>{
                        const faltas = (c.historico||[]).filter(h=>h.tipo==="Falta").length;
                        const fts    = (c.historico||[]).filter(h=>h.tipo==="FT").length;
                        const mds    = (c.historico||[]).filter(h=>h.tipo==="Medida Disciplinar").length;
                        return (
                          <div key={c.id} style={{ display:"flex", alignItems:"center", gap:10, background:cardBg, borderRadius:10, padding:"10px 12px", marginBottom:6, border:`1px solid ${tc.border}` }}>
                            <div style={{ width:44, height:44, borderRadius:10, overflow:"hidden", border:`2px solid ${tc.badge}44`, flexShrink:0, background: dark?"#0f172a":"#f1f5f9", display:"flex", alignItems:"center", justifyContent:"center" }}>
                              {fotoDe(c, fotosEq.mapa) ? <img src={fotoDe(c, fotosEq.mapa)} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}/> : <span style={{ fontSize:20 }}><Ico n="usuario"/></span>}
                            </div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontSize:13, fontWeight:700, color:txt, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.nome}</div>
                              <div style={{ fontSize:11, color:txt2 }}>{c.cargo}</div>
                              <div style={{ display:"flex", gap:5, marginTop:3, flexWrap:"wrap" }}>
                                {c.escala && <span style={{ fontSize:11, color:"#0ea5e9", background: dark?"#001a2e":"#e0f2fe", padding:"1px 6px", borderRadius:4, fontWeight:700 }}>{c.escala}</span>}
                                {c.telefone && <span style={{ fontSize:11, color:txt2 }}><Ico n="celular"/> {c.telefone}</span>}
                                {c.dataContratacao && <span style={{ fontSize:11, color:txt2 }}><Ico n="calendario"/> {fmtDate(c.dataContratacao)}</span>}
                              </div>
                            </div>
                            <div style={{ flexShrink:0, textAlign:"right" }}>
                              {faltas>0 && <div style={{ fontSize:11, color:"#ef4444", fontWeight:700 }}>{faltas}F</div>}
                              {fts>0    && <div style={{ fontSize:11, color:"#f59e0b", fontWeight:700 }}>{fts}FT</div>}
                              {mds>0    && <div style={{ fontSize:11, color:"#a855f7", fontWeight:700 }}>{mds}MD</div>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {ativos.filter(c=>!TURNOS.includes(c.turno)).map(c=>(
                <div key={c.id} style={{ display:"flex", alignItems:"center", gap:10, background:cardBg, borderRadius:10, padding:"10px 12px", border:`1px solid ${border}` }}>
                  <div style={{ width:44, height:44, borderRadius:10, overflow:"hidden", border:`2px solid ${border}`, flexShrink:0, background: dark?"#0f172a":"#f1f5f9", display:"flex", alignItems:"center", justifyContent:"center" }}>
                    {fotoDe(c, fotosEq.mapa) ? <img src={fotoDe(c, fotosEq.mapa)} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}/> : <span style={{ fontSize:20 }}><Ico n="usuario"/></span>}
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:txt }}>{c.nome}</div>
                    <div style={{ fontSize:11, color:txt2 }}>{c.cargo}</div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function DemoBanner(){
  if(!isDemo()) return null;
  return (
    <div style={{
      position:"fixed", top:0, left:0, right:0, zIndex:9999,
      background:"linear-gradient(90deg,#7c3aed,#a855f7)", color:"#fff",
      textAlign:"center", fontSize:12, fontWeight:800, letterSpacing:.3,
      padding:"7px 10px", boxShadow:"0 2px 8px rgba(0,0,0,.4)",
    }}>
      🎭 MODO DEMONSTRAÇÃO — nenhuma alteração será salva
    </div>
  );
}

export default function App(){
  const [screen,setScreen]=useState("home");
  // Modo offline (service worker v2): DESLIGADO por padrão; a chave remota public/offline-config.json decide (hoje: só perfil "demo").
  // Roda ao abrir e a cada mudança de sessão; sem conseguir ler a chave não muda nada. Versão nova só entra quando o usuário toca em "Atualizar".
  useEffect(()=>{
    const rodar=()=>{ try{ iniciarOffline({ perfil:getSession()?.nivel||null, onAtualizacao:mostrarAvisoVersao }).catch(()=>{}); }catch(_){} };
    rodar(); window.addEventListener("moklog-auth-changed",rodar);
    return ()=>window.removeEventListener("moklog-auth-changed",rodar);
  },[]);
  // Porta de entrada Moked: "entrada" (logo → vídeo → áreas) | "moklog" (app atual) | "cliente" (Área do Cliente)
  // Retomada (19/11/2026): fechou sem querer e voltou logo (ou F5) → volta para onde estava, já logado, sem abertura.
  const [retomada]=useState(()=>lerRetomada());
  const [aberturaPendente,setAberturaPendente]=useState(()=>!lerRetomada()&&aberturaFria());
  const [portal,setPortal]=useState(()=>retomada?retomada.portal:"entrada");
  // Voltar de dentro de uma área leva direto à "Escolha a sua área" (não à tela do logo com o botão Entrar).
  const portalAnt=useRef(null);
  useEffect(()=>{ portalAnt.current=portal; },[portal]);
  // Lembra onde o usuário está (só portal/grupo) e quando foi visto pela última vez.
  useEffect(()=>{
    const visto=()=>marcarVisto();
    const oculta=()=>{ if(document.visibilityState==="hidden") visto(); };
    const iv=setInterval(()=>{ if(document.visibilityState==="visible") visto(); },60000);
    document.addEventListener("visibilitychange",oculta); window.addEventListener("pagehide",visto);
    return ()=>{ clearInterval(iv); document.removeEventListener("visibilitychange",oculta); window.removeEventListener("pagehide",visto); };
  },[]);
  // Divisão aberta (MokLog | MokPat). O módulo de sessão guarda a mesma informação para validar o PIN na divisão certa.
  const [divisao,setDivisaoEstado]=useState("moklog");
  const MOKPAT=divisao!=="moklog"; // qualquer divisão nova (MokPat, MokImp): mesma casca, sem os itens exclusivos do MokLog
  const DIVNOME=DIVISOES[divisao]?.nome||"MokLog";
  const [,setSessionRevision]=useState(0);
  // ── Auth anônimo: acompanha se o crachá já chegou. NÃO bloqueia a UI
  // (failsafe): se demorar/falhar, o app segue — a regra ainda é `if true`.
  const [authReady,setAuthReady]=useState(false);
  useEffect(()=>{
    ensureAnonAuth();
    const unsub = onAuthStateChanged(auth, (u)=>{ if(u) setAuthReady(true); });
    // failsafe: libera após 4s mesmo sem confirmação, para nunca travar em campo
    const t = setTimeout(()=>setAuthReady(true), 4000);
    return ()=>{ unsub && unsub(); clearTimeout(t); };
  },[]);
  const [editingIdx,setEditingIdx]=useState(null);
  const isOnline = useOnlineStatus();
  const [showAcesso,setShowAcesso]=useState(false);
  const [acessoScreen,setAcessoScreen]=useState("menu");
  const [tema,setTema]=useState(temaSalvo); // "lua" | "nuvem" | "sol"
  const dark=tema==="lua";
  const setDark=()=>setTema(proximoTema); // todos os botões de tema avançam: Lua → Nuvem → Sol
  definirTema(tema);
  applyTheme(dark);
  useEffect(()=>{ aplicarTema(tema); },[tema]);
  const T=themeTokens(dark);
  const botaoMapaDiario=(proj)=>(<button className="mk-navigation" onClick={()=>comPin(proj.id,()=>setMapaDiarioProject({id:proj.id,name:proj.name}))} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"14px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="prancheta" cor="#f59e0b" arq="mapa-equipe" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Mapa de Equipe</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Mapa diário do turno</div></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>);
  const [showRegistros,setShowRegistros]=useState(false);
  const [showDiagnostico,setShowDiagnostico]=useState(false);
  const [showRd,setShowRd]=useState(false);
  const [showAcessoCCO,setShowAcessoCCO]=useState(false);
  const [acessoCCOProject,setAcessoCCOProject]=useState(null);
  const [acessoCCOAbas,setAcessoCCOAbas]=useState(null);
  const [acessoCCOVisita,setAcessoCCOVisita]=useState(false); // botão Visita Técnica da home // filtro de abas p/ Jatinox B/C (Supervisão+Manutenção)
  const [visitaProject,setVisitaProject]=useState(null); // tela própria da Visita Técnica (11/12/2026)
  const [fdsProject,setFdsProject]=useState(null); // Resumo do Fim de Semana (12/12/2026)
  const [showOcorrencias,setShowOcorrencias]=useState(false);
  const [ocorrenciasProject,setOcorrenciasProject]=useState(null);
  const [showAmbulancia,setShowAmbulancia]=useState(false);
  const [ambulanciaProject,setAmbulanciaProject]=useState(null);

  // Abre o módulo RS respeitando o cadeado. Trancado: só PIN gerencial acessa;
  // para os demais, exibe aviso e não abre.
  const abrirRS = (proj) => {
    if (RS_TRANCADO && !hasGerencial()) {
      alert("📋 Registro Situacional temporariamente indisponível.\n\nEste módulo está em manutenção e no momento só pode ser acessado pela gerência.");
      return;
    }
    setOcorrenciasProject(proj);
    setShowOcorrencias(true);
  };
  const [rsCounts,setRsCounts]=useState({}); // { pid: { total, naoVistas } }
  const [rsTotalGeral,setRsTotalGeral]=useState(0); // acumulado de TODAS as RS (visao gerencial)
  // Carrega contagens de RS de todos os projetos elegiveis (todos menos P260B).
  const carregarRsCounts = React.useCallback(async ()=>{
    try {
      const ids = Object.keys(PROJECTS).filter(pid=>pid!=="P260B");
      const snaps = await Promise.all(ids.map(pid=>getDoc(doc(db,"ocorrencias",pid)).catch(()=>null)));
      const counts = {}; let geral = 0;
      ids.forEach((pid,i)=>{
        const regs = snaps[i]&&snaps[i].exists() ? (snaps[i].data().registros||[]) : [];
        const total = regs.length;
        const naoVistas = regs.filter(r=>!r.vistaGerencial).length;
        counts[pid] = { total, naoVistas };
        geral += total;
      });
      setRsCounts(counts);
      setRsTotalGeral(geral);
    } catch(e){ console.error("RS counts load error:", e); }
  },[]);
  useEffect(()=>{
    carregarRsCounts();
    // Ao voltar do módulo RS, recarrega de novo após breve atraso (propagação do Firestore).
    let t;
    if(!showOcorrencias){ t = setTimeout(carregarRsCounts, 1200); }
    return ()=>{ if(t) clearTimeout(t); };
  },[showOcorrencias, carregarRsCounts]);

  const [showEmpresaInfo,setShowEmpresaInfo]=useState(false);
  const [showDocumentos,setShowDocumentos]=useState(false);
  const [documentosProject,setDocumentosProject]=useState(null);
  const [empresaInfoProject,setEmpresaInfoProject]=useState(null);
  const [showEquipamentos,setShowEquipamentos]=useState(false);
  const [equipamentosProject,setEquipamentosProject]=useState(null);
  const [showBolsao,setShowBolsao]=useState(false);
  const [bolsaoProject,setBolsaoProject]=useState(null);
  const [showRondaVSPP,setShowRondaVSPP]=useState(false);
  const [showInquilinos,setShowInquilinos]=useState(false);
  const [inquilinosProject,setInquilinosProject]=useState(null);
  const [showPerimetral,setShowPerimetral]=useState(false);
  const [showIluminacao,setShowIluminacao]=useState(false);
  const [iluminacaoProject,setIluminacaoProject]=useState(null);
  const [showRonda,setShowRonda]=useState(false);
  const [rondaProject,setRondaProject]=useState(null);
  const [showBolsaoInq,setShowBolsaoInq]=useState(false);
  const [bolsaoInqProject,setBolsaoInqProject]=useState(null);
  const [showEnergia,setShowEnergia]=useState(false);
  const [energiaProject,setEnergiaProject]=useState(null);
  const [perimetralProject,setPerimetralProject]=useState(null);
  const [showKeyAccess,setShowKeyAccess]=useState(false); // 🚨 KeyAccess Falha (em construção)
  const [showEquipe,setShowEquipe]=useState(false);
  const [equipeProject,setEquipeProject]=useState(null);
  const [mapaDiarioProject,setMapaDiarioProject]=useState(null);
  const [homeGroup,setHomeGroup]=useState(()=>retomada?.homeGroup||null);
  useEffect(()=>{ salvarLocal({portal,divisao,homeGroup}); },[portal,divisao,homeGroup]);
  const [showIA,setShowIA]=useState(false); // drawer do Assistente IA Gerencial
  const [jatinoxSel,setJatinoxSel]=useState(null);
  const [project,setProject]=useState(PROJECTS.P601);
  const [state,setState]=useState(null);
  const [meta,setMeta]=useState({date:todayStr(),start:"",end:"",leader:"",cco:"",moked:"",mokedContact:false,mokedTime:"",obs:"",signature:""});
  const [stored,setStored]=useState({});
  // Falta no posto (14/11/2026): selo nos cartões de projeto e de grupo. Só gerencial, só MokLog, só plantões do dia.
  const faltasDia=useFaltasDoDia({ativo:!MOKPAT&&MAPA_DIARIO_ATIVO&&hasGerencial(),demo:isDemo()});
  const [faltaAberta,setFaltaAberta]=useState(null);
  const [painelInicial,setPainelInicial]=useState(null); // Painel do projeto: nota já calculada pelo cartão
  const [ctmkData,setCtmkData]=useState({});
  const [crashed,setCrashed]=useState(false);

  useEffect(()=>{
    window.onerror=()=>{ setCrashed(true); return true; };
    return ()=>{ window.onerror=null; };
  },[]);

  const [photos,setPhotos]=useState([]);
  const [active,setActive]=useState(null);
  const [syncing,setSyncing]=useState(false);
  const [syncStatus,setSyncStatus]=useState("");
  const [loaded,setLoaded]=useState(false);
  const [projectAuth,setProjectAuth]=useState({});
  useEffect(()=>{ // Expiração absoluta: desmonta telas protegidas e limpa autorização local.
    const renew=()=>touchSession();
    const changed=()=>{setSessionRevision(n=>n+1);if(!getSession()){setProjectAuth({});setScreen('home');}};
    const error=e=>window.alert(e.detail||'Acesso indisponível.');
    window.addEventListener('moklog-auth-changed',changed);
    window.addEventListener('moklog-auth-error',error);
    const timer=setInterval(renew,1000);
    window.addEventListener("click",renew,{passive:true});
    window.addEventListener("touchstart",renew,{passive:true});
    return ()=>{clearInterval(timer);window.removeEventListener('moklog-auth-changed',changed);window.removeEventListener('moklog-auth-error',error);window.removeEventListener("click",renew);window.removeEventListener("touchstart",renew);};
  },[]);
  const [sigError,setSigError]=useState(false);
  const [showConfirmModal,setShowConfirmModal]=useState(false);
  const [avisoLiberacao,setAvisoLiberacao]=useState(""); // teste de domingo: mensagem ao tocar em Concluir antes de liberar
  const [showMonthlyPrompt,setShowMonthlyPrompt]=useState(false);
  const [draft,setDraft]=useState(null);
  const [avisoFotosRascunho,setAvisoFotosRascunho]=useState(0); // Bug 4: nº de fotos a reanexar
  const [showDraftPrompt,setShowDraftPrompt]=useState(false);
  // Teste a 4 mãos (07/12/2026): arquivo do servidor de outro projeto aguardando, e o estado do "Salvar e arquivar".
  const [arqPendente,setArqPendente]=useState(null);
  const [arquivando,setArquivando]=useState(false);
  const [arquivoInfo,setArquivoInfo]=useState({ok:null,erro:""});
  const [viewParams,setViewParams]=useState(null);
  // Link do Relatório Geral (?abrir=<destino>&p=<projeto>): lido uma vez; some da barra de endereço quando é atendido.
  const [linkApp,setLinkApp]=useState(()=>lerLinkApp(window.location.search));
  const [histAbrirUltimo,setHistAbrirUltimo]=useState(false);
  const [dashAcao,setDashAcao]=useState(null);
  const [notifGranted,setNotifGranted]=useState(false);
  const [pendingSync,setPendingSync]=useState(null); // {projectId, history} aguardando sincronizar com o servidor
  const savingRef = useRef(false); // trava contra duplo clique no "Confirmar e Enviar"
  const formTimerRef = useRef(null); // timestamp de abertura do formulário
  const [formElapsed, setFormElapsed] = useState(0); // segundos desde a abertura
  const [firestoreDown,setFirestoreDown]=useState(false); // alarme geral: banco fora do ar/bloqueado

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const view=params.get("view");
    if(view){
      const firstUnderscore=view.indexOf("_");
      if(firstUnderscore>0){
        const pid=view.substring(0,firstUnderscore);
        const token=view.substring(firstUnderscore+1);
        if(pid&&token) setViewParams({projectId:pid,token});
      }
    }
  },[]);

  useEffect(()=>{
    requestNotificationPermission().then(granted=>{ setNotifGranted(granted); });
  },[]);

  useEffect(()=>{
    const local=(()=>{try{const r=localStorage.getItem("seccheck_v4");return r?JSON.parse(r):{};}catch{return{};}})();
    setStored(local);
    try{const c=localStorage.getItem("seccheck_ctmk_v1");if(c)setCtmkData(JSON.parse(c));}catch{}
    try{const d=localStorage.getItem("moklog_draft");if(d)setDraft(JSON.parse(d));}catch{}
    loadAllFromFirebase().then(async fb=>{
      if(Object.keys(fb).length>0){
        const merged={...local};
        const resyncs=[];
        Object.keys(fb).forEach(pid=>{
          const serverHist = fb[pid]?.history||[];
          const localHist = local[pid]?.history||[];
          const mergedHist = mergeHistory(localHist, serverHist);
          merged[pid] = {...fb[pid], history: mergedHist};
          if(mergedHist.length > serverHist.length){ resyncs.push({pid, history:mergedHist}); }
        });
        setStored(merged);
        try{ localStorage.setItem("seccheck_v4",JSON.stringify(merged)); }catch(e){}
        // AUD-002: NÃO reenviar automaticamente por "lista local maior" (ressuscitava dado
        // apagado a partir de cache antigo). Se houver relatório que só existe neste aparelho,
        // sinaliza pendência para o usuário reenviar de forma explícita (fila pendingSync).
        if(resyncs.length > 0){ setPendingSync({projectId: resyncs[0].pid, history: resyncs[0].history}); }
      }
      setLoaded(true);
    }).catch(()=>setLoaded(true));
  },[]);

  useEffect(()=>{ if(loaded) checkPendingNotifications(stored); },[loaded]);

  // ── Monitor de saúde do banco de dados (alarme geral)
  // Testa periodicamente se o Firestore está acessível. Se uma regra de
  // segurança expirar, uma cota for excedida, ou qualquer outra falha de
  // permissão ocorrer, isso avisa na tela em vez de deixar todo mundo
  // trabalhando sem saber que os dados não estão sendo salvos no servidor.
  useEffect(()=>{
    if(!loaded) return;
    let cancelado = false;
    const checarSaude = async () => {
      try {
        await getDoc(doc(db,"projects","P601"));
        if(!cancelado) setFirestoreDown(false);
      } catch(e) {
        if(!cancelado) setFirestoreDown(true);
        console.error("[MokLog] Banco de dados inacessível:", e?.message||e);
      }
    };
    checarSaude();
    const intervalo = setInterval(checarSaude, 120000); // a cada 2 minutos
    return ()=>{ cancelado = true; clearInterval(intervalo); };
  },[loaded]);

  useEffect(()=>{
    if(!loaded) return;
    const unsubs=Object.keys(PROJECTS).map(pid=>
      onSnapshot(doc(db,"projects",pid),(snap)=>{
        if(snap.exists()){
          setStored(prev=>{
            const serverHist = snap.data()?.history||[];
            const localHist = prev[pid]?.history||[];
            let mergedHist = mergeHistory(localHist, serverHist);
            const tomb = deletedTombstoneRef.current[pid];
            if(tomb && tomb.size>0){
              mergedHist = mergedHist.filter(r=>!tomb.has(r.meta?.date));
            }
            const up={...prev,[pid]:{...snap.data(), history: mergedHist}};
            try{ localStorage.setItem("seccheck_v4",JSON.stringify(up)); }catch(e){}
            // AUD-002: o listener é SOMENTE LEITURA. Nunca grava de volta automaticamente.
            // Se este aparelho tiver relatório(s) que o servidor não tem, apenas sinaliza
            // pendência para reenvio EXPLÍCITO pelo usuário (fila pendingSync), em vez de
            // usar "lista local maior" como critério de gravação (que ressuscitava dado apagado).
            if(mergedHist.length > serverHist.length){
              setPendingSync(cur => cur ? cur : {projectId: pid, history: mergedHist});
            }
            return up;
          });
        }
      },()=>{})
    );
    return ()=>unsubs.forEach(u=>u());
  },[loaded]);

  // ── Monitor CTMK (status da central de monitoramento remoto) — todos os projetos, incluindo Jatinox
  useEffect(()=>{
    if(!loaded) return;
    const ctmkIds=[...Object.keys(PROJECTS),"P260A","P260B","P260C"];
    const unsubs=ctmkIds.map(pid=>
      onSnapshot(doc(db,"ctmk",pid),(snap)=>{
        setCtmkData(prev=>{
          const up={...prev,[pid]: snap.exists()?snap.data():(prev[pid]||{status:"online"})};
          try{ localStorage.setItem("seccheck_ctmk_v1",JSON.stringify(up)); }catch(e){}
          return up;
        });
      },()=>{})
    );
    return ()=>unsubs.forEach(u=>u());
  },[loaded]);

  // ── Monitor de falhas KeyAccess ainda abertas (sem horaFim) — alimenta o banner da Home
  const [keyAccessOpenCount, setKeyAccessOpenCount] = useState(0);
  // ── Painel de Avisos: insumos do checklist (equipamento inoperante, relatório semanal atrasado) calculados do `stored` em tempo real
  const avisosPendencias = useMemo(()=>getAllPendencies(stored).map(p=>({projetoId:p.project.id,cat:p.cat,item:p.item,status:p.status,days:p.days})),[stored,divisao]); // eslint-disable-line
  const avisosUltimoRelatorio = useMemo(()=>{
    const o={};
    Object.keys(projetosAtivos()).forEach(pid=>{ const datas=(stored[pid]?.history??[]).map(r=>r?.meta?.date).filter(Boolean).sort(); o[pid]=datas.length?datas[datas.length-1]:null; });
    return o;
  },[stored]);
  // Último teste semanal de cada projeto × o da semana anterior (o painel compara e avisa o que mudou)
  const avisosTestes = useMemo(()=>testesDoHistorico(projetosAtivos(), stored, { resolveStatus, computeHealth }),[stored,divisao]); // eslint-disable-line
  useEffect(()=>{
    if(!loaded) return;
    const ids=Object.keys(PROJECTS);
    const unsubs=ids.map(pid=>
      onSnapshot(doc(db,"keyaccess_falhas",pid),(snap)=>{
        const registros = snap.exists() ? (snap.data().registros||[]) : [];
        const abertas = registros.filter(r=>!r.horaFim).length;
        setKeyAccessOpenCount(prev=>{
          // recalcula o total somando por projeto — guarda por pid num mapa auxiliar
          window.__keyAccessByProject = window.__keyAccessByProject||{};
          window.__keyAccessByProject[pid] = abertas;
          return Object.values(window.__keyAccessByProject).reduce((a,b)=>a+b,0);
        });
      },()=>{})
    );
    return ()=>unsubs.forEach(u=>u());
  },[loaded]);

  // ── Alterna status CTMK (sem senha) — calcula dias offline e guarda histórico da última queda
  const toggleCtmk = async (pid, customOfflineSince) => {
    const cur = ctmkData[pid] || {status:"online"};
    const nowIso = new Date().toISOString();
    let next;
    if(cur.status==="offline"){
      const days = cur.offlineSince ? Math.floor((Date.now()-new Date(cur.offlineSince).getTime())/86400000) : 0;
      next = {
        status:"online",
        offlineSince:null,
        lastOfflinePeriod: { from: cur.offlineSince||nowIso, to: nowIso, days },
        updatedAt: nowIso
      };
    } else {
      // customOfflineSince permite ao gerencial registrar que a queda já vem de antes de hoje
      const since = customOfflineSince ? new Date(customOfflineSince+"T12:00:00").toISOString() : nowIso;
      next = { status:"offline", offlineSince: since, lastOfflinePeriod: cur.lastOfflinePeriod||null, updatedAt: nowIso };
    }
    setCtmkData(prev=>{
      const up={...prev,[pid]:next};
      try{ localStorage.setItem("seccheck_ctmk_v1",JSON.stringify(up)); }catch(e){}
      return up;
    });
    try{ await setDoc(doc(db,"ctmk",pid), next); }catch(e){ avisarFalhaServidor("CTMK", e); }
  };

  // ── Confirmação antes de alternar o CTMK (evita perder o histórico por toque acidental)
  const [ctmkConfirm, setCtmkConfirm] = useState(null); // {pid, status, allowDateEdit}
  const requestCtmkToggle = (pid, allowDateEdit=false) => {
    const info = ctmkData[pid] || {};
    const status = info.status || "online";
    setCtmkConfirm({ pid, status, allowDateEdit, offlineSince:info.offlineSince||null });
  };

  // Refs do estado inicial do form — o rascunho só é salvo depois que o usuário MEXE em algo
  // (antes, abrir um form vazio já recriava o rascunho, tornando impossível descartá-lo)
  const initialFormRef = useRef({state:null, meta:null});

  // ── Cronômetro de preenchimento — conta segundos enquanto o formulário está aberto
  useEffect(()=>{
    if(screen==="form"){
      if(!formTimerRef.current) formTimerRef.current = Date.now();
      const t = setInterval(()=>setFormElapsed(Math.floor((Date.now()-formTimerRef.current)/1000)), 1000);
      return ()=>clearInterval(t);
    } else {
      // Não zeramos ao sair — o valor fica disponível pro relatório
    }
  },[screen]);

  useEffect(()=>{
    if(screen==="form"&&state&&editingIdx===null){
      const untouched = state===initialFormRef.current.state && meta===initialFormRef.current.meta && photos.length===0;
      if(untouched) return; // form aberto mas intocado — não cria rascunho
      try {
        const d={projectId:project.id,state,meta,photoCount:photos.length,savedAt:Date.now(),
          formInicioReal: formTimerRef.current || Date.now()}; // Bug 5: preserva início real do preenchimento
        localStorage.setItem("moklog_draft",JSON.stringify(d));
        setDraft({...d,photos});
      } catch(err) {
        try {
          const d={projectId:project.id,savedAt:Date.now(),formInicioReal: formTimerRef.current || Date.now()};
          localStorage.setItem("moklog_draft",JSON.stringify(d));
        } catch(e) {}
      }
    }
  },[screen,state,meta,photos,editingIdx]);

  const clearDraft=()=>{localStorage.removeItem("moklog_draft");setDraft(null);};
  // Teste já arquivado por um plantão: líder não exclui (apagaria o trabalho do outro plantão); gerencial exclui e limpa o servidor.
  const rascunhoArquivado=(d)=>!!(d&&Array.isArray(d.meta?.plantoes)&&d.meta.plantoes.length);
  const podeExcluirRascunho=(d=draft)=>{
    if(!rascunhoArquivado(d)) return true;
    if(!hasGerencial()){ alert("Este teste já foi salvo e arquivado por um plantão. Continue a partir dele — só o gerencial pode excluir."); return false; }
    apagarArquivo(d.projectId);
    return true;
  };
  // Teste arquivado que já foi concluído (em outro aparelho): o rascunho que sobrou aqui sai sozinho.
  useEffect(()=>{
    if(!draft||!rascunhoArquivado(draft)||screen==="form") return;
    const data=draft.meta?.date;
    if(data&&(stored[draft.projectId]?.history??[]).some(r=>r?.meta?.date===data)) clearDraft();
  },[draft,stored,screen]);
  // Arquivo do servidor: é assim que o líder noturno recebe, em outro aparelho, o teste que o diurno começou.
  useEffect(()=>{
    if(!project?.id||(screen!=="home"&&screen!=="dashboard")) return;
    let vivo=true; const pid=project.id;
    lerArquivo(pid).then(arq=>{
      if(!vivo) return;
      if(!arquivoValido(arq,stored[pid]?.history)){ setArqPendente(a=>a&&a.projectId===pid?null:a); return; }
      let local=null; try{local=JSON.parse(localStorage.getItem("moklog_draft")||"null");}catch(e){}
      if(local&&local.state&&local.projectId!==pid){ setArqPendente(arq); return; } // rascunho de outro projeto neste aparelho: só troca com o OK de quem está usando
      if(local&&local.state&&local.projectId===pid&&(local.savedAt||0)>=(arq.savedAt||0)) return; // o deste aparelho é o mais novo
      try{ localStorage.setItem("moklog_draft",JSON.stringify(arq)); }catch(e){}
      setDraft(arq); setArqPendente(null);
    });
    return ()=>{vivo=false;};
  },[project?.id,screen]);
  const checkAuth=(pid)=>!!getAccess(pid);
  // Módulos que antes abriam sem PIN (Ambulância, Inquilinos, Ronda VSPP, Acesso Transportadoras):
  // agora exigem sessão do projeto (PIN de líder) ou gerencial. Sem sessão → PIN do projeto e, ao liberar, abre o módulo.
  const pendenteAposPin=useRef(null);
  const [pinAlvo,setPinAlvo]=useState(null); // projeto do PIN quando ele não está em PROJECTS (Jatinox B/C): não troca o projeto aberto
  const comPin=(pid,abrir)=>{ if(checkAuth(pid)){abrir();return;} pendenteAposPin.current=abrir; if(PROJECTS[pid]){ setPinAlvo(null); setProject(PROJECTS[pid]); } else setPinAlvo({id:pid,name:(JATINOX_SUBS[pid]||{}).name||pid}); setScreen("pin_gate"); };
  // Líder entra direto no painel do projeto dele (sem a Home com todos os grupos).
  const GRUPO_DO_PROJETO={...Object.fromEntries(Object.values(PROJECTS).filter(p=>p.seg).map(p=>[p.id,p.seg])),P601:"golgi",P602:"golgi",P604:"golgi",P605:"golgi",P606:"golgi",P607:"golgi",P311A:"mega",P311B:"mega",P505:"klog",P260A:"jatinox",P260B:"jatinox",P260C:"jatinox"};
  const entrarNoProjetoDoLider=(pid)=>{
    if(PROJECTS[pid]) setProject(PROJECTS[pid]);
    if(pid==="P260A"){ setHomeGroup(null); setScreen("p260a_home"); return; }
    setHomeGroup(GRUPO_DO_PROJETO[pid]||null); setScreen("home");
  };
  // ── Link do Relatório Geral ─────────────────────────────────────────────────────────────────────────────
  // 1) Quem já tem sessão válida para o projeto do link pula a tela de entrada (o link não cria sessão nenhuma).
  useEffect(()=>{
    if(!linkApp||portal!=="entrada"||!PROJECTS[linkApp.pid]||!getAccess(linkApp.pid)) return;
    const div=divisaoDoProjeto(linkApp.pid);
    setDivisaoAtiva(div); setDivisaoEstado(div); setAberturaPendente(false);
    if(hasGerencial()){ setProject(PROJECTS[linkApp.pid]); setHomeGroup(GRUPO_DO_PROJETO[linkApp.pid]||null); setScreen("home"); } else entrarNoProjetoDoLider(linkApp.pid);
    setPortal("moklog");
  },[]);
  // 2) Dentro do app, leva ao destino. Sem acesso ao projeto, passa antes pelo PIN dele; destino gerencial passa pelo PIN gerencial.
  useEffect(()=>{
    if(!linkApp||portal!=="moklog") return;
    const {pid}=linkApp, proj=PROJECTS[pid]; setLinkApp(null); limparLinkApp();
    if(!proj) return;
    const destino=destinoEfetivo(linkApp.destino,pid);
    if(SO_GERENCIAL.includes(destino)){ setDashAcao({destino,pid,pacote:GRUPO_DO_PROJETO[pid]||null}); setScreen("dashboard"); return; }
    comPin(pid,()=>{
      setProject(proj); setHomeGroup(GRUPO_DO_PROJETO[pid]||null);
      if(destino==="teste-semanal"){ setHistAbrirUltimo(true); setScreen("history"); }
      else if(destino==="equipe"){ setEquipeProject(proj); setShowEquipe(true); }
      else if(destino==="cco"){ setAcessoCCOProject(proj); setShowAcessoCCO(true); }
      else if(destino==="energia"){ setEnergiaProject(proj); setShowEnergia(true); }
      else if(destino==="perimetral"){ setPerimetralProject(proj); setShowPerimetral(true); }
      else setScreen("painel_projeto");
    });
  },[linkApp,portal]);
  const grantAuth=(pid,mode="lider")=>{grantSession(mode,pid);setProjectAuth(prev=>({...prev,[pid]:{mode,ts:Date.now()}}));};
  // modo já liberado para o projeto (null se sessão expirada/inexistente) — usado pelos módulos CCO/Equipe/Equipamentos/Empresas
  const getProjectAuthMode=(pid)=>getAccess(pid);
  const lastForProject=stored[project.id]?.history?.slice(-1)[0]??null;
  const recurrence=analyzeRecurrence(project,stored[project.id]?.history??[]);
  // Teste anterior ao que está na tela (pela data): base das setas ▲/▼ do formulário do líder.
  const testeAnterior=relatorioAnterior(stored[project.id]?.history, meta&&meta.date?meta:{date:todayStr()});
  const hojeTeste=new Date(((meta&&meta.date)||todayStr())+"T12:00:00");

  const saveReport=async(st,mt)=>{
    setSyncing(true);setSyncStatus("");
    if(!st || typeof st !== "object") {
      setSyncing(false);
      alert("Erro: dados do relatório inválidos. Tente novamente.");
      return;
    }
    st=semCategoriasRetiradas(project,st,mt?.date); // rascunho/relatório de hoje feito antes da retirada não leva a categoria
    if(editingIdx!==null){
      const result=await editReport(project.id,editingIdx,st,mt);
      setSyncing(false);
      if(result?.ok!==false){
        setSyncStatus("saved");
        setTimeout(()=>setSyncStatus(""),3000);
      }
      setEditingIdx(null);
      return;
    }
    const prev=stored[project.id]?.history??[];
    if(mt?.date && deletedTombstoneRef.current[project.id]?.has(mt.date)){
      deletedTombstoneRef.current[project.id].delete(mt.date); // novo registro intencional na mesma data — remove o "veto"
    }
    const novoRelatorio={state:st,meta:mt,savedAt:new Date().toISOString()};
    const next=limitarHistorico([...prev,novoRelatorio]);
    const up={...stored,[project.id]:{...stored[project.id],history:next,updatedAt:new Date().toISOString()}};
    try {
      setStored(up);
      localStorage.setItem("seccheck_v4",JSON.stringify(up));
    } catch(localErr) {
      console.error("localStorage save failed:", localErr);
    }
    clearDraft();
    apagarArquivo(project.id); // concluído: o arquivo em andamento sai do servidor
    if(!navigator.onLine) {
      setSyncing(false);
      setPendingSync({projectId:project.id, history:next});
      return;
    }
    try{
      const result = await saveToFirebase(project.id,next);
      if(result?.ok===false){
        setPendingSync({projectId:project.id, history:next});
      } else {
        setSyncStatus("saved");
        setPendingSync(null);
        setTimeout(()=>setSyncStatus(""),3000);
      }
    }
    catch(e){ setPendingSync({projectId:project.id, history:next}); }
    finally{ setSyncing(false); }
    const h=computeHealth(project,st);
    const criticalItems=[];
    for(const cat of project.categories){
      const s=st[cat.id]; if(!s) continue;
      if(cat.type==="items"){
        s.forEach((v,i)=>{
          const wks=getConsecutiveInopWeeks(project,next,cat.id,i);
          if(wks>=INOP_ALERT_WEEKS){ criticalItems.push(`${cat.itemLabels[i]} (${wks}sem)`); }
        });
      }
    }
    if(criticalItems.length>0){ sendNotification(`${project.id} – ALERTA`,`Itens criticos: ${criticalItems.slice(0,3).join(", ")}`); }
    sendNotification(`${project.id} – Relatorio Finalizado`,`${project.name}: ${h.pct}% · Assinado por ${mt.signature||"—"}`);
  };

  const deletedTombstoneRef = useRef({}); // {[projectId]: Set(datas excluídas)} — impede que o merge com o servidor resuscite um relatório que o usuário acabou de excluir
  const deleteReport=async(projectId,idx)=>{
    const prev=stored[projectId]?.history??[];
    const deletedDate = prev[idx]?.meta?.date;
    if(deletedDate){
      deletedTombstoneRef.current[projectId] = new Set([...(deletedTombstoneRef.current[projectId]||[]), deletedDate]);
    }
    const next=prev.filter((_,i)=>i!==idx);
    const up={...stored,[projectId]:{...stored[projectId],history:next,updatedAt:new Date().toISOString()}};
    setStored(up);localStorage.setItem("seccheck_v4",JSON.stringify(up));
    try{await deleteReportFromFirebase(projectId,next);}catch(e){}
  };

  const editReport=async(projectId,idx,newState,newMeta)=>{
    const prev=stored[projectId]?.history??[];
    if(idx<0||idx>=prev.length) return {ok:false};
    const original=prev[idx];
    const updatedReport={...original,state:newState,meta:newMeta,savedAt:original.savedAt||new Date().toISOString(),editedAt:new Date().toISOString()};
    const next=prev.map((r,i)=>i===idx?updatedReport:r);
    const up={...stored,[projectId]:{...stored[projectId],history:next,updatedAt:new Date().toISOString()}};
    setStored(up);
    try{localStorage.setItem("seccheck_v4",JSON.stringify(up));}catch(e){}
    if(!navigator.onLine){ setPendingSync({projectId,history:next}); return {ok:true,offline:true}; }
    const result=await saveToFirebase(projectId,next);
    if(result?.ok===false){ setPendingSync({projectId,history:next}); }
    return result;
  };

  const startEditReport=(proj,report,idx)=>{
    setProject(proj);
    // MIGRAÇÃO: relatório salvo antes de uma atualização pode ter categorias ou
    // itens a menos que o checklist atual (ex: nova zona perimetral, categoria
    // dividida). Completa o que falta preservando tudo que já foi preenchido.
    const raw=JSON.parse(JSON.stringify(report.state||{}));
    const migrado={...raw};
    for(const cat of proj.categories){
      if(!categoriaVigente(cat,report.meta?.date)) continue; // retirada para a data deste relatório: não recria em branco
      const cur=migrado[cat.id];
      if(cur===undefined||cur===null){
        if(cat.type==="items") migrado[cat.id]=(cat.itemLabels||[]).map(()=>({status:"ok",note:"",since:""}));
        else if(cat.type==="single") migrado[cat.id]={status:"ok",note:"",since:""};
        else if(cat.type==="count") migrado[cat.id]={total:cat.total,inoperative:[]};
        else if(cat.type==="notes") migrado[cat.id]={items:[]};
        else if(cat.type==="maintenance") migrado[cat.id]={visits:[]};
      } else if(cat.type==="items" && cat.itemLabels){
        // normaliza para array e completa itens faltantes (ex: Zona 05 nova)
        let arr=Array.isArray(cur)?[...cur]:Object.keys(cur).sort((a,b)=>(+a)-(+b)).map(k=>cur[k]);
        while(arr.length<cat.itemLabels.length) arr.push({status:"ok",note:"",since:""});
        migrado[cat.id]=arr;
      }
    }
    setState(semCategoriasRetiradas(proj,migrado,report.meta?.date));
    setMeta({date:todayStr(),start:"",end:"",leader:"",cco:"",moked:"",mokedContact:false,mokedTime:"",obs:"",signature:"",...report.meta,date:report.meta?.date||todayStr()});
    setPhotos([]);
    setEditingIdx(idx);
    setActive(null);
    setScreen("form");
  };


  const continueDraft=()=>{
    // MIGRAÇÃO: um rascunho salvo antes de uma atualização de checklist pode não
    // ter as categorias novas. Mescla o draft com a estrutura atual do projeto,
    // criando em branco qualquer categoria que falte (sem perder o que foi preenchido).
    const migrado={...(draft.state||{})};
    for(const cat of project.categories){
      if(!categoriaVigente(cat,draft.meta?.date)) continue;
      if(migrado[cat.id]===undefined||migrado[cat.id]===null){
        if(cat.type==="items") migrado[cat.id]=(cat.itemLabels||[]).map(()=>({status:"ok",note:"",since:""}));
        else if(cat.type==="single") migrado[cat.id]={status:"ok",note:"",since:""};
        else if(cat.type==="count") migrado[cat.id]={total:cat.total,inoperative:[]};
        else if(cat.type==="notes") migrado[cat.id]={items:[]};
        else if(cat.type==="maintenance") migrado[cat.id]={visits:[]};
      }
    }
    setState(semCategoriasRetiradas(project,migrado,draft.meta?.date));setMeta(metaParaContinuar(draft.meta,project.id));setArquivoInfo({ok:null,erro:""});initialFormRef.current={state:null,meta:null};setPhotos(draft.photos||[]);setShowDraftPrompt(false);setScreen("form");setActive(null);
    // Bug 5 (28/08): reconstrói o cronômetro a partir do início REAL do
    // preenchimento (não reinicia). Fallback: savedAt, senão agora.
    formTimerRef.current = draft.formInicioReal || draft.savedAt || Date.now();
    setFormElapsed(Math.floor((Date.now()-formTimerRef.current)/1000));
    // Bug 4 (decisão B): fotos NÃO são salvas no rascunho (evita estourar cota).
    // Se o rascunho tinha fotos e elas não vieram, avisa para reanexar.
    if((draft.photoCount||0) > 0 && (!draft.photos || draft.photos.length===0)){
      setAvisoFotosRascunho(draft.photoCount);
    }
  };
  const discardDraft=()=>{if(!podeExcluirRascunho()) return;clearDraft();setShowDraftPrompt(false);setAvisoFotosRascunho(0);const base=lastForProject?buildFromLast(project,lastForProject.state):buildBlank(project);const m={date:todayStr(),start:"",end:"",leader:"",cco:"",moked:"",mokedContact:false,mokedTime:"",obs:"",signature:""};setState(base);setMeta(m);initialFormRef.current={state:base,meta:m};setPhotos([]);formTimerRef.current=Date.now();setFormElapsed(0);setScreen("form");setActive(null);};
  const deleteDraftOnly=()=>{if(!podeExcluirRascunho()) return;clearDraft();setShowDraftPrompt(false);}; // exclui o rascunho e fica onde está

  // Required fields validation
  const missingFields = () => {
    const missing = [];
    if(!meta.date) missing.push("Data");
    if(!meta.start||(!meta.end&&!regraDoisPlantoes(project.id,meta.date))) missing.push(regraDoisPlantoes(project.id,meta.date)?"Horário de início":"Horário de início e término");
    if(!meta.leader||meta.leader.trim()==="") missing.push("Nome do líder VSPP");
    if(!meta.cco||meta.cco.trim()==="") missing.push("Nome da Central (CCO)");
    if(meta.mokedContact){
      if(!meta.mokedTime||meta.mokedTime.trim()==="") missing.push("Horário do contato com a Central Moked");
      if(!meta.moked||meta.moked.trim()==="") missing.push("Nome do operador Moked 24h");
    }
    if(!meta.signature||meta.signature.trim()==="") missing.push("Assinatura do líder");
    // Trava de Segurança: Visita Técnica Obrigatória — mínimo 1 visita completa; 2 ou mais quando houver (não se aplica a P311A/P311B)
    if(state && project.id!=="P311A" && project.id!=="P311B"){
      const matCat = project.categories.find(c=>c.type==="maintenance");
      if(matCat){
        const mv = state[matCat.id];
        const visits = (mv && Array.isArray(mv.visits)) ? mv.visits : [];
        const completas = visits.filter(v=>v && v.date && (v.empresa||"").trim() && (v.tec1||"").trim()).length;
        if(completas<1) missing.push("⚠️ Favor inserir a visita técnica — mínimo 1 (com data, técnico e prestador); se houve mais, lance todas");
      }
    }
    if(state){
      const badWords=["inoperante","inop","inop.","parcial","parc.","sem motivo","problema","defeito"];
      const isBadNote=(note)=>{const n=(note||"").trim().toLowerCase().replace(/[.,!]/g,"");return n===""||badWords.includes(n);};
      for(const cat of project.categories){
        const s=state[cat.id]; if(!s) continue;
        if(cat.type==="single"){
          const st=resolveStatus(s);
          if(st!=="ok"&&isBadNote(s.note)) missing.push(`Corrija a descrição de "${cat.label}" — não pode ser só "inoperante" ou "parcial"`);
        } else if(cat.type==="items"){
          s.forEach((v,i)=>{const st=resolveStatus(v);if(st!=="ok"&&isBadNote(v.note)) missing.push(`Corrija a descrição de "${cat.itemLabels[i]}" (${cat.label}) — não pode ser só "inoperante" ou "parcial"`);});
        } else if(cat.type==="count"){
          (s.inoperative??[]).forEach(it=>{if(isBadNote(it.note)) missing.push(`Corrija a descrição do item "${it.id||"sem ID"}" (${cat.label}) — não pode ser só "inoperante" ou "parcial"`);});
        }
      }
    }
    return missing;
  };
  // Teste a 4 mãos: situação do "Concluir e enviar" (Mapa de Equipe noturno + segunda 05:00). Edição de relatório antigo não entra.
  const sitConclusao = useLiberacao({ pid:project?.id, data:meta?.date, meta, ativo:screen==="form"&&editingIdx===null, gerencial:hasGerencial() });
  const canFinalize = missingFields().length === 0 && sitConclusao.pode;
  // "Novo relatório" com teste arquivado em andamento: continua o arquivado em vez de abrir um em branco por cima.
  const testeEmAndamento=()=>{
    if(arqPendente&&arqPendente.projectId===project.id){
      if(!window.confirm("Há um teste deste projeto salvo e arquivado por outro plantão. Continuar a partir dele? (o rascunho de outro projeto que está neste aparelho será substituído)")) return true;
      try{ localStorage.setItem("moklog_draft",JSON.stringify(arqPendente)); }catch(e){}
      setDraft(arqPendente); setArqPendente(null); setShowDraftPrompt(true); return true;
    }
    if(draft&&draft.projectId===project.id&&rascunhoArquivado(draft)){ setShowDraftPrompt(true); return true; }
    return false;
  };
  const turnoDoTeste = meta?.date ? turnoAgora(project.id, meta.date) : "D";
  const salvarEArquivar=async()=>{
    if(arquivando||faltaParaArquivar(meta).length) return;
    setArquivando(true); setArquivoInfo({ok:null,erro:""});
    const reg={turno:turnoDoTeste,lider:meta.leader,assinatura:meta.signature,em:new Date().toISOString()};
    const metaArq={...meta,plantoes:registrarPlantao(meta.plantoes,reg)};
    const st=semCategoriasRetiradas(project,state,meta.date);
    const d={projectId:project.id,state:st,meta:metaArq,photoCount:photos.length,savedAt:Date.now(),formInicioReal:formTimerRef.current||Date.now()};
    setMeta(metaArq);
    try{ localStorage.setItem("moklog_draft",JSON.stringify(d)); setDraft({...d,photos}); }catch(e){}
    try{ await arquivarNoServidor(project.id,d); setArquivoInfo({ok:reg,erro:""}); }
    catch(e){ setArquivoInfo({ok:null,erro:String(e?.message||e)}); }
    finally{ setArquivando(false); }
  };

  const finalize=()=>{
    const missing = missingFields();
    if(!sitConclusao.pode){ setAvisoLiberacao(sitConclusao.passos.filter(p=>p.trava&&!p.ok).map(p=>`${p.rotulo}: ${p.detalhe}`).join(" · ")); return; }
    setAvisoLiberacao("");
    if(missing.length>0){
      setSigError(true);
      window.scrollTo(0,document.body.scrollHeight);
      return;
    }
    setSigError(false);
    setShowConfirmModal(true);
  };

  const confirmAndSend=()=>{
    if(savingRef.current) return;
    savingRef.current = true;
    setShowConfirmModal(false);
    // Gravar cronômetro e timestamps automáticos no meta
    // Duração: prioriza INÍCIO/TÉRMINO informados (HH:MM, aceita virada de dia). O cronômetro do rascunho só serve de
    // reserva e é descartado se passar de 12h (rascunho deixado aberto por dias gerava "4941min" para 17 min reais).
    const _hm = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v||"").trim()); return m ? (+m[1])*60 + (+m[2]) : null; };
    const _ini = _hm(meta.start), _fim = _hm(meta.end);
    let tempoPreenchimento = null;
    if(_ini!=null && _fim!=null){ let d = _fim - _ini; if(d < 0) d += 1440; tempoPreenchimento = d*60; }
    else if(formTimerRef.current){ const sg = Math.floor((Date.now()-formTimerRef.current)/1000); tempoPreenchimento = sg <= 43200 ? sg : null; }
    // Teste de domingo (4 mãos): a carga é do início (diurno) até o envio (noturno, segunda), sem o teto de 12h.
    const carga = sitConclusao.aplica ? cargaTotalSeg(meta, formTimerRef.current) : null;
    if(carga!=null) tempoPreenchimento = carga;
    const metaComTempo = {
      ...meta,
      formAberturaAuto: formTimerRef.current ? new Date(formTimerRef.current).toISOString() : null,
      formEnvioAuto: new Date().toISOString(),
      tempoPreenchimentoSeg: tempoPreenchimento,
      ...(sitConclusao.aplica?{doisPlantoes:true,end:meta.end||new Date().toTimeString().slice(0,5),liderNoturno:meta.signature,...(carga!=null?{cargaTotalSeg:carga}:{}),...(sitConclusao.porGerencial?{concluidoForaDaRegra:sitConclusao.faltam}:{})}:{}),
    };
    saveReport(state, metaComTempo).finally(()=>{ savingRef.current = false; });
    setMeta(metaComTempo);
    setScreen("report");
  };

  const updateCat=useCallback((id,val)=>setState(prev=>({...prev,[id]:val})),[]);
  const health=state?computeHealth(project,state):null;

  const retrySync = async () => {
    if(!pendingSync) return;
    setSyncing(true);
    try {
      const result = await saveToFirebase(pendingSync.projectId, pendingSync.history);
      if(result?.ok!==false){
        setPendingSync(null);
        setSyncStatus("saved");
        setTimeout(()=>setSyncStatus(""),3000);
      }
    } catch(e){ /* mantém pendingSync para tentar de novo depois */ }
    finally{ setSyncing(false); }
  };

  // Atalho para a escolha de área (MokLog, MokPat, Área do Cliente…) de qualquer tela interna, sem passar pelo início.
  const BotaoAreas=()=>(<button type="button" onClick={()=>{ setHomeGroup(null); setPortal("entrada"); }} aria-label="Escolher outra área" title="Escolher outra área" data-testid="botao-areas" style={{...S.backBtn,fontSize:11,fontWeight:700}}>Áreas ⇥</button>);

  const SyncBadge=()=>(
    <>
      {syncing && (
        <div style={{position:"fixed",bottom:16,right:16,background:"#1d4ed8",color:"#fff",borderRadius:20,padding:"7px 14px",fontSize:12,fontWeight:700,zIndex:999}}>⟳ Sincronizando...</div>
      )}
      {syncStatus==="saved" && (
        <div style={{position:"fixed",bottom:16,right:16,background:"#15803d",color:"#fff",borderRadius:20,padding:isSunday()?"9px 18px":"7px 14px",fontSize:isSunday()?13:12,fontWeight:800,zIndex:999,boxShadow:isSunday()?"0 4px 18px rgba(21,128,61,.5)":"none"}}>{isSunday()?<><Ico n="checkCirculo"/>{" Teste Semanal Finalizado!"}</>:<><Ico n="check"/>{" Salvo"}</>}</div>
      )}
      {pendingSync && (
        <div style={{position:"fixed",bottom:16,left:16,right:16,maxWidth:420,margin:"0 auto",background:"#7c2d12",color:"#fff",borderRadius:12,padding:"12px 14px",zIndex:1000,display:"flex",alignItems:"center",gap:10,boxShadow:"0 6px 24px rgba(0,0,0,.45)"}}>
          <span style={{fontSize:20,flexShrink:0}}><Ico n="alerta"/></span>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:12,fontWeight:700}}>Relatório não sincronizado — {pendingSync.projectId}</div>
            <div style={{fontSize:11,opacity:.85}}>Salvo só neste aparelho. Toque em "Tentar" para enviar ao servidor.</div>
          </div>
          <button onClick={retrySync} disabled={syncing} style={{background:"#fff",color:"#7c2d12",border:"none",borderRadius:8,padding:"8px 14px",fontWeight:700,fontSize:12,cursor:syncing?"not-allowed":"pointer",flexShrink:0,opacity:syncing?0.6:1}}>{syncing?"⟳":"Tentar"}</button>
        </div>
      )}
    </>
  );

  // Porta do MokLog (26/10/2026): PIN antes da Home. Sessão gerencial já aberta pula a porta.
  if(portal==="entrada") return <Entrada comAbertura={aberturaPendente} onAberturaFim={()=>setAberturaPendente(false)} etapaInicial={(portalAnt.current&&portalAnt.current!=="entrada")||!aberturaPendente?"areas":"splash"} onEscolher={(a)=>{ if(a==="cliente") setPortal("cliente"); else if(a==="moklog"||DIVISOES[a]){ setDivisaoAtiva(a); setDivisaoEstado(a); setHomeGroup(null); setScreen("home"); if(divisaoDoProjeto(project.id)!==a){ const pj=Object.values(projetosDaDivisao(a))[0]; if(pj) setProject(pj); } setPortal(gerencialNaDivisao(a)?"moklog":"moklog_pin"); } }}/>;
  if(portal==="moklog_pin") return <PinMoklog key={divisao} divisao={divisao} sessaoLider={(()=>{ const x=getScopedProjectId(); return x&&divisaoDoProjeto(x)===divisao?x:null; })()} onVoltar={()=>setPortal("entrada")} onEntrar={(r)=>{
    if(r.level==="cliente"){ setPortal("cliente"); return; } // PIN de cliente digitado na porta da divisão: abre a Área do Cliente
    if(r.level==="lider"&&r.projectId){ const pid=r.projectId; grantAuth(pid,"lider"); entrarNoProjetoDoLider(pid); }
    else { setHomeGroup(null); setScreen("home"); }
    setPortal("moklog");
  }}/>;
  if(portal==="cliente") return <PainelCliente PROJECTS={PROJECTS} stored={stored} computeHealth={computeHealth} ctmkData={ctmkData} score360={(pid)=>computeScore360Projeto(pid,{stored,ctmkData})} risco={(pid)=>calcularRiscoProjeto(PROJECTS[pid],stored)}
    abrirPDF={async (pid,rep)=>{ const proj=PROJECTS[pid]; const c=ctmkData[pid]; const idade=c?.status==="offline"?ctmkOfflineIdade(c.offlineSince):null; const ctmkInfo=c?{status:c.status,days:idade?idade.dias:null,offlineLabel:idade?idade.label:null}:undefined;
      const [i,e,f]=await Promise.all([loadInquilinosParaPDF(pid),loadEnergiaResumoParaPDF(pid),loadFollowups(db,pid).catch(()=>({}))]); await generatePDF(proj,rep.state,rep.meta,[],ctmkInfo,i,e,f,stored[pid]?.history); }}
    onBack={()=>setPortal("entrada")}/>;
  if(showAcesso) return <ErrorBoundary moduleName="Acesso Transportadoras"><AcessoApp initialScreen={acessoScreen} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowAcesso(false);setAcessoScreen("menu");}}/></ErrorBoundary>;
  if(showRd) return <ErrorBoundary moduleName="MK RD"><React.Suspense fallback={<p style={{color:"#94a3b8",padding:20}}>Abrindo o MK RD…</p>}><RdApp auth={auth} dark={dark} onBack={()=>setShowRd(false)}/></React.Suspense></ErrorBoundary>;
  if(showDiagnostico) return <ErrorBoundary moduleName="Diagnóstico Situacional"><DiagnosticoSituacional auth={auth} db={db} dark={dark} onToggleTheme={()=>setDark(!dark)} projects={PROJECTS} projectGroups={{golgi:["P601","P602","P604","P605","P606","P607"],mega:["P311A","P311B"],klog:["P505"]}} onBack={()=>setShowDiagnostico(false)}/></ErrorBoundary>;
  if(mapaDiarioProject) return <ErrorBoundary moduleName="Mapa de Equipe diário"><MapaDiarioTela project={mapaDiarioProject} dark={dark} onBack={()=>setMapaDiarioProject(null)}/></ErrorBoundary>;
  if(showEquipe&&equipeProject) return <ErrorBoundary moduleName="Equipe"><EquipeApp project={equipeProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowEquipe(false);setEquipeProject(null);}} sharedAuth={getProjectAuthMode(equipeProject.id)} onAuthGranted={(mode)=>grantAuth(equipeProject.id,mode)} nomesProjetos={Object.fromEntries(ORDEM_PROJETOS.map(pid=>[pid,PROJECTS[pid]?.name||""]))}/></ErrorBoundary>;
  if(showRegistros) return <ErrorBoundary moduleName="Registros"><RegistrosMenu dark={dark} stored={stored} onRd={()=>setShowRd(true)} onToggleTheme={()=>setDark(!dark)} onAcessos={()=>{setShowRegistros(false);setAcessoScreen("list");setShowAcesso(true);}} onEquipe={(p)=>{setShowRegistros(false);setEquipeProject(p);setShowEquipe(true);}} onEquipamentos={(p)=>{setShowRegistros(false);setEquipamentosProject(p);setShowEquipamentos(true);}} onBack={()=>setShowRegistros(false)}/></ErrorBoundary>;
  if(fdsProject) return <ErrorBoundary moduleName="Resumo do Fim de Semana"><ResumoFimDeSemana project={fdsProject} dark={dark} onBack={()=>setFdsProject(null)}/></ErrorBoundary>;
  if(visitaProject) return <ErrorBoundary moduleName="Visita Técnica"><VisitaTecnica project={visitaProject} dark={dark} onBack={()=>setVisitaProject(null)}/></ErrorBoundary>;
  if(showAcessoCCO&&acessoCCOProject) return <ErrorBoundary moduleName="Acesso CCO"><AcessoCCO project={acessoCCOProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowAcessoCCO(false);setAcessoCCOProject(null);setAcessoCCOAbas(null);setAcessoCCOVisita(false);}} sharedAuth={getProjectAuthMode(acessoCCOProject.id)} onAuthGranted={(mode)=>grantAuth(acessoCCOProject.id,mode)} abasPermitidas={acessoCCOAbas} modoVisita={acessoCCOVisita}/></ErrorBoundary>;
  if(showOcorrencias&&ocorrenciasProject) return <ErrorBoundary moduleName="Ocorrências"><Ocorrencias project={ocorrenciasProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowOcorrencias(false);setOcorrenciasProject(null);}} sharedAuth={getProjectAuthMode(ocorrenciasProject.id)} onAuthGranted={(mode)=>grantAuth(ocorrenciasProject.id,mode)}/></ErrorBoundary>;
  if(showAmbulancia&&ambulanciaProject) return <ErrorBoundary moduleName="Acesso de Ambulância"><Ambulancia project={ambulanciaProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowAmbulancia(false);setAmbulanciaProject(null);}} sharedAuth={getProjectAuthMode(ambulanciaProject.id)} onAuthGranted={(mode)=>grantAuth(ambulanciaProject.id,mode)}/></ErrorBoundary>;
  if(showDocumentos&&documentosProject) return <ErrorBoundary moduleName="Documentos"><Documentos project={documentosProject} dark={dark} onBack={()=>{setShowDocumentos(false);setDocumentosProject(null);}}/></ErrorBoundary>;
  if(showEmpresaInfo&&empresaInfoProject) return <ErrorBoundary moduleName="Empresas"><EmpresaInfo project={empresaInfoProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowEmpresaInfo(false);setEmpresaInfoProject(null);}} sharedAuth={getProjectAuthMode(empresaInfoProject.id)} onAuthGranted={(mode)=>grantAuth(empresaInfoProject.id,mode)}/></ErrorBoundary>;
  if(showEquipamentos&&equipamentosProject) return <ErrorBoundary moduleName="Equipamentos"><Equipamentos project={equipamentosProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowEquipamentos(false);setEquipamentosProject(null);}} sharedAuth={getProjectAuthMode(equipamentosProject.id)} onAuthGranted={(mode)=>grantAuth(equipamentosProject.id,mode)}/></ErrorBoundary>;
  if(showBolsao&&bolsaoProject) return <ErrorBoundary moduleName="Fiscalização de Bolsão"><Bolsao project={bolsaoProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowBolsao(false);setBolsaoProject(null);}} sharedAuth={getProjectAuthMode(bolsaoProject.id)} onAuthGranted={(mode)=>grantAuth(bolsaoProject.id,mode)}/></ErrorBoundary>;
  if(showRondaVSPP) return <ErrorBoundary moduleName="Ronda VSPP"><RondaVSPP project={PROJECTS["P601"]} dark={dark} onBack={()=>setShowRondaVSPP(false)} sharedAuth={getProjectAuthMode("P601")} onAuthGranted={(mode)=>grantAuth("P601",mode)}/></ErrorBoundary>;
  if(showInquilinos&&inquilinosProject) return <ErrorBoundary moduleName="Inquilinos"><Inquilinos project={inquilinosProject} dark={dark} onBack={()=>{setShowInquilinos(false);setInquilinosProject(null);}} sharedAuth={getProjectAuthMode(inquilinosProject.id)} onAuthGranted={(mode)=>grantAuth(inquilinosProject.id,mode)}/></ErrorBoundary>;
  if(showPerimetral&&perimetralProject) return <ErrorBoundary moduleName="Teste Perimetral"><Perimetral project={perimetralProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowPerimetral(false);setPerimetralProject(null);}} sharedAuth={getProjectAuthMode(perimetralProject.id)} onAuthGranted={(mode)=>grantAuth(perimetralProject.id,mode)}/></ErrorBoundary>;
  if(showIluminacao&&iluminacaoProject) return <ErrorBoundary moduleName="Teste de Iluminação"><Iluminacao project={iluminacaoProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowIluminacao(false);setIluminacaoProject(null);}} sharedAuth={getProjectAuthMode(iluminacaoProject.id)} onAuthGranted={(mode)=>grantAuth(iluminacaoProject.id,mode)}/></ErrorBoundary>;
  if(showRonda&&rondaProject) return <ErrorBoundary moduleName="Ronda Perimetral Diária"><RondaDiaria project={rondaProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowRonda(false);setRondaProject(null);}} sharedAuth={getProjectAuthMode(rondaProject.id)} onAuthGranted={(mode)=>grantAuth(rondaProject.id,mode)}/></ErrorBoundary>;
  if(showBolsaoInq&&bolsaoInqProject) return <ErrorBoundary moduleName="Checagem de Bolsão"><BolsaoInquilinos project={bolsaoInqProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowBolsaoInq(false);setBolsaoInqProject(null);}} sharedAuth={getProjectAuthMode(bolsaoInqProject.id)} onAuthGranted={(mode)=>grantAuth(bolsaoInqProject.id,mode)}/></ErrorBoundary>;
  if(showEnergia&&energiaProject) return <ErrorBoundary moduleName="Ocorrências de Energia"><EnergiaOcorrencias project={energiaProject} dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>{setShowEnergia(false);setEnergiaProject(null);}} sharedAuth={getProjectAuthMode(energiaProject.id)} onAuthGranted={(mode)=>grantAuth(energiaProject.id,mode)}/></ErrorBoundary>;
  if(showKeyAccess) return <ErrorBoundary moduleName="KeyAccess Falha"><KeyAccessFalha dark={dark} onToggleTheme={()=>setDark(!dark)} onBack={()=>setShowKeyAccess(false)}/></ErrorBoundary>;
  if(viewParams) return <ViewScreen projectId={viewParams.projectId} token={viewParams.token} stored={stored}/>;

  if(showMonthlyPrompt) return(
    <div style={{...S.page,alignItems:"center",justifyContent:"center"}}>
      <div style={{background:"#060c18",border:"1px solid #7c3aed",borderRadius:16,padding:"28px 24px",maxWidth:340,width:"100%",textAlign:"center",margin:16}}>
        <div style={{fontSize:28,marginBottom:10}}><Ico n="grafico"/></div>
        <div style={{fontSize:15,fontWeight:700,color:"#f1f5f9",marginBottom:6}}>Último teste do mês!</div>
        <div style={{fontSize:12,color:"#94a3b8",marginBottom:20}}>Este é o último domingo do mês.<br/>Deseja gerar o consolidado mensal após finalizar?</div>
        <div style={{display:"flex",gap:8,flexDirection:"column"}}>
          <button onClick={()=>{setShowMonthlyPrompt(false);if(!meta.signature||meta.signature.trim()===""){setSigError(true);return;}saveReport(state,meta);setScreen("report");setTimeout(()=>{const hist=stored[project.id]?.history??[];const now=new Date();const monthReports=hist.map((r,i)=>({r,i})).filter(({r})=>{if(!r.meta?.date)return false;const d=new Date(r.meta.date+"T12:00:00");return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();});if(monthReports.length>=2){generateConsolidatedPDF(project,monthReports.map(({r})=>r),{historico:hist});}},1500);}} style={{...S.primaryBtn,width:"100%",background:"linear-gradient(135deg,#7c3aed,#6d28d9)",fontSize:14}}>
            <Ico n="check"/> Finalizar + Gerar Consolidado
          </button>
          <button onClick={()=>{setShowMonthlyPrompt(false);if(!meta.signature||meta.signature.trim()===""){setSigError(true);return;}saveReport(state,meta);setScreen("report");}} style={{...S.secBtn,width:"100%",fontSize:14}}>Só finalizar</button>
          <button onClick={()=>setShowMonthlyPrompt(false)} style={{...S.secBtn,width:"100%",fontSize:13,color:"#94a3b8"}}>Cancelar</button>
        </div>
      </div>
    </div>
  );

  if(showDraftPrompt) return(
    <div style={{...S.page,alignItems:"center",justifyContent:"center"}}>
      <div style={{background:"#060c18",border:"1px solid #f59e0b",borderRadius:16,padding:"28px 24px",maxWidth:320,width:"100%",textAlign:"center",margin:16}}>
        <div style={{fontSize:28,marginBottom:10}}><Ico n="notas"/></div>
        <div style={{fontSize:15,fontWeight:700,color:"#f1f5f9",marginBottom:6}}>Rascunho encontrado</div>
        <div style={{fontSize:12,color:"#94a3b8",marginBottom:20}}>Relatorio em andamento de {project.id}. Continuar?{rascunhoArquivado(draft)&&<span data-testid="rascunho-arquivado" style={{display:"block",marginTop:8,color:"#22c55e",fontWeight:700}}>{draft.meta.plantoes.map(p=>`Salvo e arquivado pelo ${p.turno==="N"?"noturno":"diurno"}: ${p.lider||p.assinatura} · ${quandoCurto(p.em)}`).join(" · ")}</span>}</div>
        <div style={{display:"flex",gap:8,flexDirection:"column"}}>
          <button onClick={continueDraft} style={{...S.primaryBtn,width:"100%",fontSize:14}}>↩ Continuar rascunho</button>
          <button onClick={discardDraft} style={{...S.secBtn,width:"100%",fontSize:14}}><Ico n="notas"/> Descartar e comecar novo</button>
          <button onClick={deleteDraftOnly} style={{...S.secBtn,width:"100%",fontSize:14,color:"#ef4444",borderColor:"#ef444444"}}><Ico n="lixeira"/> Excluir rascunho</button>
        </div>
      </div>
    </div>
  );

  if(screen==="painel_projeto"&&project) return <ErrorBoundary moduleName="Painel do projeto"><PainelProjeto project={project} history={stored?.[project.id]?.history} ctmk={ctmkData?.[project.id]} dark={_themeDark} resultadoInicial={painelInicial} onBack={()=>setScreen(project?.id==="P260A"?"p260a_home":"home")}/></ErrorBoundary>;
  if(screen==="pendencies") return <PendenciesScreen stored={stored} onBack={()=>setScreen("home")}/>;
  if(screen==="pin_gate"){ const alvo=pinAlvo||project; return <ProjectPinGate project={alvo} onSuccess={(mode)=>{grantAuth(alvo.id,mode||"lider");setPinAlvo(null);setScreen(!pinAlvo&&alvo.id==="P260A"?"p260a_home":"home");const f=pendenteAposPin.current;pendenteAposPin.current=null;if(f)setTimeout(f,0);}} onBack={()=>{pendenteAposPin.current=null;setPinAlvo(null);setScreen("home");}}/>; }

  // ── Tela dedicada do P260A (checklist semanal Jatinox) — mesmo padrão visual dos projetos de grupo
  if(screen==="p260a_home"&&project?.id==="P260A") {
    const hist=stored["P260A"]?.history??[];
    const last=hist.length?hist[hist.length-1]:null;
    const h=last?computeHealth(project,last.state):null;
    const lastForP260A=last;
    const isAdmin=getProjectAuthMode("P260A")==="admin";
    return(
      <div style={S.page}>
        <div style={S.formWrap}>
          <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid #0f172a"}}>
            <button onClick={()=>{setHomeGroup("jatinox");setScreen("home");}} style={S.backBtn}>← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:16,fontWeight:900,color:"#f1f5f9"}}>P260A — Jatinox Unidade A</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>Checklist Semanal · {categoriasVigentes(project).length} categorias</div>
            </div>
            {h&&<HealthRing pct={h.pct} size={50}/>}
          </div>

          <div style={{display:"flex",flexDirection:"column",gap:10,marginTop:10}}>
            {h&&(
              <div style={{background:"#060c18",border:`1px solid ${h.pct>=90?"#22c55e44":h.pct>=70?"#f59e0b44":"#ef444444"}`,borderRadius:12,padding:"14px",display:"flex",alignItems:"center",gap:14}}>
                <HealthRing pct={h.pct} size={56}/>
                <div>
                  <div style={{fontSize:14,fontWeight:800,color:"#f1f5f9"}}>{h.pct}% — {h.inop} inoperante{h.inop!==1?"s":""}</div>
                  <div style={{fontSize:11,color:"#94a3b8"}}>Último: {fmtDate(last?.meta?.date)} · {getWeekLabel(last?.meta?.date)}</div>
                  {last?.meta?.leader&&<div style={{fontSize:11,color:"#64748b"}}>Líder: {last.meta.leader}</div>}
                </div>
              </div>
            )}
            {!h&&(
              <div style={{background:"#060c18",border:"1px solid #7c3aed33",borderRadius:12,padding:"20px",textAlign:"center"}}>
                <div style={{fontSize:28,marginBottom:6}}><Ico n="prancheta"/></div>
                <div style={{fontSize:13,color:"#a78bfa",fontWeight:700}}>Nenhum teste realizado ainda</div>
                <div style={{fontSize:11,color:"#94a3b8",marginTop:4}}>Toque em "Novo Relatório" pra começar</div>
              </div>
            )}

            <CartaoPainel project={project} history={stored?.[project.id]?.history} ctmk={ctmkData?.[project.id]} dark={_themeDark} onAbrir={(r)=>{setPainelInicial(r||null);setScreen("painel_projeto");}}/>
            <button onClick={()=>{if(testeEmAndamento()) return;const base=lastForP260A?buildFromLast(project,lastForP260A.state):buildBlank(project);const m={date:todayStr(),start:"",end:"",leader:"",cco:"",moked:"",mokedContact:false,mokedTime:"",obs:"",signature:""};setState(base);setMeta(m);initialFormRef.current={state:base,meta:m};setPhotos([]);setEditingIdx(null);formTimerRef.current=Date.now();setFormElapsed(0);setScreen("form");setActive(null);}}
              style={{background:"linear-gradient(135deg,#3b82f6,#1e40af)",border:"none",borderRadius:20,padding:"16px 18px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:14,textAlign:"left",boxShadow:"0 6px 22px rgba(37,99,235,.4), inset 0 1px 0 rgba(255,255,255,.15)",
                animation:isSunday()?"mkPulse 1.4s ease-in-out infinite":"none"}}>
              <IconeModulo n="prancheta" cor="#60a5fa" arq="relatorio-semanal" bg="rgba(255,255,255,.16)" txt="#fff"/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:16,fontWeight:900,color:"#fff",letterSpacing:.2}}>Novo Relatório Semanal</div>
                <div style={{fontSize:11,color:"#bfdbfe",fontWeight:700}}>P260A</div>
                <ContagemProximoDomingo light/>
              </div>
            </button>
            <style>{`@keyframes mkPulse{0%,100%{box-shadow:0 6px 22px rgba(37,99,235,.4), 0 0 0 0 rgba(59,130,246,.6)}70%{box-shadow:0 6px 22px rgba(37,99,235,.4), 0 0 0 12px rgba(59,130,246,0)}}`}</style>
            <button onClick={()=>setScreen("history")} style={{...S.secBtn,fontSize:14,width:"100%"}}><Ico n="calendario"/> Histórico de Relatórios Semanais</button>
            {botaoMapaDiario({id:"P260A",name:"Jatinox Unidade A"})}

            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              <button className="mk-navigation" onClick={()=>{setEquipeProject({id:"P260A",name:"Jatinox Unidade A"});setShowEquipe(true);}} style={{background:T.mod("#0ea5e9"),border:"1.5px solid #0ea5e944",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="usuarios" cor="#0ea5e9" arq="equipe" bg={T.modIconBg("#0ea5e9")} txt={T.ttl("#0ea5e9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0ea5e9")}}>Equipe</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Gestão de Recursos</div></div><span style={{color:T.modChev("#0ea5e9"),fontSize:18}}>›</span></button>
              <button className="mk-navigation" onClick={()=>{setAcessoCCOProject({id:"P260A",name:"Jatinox Unidade A"});setShowAcessoCCO(true);}} style={{background:T.mod("#22c55e"),border:"1.5px solid #22c55e44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="porta" cor="#22c55e" arq="cco" bg={T.modIconBg("#22c55e")} txt={T.ttl("#22c55e")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#22c55e")}}>CCO</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Central de Operações</div></div><span style={{color:T.modChev("#22c55e"),fontSize:18}}>›</span></button><button className="mk-navigation" onClick={()=>{abrirRS({id:"P260A",name:"Jatinox Unidade A"});}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",gridColumn:"1/-1",boxShadow:T.modShadow}}><IconeModulo n="prancheta" cor="#f59e0b" arq="registro" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Registro Situacional</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Ocorrências (RS){RS_TRANCADO?<>{" "}<Ico n="cadeado"/></>:""}</div></div>{!RS_TRANCADO&&rsCounts["P260A"]&&rsCounts["P260A"].total>0&&(<div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2,marginRight:4}}><span style={{fontSize:13,fontWeight:800,color:"#f59e0b"}}>{rsCounts["P260A"].total} RS</span>{rsCounts["P260A"].naoVistas>0&&<span style={{fontSize:9,fontWeight:800,color:"#fff",background:"#B21E27",borderRadius:4,padding:"1px 6px"}}>{rsCounts["P260A"].naoVistas} nova(s)</span>}</div>)}<span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>
            </div>

            <CtmkBadge info={ctmkData["P260A"]} onToggle={()=>requestCtmkToggle("P260A",hasGerencial())} size="large"/>
          </div>
        </div>
      </div>
    );
  }

  if(screen==="gestao_fv") return (
    <ErrorBoundary moduleName="Gestão FV">
      <GestaoFV
        dark={dark}
        onBack={() => setScreen("dashboard")}
        validarPin={async (pin) => await checkPin(pin) === "admin"}
      />
    </ErrorBoundary>
  );
  if(screen==="dashboard") return <Dashboard stored={stored} ctmkData={ctmkData} onToggleCtmk={toggleCtmk} onBack={()=>setScreen("home")} onDeleteReport={deleteReport} onEditReport={startEditReport} onGestaoFV={()=>setScreen("gestao_fv")} dark={dark} acaoInicial={dashAcao} onAcaoFeita={()=>setDashAcao(null)}/>;
  if(screen==="history") return <ErrorBoundary moduleName="Histórico de Relatórios"><HistoryScreen project={project} stored={stored} onBack={()=>{setHistAbrirUltimo(false);setScreen(project?.id==="P260A"?"p260a_home":"home");}} onEdit={startEditReport} onDelete={deleteReport} canManage={getProjectAuthMode(project.id)==="admin"} abrirUltimo={histAbrirUltimo} onAbriuUltimo={()=>setHistAbrirUltimo(false)}/></ErrorBoundary>;
  if(screen==="report") return <ReportScreen project={project} state={state} meta={meta} photos={photos} ctmkData={ctmkData} historico={stored[project.id]?.history} onBack={()=>setScreen("form")} onHome={()=>setScreen(project?.id==="P260A"?"p260a_home":"home")}/>;

  // ── FORM
  if(screen==="form") return(
    <div style={{...S.page, background:dark?"#04080f":"#f1f5f9"}}>
      {showConfirmModal && (
        <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.75)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
          <div style={{background:dark?"#060c18":"#fff",border:"2px solid #f59e0b66",borderRadius:16,padding:"26px 22px",maxWidth:360,width:"100%"}}>
            <div style={{fontSize:28,textAlign:"center",marginBottom:10}}><Ico n="alerta"/></div>
            <div style={{fontSize:15,fontWeight:800,color:dark?"#f1f5f9":"#1e293b",textAlign:"center",marginBottom:10}}>{sitConclusao.aplica?"Tem certeza? Tudo revisado?":"Atenção Líder!"}</div>
            <div style={{fontSize:13,color:dark?"#94a3b8":"#64748b",lineHeight:1.65,marginBottom:20,textAlign:"center"}}>
              Por favor, revise todo o relatório antes de enviar. Verifique se os textos explicativos estão corretos e se você inseriu a <strong style={{color:dark?"#f1f5f9":"#1e293b"}}>data inicial de todas as ocorrências</strong> e dispositivos inoperantes/parciais.
            </div>
            <div style={{display:"flex",gap:10}}>
              <button onClick={()=>setShowConfirmModal(false)}
                style={{flex:1,background:"transparent",border:`1px solid ${dark?"#1e293b":"#e2e8f0"}`,color:dark?"#94a3b8":"#94a3b8",borderRadius:10,padding:"12px",fontSize:13,fontWeight:600,cursor:"pointer"}}>
                ← Voltar e Revisar
              </button>
              <button onClick={confirmAndSend}
                style={{flex:1,background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:10,padding:"12px",fontSize:13,fontWeight:700,cursor:"pointer"}}>
                <Ico n="check"/> Confirmar e Enviar
              </button>
            </div>
          </div>
        </div>
      )}
      <SyncBadge/><DemoBanner/>
      <div style={S.formWrap}>
        {/* 22/11/2026: o aviso ficava solto no container flex da tela e virava uma coluna de 138 px, empurrando o formulário para fora da tela quando o servidor caía. Dentro do formWrap (coluna) ocupa a largura toda. */}
        {firestoreDown && (
          <div role="alert" style={{background:"#7c2d12",border:"1px solid #ef4444",borderRadius:10,padding:"10px 14px",margin:"0 0 10px",display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:18}}><Ico n="xCirculo"/></span>
            <div style={{flex:1}}>
              <div style={{fontSize:12,fontWeight:700,color:"#fff"}}>Servidor não está respondendo</div>
              <div style={{fontSize:11,color:"#fed7aa"}}>O que você salvar agora pode ficar só neste aparelho até a conexão voltar. Avise o suporte se isso persistir.</div>
            </div>
          </div>
        )}
        {editingIdx!==null&&(
          <div style={{background:"#001a2e",border:"1px solid #0ea5e966",borderRadius:10,padding:"10px 14px",marginBottom:8,display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:16}}><Ico n="editar"/></span>
            <div style={{flex:1}}>
              <div style={{fontSize:12,fontWeight:700,color:"#0ea5e9"}}>Modo edição gerencial</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>Você está editando um relatório já salvo. Ao confirmar, ele será sobrescrito (sem duplicar).</div>
            </div>
          </div>
        )}
        <div style={{display:"flex",alignItems:"center",gap:8,paddingBottom:10,borderBottom:"1px solid #060c18",marginBottom:2}}>
          <button onClick={()=>{if(editingIdx!==null){setEditingIdx(null);setScreen("dashboard");}else{setScreen(project?.id==="P260A"?"p260a_home":"home");}}} style={S.backBtn} aria-label={editingIdx!==null?"Cancelar edição":"Voltar ao início"}>← {editingIdx!==null?"Cancelar":"Inicio"}</button>
          <MoklogLogo size={32}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:900,color:"#f8fafc"}}>{DIVNOME} <span style={{color:"#cc2222"}}>CheckTest</span></div>
            <div style={{fontSize:11,color:"#94a3b8",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{project.id} – {project.name}{editingIdx!==null?" · editando":""}</div>
          </div>
          {editingIdx===null&&<BotaoAreas/>}
          {health&&<HealthRing pct={health.pct} size={46}/>}
        </div>
        {health&&<div style={{height:3,background:"#060c18",borderRadius:2,overflow:"hidden",marginBottom:8}}>
          <div style={{height:"100%",width:`${health.pct}%`,background:health.pct>=90?"#22c55e":health.pct>=70?"#f59e0b":"#ef4444",borderRadius:2,transition:"width .4s"}}/>
        </div>}
        {health&&<div style={{display:"flex",gap:6,marginBottom:8,flexWrap:"wrap"}}>
          <span style={{fontSize:11,color:"#22c55e",background:"#021a0d",padding:"2px 8px",borderRadius:4,fontWeight:700}}><Ico n="checkCirculo"/> {health.ok} OK</span>
          {health.partial>0&&<span style={{fontSize:11,color:"#d97706",background:"#1a1000",padding:"2px 8px",borderRadius:4,fontWeight:700}}><Ico n="alerta"/> {health.partial} Parcial</span>}
          {health.inop>0&&<span style={{fontSize:11,color:"#ef4444",background:"#1a0202",padding:"2px 8px",borderRadius:4,fontWeight:700}}><Ico n="pontoVermelho"/> {health.inop} Inop</span>}
          {testeAnterior&&(()=>{ const antes=computeHealth(project,testeAnterior.state).pct, d=health.pct-antes, cor=d>0?"#22c55e":d<0?"#ef4444":"#94a3b8"; const r=resumoTendencia(project.categories,state,testeAnterior.state);
            return <>
              <span data-testid="tendencia-geral" style={{fontSize:11,color:cor,border:`1px solid ${cor}55`,padding:"2px 8px",borderRadius:4,fontWeight:700}}>{d>0?`▲ +${d}`:d<0?`▼ −${Math.abs(d)}`:"= igual"} vs. teste anterior ({antes}% em {String(testeAnterior.meta.date).slice(8,10)}/{String(testeAnterior.meta.date).slice(5,7)})</span>
              {r&&(r.voltaram+r.novas+r.seguem)>0&&<span data-testid="tendencia-resumo" style={{fontSize:11,color:"#94a3b8",padding:"2px 0",fontWeight:600}}>{r.voltaram>0&&<span style={{color:"#22c55e"}}>▲ {r.voltaram} {r.voltaram===1?"voltou":"voltaram"} · </span>}{r.novas>0&&<span style={{color:"#ef4444"}}>▼ {r.novas} {r.novas===1?"nova":"novas"} · </span>}{r.seguem} {r.seguem===1?"segue":"seguem"}</span>}
            </>; })()}
        </div>}
        {avisoFotosRascunho>0&&(
          <div role="alert" style={{fontSize:12,fontWeight:700,color:"#f59e0b",background:"#f59e0b18",border:"1px solid #f59e0b55",borderRadius:10,padding:"9px 12px",marginBottom:8,display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:15}}><Ico n="alerta"/></span>
            <span style={{flex:1}}>Este rascunho tinha {avisoFotosRascunho} foto{avisoFotosRascunho===1?"":"s"}. As fotos não ficam salvas no rascunho — <b>reanexe antes de enviar</b>.</span>
            <button onClick={()=>setAvisoFotosRascunho(0)} style={{background:"none",border:"none",color:"#f59e0b",fontSize:16,fontWeight:900,cursor:"pointer",padding:"0 4px"}}>×</button>
          </div>
        )}
        {editingIdx===null&&formTimerRef.current&&(
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"8px 12px",background:"linear-gradient(165deg,#0f172a,#060c18)",border:"1px solid #1d4ed844",borderRadius:10,marginBottom:8}}>
            <span style={{fontSize:14}}><Ico n="cronometro"/></span>
            <span style={{fontSize:13,fontWeight:800,color:"#60a5fa",fontVariantNumeric:"tabular-nums",letterSpacing:1}}>
              {String(Math.floor(formElapsed/3600)).padStart(2,"0")}:{String(Math.floor((formElapsed%3600)/60)).padStart(2,"0")}:{String(formElapsed%60).padStart(2,"0")}
            </span>
            <span style={{fontSize:11,color:"#94a3b8"}}>preenchimento</span>
          </div>
        )}
        <div style={S.metaCard}>
          <div style={{fontSize:11,color:"#f59e0b",fontWeight:800,textTransform:"uppercase",letterSpacing:.8,marginBottom:10}}><Ico n="prancheta"/> Cabecalho do Relatorio</div>
          {editingIdx!==null&&<div style={{background:"#1a1000",border:"1px solid #f59e0b44",borderRadius:8,padding:"8px 10px",marginBottom:10,fontSize:11,color:"#fbbf24"}}>
            <Ico n="editar"/> Editando relatório existente — a data abaixo já é a data original deste teste ({fmtDate(meta.date)}). Só altere se for uma <strong>correção retroativa</strong> (ex: data errada no cadastro).
          </div>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:8}}>
            {[["Data","date","date"],["Inicio","start","time"],["Termino","end","time"],["Lider VSPP","leader","text"],["CCO","cco","text"],["Operador Moked 24h","moked","text"],["Horario Contato Moked","mokedTime","time"]].map(([label,key,type])=>(
              <div key={key}>
                <label style={S.lbl}>{label}</label>
                <input type={type} placeholder={type==="text"?"Nome...":""} value={meta[key]} onChange={e=>setMeta(m=>({...m,[key]:e.target.value}))} style={S.inp}/>
              </div>
            ))}
            <div style={{display:"flex",flexDirection:"column",justifyContent:"flex-end"}}>
              <label style={S.lbl}>Contato Moked?</label>
              <div style={{display:"flex",gap:6,marginTop:3}}>
                <button onClick={()=>setMeta(m=>({...m,mokedContact:true}))} style={{...S.sm,...(meta.mokedContact?S.smOk:{}),flex:1}}><Ico n="check"/> Sim</button>
                <button onClick={()=>setMeta(m=>({...m,mokedContact:false}))} style={{...S.sm,...(!meta.mokedContact?S.smBad:{}),flex:1}}><Ico n="x"/> Nao</button>
              </div>
            </div>
          </div>
          <div style={{marginTop:8}}>
            <label style={S.lbl}>Observacoes Gerais</label>
            <textarea placeholder="Observacoes adicionais..." value={meta.obs} onChange={e=>setMeta(m=>({...m,obs:e.target.value}))} style={{...S.inp,height:52,resize:"vertical",fontSize:12}}/>
          </div>
        </div>

        {state&&categoriasVigentes(project,meta.date).map(cat=>{
          const isOpen=active===cat.id;
          // BLINDAGEM: categoria nova (adicionada em atualização) pode não existir
          // no estado carregado de um teste anterior. Cria o estado em branco na
          // hora para a cascata sempre abrir e ser preenchível.
          let sv=state[cat.id];
          if(sv===undefined||sv===null){
            if(cat.type==="items") sv=(cat.itemLabels||[]).map(()=>({status:"ok",note:"",since:""}));
            else if(cat.type==="single") sv={status:"ok",note:"",since:""};
            else if(cat.type==="count") sv={total:cat.total,inoperative:[]};
            else if(cat.type==="notes") sv={items:[]};
            else if(cat.type==="maintenance") sv={visits:[]};
            else sv=[];
          } else if(cat.type==="items" && Array.isArray(sv) && cat.itemLabels && sv.length<cat.itemLabels.length){
            // categoria existente ganhou itens novos (ex: nova zona perimetral):
            // completa os que faltam em branco, preservando os já preenchidos
            sv=[...sv];
            while(sv.length<cat.itemLabels.length) sv.push({status:"ok",note:"",since:""});
          }
          let cp=100;
          if(cat.type==="single"){const st=resolveStatus(sv);cp=st==="ok"?100:st==="partial"?50:0;}
          else if(cat.type==="items"){const a=sv||[];const okN=a.filter(v=>(v.status??"ok")==="ok").length;const partN=a.filter(v=>v.status==="partial").length;cp=calcPct(okN+(partN*0.5|0),a.length);}
          else if(cat.type==="count"){const t=sv?.total??cat.total;cp=calcPct(t-(sv?.inoperative?.length??0),t);}
          else cp=100;
          const dotColor=cat.type==="maintenance"?"#f59e0b":cp===100?"#22c55e":cp>=50?"#f59e0b":"#ef4444";
          return(
            <div key={cat.id} style={{borderBottom:"1px solid #060c18"}}>
              <button onClick={()=>setActive(isOpen?null:cat.id)} style={S.accordion}>
                <span style={{width:8,height:8,borderRadius:"50%",flexShrink:0,background:dotColor}}/>
                <span style={{fontSize:12,fontWeight:600,color:"#cbd5e1",textAlign:"left",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{cat.label}</span>
                {cat.type!=="maintenance"&&cat.type!=="notes"&&<span aria-hidden="true" style={{width:44,height:6,background:"#1e293b",borderRadius:3,overflow:"hidden",flexShrink:0}}><span style={{display:"block",height:"100%",width:`${cp}%`,background:dotColor,borderRadius:3,transition:"width .35s, background .35s"}}/></span>}
                {cat.type!=="maintenance"&&cat.type!=="notes"&&<span style={{fontSize:11,color:cp===100?"#22c55e":cp>=50?"#f59e0b":"#ef4444",fontWeight:800,flexShrink:0,minWidth:34,textAlign:"right",transition:"color .35s"}}>{cp}%</span>}
                {(()=>{ const d=testeAnterior?deltaSistema(cat,sv,testeAnterior.state?.[cat.id]):null; if(d==null) return null; return <span data-testid={`tend-${cat.id}`} style={{fontSize:10,fontWeight:800,flexShrink:0,minWidth:38,textAlign:"right",color:d>0?"#22c55e":d<0?"#ef4444":"#64748b"}}>{d>0?`▲ +${d}`:d<0?`▼ −${Math.abs(d)}`:"="}</span>; })()}
                <span aria-hidden="true" style={{color:"#64748b",fontSize:12,flexShrink:0,marginLeft:4,width:10,textAlign:"center"}}>{isOpen?"▾":"▸"}</span>
              </button>
              {isOpen&&sv&&(
                <div style={{paddingBottom:8}}>
                  {cat.type==="single"&&<SingleCat cat={cat} value={sv} onChange={v=>updateCat(cat.id,v)} photos={photos} setPhotos={setPhotos} recurrence={recurrence} anterior={testeAnterior?.state?.[cat.id]} temAnterior={!!testeAnterior} hoje={hojeTeste}/>}
                  {cat.type==="items"&&<ItemsCat cat={cat} values={sv} onChange={v=>updateCat(cat.id,v)} photos={photos} setPhotos={setPhotos} recurrence={recurrence} anterior={testeAnterior?.state?.[cat.id]} temAnterior={!!testeAnterior} hoje={hojeTeste}/>}
                  {cat.type==="count"&&<CountCat cat={cat} value={sv} onChange={v=>updateCat(cat.id,v)} photos={photos} setPhotos={setPhotos} recurrence={recurrence} pid={project?.id} anterior={testeAnterior?.state?.[cat.id]} temAnterior={!!testeAnterior} hoje={hojeTeste}/>}
                  {cat.type==="notes"&&<NotesCat cat={cat} value={sv} onChange={v=>updateCat(cat.id,v)}/>}
                  {cat.type==="maintenance"&&<MaintenanceCat cat={cat} value={sv} onChange={v=>updateCat(cat.id,v)}/>}
                </div>
              )}
            </div>
          );
        })}

        {state&&(
          <div style={{...S.metaCard,marginTop:8,border:sigError?"1px solid #ef4444":"1px solid #0f172a"}}>
            <div style={{fontSize:11,color:sigError?"#ef4444":"#f59e0b",fontWeight:800,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}>
              <Ico n="editar"/> {sitConclusao.aplica?"Assinatura do líder noturno — quem conclui":"Assinatura"} {sigError&&"— obrigatoria para finalizar"}
            </div>
            <label htmlFor="campo-assinatura" style={{position:"absolute",width:1,height:1,overflow:"hidden"}}>Assinatura do líder</label>
            <input id="campo-assinatura" placeholder="Digite seu nome completo para assinar..." value={meta.signature||""}
              onChange={e=>{setMeta(m=>({...m,signature:e.target.value}));setSigError(false);}}
              style={{...S.inp,fontSize:13,fontWeight:600}}/>
            <div style={{fontSize:11,color:"#94a3b8",marginTop:5}}>{sitConclusao.aplica?"O líder diurno preenche o cabeçalho e salva e arquiva; o líder noturno assina aqui e conclui.":"Obrigatorio para finalizar o relatorio."}</div>
          </div>
        )}
        {state&&(
          <div style={{marginTop:14,display:"flex",gap:8,flexWrap:"wrap"}}>
            {avisoLiberacao && <div role="alert" data-testid="aviso-liberacao" style={{width:"100%",background:"#1a1000",border:"1px solid #f59e0b",borderRadius:10,padding:"10px 12px",fontSize:13,color:"#fbbf24",fontWeight:700}}>Conclusão liberada a partir de segunda-feira às 05:00. {avisoLiberacao}</div>}
            {missingFields().length>0 && (
              <div role="alert" style={{width:"100%",background:"#1a0202",border:"1px solid #ef444444",borderRadius:10,padding:"10px 14px",marginBottom:4}}>
                <div style={{fontSize:12,color:"#ef4444",fontWeight:700,marginBottom:4}}><Ico n="alerta"/> Campos obrigatórios não preenchidos:</div>
                {missingFields().map(f=>(
                  <div key={f} style={{fontSize:11,color:"#fca5a5"}}>• {f}</div>
                ))}
              </div>
            )}
            {editingIdx===null&&(sitConclusao.aplica||temAmbulancia(project.id))&&<div style={{width:"100%"}}><PainelConclusao sit={sitConclusao} turno={turnoDoTeste} faltaArquivar={faltaParaArquivar(meta)} onArquivar={salvarEArquivar} arquivando={arquivando} arquivado={arquivoInfo.ok||plantaoDe(meta,turnoDoTeste)} erro={arquivoInfo.erro} dark={dark}/></div>}
            <button onClick={finalize} disabled={!canFinalize&&!(sitConclusao.aplica&&!sitConclusao.pode)} data-testid="btn-concluir"
              style={{...S.primaryBtn,flex:2,fontSize:14,opacity:canFinalize?1:0.45,cursor:canFinalize||sitConclusao.aplica?"pointer":"not-allowed"}}>
              {editingIdx!==null?<><Ico n="check"/>{" Salvar Alterações"}</>:sitConclusao.aplica?<><Ico n="check"/>{sitConclusao.liberado?" Concluir e enviar":sitConclusao.porGerencial?" Concluir e enviar (gerencial)":" Concluir e enviar — aguardando liberação"}</>:<><Ico n="check"/>{" Finalizar e Gerar Relatório"}</>}
            </button>
            <button onClick={()=>{if(editingIdx!==null){setEditingIdx(null);setScreen("dashboard");}else{setScreen(project?.id==="P260A"?"p260a_home":"home");}}} style={{...S.secBtn,flex:1,fontSize:14}}>Cancelar</button>
          </div>
        )}
        <div style={{fontSize:11,color:"#94a3b8",textAlign:"center",marginTop:4}}>{editingIdx!==null?<><Ico n="editar"/>{" Editando relatório existente"}</>:<><Ico n="disquete"/>{" Rascunho salvo automaticamente"}</>}</div>
      </div>
    </div>
  );

  // ── HOME — Jatinox subscreen
  // Líder (sessão de projeto) nunca vê a Home com todos os grupos: cai no grupo do próprio projeto.
  const _pidLiderHome = !hasGerencial() ? getScopedProjectId() : null;
  const homeGroupEf = homeGroup || (_pidLiderHome && _pidLiderHome!=="P260A" && screen==="home" ? GRUPO_DO_PROJETO[_pidLiderHome] : null);
  // Chips do Jatinox: cores por tema (texto escuro sobre fundo claro no tema claro; claro sobre escuro no escuro).
  const chipJat=(k)=>{ const c={acesso:dark?["#f59e0b","#1a1000"]:["#92400e","#fef3c7"],equipe:dark?["#38bdf8","#001a2e"]:["#075985","#e0f2fe"],cao:dark?["#4ade80","#021a0d"]:["#166534","#dcfce7"]}[k]; return {fontSize:11,color:c[0],background:c[1],padding:"2px 7px",borderRadius:5,fontWeight:700,border:`1px solid ${c[0]}55`}; };
  if(homeGroupEf==="jatinox") return(
    <div style={{...S.page, background:dark?"#04080f":"#f1f5f9"}}>
      <SyncBadge/><DemoBanner/>
      <div style={S.homeWrap}>
        <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:`1px solid ${T.hdrBorder}`}}>
          <button onClick={()=>{ if(_pidLiderHome){ clearSession(); setHomeGroup(null); setPortal("entrada"); } else setHomeGroup(null); }} style={S.backBtn} aria-label="Voltar">← Voltar</button>
          <div style={{flex:1}}>
            <div style={{fontSize:16,fontWeight:900,color:dark?"#f8fafc":"#0f172a"}}><Ico n="predio"/> Jatinox</div>
            <div style={{fontSize:11,color:T.sub}}>P260A · P260B · P260C</div>
          </div>
          {!_pidLiderHome&&<BotaoAreas/>}
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {Object.values(JATINOX_SUBS).filter(jp=>!_pidLiderHome||jp.id===_pidLiderHome).map(jp=>{
            const isSel=jatinoxSel===jp.id;
            return(
              <div key={jp.id} style={{background:T.card,border:`2px solid ${isSel?"#7c3aed99":T.cardBorderNeutral}`,borderRadius:14,overflow:"hidden",boxShadow:T.modShadow}}>
                <div style={{display:"flex",alignItems:"center",gap:12,padding:"16px",cursor:"pointer"}} onClick={()=>setJatinoxSel(isSel?null:jp.id)}>
                  <IconeModulo n="predio" cor="#7c3aed" arq="inquilinos" bg={T.modIconBg("#7c3aed")} txt={T.ttl("#7c3aed")}/>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:800,color:T.cardTxt}}>{jp.id}</div>
                    <div style={{fontSize:12,color:T.cardSub}}>{jp.name}</div>
                    <div style={{display:"flex",gap:5,marginTop:5,flexWrap:"wrap"}}>
                      {jp.hasAcesso&&<span style={chipJat("acesso")}><Ico n="caminhao"/> ACESSO</span>}
                      {jp.hasEquipe&&<span style={chipJat("equipe")}><Ico n="usuarios"/> EQUIPE</span>}
                      {jp.hasCaoGuarda&&<span style={chipJat("cao")}>🐕 CÃO GUARDA</span>}
                    </div>
                  </div>
                  <CtmkBadge info={ctmkData[jp.id]} onToggle={()=>requestCtmkToggle(jp.id,hasGerencial())} size="small"/>
                  <div style={{color:T.cardSub,fontSize:18,flexShrink:0}}>{isSel?"▲":"▼"}</div>
                </div>
                {isSel&&(
                  <div style={{padding:"12px 16px 16px",display:"flex",flexDirection:"column",gap:8,borderTop:`1px solid ${T.hdrBorder}`}}>
                    {jp.hasAcesso&&(
                      <button onClick={()=>comPin(jp.id,()=>setShowAcesso(true))}
                        style={{...S.primaryBtn,fontSize:13,background:"linear-gradient(135deg,#92400e,#78350f)"}}>
                        <Ico n="caminhao"/> Acesso Transportadoras
                      </button>
                    )}
                    {jp.hasEquipe&&(
                      <button onClick={()=>{setEquipeProject({id:jp.id,name:jp.name,hasCaoGuarda:jp.hasCaoGuarda});setShowEquipe(true);}}
                        style={{...S.primaryBtn,fontSize:13,background:"linear-gradient(135deg,#0369a1,#0c4a6e)"}}>
                        <Ico n="usuarios"/> Equipe — {jp.id}
                      </button>
                    )}
                    {jp.hasEquipe&&botaoMapaDiario({id:jp.id,name:jp.name})}
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                      {jp.id==="P260A"&&(
                        <button className="mk-navigation" onClick={()=>{setAcessoCCOProject({id:jp.id,name:jp.name});setShowAcessoCCO(true);}}
                          style={{gridColumn:"1/-1",background:T.mod("#22c55e"),border:"1.5px solid #22c55e44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="porta" cor="#22c55e" arq="cco" bg={T.modIconBg("#22c55e")} txt={T.ttl("#22c55e")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#22c55e")}}>CCO</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Central de Operações</div></div><span style={{color:T.modChev("#22c55e"),fontSize:18}}>›</span></button>
                      )}
                      {(jp.id==="P260A"||jp.id==="P260C")&&(
                        <button className="mk-navigation" onClick={()=>{abrirRS({id:jp.id,name:jp.name});}} style={{gridColumn:"1/-1",background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="prancheta" cor="#f59e0b" arq="registro" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Registro Situacional</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Ocorrências (RS){RS_TRANCADO?<>{" "}<Ico n="cadeado"/></>:""}</div></div>{!RS_TRANCADO&&rsCounts[jp.id]&&rsCounts[jp.id].total>0&&(<div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2,marginRight:4}}><span style={{fontSize:13,fontWeight:800,color:"#f59e0b"}}>{rsCounts[jp.id].total} RS</span>{rsCounts[jp.id].naoVistas>0&&<span style={{fontSize:9,fontWeight:800,color:"#fff",background:"#B21E27",borderRadius:4,padding:"1px 6px"}}>{rsCounts[jp.id].naoVistas} nova(s)</span>}</div>)}<span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>
                      )}
                      <button onClick={()=>{setEquipamentosProject({id:jp.id,name:jp.name});setShowEquipamentos(true);}}
                        style={{...S.secBtn,fontSize:12,color:dark?"#fbbf24":"#92400e",borderColor:dark?"#f59e0b66":"#d97706",gridColumn:"auto"}}><Ico n="escudo"/> Equipamentos</button>
                      <button onClick={()=>{setEmpresaInfoProject({id:jp.id,name:jp.name});setShowEmpresaInfo(true);}}
                        style={{...S.secBtn,fontSize:12,color:dark?"#c084fc":"#6b21a8",borderColor:dark?"#a855f766":"#9333ea",gridColumn:"auto"}}><Ico n="predio"/> Empresas</button>
                      {(jp.id==="P260B"||jp.id==="P260C")&&(
                        <button className="mk-navigation" onClick={()=>{setAcessoCCOProject({id:jp.id,name:jp.name});setAcessoCCOAbas(["supervisao","manutencao"]);setShowAcessoCCO(true);}}
                          style={{gridColumn:"1/-1",background:T.mod("#a855f7"),border:"1.5px solid #a855f744",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:"0 4px 14px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.04)"}}>
                          <IconeModulo n="olho" cor="#a855f7" arq="" bg={T.modIconBg("#a855f7")} txt={T.ttl("#a855f7")}/>
                          <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#a855f7")}}>Supervisão / Manutenção</div><div style={{fontSize:10,color:T.cardSub,marginTop:1}}>Registro de visitas técnicas</div></div>
                          <span style={{color:T.modChev("#a855f7"),fontSize:18}}>›</span>
                        </button>
                      )}
                      <button className="mk-navigation" onClick={()=>{setIluminacaoProject({id:jp.id,name:jp.name});setShowIluminacao(true);}} style={{gridColumn:"1/-1",background:T.mod("#eab308"),border:"1.5px solid #eab30844",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="lampada" cor="#facc15" arq="iluminacao" bg={T.modIconBg("#facc15")} txt={T.ttl("#facc15")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#facc15")}}>Teste de Iluminação</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Contagem por Quadrante</div><ContadorIluminacao projectId={jp.id}/></div><span style={{color:T.modChev("#facc15"),fontSize:18}}>›</span></button>
                      <button className="mk-navigation" onClick={()=>{setRondaProject({id:jp.id,name:jp.name});setShowRonda(true);}} style={{gridColumn:"1/-1",background:T.mod("#0d9488"),border:"1.5px solid #0d948844",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="pessoa" cor="#2dd4bf" arq="ronda-perimetral" bg={T.modIconBg("#2dd4bf")} txt={T.ttl("#2dd4bf")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#2dd4bf")}}>Ronda Perimetral Diária</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Registro por Turno</div></div><span style={{color:T.modChev("#2dd4bf"),fontSize:18}}>›</span></button>
                      <button className="mk-navigation" onClick={()=>{setEnergiaProject({id:jp.id,name:jp.name});setShowEnergia(true);}} style={{gridColumn:"1/-1",background:T.mod("#ef4444"),border:"1.5px solid #ef444444",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="raio" cor="#ef4444" arq="energia" bg={T.modIconBg("#ef4444")} txt={T.ttl("#ef4444")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#ef4444")}}>Ocorrências de Energia</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Controle e Estabilidade</div></div><span style={{color:T.modChev("#ef4444"),fontSize:18}}>›</span></button>
                      <div style={{gridColumn:"1/-1"}}><BotaoVisitaTecnica projectId={jp.id} T={T} onAbrir={()=>comPin(jp.id,()=>setVisitaProject({id:jp.id,name:jp.name}))}/></div>
                      <div style={{gridColumn:"1/-1"}}><BotaoFimDeSemana projectId={jp.id} T={T} onAbrir={()=>comPin(jp.id,()=>setFdsProject({id:jp.id,name:jp.name}))}/></div>

                      {jp.id==="P260A"&&(
                        <button onClick={()=>{setHomeGroup(null);setProject(PROJECTS["P260A"]);setScreen(checkAuth("P260A")?"p260a_home":"pin_gate");}}
                          style={{...S.secBtn,fontSize:12,color:dark?"#a78bfa":"#5b21b6",borderColor:dark?"#7c3aed77":"#7c3aed",gridColumn:"1/-1"}}><Ico n="prancheta"/> Checklist Semanal</button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {ctmkConfirm&&<CtmkConfirmModal confirm={ctmkConfirm} project={{id:ctmkConfirm.pid}} onCancel={()=>setCtmkConfirm(null)} onConfirm={(date)=>{toggleCtmk(ctmkConfirm.pid,date);setCtmkConfirm(null);}}/>}
    </div>
  );

  // ── HOME — Group subscreen (Golgi, Mega, Klog)
  if(homeGroupEf) {
    let groupProjects = {
      golgi: ["P601","P602","P604","P605","P606","P607"],
      mega:  ["P311A","P311B"],
      klog:  ["P505"],
      ...Object.fromEntries(Object.keys(SEGMENTOS).map(k=>[k,idsDoSegmento(k,divisao)])), // Residencial/Comercial existem no MokPat e no MokImp: só os da divisão aberta
    }[homeGroupEf] || [];
    const _escopoLider = !hasGerencial() ? getScopedProjectId() : null;
    if(_escopoLider && groupProjects.includes(_escopoLider)) groupProjects = [_escopoLider];
    const groupNames = {golgi:"Projetos Golgi",mega:"Projetos Mega",klog:"Projetos Klog",residencial:`${DIVNOME} · Projetos Residencial`,comercial:`${DIVNOME} · Projetos Comercial`};
    const groupColors = {golgi:"#1d4ed8",mega:"#0ea5e9",klog:"#16a34a",residencial:"#c9a48a",comercial:"#38bdf8"};
    const color = groupColors[homeGroupEf];
    return (
      <div style={{...S.page, background:dark?"#04080f":"#f1f5f9"}}>
        <SyncBadge/><DemoBanner/>
        <div className="mk-grupo" style={S.homeWrap}>
          <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:`1px solid ${T.listHdr}`}}>
            <button onClick={()=>{ if(_escopoLider){ clearSession(); setHomeGroup(null); setPortal("entrada"); } else setHomeGroup(null); }} style={S.backBtn} aria-label="Voltar">← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:16,fontWeight:900,color:dark?"#f8fafc":"#0f172a"}}>{_escopoLider?`${_escopoLider} — ${PROJECTS[_escopoLider]?.name||""}`:groupNames[homeGroupEf]}</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>{groupProjects.length>8?`${groupProjects.length} projetos · ${faixaIds(groupProjects)}`:groupProjects.join(" · ")}</div>
            </div>
            {(()=>{if(RS_TRANCADO&&!hasGerencial())return null;const tp=groupProjects.reduce((a,pid)=>a+((rsCounts[pid]&&rsCounts[pid].naoVistas)||0),0);return tp>0?(
              <div title="RS pendentes de visualização no grupo" style={{display:"flex",alignItems:"center",gap:6,background:"#B21E27",color:"#fff",borderRadius:8,padding:"5px 10px",fontWeight:800,fontSize:12,boxShadow:"0 2px 8px rgba(178,30,39,.4)"}}>
                <span style={{fontSize:14}}><Ico n="escudo"/></span>Total RS Pendentes: {tp}
              </div>
            ):null;})()}
            {!_escopoLider&&<BotaoAreas/>}
          </div>

          {draft&&groupProjects.includes(draft.projectId)&&(
            <div style={{background:dark?"#0f172a":"#fef3c7",border:"1px solid #f59e0b55",borderRadius:10,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
              <span style={{fontSize:16}}><Ico n="notas"/></span>
              <div style={{flex:1}}>
                <div style={{fontSize:12,fontWeight:700,color:"#f59e0b"}}>Rascunho em andamento</div>
                <div style={{fontSize:11,color:"#94a3b8"}}>{draft.projectId} — {rascunhoArquivado(draft)?`arquivado por ${draft.meta.plantoes[draft.meta.plantoes.length-1].lider} · ${quandoCurto(draft.meta.plantoes[draft.meta.plantoes.length-1].em)} · continue a partir dele`:"salvo automaticamente"}</div>
              </div>
              <button onClick={()=>{setProject(PROJECTS[draft.projectId]);setShowDraftPrompt(true);}} style={{...S.sm,color:"#f59e0b",border:"1px solid #f59e0b44",fontSize:11}}>Continuar</button>
              <button onClick={()=>{if(window.confirm("Excluir este rascunho? Essa ação não pode ser desfeita.")&&podeExcluirRascunho())clearDraft();}} aria-label="Excluir rascunho" style={{background:"transparent",border:"1px solid #47556955",borderRadius:8,width:28,height:28,display:"flex",alignItems:"center",justifyContent:"center",color:"#94a3b8",cursor:"pointer",fontSize:14,flexShrink:0,padding:0}}>×</button>
            </div>
          )}

          <div className="mk-grupo-lista" style={{display:"flex",flexDirection:"column",gap:8}}>
            {groupProjects.map(pid => {
              const p = PROJECTS[pid]; if(!p) return null;
              const hist = stored[p.id]?.history??[];
              const last = hist.slice(-1)[0];
              const h = last?computeHealth(p,last.state):null;
              const pcolor = h?h.pct>=90?"#22c55e":h.pct>=70?"#f59e0b":"#ef4444":"#334155";
              const score = getProjectScore(p,hist);
              const isActive = p.id===project.id;
              return(
                <div key={pid} style={{background:isActive?T.listBgActive:T.listBg,border:`2px solid ${isActive?color+"66":T.listBorder}`,boxShadow:dark?"none":"0 1px 3px rgba(15,23,42,.08)",borderRadius:16,padding:"16px 14px",cursor:"pointer"}}
                  onClick={()=>setProject(p)}>
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    {h?<MostradorSIS mini fino tamanho={52} valor={h.pct} atraso={.1}/>:
                      <div style={{width:50,height:50,borderRadius:"50%",border:"2px solid #1e293b",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"#94a3b8"}}>—</div>}
                    <div style={{flex:1}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <div style={{fontSize:14,fontWeight:800,color:T.cardTxt}}>{p.id}</div>
                        <div style={{fontSize:12,color:T.listName}}>— {p.name}</div>
                        {score&&<span style={{fontSize:11,fontWeight:900,color:score.color,background:score.color+"22",padding:"1px 5px",borderRadius:5}}>{score.grade}</span>}
                      </div>
                      {h?<div style={{fontSize:11,color:"#64748b",marginTop:2}}>
                        {h.inop>0&&<span style={{color:"#ef4444",fontWeight:700}}>{h.inop} inop · </span>}
                        Último: {fmtDate(last?.meta?.date)}
                      </div>:<div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>Sem registros ainda</div>}
                    </div>
                    <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
                      <CtmkBadge info={ctmkData[p.id]} onToggle={()=>requestCtmkToggle(p.id,hasGerencial())}/>
                      {rsCounts[p.id]&&rsCounts[p.id].naoVistas>0&&(
                        <div title="RS pendentes de visualização" style={{display:"flex",alignItems:"center",gap:5,background:"#B21E27",color:"#fff",borderRadius:6,padding:"2px 8px",fontWeight:800,fontSize:12,boxShadow:"0 2px 6px rgba(178,30,39,.4)"}}>
                          <span style={{fontSize:13}}><Ico n="escudo"/></span>{rsCounts[p.id].naoVistas} RS
                        </div>
                      )}
                      {isActive&&<span style={{fontSize:11,color:color,fontWeight:700,background:color+"22",padding:"2px 6px",borderRadius:5}}>SELECIONADO</span>}
                    </div>
                  </div>
                  {h&&<div style={{marginTop:8,height:3,background:T.track,borderRadius:2,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${h.pct}%`,background:pcolor,borderRadius:2}}/>
                  </div>}
                  {faltasDia[p.id]&&<div style={{marginTop:10,cursor:"default"}} onClick={e=>e.stopPropagation()}>
                    <SeloFalta info={faltasDia[p.id]} detalhe aberto={faltaAberta===p.id} onClick={()=>setFaltaAberta(v=>v===p.id?null:p.id)}/>
                    {faltaAberta===p.id&&<div style={{marginTop:8}}><VerMapasProjeto projetoId={p.id} data={faltasDia[p.id].plantoes[0].data} turno={faltasDia[p.id].plantoes[0].turno} dark={dark}/></div>}
                  </div>}
                </div>
              );
            })}
          </div>

          {project&&groupProjects.includes(project.id)&&(
            <div className="mk-grupo-proj" style={{display:"flex",flexDirection:"column",gap:8,marginTop:4}}>
              {/* Localização do projeto (06/11/2026): satélite + Como chegar, para consultor e líder */}
              <Localizacao pid={project.id} nome={`${project.id} — ${project.name}`} compacto />
              {checkAuth(project.id)?(
                <>
                  <CartaoPainel project={project} history={stored?.[project.id]?.history} ctmk={ctmkData?.[project.id]} dark={_themeDark} onAbrir={(r)=>{setPainelInicial(r||null);setScreen("painel_projeto");}}/>
                  <button onClick={()=>{if(testeEmAndamento()) return;const base=lastForProject?buildFromLast(project,lastForProject.state):buildBlank(project);const m={date:todayStr(),start:"",end:"",leader:"",cco:"",moked:"",mokedContact:false,mokedTime:"",obs:"",signature:""};setState(base);setMeta(m);initialFormRef.current={state:base,meta:m};setPhotos([]);formTimerRef.current=Date.now();setFormElapsed(0);setScreen("form");setActive(null);}}
                    style={{background:"linear-gradient(135deg,#3b82f6,#1e40af)",border:"none",borderRadius:20,padding:"16px 18px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:14,textAlign:"left",boxShadow:"0 6px 22px rgba(37,99,235,.4), inset 0 1px 0 rgba(255,255,255,.15)",
                      animation:isSunday()?"mkPulse 1.4s ease-in-out infinite":"none"}}>
                    <IconeModulo n="prancheta" cor="#60a5fa" arq="relatorio-semanal" bg="rgba(255,255,255,.16)" txt="#fff"/>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:16,fontWeight:900,color:"#fff",letterSpacing:.2}}>Novo Relatório Semanal</div>
                      <div style={{fontSize:11,color:"#bfdbfe",fontWeight:700}}>{project.id}</div>
                      <ContagemProximoDomingo light/>
                    </div>
                  </button>
                  <style>{`@keyframes mkPulse{0%,100%{box-shadow:0 6px 22px rgba(37,99,235,.4), 0 0 0 0 rgba(59,130,246,.6)}70%{box-shadow:0 6px 22px rgba(37,99,235,.4), 0 0 0 12px rgba(59,130,246,0)}}`}</style>
                  <button onClick={()=>setScreen("history")} style={{...S.secBtn,fontSize:13}}><Ico n="calendario"/> Histórico de Relatórios Semanais</button>
                  {botaoMapaDiario(project)}
                  <div className="mk-modulos" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    <button className="mk-navigation" onClick={()=>{setEquipeProject(project);setShowEquipe(true);}} style={{background:T.mod("#0ea5e9"),border:"1.5px solid #0ea5e944",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="usuarios" cor="#0ea5e9" arq="equipe" bg={T.modIconBg("#0ea5e9")} txt={T.ttl("#0ea5e9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0ea5e9")}}>Equipe</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Gestão de Recursos</div><ContadorEquipe projectId={project.id}/></div><span style={{color:T.modChev("#0ea5e9"),fontSize:18}}>›</span></button>
                    <button className="mk-navigation" onClick={()=>{setAcessoCCOProject(project);setShowAcessoCCO(true);}} style={{background:T.mod("#22c55e"),border:"1.5px solid #22c55e44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="porta" cor="#22c55e" arq="cco" bg={T.modIconBg("#22c55e")} txt={T.ttl("#22c55e")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#22c55e")}}>CCO</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Central de Operações</div></div><span style={{color:T.modChev("#22c55e"),fontSize:18}}>›</span></button><button className="mk-navigation" onClick={()=>{abrirRS(project);}} style={{gridColumn:"1/-1",background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="prancheta" cor="#f59e0b" arq="registro" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Registro Situacional</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Ocorrências (RS){RS_TRANCADO?<>{" "}<Ico n="cadeado"/></>:""}</div></div>{!RS_TRANCADO&&rsCounts[project.id]&&rsCounts[project.id].total>0&&(<div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2,marginRight:4}}><span style={{fontSize:13,fontWeight:800,color:"#f59e0b"}}>{rsCounts[project.id].total} RS</span>{rsCounts[project.id].naoVistas>0&&<span style={{fontSize:9,fontWeight:800,color:"#fff",background:"#B21E27",borderRadius:4,padding:"1px 6px"}}>{rsCounts[project.id].naoVistas} nova(s)</span>}</div>)}<span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>
                    <button className="mk-navigation" onClick={()=>{setEquipamentosProject(project);setShowEquipamentos(true);}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="escudo" cor="#f59e0b" arq="equipamentos" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Equipamentos</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Manutenção & Controle</div><ContadorEquipamentos projectId={project.id}/></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>
                    <button className="mk-navigation" onClick={()=>{setEmpresaInfoProject(project);setShowEmpresaInfo(true);}} style={{background:T.mod("#a855f7"),border:"1.5px solid #a855f744",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="predio" cor="#a855f7" arq="empresas" bg={T.modIconBg("#a855f7")} txt={T.ttl("#a855f7")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#a855f7")}}>Empresas</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Parcerias & Vínculos</div></div><span style={{color:T.modChev("#a855f7"),fontSize:18}}>›</span></button>{temDocumentos(project.id)&&<button className="mk-navigation" onClick={()=>{setDocumentosProject(project);setShowDocumentos(true);}} style={{background:T.mod("#0ea5e9"),border:"1.5px solid #0ea5e944",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="livro" cor="#0ea5e9" arq="documentos" bg={T.modIconBg("#0ea5e9")} txt={T.ttl("#0ea5e9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0ea5e9")}}>Documentos</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Regulamento{project.id==="P505"?" & MNP":""}</div></div><span style={{color:T.modChev("#0ea5e9"),fontSize:18}}>›</span></button>}

                    {(project.id==="P505"||project.id==="P311A")&&<button className="mk-navigation" onClick={()=>{setPerimetralProject(project);setShowPerimetral(true);}} style={{background:T.mod("#a855f7"),border:"1.5px solid #a855f744",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="cadeado" cor="#e879f9" arq="ronda-perimetral" bg={T.modIconBg("#e879f9")} txt={T.ttl("#e879f9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#e879f9")}}>Ronda Perimetral Diária</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Zonas Perimetrais</div></div><span style={{color:T.modChev("#e879f9"),fontSize:18}}>›</span></button>}{<button className="mk-navigation" onClick={()=>{setIluminacaoProject(project);setShowIluminacao(true);}} style={{background:T.mod("#eab308"),border:"1.5px solid #eab30844",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="lampada" cor="#facc15" arq="iluminacao" bg={T.modIconBg("#facc15")} txt={T.ttl("#facc15")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#facc15")}}>Teste de Iluminação</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Contagem por Quadrante</div><ContadorIluminacao projectId={project.id}/></div><span style={{color:T.modChev("#facc15"),fontSize:18}}>›</span></button>}{project.id!=="P505"&&project.id!=="P311A"&&<button className="mk-navigation" onClick={()=>{setRondaProject(project);setShowRonda(true);}} style={{background:T.mod("#0d9488"),border:"1.5px solid #0d948844",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="pessoa" cor="#2dd4bf" arq="ronda-perimetral" bg={T.modIconBg("#2dd4bf")} txt={T.ttl("#2dd4bf")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#2dd4bf")}}>Ronda Perimetral Diária</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Registro por Turno</div></div><span style={{color:T.modChev("#2dd4bf"),fontSize:18}}>›</span></button>}<button className="mk-navigation" onClick={()=>{setEnergiaProject(project);setShowEnergia(true);}} style={{background:T.mod("#ef4444"),border:"1.5px solid #ef444444",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="raio" cor="#ef4444" arq="energia" bg={T.modIconBg("#ef4444")} txt={T.ttl("#ef4444")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#ef4444")}}>Ocorrências de Energia</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Controle e Estabilidade</div></div><span style={{color:T.modChev("#ef4444"),fontSize:18}}>›</span></button>{temAmbulancia(project.id)&&<button className="mk-navigation" onClick={()=>{comPin(project.id,()=>{setAmbulanciaProject(project);setShowAmbulancia(true);});}} style={{gridColumn:"1/-1",background:"linear-gradient(165deg,#0ea5e915,#0ea5e908)",border:"1.5px solid #38bdf8",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:"0 6px 22px rgba(14,165,233,.35), 0 0 0 0 rgba(56,189,248,.6)",animation:"mkPulse 2.4s ease-in-out infinite"}}><IconeModulo n="cruz" cor="#38bdf8" arq="ambulancia" bg="#0ea5e91f" txt="#38bdf8"/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#38bdf8")}}>Acesso de Ambulância</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Registro e Monitoramento</div></div><span style={{color:"#38bdf866",fontSize:18}}>›</span></button>}{temAmbulancia(project.id)&&<BotaoVisitaTecnica projectId={project.id} T={T} onAbrir={()=>comPin(project.id,()=>setVisitaProject({id:project.id,name:project.name}))}/>}{temAmbulancia(project.id)&&<BotaoFimDeSemana projectId={project.id} T={T} onAbrir={()=>comPin(project.id,()=>setFdsProject({id:project.id,name:project.name}))}/>}{project.id==="P505"&&<button className="mk-navigation" onClick={()=>{setBolsaoInqProject(project);setShowBolsaoInq(true);}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><div style={{width:44,height:44,borderRadius:12,background:T.modIconBg("#f59e0b"),border:"1px solid #f59e0b33",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><span style={{fontSize:22,display:"flex",color:T.ttl("#f59e0b")}}><Ico n="estacionamento"/></span></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Checagem de Bolsão</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Veículos de Inquilinos</div></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>}
                    {BOLSAO_ELIGIBLE.includes(project.id)&&<button className="mk-navigation" onClick={()=>{setBolsaoProject(project);setShowBolsao(true);}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="obras" cor="#f59e0b" arq="bolsao" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Fiscalização de Bolsão</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Controle de Pátio</div></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>}
                    {project.id==="P601"&&<button className="mk-navigation" onClick={()=>comPin(project.id,()=>setShowRondaVSPP(true))} style={{background:T.mod("#0f6e56"),border:"1.5px solid #0f6e5644",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="carro" cor="#0f6e56" arq="ronda-vspp" bg={T.modIconBg("#0f6e56")} txt={T.ttl("#0f6e56")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0f6e56")}}>Ronda VSPP</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Patrulhamento Veicular</div></div><span style={{color:T.modChev("#0f6e56"),fontSize:18}}>›</span></button>}
                    <button className="mk-navigation" onClick={()=>comPin(project.id,()=>{setInquilinosProject(project);setShowInquilinos(true);})} style={{background:T.mod("#06b6d4"),border:"1.5px solid #06b6d444",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="obras" cor="#06b6d4" arq="inquilinos" bg={T.modIconBg("#06b6d4")} txt={T.ttl("#06b6d4")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#06b6d4")}}>Inquilinos / Galpões</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Ocupação & Locatários</div></div><span style={{color:T.modChev("#06b6d4"),fontSize:18}}>›</span></button>
                  </div>
                </>
              ):(
                <>
                  <button onClick={()=>setScreen("pin_gate")} style={{position:"relative",background:"linear-gradient(160deg,#1e3a6e 0%,#0b1730 55%,#1e3a6e 100%)",border:"2px solid #7dd3fc",borderRadius:14,padding:"14px 18px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:14,boxShadow:"0 0 0 1px rgba(125,211,252,.25), 0 0 22px rgba(56,189,248,.35), inset 0 1px 0 rgba(255,255,255,.15)"}}>
                    <svg width="40" height="40" viewBox="0 0 100 100" style={{flexShrink:0,filter:"drop-shadow(0 0 6px rgba(56,189,248,.7))"}}>
                      <path d="M50 8 L88 32 L82 78 Q50 96 18 78 L12 32 Z" fill="#0b1730" stroke="#7dd3fc" strokeWidth="2.5"/>
                      <path d="M25 40 Q50 20 75 40 L68 46 Q50 32 32 46 Z" fill="#38bdf8"/>
                      <circle cx="50" cy="52" r="16" fill="#082033" stroke="#38bdf8" strokeWidth="2"/>
                      <circle cx="50" cy="52" r="8" fill="#38bdf8"/>
                      <circle cx="50" cy="52" r="3.5" fill="#0b1730"/>
                    </svg>
                    <div style={{flex:1,minWidth:0,textAlign:"left"}}>
                      <div style={{fontSize:15,fontWeight:900,color:"#e0f2fe",letterSpacing:.5,textTransform:"uppercase",lineHeight:1.25,textShadow:"0 0 8px rgba(56,189,248,.6)"}}>Entrar no Comando<br/>— {project.id}</div>
                      <div style={{fontSize:9,fontWeight:700,color:"#7dd3fc",letterSpacing:1,marginTop:3,textTransform:"uppercase"}}>Vigilância Ativa / Protocolo Moked</div>
                    </div>
                  </button>
                  {/* O Mapa de Equipe diário tem que estar SEMPRE à vista do líder, mesmo sem sessão de PIN ativa
                      (a sessão expira em 8 h): tocar pede o PIN do projeto e abre direto o mapa. Sem este botão aqui,
                      o líder "não acha o mapa" e manda o texto digitado à mão — e o painel gerencial fica Pendente. */}
                  {botaoMapaDiario(project)}
                  <div className="mk-modulos" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    <button className="mk-navigation" onClick={()=>{setEquipeProject(project);setShowEquipe(true);}} style={{background:T.mod("#0ea5e9"),border:"1.5px solid #0ea5e944",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="usuarios" cor="#0ea5e9" arq="equipe" bg={T.modIconBg("#0ea5e9")} txt={T.ttl("#0ea5e9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0ea5e9")}}>Equipe</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Gestão de Recursos</div><ContadorEquipe projectId={project.id}/></div><span style={{color:T.modChev("#0ea5e9"),fontSize:18}}>›</span></button>
                    <button className="mk-navigation" onClick={()=>{setAcessoCCOProject(project);setShowAcessoCCO(true);}} style={{background:T.mod("#22c55e"),border:"1.5px solid #22c55e44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="porta" cor="#22c55e" arq="cco" bg={T.modIconBg("#22c55e")} txt={T.ttl("#22c55e")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#22c55e")}}>CCO</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Central de Operações</div></div><span style={{color:T.modChev("#22c55e"),fontSize:18}}>›</span></button><button className="mk-navigation" onClick={()=>{abrirRS(project);}} style={{gridColumn:"1/-1",background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="prancheta" cor="#f59e0b" arq="registro" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Registro Situacional</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Ocorrências (RS){RS_TRANCADO?<>{" "}<Ico n="cadeado"/></>:""}</div></div>{!RS_TRANCADO&&rsCounts[project.id]&&rsCounts[project.id].total>0&&(<div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2,marginRight:4}}><span style={{fontSize:13,fontWeight:800,color:"#f59e0b"}}>{rsCounts[project.id].total} RS</span>{rsCounts[project.id].naoVistas>0&&<span style={{fontSize:9,fontWeight:800,color:"#fff",background:"#B21E27",borderRadius:4,padding:"1px 6px"}}>{rsCounts[project.id].naoVistas} nova(s)</span>}</div>)}<span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>
                    <button className="mk-navigation" onClick={()=>{setEquipamentosProject(project);setShowEquipamentos(true);}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="escudo" cor="#f59e0b" arq="equipamentos" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Equipamentos</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Manutenção & Controle</div><ContadorEquipamentos projectId={project.id}/></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>
                    <button className="mk-navigation" onClick={()=>{setEmpresaInfoProject(project);setShowEmpresaInfo(true);}} style={{background:T.mod("#a855f7"),border:"1.5px solid #a855f744",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="predio" cor="#a855f7" arq="empresas" bg={T.modIconBg("#a855f7")} txt={T.ttl("#a855f7")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#a855f7")}}>Empresas</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Parcerias & Vínculos</div></div><span style={{color:T.modChev("#a855f7"),fontSize:18}}>›</span></button>{temDocumentos(project.id)&&<button className="mk-navigation" onClick={()=>{setDocumentosProject(project);setShowDocumentos(true);}} style={{background:T.mod("#0ea5e9"),border:"1.5px solid #0ea5e944",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="livro" cor="#0ea5e9" arq="documentos" bg={T.modIconBg("#0ea5e9")} txt={T.ttl("#0ea5e9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0ea5e9")}}>Documentos</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Regulamento{project.id==="P505"?" & MNP":""}</div></div><span style={{color:T.modChev("#0ea5e9"),fontSize:18}}>›</span></button>}

                    {(project.id==="P505"||project.id==="P311A")&&<button className="mk-navigation" onClick={()=>{setPerimetralProject(project);setShowPerimetral(true);}} style={{background:T.mod("#a855f7"),border:"1.5px solid #a855f744",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="cadeado" cor="#e879f9" arq="ronda-perimetral" bg={T.modIconBg("#e879f9")} txt={T.ttl("#e879f9")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#e879f9")}}>Ronda Perimetral Diária</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Zonas Perimetrais</div></div><span style={{color:T.modChev("#e879f9"),fontSize:18}}>›</span></button>}{<button className="mk-navigation" onClick={()=>{setIluminacaoProject(project);setShowIluminacao(true);}} style={{background:T.mod("#eab308"),border:"1.5px solid #eab30844",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="lampada" cor="#facc15" arq="iluminacao" bg={T.modIconBg("#facc15")} txt={T.ttl("#facc15")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#facc15")}}>Teste de Iluminação</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Contagem por Quadrante</div><ContadorIluminacao projectId={project.id}/></div><span style={{color:T.modChev("#facc15"),fontSize:18}}>›</span></button>}{project.id!=="P505"&&project.id!=="P311A"&&<button className="mk-navigation" onClick={()=>{setRondaProject(project);setShowRonda(true);}} style={{background:T.mod("#0d9488"),border:"1.5px solid #0d948844",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="pessoa" cor="#2dd4bf" arq="ronda-perimetral" bg={T.modIconBg("#2dd4bf")} txt={T.ttl("#2dd4bf")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#2dd4bf")}}>Ronda Perimetral Diária</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Registro por Turno</div></div><span style={{color:T.modChev("#2dd4bf"),fontSize:18}}>›</span></button>}<button className="mk-navigation" onClick={()=>{setEnergiaProject(project);setShowEnergia(true);}} style={{background:T.mod("#ef4444"),border:"1.5px solid #ef444444",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="raio" cor="#ef4444" arq="energia" bg={T.modIconBg("#ef4444")} txt={T.ttl("#ef4444")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#ef4444")}}>Ocorrências de Energia</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Controle e Estabilidade</div></div><span style={{color:T.modChev("#ef4444"),fontSize:18}}>›</span></button>{temAmbulancia(project.id)&&<button className="mk-navigation" onClick={()=>{comPin(project.id,()=>{setAmbulanciaProject(project);setShowAmbulancia(true);});}} style={{gridColumn:"1/-1",background:"linear-gradient(165deg,#0ea5e915,#0ea5e908)",border:"1.5px solid #38bdf8",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:"0 6px 22px rgba(14,165,233,.35), 0 0 0 0 rgba(56,189,248,.6)",animation:"mkPulse 2.4s ease-in-out infinite"}}><IconeModulo n="cruz" cor="#38bdf8" arq="ambulancia" bg="#0ea5e91f" txt="#38bdf8"/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#38bdf8")}}>Acesso de Ambulância</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Registro e Monitoramento</div></div><span style={{color:"#38bdf866",fontSize:18}}>›</span></button>}{temAmbulancia(project.id)&&<BotaoVisitaTecnica projectId={project.id} T={T} onAbrir={()=>comPin(project.id,()=>setVisitaProject({id:project.id,name:project.name}))}/>}{temAmbulancia(project.id)&&<BotaoFimDeSemana projectId={project.id} T={T} onAbrir={()=>comPin(project.id,()=>setFdsProject({id:project.id,name:project.name}))}/>}{project.id==="P505"&&<button className="mk-navigation" onClick={()=>{setBolsaoInqProject(project);setShowBolsaoInq(true);}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><div style={{width:44,height:44,borderRadius:12,background:T.modIconBg("#f59e0b"),border:"1px solid #f59e0b33",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><span style={{fontSize:22,display:"flex",color:T.ttl("#f59e0b")}}><Ico n="estacionamento"/></span></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Checagem de Bolsão</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Veículos de Inquilinos</div></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>}
                    {BOLSAO_ELIGIBLE.includes(project.id)&&<button className="mk-navigation" onClick={()=>{setBolsaoProject(project);setShowBolsao(true);}} style={{background:T.mod("#f59e0b"),border:"1.5px solid #f59e0b44",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="obras" cor="#f59e0b" arq="bolsao" bg={T.modIconBg("#f59e0b")} txt={T.ttl("#f59e0b")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#f59e0b")}}>Fiscalização de Bolsão</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Controle de Pátio</div></div><span style={{color:T.modChev("#f59e0b"),fontSize:18}}>›</span></button>}
                    {project.id==="P601"&&<button className="mk-navigation" onClick={()=>comPin(project.id,()=>setShowRondaVSPP(true))} style={{background:T.mod("#0f6e56"),border:"1.5px solid #0f6e5644",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="carro" cor="#0f6e56" arq="ronda-vspp" bg={T.modIconBg("#0f6e56")} txt={T.ttl("#0f6e56")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#0f6e56")}}>Ronda VSPP</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Patrulhamento Veicular</div></div><span style={{color:T.modChev("#0f6e56"),fontSize:18}}>›</span></button>}
                    <button className="mk-navigation" onClick={()=>comPin(project.id,()=>{setInquilinosProject(project);setShowInquilinos(true);})} style={{background:T.mod("#06b6d4"),border:"1.5px solid #06b6d444",borderRadius:16,padding:"16px 14px",cursor:"pointer",width:"100%",display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:T.modShadow}}><IconeModulo n="obras" cor="#06b6d4" arq="inquilinos" bg={T.modIconBg("#06b6d4")} txt={T.ttl("#06b6d4")}/><div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:800,color:T.ttl("#06b6d4")}}>Inquilinos / Galpões</div><div style={{fontSize:10,color:"#64748b",marginTop:1}}>Ocupação & Locatários</div></div><span style={{color:T.modChev("#06b6d4"),fontSize:18}}>›</span></button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      {ctmkConfirm&&<CtmkConfirmModal confirm={ctmkConfirm} project={{id:ctmkConfirm.pid}} onCancel={()=>setCtmkConfirm(null)} onConfirm={(date)=>{toggleCtmk(ctmkConfirm.pid,date);setCtmkConfirm(null);}}/>}
      </div>
    );
  }

  const totalInopHome=Object.entries(stored).reduce((a,[pid,p])=>{const h=p.history||[];const last=h[h.length-1];const pj=projetosAtivos()[pid];if(!last||!pj)return a;try{return a+computeHealth(pj,last.state).inop;}catch(e){return a;}},0);
  // ── HOME — Main cards
  return(
    <div style={{...S.page, background:"var(--mk-page)", minHeight:"100vh"}}>
      <style>{`
        @keyframes mkPulse{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,.5)}70%{box-shadow:0 0 0 8px rgba(239,68,68,0)}}
        @keyframes mkGlow{0%,100%{opacity:.5}50%{opacity:1}}
        @keyframes mkFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
        @keyframes mkRingSpin{0%{transform:rotate(-90deg)}100%{transform:rotate(270deg)}}
      `}</style>
      {!isOnline && (
        <div style={{position:"fixed",top:0,left:0,right:0,zIndex:9999,background:"#92400e",padding:"8px 16px",textAlign:"center",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <span style={{fontSize:14}}><Ico n="antena"/></span>
          <span style={{fontSize:12,color:"#fef3c7",fontWeight:700}}>Sem conexão — dados salvos localmente, aguardando reconexão...</span>
        </div>
      )}
      {isOnline && firestoreDown && (
        <div role="alert" style={{position:"fixed",top:0,left:0,right:0,zIndex:9999,background:"#7c2d12",padding:"8px 16px",textAlign:"center",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <span style={{fontSize:14}}><Ico n="xCirculo"/></span>
          <span style={{fontSize:12,color:"#fff",fontWeight:700}}>Servidor não está respondendo — o que for salvo agora pode ficar só neste aparelho. Avise o suporte técnico.</span>
        </div>
      )}
      <SyncBadge/><DemoBanner/>
      <div className="mk-home" style={S.homeWrap}>
        <div className="mk-home-cab" style={{display:"flex",alignItems:"center",gap:12,marginBottom:8,flexWrap:"wrap"}}>
          <MoklogLogo size={52}/>
          <h1 style={{position:"absolute",width:1,height:1,overflow:"hidden"}}>{DIVNOME} CheckTest</h1>
          <div style={{flex:1}}>
            <div style={{fontSize:22,fontWeight:900,color:T.title,letterSpacing:-0.5}}>{DIVNOME}</div>
            <div style={{fontSize:14,fontWeight:700,color:"#cc2222",letterSpacing:1}}>CheckTest</div>
            <div style={{fontSize:11,color:T.sub,marginTop:1}}>{MOKPAT?DIVISOES[divisao].sub:"Sistema de Teste Semanal de Segurança"}</div>
          </div>
          <button onClick={()=>{ setHomeGroup(null); setPortal("entrada"); }} aria-label="Trocar de área" style={{background:"transparent",border:`1px solid ${T.cardBorderNeutral}`,color:T.sub,borderRadius:10,padding:"6px 10px",fontSize:11,fontWeight:700,cursor:"pointer"}}>← Áreas</button>
        </div>
        <div className="mk-home-topo" style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:10}}>
          <TopoBtn arq="inop" fb="pontoVermelho" label="Inop" cor={[229,9,20]} aria="Ver pendências" onClick={()=>setScreen("pendencies")} anim={totalInopHome>0?"mkPulse 2.2s infinite":"none"}/>
          <TopoBtn arq="registro" fb="prancheta" label="Registros" cor={[229,9,20]} aria="Ver registros" onClick={()=>setShowRegistros(true)}>
            {(()=>{const t=Object.entries(stored).reduce((a,[pid,p])=>{const h=p.history||[];const last=h[h.length-1];const pj=projetosAtivos()[pid];if(!last||!pj)return a;try{return a+computeHealth(pj,last.state).inop;}catch(e){return a;}},0);return t>0?<span style={{position:"absolute",top:-4,right:-4,background:"#ef4444",color:"#fff",fontSize:9,fontWeight:900,borderRadius:8,padding:"1px 5px",minWidth:15,textAlign:"center",boxShadow:"0 2px 6px #ef444466"}}>{t>99?"99+":t}</span>:null;})()}
          </TopoBtn>
          <TopoBtn arq="painel" fb="grafico" label="Painel" cor={[229,9,20]} aria="Abrir painel gerencial" onClick={()=>setScreen("dashboard")}/>
          <button className="mk-navigation" onClick={()=>setDark(!dark)} style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,padding:"8px 4px 6px",borderRadius:14,cursor:"pointer",color:"#e2e8f0",fontSize:11,fontWeight:700,background:"radial-gradient(120% 130% at 50% 0%, rgba(165,180,252,.2), rgba(165,180,252,.03) 70%), #0a1322",border:"1px solid rgba(165,180,252,.38)",boxShadow:"0 4px 14px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.07)"}} aria-label="Alternar tema claro/escuro"><span style={{display:"flex",width:34,height:34,alignItems:"center",justifyContent:"center"}}>{React.cloneElement(iconeTema(),{width:34,height:34})}</span><span>Tema</span></button>
        </div>

        {draft&&draft.projectId===project.id&&(
          <div style={{background:T.draftBg,border:"1px solid #f59e0b55",borderRadius:12,padding:"11px 14px",display:"flex",alignItems:"center",gap:10,boxShadow:T.draftShadow}}>
            <span style={{fontSize:16}}><Ico n="notas"/></span>
            <div style={{flex:1}}>
              <div style={{fontSize:12,fontWeight:700,color:"#f59e0b"}}>Rascunho em andamento</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>{project.id} — {rascunhoArquivado(draft)?`arquivado por ${draft.meta.plantoes[draft.meta.plantoes.length-1].lider} · ${quandoCurto(draft.meta.plantoes[draft.meta.plantoes.length-1].em)} · continue a partir dele`:"salvo automaticamente"}</div>
            </div>
            <button onClick={()=>setShowDraftPrompt(true)} style={{background:"linear-gradient(135deg,#f5b60b,#b45309)",border:"none",borderRadius:9,padding:"8px 16px",fontSize:12,fontWeight:800,color:"#180e00",cursor:"pointer",boxShadow:"0 2px 10px rgba(245,158,11,.35)"}}>Continuar</button>
            <button onClick={()=>{if(window.confirm("Excluir este rascunho? Essa ação não pode ser desfeita.")&&podeExcluirRascunho())clearDraft();}} aria-label="Excluir rascunho" style={{background:"transparent",border:"1px solid #47556955",borderRadius:8,width:30,height:30,display:"flex",alignItems:"center",justifyContent:"center",color:"#94a3b8",cursor:"pointer",fontSize:15,flexShrink:0,padding:0}}>×</button>
          </div>
        )}

        <div style={{width:"100%"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <div style={{height:1,flex:1,background:`linear-gradient(90deg,transparent,${T.divLine})`}}/>
            <div style={{fontSize:11,color:T.divTxt,fontWeight:700,textTransform:"uppercase",letterSpacing:1.5}}>Seleção de Projeto</div>
            <div style={{height:1,flex:1,background:`linear-gradient(90deg,${T.divLine},transparent)`}}/>
          </div>
          <button onClick={()=>setShowDiagnostico(true)}
            style={{marginBottom:10,width:"100%",background:T.diagBg,border:`1.5px solid ${T.diagBorder}`,borderRadius:18,padding:"16px",cursor:"pointer",display:"flex",alignItems:"center",gap:14,textAlign:"left",boxShadow:T.diagShadow}}>
            <IconeModulo n="bussola" cor={dark?"#FF1E27":"#0ea5e9"} arq="diagnostico" bg={dark?"#E5091418":"#38bdf814"} txt={dark?"#FF1E27":"#38bdf8"}/>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:850,color:T.diagTxt}}>Diagnóstico Situacional</div><div style={{fontSize:11,color:T.diagSub,marginTop:3}}>Catálogo publicado · rascunho local</div></div>
            <span style={{color:T.diagArrow,fontSize:20}}>›</span>
          </button>
          <div className="mk-home-grupos" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {GRUPOS_HOME[divisao].length===0&&<div style={{gridColumn:"1 / -1",textAlign:"center",padding:"28px 12px",color:T.sub,fontSize:13,border:`1px dashed ${T.cardBorderNeutral}`,borderRadius:16}}>Nenhum projeto cadastrado em {DIVNOME} ainda.</div>}
            {GRUPOS_HOME[divisao].map(grp=>{
              const grpProjects = grp.ids.map(id=>PROJECTS[id]).filter(Boolean);
              const healths = grpProjects.map(p=>{const hist=stored[p.id]?.history??[];const last=hist.slice(-1)[0];return last?computeHealth(p,last.state):null;}).filter(Boolean);
              const hasProblems = healths.some(h=>h.pct<90);
              const avgPct = healths.length?Math.round(healths.reduce((a,h)=>a+h.pct,0)/healths.length):null;
              const totalInop = healths.reduce((a,h)=>a+h.inop,0);
              return(
                <button key={grp.key} className="mk-brilho" onPointerMove={inclinarCard} onPointerLeave={soltarCard} onClick={()=>{setHomeGroup(grp.key);setJatinoxSel(null);}}
                  style={{background:T.card,border:`1px solid ${T.cardBorderNeutral}`,borderRadius:20,padding:"20px 14px 18px",cursor:"pointer",textAlign:"center",display:"flex",flexDirection:"column",alignItems:"center",gap:8,position:"relative",boxShadow:T.cardShadow()}}>
                  <span aria-hidden={!hasProblems} style={{...badgeMoked("parcial"),fontSize:10,alignSelf:"flex-end",visibility:hasProblems?"visible":"hidden"}}>Atenção</span>
                  <IconeCliente arq={grp.key} ext={grp.ext} cor={grp.color} fallback={<svg width="52" height="44" viewBox="0 0 52 44" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M4 18L26 4L48 18V42H4V18Z" stroke={grp.color} strokeWidth="2.5" strokeLinejoin="round" fill={grp.color+"11"}/>
                    <rect x="18" y="26" width="16" height="16" rx="1" stroke={grp.color} strokeWidth="2" fill={grp.color+"22"}/>
                    <rect x="10" y="20" width="8" height="8" rx="1" stroke={grp.color} strokeWidth="1.5" fill="none"/>
                    <rect x="34" y="20" width="8" height="8" rx="1" stroke={grp.color} strokeWidth="1.5" fill="none"/>
                    <line x1="26" y1="26" x2="26" y2="42" stroke={grp.color} strokeWidth="1.5"/>
                  </svg>}/>
                  <div style={{fontSize:13,fontWeight:800,color:T.cardTxt,lineHeight:1.2}}>{grp.label}</div>
                  <div style={{fontSize:11,color:T.cardSub}}>{grp.sub}</div>
                  {avgPct!==null?(
                    <div style={{display:"flex",alignItems:"center",gap:8,marginTop:4}}>
                      <MostradorSIS mini tamanho={58} valor={avgPct} atraso={.15}/>
                      {totalInop>0&&<span style={{...badgeMoked("falha"),fontSize:11}}>{totalInop} inop</span>}
                    </div>
                  ):(
                    <div style={{display:"flex",alignItems:"center",gap:8,marginTop:4}}>
                      <MostradorSIS mini tamanho={58} valor={null}/>
                      <span style={{fontSize:12,color:"#9ca3af"}}>Sem dados</span>
                    </div>
                  )}
                  <SeloFalta info={somarFaltas(faltasDia,grp.ids)}/>
                </button>
              );
            })}
          </div>

          {/* 🚨 KeyAccess Falha — registro rápido de campo, sem PIN. Cor reage a falhas realmente abertas */}
          {!MOKPAT&&<button onClick={()=>setShowKeyAccess(true)}
            style={{marginTop:10,width:"100%",background:keyAccessOpenCount>0?(dark?"linear-gradient(160deg,#1e0505,#12060a)":"linear-gradient(160deg,#fef2f2,#fee2e2)"):T.card,border:`1px solid ${keyAccessOpenCount>0?"#ef444466":T.cardBorderNeutral}`,borderRadius:16,padding:"14px 16px",cursor:"pointer",display:"flex",alignItems:"center",gap:14,textAlign:"left",boxShadow:keyAccessOpenCount>0?(dark?"0 8px 22px rgba(0,0,0,.5), 0 0 22px #ef444426":"0 4px 14px rgba(239,68,68,.18)"):T.saudeShadow}}>
            <div style={{flexShrink:0,width:44,height:44,borderRadius:12,background:dark?"#0f172a":"#fff",border:`1px solid ${keyAccessOpenCount>0?"#ef444444":"#22c55e44"}`,display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <path d="M5 4v14" stroke={keyAccessOpenCount>0?"#ef4444":"#22c55e"} strokeWidth="2.6" strokeLinecap="round"/>
                <path d="M9 11l3 3 6-7" stroke={keyAccessOpenCount>0?"#ef4444":"#22c55e"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              {keyAccessOpenCount>0&&<div style={{position:"absolute",bottom:-4,right:-4,width:16,height:16,borderRadius:"50%",background:"#ef4444",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,color:"#fff",border:`2px solid ${dark?"#04080f":"#fef2f2"}`}}>{keyAccessOpenCount>9?"9+":keyAccessOpenCount}</div>}
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:14,fontWeight:800,color:keyAccessOpenCount>0?"#ef4444":(dark?"#f1f5f9":"#1e293b")}}>KeyAccess Falha</div>
              <div style={{fontSize:11,color:"#94a3b8"}}>{keyAccessOpenCount>0?`${keyAccessOpenCount} falha${keyAccessOpenCount!==1?"s":""} aberta${keyAccessOpenCount!==1?"s":""} agora`:"Registrar falha de acesso/saída em campo"}</div>
            </div>
            <span style={{color:keyAccessOpenCount>0?"#ef4444":"#94a3b8",fontSize:18,flexShrink:0}}>›</span>
          </button>}

          {/* Painel de Avisos: as regras de hoje são do MokLog (mapa, CTMK, parques). No MokPat entra quando os projetos tiverem dados. */}
          {!MOKPAT&&<PainelAvisos dark={dark} gerencial={hasGerencial()} projetos={Object.keys(projetosAtivos())} ctmkData={ctmkData}
            pendencias={avisosPendencias} ultimoRelatorio={avisosUltimoRelatorio} testes={avisosTestes}
            nomeProj={(pid)=>PROJECTS[pid]?.name?`${pid} · ${PROJECTS[pid].name}`:pid}
            onAbrir={(a)=>{ const pid=a.projetoId||""; if(pid==="TODOS") return; setJatinoxSel(null); setHomeGroup(PROJECTS[pid]?.seg?PROJECTS[pid].seg:pid.startsWith("P260")?"jatinox":pid.startsWith("P311")?"mega":pid==="P505"?"klog":"golgi"); }}/>}
        </div>

        <div style={{fontSize:10,color:"#64748b",opacity:.7,textAlign:"center",lineHeight:1.8}}>{DIVNOME} CheckTest © Moked Consulting Security</div>
      </div>
      {/* Assistente IA Gerencial — botão flutuante só no perfil gerencial */}
      {hasGerencial() && <BotaoIA onClick={()=>setShowIA(true)}/>}
      {hasGerencial() && <AssistenteIA open={showIA} onClose={()=>setShowIA(false)}/>}
    </div>
  );
}

// ─── TEMA CLARO/ESCURO ────────────────────────────────────────────────────────
const themeTokens = temaMoked;

// ─── STYLES ───────────────────────────────────────────────────────────────────
const S={
  page:{minHeight:"100vh",background:"radial-gradient(ellipse at 50% -5%, #0a1628 0%, #04080f 55%)",display:"flex",justifyContent:"center",padding:"0 0 60px",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif"},
  homeWrap:{width:"100%",maxWidth:440,padding:"40px 16px 40px",display:"flex",flexDirection:"column",gap:14},
  formWrap:{width:"100%",maxWidth:720,padding:"16px 12px 40px",display:"flex",flexDirection:"column",gap:8},
  primaryBtn:{background:ESTADOS_MOKED.falha,color:"#fff",border:"none",borderRadius:12,padding:"14px 16px",fontSize:14,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6,boxShadow:"none"},
  secBtn:{background:"linear-gradient(165deg,#0c1526,#060c18)",color:"#94a3b8",border:"1px solid #1e293b",borderRadius:12,padding:"14px 16px",fontSize:14,fontWeight:600,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:5,boxShadow:"0 4px 14px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.04)"},
  backBtn:{minHeight:44, minWidth:44, background:"transparent",border:"1px solid #1e293b",color:"#94a3b8",borderRadius:8,padding:"7px 12px",fontSize:12,cursor:"pointer",flexShrink:0,whiteSpace:"nowrap",fontWeight:600},
  projCard:{display:"flex",alignItems:"center",justifyContent:"space-between",background:"linear-gradient(165deg,#0c1526,#060c18)",border:"1px solid #1e293b",borderRadius:14,padding:"12px 14px",cursor:"pointer",width:"100%",textAlign:"left",boxShadow:"0 4px 14px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.04)"},
  metaCard:{background:"linear-gradient(165deg,#0c1526,#060c18)",borderRadius:14,padding:"14px 16px",border:"1px solid #1e293b",boxShadow:"0 4px 14px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.04)"},
  lbl:{display:"block",fontSize:11,color:"#94a3b8",fontWeight:700,marginBottom:4,textTransform:"uppercase",letterSpacing:.5},
  inp:{width:"100%",background:"#020510",border:"1px solid #1e293b",borderRadius:8,color:"#e2e8f0",padding:"10px 12px",fontSize:13,boxSizing:"border-box",outline:"none"},
  accordion:{width:"100%",background:"transparent",border:"none",display:"flex",alignItems:"center",gap:8,padding:"12px 4px",cursor:"pointer"},
  catCard:{background:"linear-gradient(165deg,#0c1526,#060c18)",borderRadius:12,padding:"12px 14px",margin:"0 0 6px",border:"1px solid #1e293b",boxShadow:"0 2px 10px rgba(0,0,0,.25)"},
  catHeader:{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:5},
  catLabel:{fontSize:13,fontWeight:700,color:"#94a3b8"},
  itemRow:{display:"flex",alignItems:"center",gap:6},
  iLabel:{fontSize:12,color:"#94a3b8",minWidth:80,flexShrink:0},
  tog:{background:"#020510",border:"1px solid #1e293b",color:"#94a3b8",borderRadius:8,padding:"7px 12px",fontSize:12,cursor:"pointer",fontWeight:600},
  togOk:estadoMoked("ok"),
  togPartial:estadoMoked("parcial"),
  togBad:estadoMoked("falha"),
  sm:{background:"#020510",border:"1px solid #1e293b",color:"#94a3b8",borderRadius:6,padding:"5px 10px",fontSize:11,cursor:"pointer",fontWeight:600},
  smOk:estadoMoked("ok"),
  smPartial:estadoMoked("parcial"),
  smBad:estadoMoked("falha"),
  iconBtn:{background:"#020510",border:"1px solid #0f172a",color:"#64748b",borderRadius:5,width:24,height:24,fontSize:13,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",padding:0,flexShrink:0},
  addBtn:{background:"transparent",border:"1px dashed #0f172a",color:"#94a3b8",borderRadius:7,padding:"6px 12px",fontSize:11,cursor:"pointer",marginTop:4},
  subRow:{display:"flex",flexDirection:"column",gap:6,marginTop:8,paddingTop:8,borderTop:"1px solid #0f172a"},
};

// Variantes do modo claro para o objeto S (mesclam sobre o escuro; o escuro não muda)
const LIGHT_SOFT="0 1px 3px rgba(15,23,42,.08), 0 4px 12px rgba(15,23,42,.05)";
const S_LIGHT={
  secBtn:{background:"linear-gradient(165deg,#ffffff,#f1f5f9)",color:"#334155",border:"1px solid #cbd5e1",boxShadow:LIGHT_SOFT},
  backBtn:{background:"#ffffff",border:"1px solid #cbd5e1",color:"#334155"},
  projCard:{background:"linear-gradient(165deg,#ffffff,#f1f5f9)",border:"1px solid #e2e8f0",boxShadow:LIGHT_SOFT},
  metaCard:{background:"linear-gradient(165deg,#ffffff,#f8fafc)",border:"1px solid #e2e8f0",boxShadow:LIGHT_SOFT},
  catCard:{background:"linear-gradient(165deg,#ffffff,#f8fafc)",border:"1px solid #e2e8f0",boxShadow:LIGHT_SOFT},
  lbl:{color:"#475569"},
  inp:{background:"#ffffff",border:"1px solid #cbd5e1",color:"#0f172a"},
  catLabel:{color:"#334155"},
  iLabel:{color:"#475569"},
  tog:{background:"#ffffff",border:"1px solid #cbd5e1",color:"#475569"},
  togOk:estadoMoked("ok"),
  togPartial:estadoMoked("parcial"),
  togBad:estadoMoked("falha"),
  sm:{background:"#ffffff",border:"1px solid #cbd5e1",color:"#475569"},
  smOk:estadoMoked("ok"),
  smPartial:estadoMoked("parcial"),
  smBad:estadoMoked("falha"),
  iconBtn:{background:"#ffffff",border:"1px solid #cbd5e1",color:"#475569"},
  addBtn:{border:"1px dashed #94a3b8",color:"#475569"},
  subRow:{borderTop:"1px solid #e2e8f0"},
};
const S_DARK={};
Object.keys(S_LIGHT).forEach(k=>{S_DARK[k]={...S[k]};});
let _themeDark=true;
function applyTheme(dark){
  if(dark===_themeDark) return;
  _themeDark=dark;
  Object.keys(S_LIGHT).forEach(k=>{
    S[k]=dark?{...S_DARK[k]}:{...S_DARK[k],...S_LIGHT[k]};
  });
}

