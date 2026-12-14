import CampoData from "./CampoData";
import { LOGO_FAIXA_HTML } from "./logoOficial";
import { Ico, EmIco, IcoTxt } from "./Icones";
import { iconeTema } from "./temaClaro";
import { checkPin } from "./session";
import { avisarFalhaServidor } from "./avisoSalvar";
import { useState, useEffect } from "react";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { setDoc } from "./fireGuard";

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

import { getAccess, grantSession, clearSession } from "./session";
import { htmlComTituloPadrao } from "./nomeArquivo";




// ── Projetos COM aba CCO. Nestes, as visitas de SEGURANÇA são registradas
// na aba CCO → Supervisão (fonte única). Aqui o histórico fica somente-leitura
// e o lançamento é redirecionado ao CCO. P260B/P260C NÃO têm CCO: para eles,
// o histórico de visitas continua funcionando normalmente nesta tela.
const PROJETOS_COM_CCO = ["P601","P602","P604","P605","P606","P607","P311A","P311B","P505","P260A"];
function temCCO(pid){ return PROJETOS_COM_CCO.includes(pid); }

function todayStr() { return new Date().toLocaleDateString("sv-SE"); } // AUD-005: data de negócio no fuso local (America/Sao_Paulo), não UTC
function fmtDate(d) {
  if(!d) return "--";
  try { return new Date(d+"T12:00:00").toLocaleDateString("pt-BR"); } catch { return d; }
}
function daysSince(d) {
  if(!d) return null;
  try { return Math.floor((Date.now()-new Date(d+"T12:00:00").getTime())/86400000); } catch { return null; }
}
const VISITA_ALERTA_DIAS = 15;

// ── Leitura somente-leitura dos registros de Manutenção da CCO (fonte
// única). Empresas não duplica nada: só filtra estes registros pelo nome.
async function loadManutencaoCCO(projectId){
  try {
    const snap = await getDoc(doc(db,"cco_manutencao",projectId));
    if(snap.exists()) return snap.data().registros||[];
  } catch(e){}
  try {
    const local = localStorage.getItem(`cco_manutencao_${projectId}`);
    if(local) return JSON.parse(local)||[];
  } catch(e){}
  return [];
}
function normNome(s){ return String(s||"").trim().toLowerCase(); }

// ── Leitura somente-leitura das visitas de Supervisão da CCO
async function loadSupervisaoCCO(projectId){
  try {
    const snap = await getDoc(doc(db,"cco_supervisao",projectId));
    if(snap.exists()) return snap.data().registros||[];
  } catch(e){}
  try {
    const local = localStorage.getItem(`cco_supervisao_${projectId}`);
    if(local) return JSON.parse(local)||[];
  } catch(e){}
  return [];
}

async function loadInfo(projectId) {
  try {
    const snap = await getDoc(doc(db,"empresa_info",projectId));
    if(snap.exists()) {
      const data = snap.data();
      try { localStorage.setItem(`empresa_info_${projectId}`, JSON.stringify(data)); } catch(e){}
      return data;
    }
  } catch(e){}
  try {
    const local = localStorage.getItem(`empresa_info_${projectId}`);
    if(local) return JSON.parse(local);
  } catch(e){}
  return {
    seguranca: { nome:"", gerente:"", supervisor:"", visitas:[] },
    manutencao: { nome:"", visitas:[] },
    adm: [{ nome:"", cargo:"" }, { nome:"", cargo:"" }, { nome:"", cargo:"" }]
  };
}

async function saveInfo(projectId, data) {
  try { await setDoc(doc(db,"empresa_info",projectId), data); } catch(e){ avisarFalhaServidor("Empresas", e); }
  try { localStorage.setItem(`empresa_info_${projectId}`, JSON.stringify(data)); } catch(e){}
}

function getStyles(dark) {
  return {
    page:    { minHeight:"100vh", background:dark?"#04080f":"#f1f5f9", display:"flex", justifyContent:"center", padding:"0 0 80px", fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif" },
    wrap:    { width:"100%", maxWidth:480, display:"flex", flexDirection:"column" },
    card:    { background:dark?"#060c18":"#ffffff", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, borderRadius:12, padding:"14px 16px" },
    btn:     { background:"linear-gradient(135deg,#1d4ed8,#1e40af)", color:"#fff", border:"none", borderRadius:10, padding:"13px 16px", fontSize:14, fontWeight:700, cursor:"pointer", width:"100%", display:"flex", alignItems:"center", justifyContent:"center", gap:8 },
    btnSec:  { background:dark?"#060c18":"#f8fafc", color:dark?"#64748b":"#475569", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, borderRadius:10, padding:"13px 16px", fontSize:14, fontWeight:600, cursor:"pointer", width:"100%", display:"flex", alignItems:"center", justifyContent:"center" },
    btnSm:   { background:dark?"#020510":"#f8fafc", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, color:dark?"#64748b":"#475569", borderRadius:6, padding:"5px 10px", fontSize:11, cursor:"pointer", fontWeight:600 },
    backBtn: { minHeight:44, minWidth:44, background:"transparent", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`, color:dark?"#94a3b8":"#64748b", borderRadius:7, padding:"7px 12px", fontSize:12, cursor:"pointer", flexShrink:0, fontWeight:600 },
    inp:     { width:"100%", background:dark?"#020510":"#ffffff", border:`1px solid ${dark?"#0f172a":"#cbd5e1"}`, borderRadius:7, color:dark?"#e2e8f0":"#1e293b", padding:"10px 12px", fontSize:13, boxSizing:"border-box", outline:"none" },
    lbl:     { display:"block", fontSize:10, color:dark?"#475569":"#64748b", fontWeight:700, marginBottom:4, textTransform:"uppercase", letterSpacing:.5 },
    hdrBg:   { background:dark?"#04080f":"#f8fafc", borderBottom:`1px solid ${dark?"#0a0f1e":"#e2e8f0"}` },
    txt:     { color:dark?"#f1f5f9":"#0f172a" },
    txt2:    { color:dark?"#94a3b8":"#64748b" },
    addBtn:  { background:"transparent", border:`1px dashed ${dark?"#1e293b":"#cbd5e1"}`, color:dark?"#475569":"#64748b", borderRadius:8, padding:"8px 14px", fontSize:12, cursor:"pointer", width:"100%", marginTop:6 },
  };
}


// ── Gerar PDF de informações da empresa
function gerarPDFEmpresa(project, info, dark) {
  const seg = info?.seguranca || {};
  const manut = info?.manutencao || {};
  const adm = info?.adm || [];
  const hoje = new Date().toLocaleDateString("pt-BR");
  const fmtD = (d) => { if(!d) return "--"; try { return new Date(d+"T12:00:00").toLocaleDateString("pt-BR"); } catch { return d; } };

  const visitasSeg = (seg.visitas||[]).slice(0,10).map(v=>`
    <tr>
      <td>${fmtD(v.data)}</td>
      <td>${v.turno||"--"}</td>
      <td>${v.resumo||"--"}</td>
    </tr>`).join("");

  const visitasManut = (manut.visitas||[]).slice(0,10).map(v=>`
    <tr>
      <td>${fmtD(v.data)}</td>
      <td>${v.tecnico||"--"}</td>
      <td>${v.resumo||"--"}</td>
    </tr>`).join("");

  const admRows = adm.filter(m=>m.nome).map(m=>`
    <div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:#f8fafc;border-radius:8px;margin-bottom:6px;">
      <div>👔</div>
      <div><div style="font-weight:700;color:#0f172a">${m.nome}</div><div style="font-size:12px;color:#64748b">${m.cargo||"—"}</div></div>
    </div>`).join("");

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><title>Informações — ${project.id}</title>
<style>
  body{font-family:'Segoe UI',Arial,sans-serif;background:#f8fafc;padding:20px;color:#1e293b;margin:0}
  .header{background:linear-gradient(135deg,#1a1040,#0f0820);color:#fff;padding:20px 24px;border-radius:12px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between}
  .card{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin-bottom:14px}
  .card h2{margin:0 0 12px;font-size:13px;color:#475569;text-transform:uppercase;letter-spacing:.5px;border-bottom:1px solid #f1f5f9;padding-bottom:8px}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th{background:#1e293b;color:#fff;padding:8px 10px;text-align:left;font-size:11px}
  td{padding:7px 10px;border-bottom:1px solid #f1f5f9}
  tr:nth-child(even) td{background:#f8fafc}
  .alert{background:#fee2e2;border:1px solid #fca5a5;border-radius:8px;padding:8px 12px;color:#dc2626;font-size:12px;margin-bottom:10px}
  .ok{background:#dcfce7;border:1px solid #86efac;border-radius:8px;padding:8px 12px;color:#15803d;font-size:12px;margin-bottom:10px}
  .footer{text-align:center;font-size:10px;color:#94a3b8;margin-top:16px}
  @media print{body{padding:8px}@page{margin:12mm}}
</style>
</head>
<body>
<div class="no-print" style="text-align:center;margin-bottom:16px">
  <button onclick="window.print()" style="background:#1d4ed8;color:#fff;border:none;border-radius:8px;padding:10px 28px;font-size:14px;font-weight:700;cursor:pointer">🖨️ Imprimir / Salvar PDF</button>
</div>
${LOGO_FAIXA_HTML}
<div class="header">
  <div>
    <div style="font-size:11px;opacity:.7;text-transform:uppercase;letter-spacing:.5px">Moked Consulting Security</div>
    <div style="font-size:20px;font-weight:900">Informações do Projeto</div>
    <div style="font-size:13px;opacity:.8">${project.id} — ${project.name||""}</div>
  </div>
  <div style="font-size:11px;opacity:.7">Emitido em ${hoje}</div>
</div>

<div class="card">
  <h2>🏢 Empresa de Segurança</h2>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
    <div><div style="font-size:10px;color:#94a3b8;font-weight:700">EMPRESA</div><div style="font-weight:700">${seg.nome||"—"}</div></div>
    <div><div style="font-size:10px;color:#94a3b8;font-weight:700">GERENTE</div><div style="font-weight:700">${seg.gerente||"—"}</div></div>
    <div><div style="font-size:10px;color:#94a3b8;font-weight:700">SUPERVISOR</div><div style="font-weight:700">${seg.supervisor||"—"}</div></div>
  </div>
  ${(()=>{
    const visitas=seg.visitas||[];
    const ultima=visitas[0];
    const dias=ultima?Math.floor((Date.now()-new Date(ultima.data+"T12:00:00").getTime())/86400000):null;
    if(!ultima) return '<div class="alert">⚠️ Nenhuma visita registrada</div>';
    if(dias>=15) return `<div class="alert">🔴 Visita em atraso — ${dias} dias sem visita do supervisor</div>`;
    return `<div class="ok">✅ Última visita há ${dias} dia(s) — dentro do prazo</div>`;
  })()}
  ${visitasSeg ? `<table><thead><tr><th>Data</th><th>Turno</th><th>Resumo</th></tr></thead><tbody>${visitasSeg}</tbody></table>` : "<div style='font-size:12px;color:#94a3b8'>Nenhuma visita registrada</div>"}
</div>

<div class="card">
  <h2>🔧 Empresa de Manutenção</h2>
  <div style="margin-bottom:10px"><div style="font-size:10px;color:#94a3b8;font-weight:700">EMPRESA</div><div style="font-weight:700">${manut.nome||"—"}</div></div>
  ${visitasManut ? `<table><thead><tr><th>Data</th><th>Técnico</th><th>Resumo</th></tr></thead><tbody>${visitasManut}</tbody></table>` : "<div style='font-size:12px;color:#94a3b8'>Nenhuma visita registrada</div>"}
</div>

<div class="card">
  <h2>👔 ADM</h2>
  ${admRows || "<div style='font-size:12px;color:#94a3b8'>Nenhum membro cadastrado</div>"}
</div>

<div class="footer">Moked CheckTest © Moked Consulting Security · ${project.id} · ${hoje}</div>
</body></html>`;

  const blob = new Blob([htmlComTituloPadrao(html)],{type:"text/html"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=`info_${project.id}_${new Date().toLocaleDateString("sv-SE")}.html`;
  a.click(); URL.revokeObjectURL(url);
}

// ── PIN Gate
function PinGate({ project, onSuccess, onBack, dark }) {
  const S = getStyles(dark);
  const [mode, setMode] = useState(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);

  const tryPin = async () => { const level=await checkPin(pin,{projectId:project?.id}); if(level) { onSuccess(level === 'demo' ? 'admin' : level); } else setErr(true); };

  return (
    <div style={{...S.page, alignItems:"center", justifyContent:"center"}}>
      <div style={{...S.card, maxWidth:320, width:"100%", margin:16, textAlign:"center"}}>
        <div style={{fontSize:32, marginBottom:8}}><Ico n="predio"/></div>
        <div style={{fontSize:16, fontWeight:800, ...S.txt, marginBottom:4}}>Informações do Projeto</div>
        <div style={{fontSize:12, ...S.txt2, marginBottom:20}}>{project.id} · {project.name}</div>
        {!mode ? (
          <div style={{display:"flex", flexDirection:"column", gap:8}}>
            <button onClick={()=>setMode("lider")} style={{...S.btn, background:"linear-gradient(135deg,#0369a1,#0c4a6e)", fontSize:13}}>
              <Ico n="capacete"/> Acesso Líder
            </button>
            <button onClick={()=>setMode("admin")} style={{...S.btnSec, fontSize:13, color:"#f59e0b", borderColor:"#f59e0b33"}}>
              <Ico n="chave"/> Acesso Gerencial
            </button>
            <button onClick={onBack} style={{...S.btnSec, fontSize:13, marginTop:4}}>← Voltar</button>
          </div>
        ) : (
          <>
            <div style={{fontSize:12, ...S.txt2, marginBottom:12}}>{mode==="lider"?"PIN do projeto":"PIN gerencial"}</div>
            <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={pin}
              onChange={e=>{setPin(e.target.value);setErr(false);}}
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

// ── Seção Empresa de Segurança
// PROPS: + ccoMode (bool) — quando true, o histórico de visitas é somente-leitura
//          e o lançamento é redirecionado à aba CCO → Supervisão (fonte única).
function SecSeguranca({ data, onSave, adminAuth, dark, ccoMode, supervCCO }) {
  const S = getStyles(dark);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({...data});
  const [showAddVisita, setShowAddVisita] = useState(false);
  const [novaVisita, setNovaVisita] = useState({ data:todayStr(), turno:"", resumo:"" });
  const [filtroTurno, setFiltroTurno] = useState("todos");

  // Fonte única: em projetos com CCO, as visitas vêm ao vivo do registro de
  // Supervisão da CCO (mesmo dado, sem cópia) — o tempo desde a última
  // reinicia sozinho a cada novo registro lançado lá.
  const visitasEfetivas = ccoMode
    ? [...(supervCCO||[])]
        .map(r=>({ id:r.id, data:r.data, turno:r.turno==="diurno"?"Diurno":r.turno==="noturno"?"Noturno":(r.turno||""), resumo:r.resumo||r.obs||"—", supervisor:r.supervisor||"" }))
        .sort((a,b)=>(b.data||"").localeCompare(a.data||""))
    : (data.visitas||[]);

  const saveEdit = () => {
    onSave(form);
    setEditing(false);
  };

  const addVisita = () => {
    if(!novaVisita.turno) { alert("Selecione o turno (Diurno ou Noturno)"); return; }
    if(!novaVisita.resumo.trim()) { alert("Informe o resumo da visita"); return; }
    const updated = { ...form, visitas: [{ id:crypto.randomUUID(), ...novaVisita }, ...(form.visitas||[])] };
    setForm(updated);
    onSave(updated);
    setNovaVisita({ data:todayStr(), turno:"", resumo:"" });
    setShowAddVisita(false);
  };

  const removeVisita = (id) => {
    const updated = { ...form, visitas: (form.visitas||[]).filter(v=>v.id!==id) };
    setForm(updated);
    onSave(updated);
  };

  const [aberto, setAberto] = useState(false);
  return (
    <div style={{background:dark?"#060c18":"#fff",border:"1px solid "+(dark?"#0f172a":"#e2e8f0"),borderRadius:14,overflow:"hidden"}}>
      <div onClick={()=>setAberto(a=>!a)} style={{display:"flex", alignItems:"center", gap:10, padding:"14px", cursor:"pointer", userSelect:"none"}}>
        <span style={{fontSize:24}}><Ico n="predio"/></span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:16, fontWeight:800, color:"#0ea5e9"}}>Empresa de Segurança</div>
          <div style={{fontSize:13, marginTop:3, fontWeight:600, ...S.txt2}}>{form.nome||"Não cadastrada"}{visitasEfetivas.length?` · ${visitasEfetivas.length} visita(s)`:""}</div>
          {(()=>{const u=visitasEfetivas.length?visitasEfetivas[0]:null;const d=u?daysSince(u.data):null;
            if(!u) return <div style={{fontSize:12,color:"#ef4444",fontWeight:700,marginTop:3}}><Ico n="pontoVermelho"/> Nenhuma visita registrada</div>;
            if(d>=VISITA_ALERTA_DIAS) return <div style={{fontSize:12,color:"#ef4444",fontWeight:700,marginTop:3}}><Ico n="pontoVermelho"/> Visita em atraso — {d} dias</div>;
            return null;})()}
        </div>
        {adminAuth && aberto && !editing && (
          <button onClick={(e)=>{e.stopPropagation();setEditing(true);}} style={{...S.btnSm, color:"#f59e0b", border:"1px solid #f59e0b44", fontSize:12, padding:"7px 13px", flexShrink:0}}><Ico n="editar"/> Editar</button>
        )}
        <span style={{color:dark?"#475569":"#94a3b8",fontSize:15,flexShrink:0,transform:aberto?"rotate(90deg)":"none",transition:"transform .15s"}}>▸</span>
      </div>
      <div style={{display:"grid",gridTemplateRows:aberto?"1fr":"0fr",transition:"grid-template-rows .3s ease"}}><div style={{overflow:"hidden",minHeight:0}}>
      <div style={{padding:"0 14px 14px",display:"flex",flexDirection:"column",gap:9}}>

      {editing ? (
        <div style={{...S.card, display:"flex", flexDirection:"column", gap:10}}>
          {[["Nome da Empresa","nome"],["Gerente Responsável","gerente"],["Supervisor","supervisor"]].map(([label,key])=>(
            <div key={key}>
              <label style={S.lbl}>{label}</label>
              <input value={form[key]||""} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder={label+"..."} style={{...S.inp,fontSize:14,padding:"11px 12px"}}/>
            </div>
          ))}
          <div style={{display:"flex", gap:8}}>
            <button onClick={()=>setEditing(false)} style={{...S.btnSec, flex:1, fontSize:14}}>Cancelar</button>
            <button onClick={saveEdit} style={{...S.btn, flex:1, fontSize:14}}><Ico n="check"/> Salvar</button>
          </div>
        </div>
      ) : (
        <div style={S.card}>
          {[["Empresa", data.nome], ["Gerente", data.gerente], ["Supervisor", data.supervisor]].map(([label,val])=>(
            <div key={label} style={{marginBottom:10}}>
              <div style={{...S.lbl,fontSize:11}}>{label}</div>
              <div style={{fontSize:15, fontWeight:700, ...S.txt}}>{val||"—"}</div>
            </div>
          ))}
        </div>
      )}

      {/* Histórico Visitas */}
      <div style={{...S.card}}>
        {ccoMode && (
          <div style={{background:dark?"#001a2e":"#e0f2fe",border:"1px solid #0ea5e933",borderRadius:8,padding:"9px 13px",marginBottom:9}}>
            <div style={{fontSize:12,color:dark?"#7dd3fc":"#0369a1",fontWeight:700}}><Ico n="info"/> Visitas de supervisão agora ficam no CCO</div>
            <div style={{fontSize:11,...S.txt2,marginTop:3}}>Registre em <strong><Ico n="porta"/> CCO → <Ico n="olho"/> Supervisão</strong> — o histórico aqui é atualizado automaticamente e a contagem de dias reinicia sozinha a cada nova visita.</div>
          </div>
        )}
        {(()=>{
          const ultima = visitasEfetivas.length ? visitasEfetivas[0] : null;
          const dias = ultima ? daysSince(ultima.data) : null;
          const atrasado = dias !== null && dias >= VISITA_ALERTA_DIAS;
          const semVisita = !ultima;
          if(atrasado || semVisita) return (
            <div style={{background:"#1a0202",border:"1px solid #ef444444",borderRadius:8,padding:"9px 13px",marginBottom:9,display:"flex",alignItems:"center",gap:9}}>
              <span style={{fontSize:18}}><Ico n="pontoVermelho"/></span>
              <div>
                <div style={{fontSize:12,color:"#ef4444",fontWeight:700}}>
                  {semVisita?"Nenhuma visita registrada":`Visita em atraso — ${dias} dias sem visita`}
                </div>
                <div style={{fontSize:11,color:"#64748b"}}>Frequência esperada: a cada {VISITA_ALERTA_DIAS} dias</div>
              </div>
            </div>
          );
          return (
            <div style={{background:"#021a0d",border:"1px solid #22c55e33",borderRadius:8,padding:"9px 13px",marginBottom:9,display:"flex",alignItems:"center",gap:9}}>
              <span style={{fontSize:18}}><Ico n="checkCirculo"/></span>
              <div>
                <div style={{fontSize:12,color:"#22c55e",fontWeight:700}}>Última visita há {dias} dia(s)</div>
                <div style={{fontSize:11,color:"#64748b"}}>Próxima em até {VISITA_ALERTA_DIAS-dias} dia(s)</div>
              </div>
            </div>
          );
        })()}
        <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:11}}>
          <div style={{fontSize:13, fontWeight:700, ...S.txt}}><Ico n="prancheta"/> Histórico de Visitas <span style={{fontSize:12, ...S.txt2}}>({visitasEfetivas.length})</span></div>
          {!ccoMode && (
            <button onClick={()=>setShowAddVisita(!showAddVisita)}
              style={{...S.btnSm, color:"#0ea5e9", border:"1px solid #0ea5e944", fontSize:11, padding:"6px 11px"}}>+ Visita</button>
          )}
        </div>

        <div style={{display:"flex", gap:7, marginBottom:11}}>
          {[["todos","Geral"],["Diurno","☀️ Diurno"],["Noturno","🌙 Noturno"]].map(([key,label])=>(
            <button key={key} onClick={()=>setFiltroTurno(key)}
              style={{flex:1, padding:"8px", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer",
                border:`1px solid ${filtroTurno===key?"#0ea5e9":(dark?"#0f172a":"#e2e8f0")}`,
                background:filtroTurno===key?"#0ea5e922":(dark?"#020510":"#fff"),
                color:filtroTurno===key?"#0ea5e9":(dark?"#64748b":"#94a3b8")}}>
              <IcoTxt>{label}</IcoTxt>
            </button>
          ))}
        </div>

        {!ccoMode && showAddVisita && (
          <div style={{background:dark?"#020510":"#f8fafc", borderRadius:8, padding:"11px 13px", marginBottom:11, border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`}}>
            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:9}}>
              <div>
                <label style={S.lbl}>Data</label>
                <CampoData value={novaVisita.data} onChange={(v)=>setNovaVisita(v=>({...v,data:v}))} style={{...S.inp,fontSize:14}}/>
              </div>
            </div>
            <div style={{marginBottom:9}}>
              <label style={S.lbl}>Turno</label>
              <div style={{display:"flex", gap:8}}>
                {[["Diurno","☀️"],["Noturno","🌙"]].map(([t,icon])=>(
                  <button key={t} onClick={()=>setNovaVisita(v=>({...v,turno:t}))}
                    style={{flex:1, padding:"11px", borderRadius:8, fontSize:14, fontWeight:700, cursor:"pointer",
                      border:`1px solid ${novaVisita.turno===t?(t==="Diurno"?"#f59e0b":"#6366f1"):(dark?"#0f172a":"#e2e8f0")}`,
                      background:novaVisita.turno===t?(t==="Diurno"?"#f59e0b22":"#6366f122"):(dark?"#020510":"#fff"),
                      color:novaVisita.turno===t?(t==="Diurno"?"#f59e0b":"#818cf8"):(dark?"#64748b":"#94a3b8")}}>
                    <EmIco e={icon}/> {t}
                  </button>
                ))}
              </div>
            </div>
            <div style={{marginBottom:9}}>
              <label style={S.lbl}>Resumo da Visita</label>
              <textarea value={novaVisita.resumo} onChange={e=>setNovaVisita(v=>({...v,resumo:e.target.value}))} placeholder="Descreva o que foi tratado na visita..." style={{...S.inp,height:64,resize:"vertical",fontSize:13}}/>
            </div>
            <div style={{display:"flex", gap:8}}>
              <button onClick={()=>setShowAddVisita(false)} style={{...S.btnSec, flex:1, fontSize:13}}>Cancelar</button>
              <button onClick={addVisita} style={{...S.btn, flex:1, fontSize:13}}><Ico n="check"/> Adicionar</button>
            </div>
          </div>
        )}

        {visitasEfetivas.length===0 && !showAddVisita && (
          <div style={{textAlign:"center", padding:"16px 0", fontSize:13, ...S.txt2}}>Nenhuma visita registrada</div>
        )}

        <div style={{display:"flex", flexDirection:"column", gap:7}}>
          {visitasEfetivas.filter(v=>filtroTurno==="todos"||v.turno===filtroTurno).map(v=>(
            <div key={v.id} style={{background:dark?"#020510":"#f8fafc", borderRadius:8, padding:"11px 13px", border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`}}>
              <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:5}}>
                <div style={{display:"flex", alignItems:"center", gap:9}}>
                  <span style={{fontSize:12, color:"#0ea5e9", fontWeight:700}}><Ico n="calendario"/> {fmtDate(v.data)}</span>
                  {v.turno && (
                    <span style={{fontSize:11, fontWeight:700, padding:"3px 9px", borderRadius:5,
                      background:v.turno==="Diurno"?"#f59e0b22":"#6366f122",
                      color:v.turno==="Diurno"?"#f59e0b":"#818cf8"}}>
                      {v.turno==="Diurno"?<><Ico n="sol"/></>:<><Ico n="lua"/></>} {v.turno}
                    </span>
                  )}
                </div>
                {adminAuth && !ccoMode && <button onClick={()=>removeVisita(v.id)} style={{background:"transparent", border:"none", color:"#ef444466", fontSize:15, cursor:"pointer"}}><Ico n="x"/></button>}
              </div>
              {v.supervisor && <div style={{fontSize:12,fontWeight:700,...S.txt,marginBottom:2}}>{v.supervisor}</div>}
              <div style={{fontSize:13, ...S.txt}}>{v.resumo}</div>
            </div>
          ))}
        </div>
      </div>
      </div>
      </div></div>
    </div>
  );
}


// ── Seção Empresa de Manutenção
// PROPS: + ccoMode (bool) — quando true, o histórico é somente-leitura e o
//          lançamento é redirecionado à aba CCO → Manutenção (fonte única).
function SecManutencao({ data, onSave, adminAuth, dark, ccoMode, manutCCO }) {
  const S = getStyles(dark);
  // Migração transparente: formato antigo {nome, visitas} -> {empresas:[...]}
  const empresasIniciais = data?.empresas || (data?.nome ? [{ id:"legado", nome:data.nome, observacao:"", visitas:data.visitas||[] }] : []);
  const [empresas, setEmpresas] = useState(empresasIniciais);
  const [aberto, setAberto] = useState(false);
  const [expandidoId, setExpandidoId] = useState(null);
  const [editId, setEditId] = useState(null); // id em edição, ou "novo"
  const [edNome, setEdNome] = useState("");
  const [edObs, setEdObs] = useState("");
  const [delId, setDelId] = useState(null);
  // Visita manual (só para projetos SEM CCO — P260B/P260C)
  const [showAdd, setShowAdd] = useState(null); // id da empresa recebendo nova visita
  const [novaVisita, setNovaVisita] = useState({ data:todayStr(), tecnico:"", resumo:"" });

  const persist = (novo) => { setEmpresas(novo); onSave({ empresas:novo }); };

  const abrirEdicao = (emp) => {
    setEditId(emp?emp.id:"novo");
    setEdNome(emp?emp.nome:""); setEdObs(emp?(emp.observacao||""):"");
    setDelId(null);
  };
  const gravarEdicao = () => {
    const nome = edNome.trim();
    if(!nome) return;
    if(editId==="novo"){
      persist([...empresas, { id:crypto.randomUUID(), nome, observacao:edObs.trim(), visitas:[] }]);
    } else {
      persist(empresas.map(e=>e.id===editId?{...e,nome,observacao:edObs.trim()}:e));
    }
    setEditId(null);
  };
  const excluirEmpresa = (id) => { persist(empresas.filter(e=>e.id!==id)); setDelId(null); setExpandidoId(x=>x===id?null:x); };

  const addVisita = (empId) => {
    if(!novaVisita.resumo.trim()) { alert("Informe o resumo"); return; }
    persist(empresas.map(e=>e.id===empId?{...e,visitas:[{id:crypto.randomUUID(),...novaVisita},...(e.visitas||[])]}:e));
    setNovaVisita({ data:todayStr(), tecnico:"", resumo:"" });
    setShowAdd(null);
  };
  const removeVisita = (empId, vid) => {
    persist(empresas.map(e=>e.id===empId?{...e,visitas:(e.visitas||[]).filter(v=>v.id!==vid)}:e));
  };

  // Histórico ao vivo da CCO por empresa (sem duplicar dado — só filtra)
  const historicoCCO = (nome) => (manutCCO||[]).filter(r=>normNome(r.empresa)===normNome(nome))
    .sort((a,b)=>(b.data||"").localeCompare(a.data||""));

  return (
    <div style={{background:dark?"#060c18":"#fff",border:"1px solid "+(dark?"#0f172a":"#e2e8f0"),borderRadius:14,overflow:"hidden"}}>
      <div onClick={()=>setAberto(a=>!a)} style={{display:"flex", alignItems:"center", gap:10, padding:"14px", cursor:"pointer", userSelect:"none"}}>
        <span style={{fontSize:22}}><Ico n="ferramenta"/></span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15, fontWeight:800, color:"#f59e0b"}}>Empresas de Manutenção</div>
          <div style={{fontSize:12, marginTop:2, ...S.txt2}}>{empresas.length?`${empresas.length} cadastrada${empresas.length===1?"":"s"}`:"Nenhuma cadastrada"}</div>
        </div>
        <span style={{color:dark?"#475569":"#94a3b8",fontSize:14,flexShrink:0,transform:aberto?"rotate(90deg)":"none",transition:"transform .15s"}}>▸</span>
      </div>
      <div style={{display:"grid",gridTemplateRows:aberto?"1fr":"0fr",transition:"grid-template-rows .3s ease"}}><div style={{overflow:"hidden",minHeight:0}}>
      <div style={{padding:"0 14px 14px",display:"flex",flexDirection:"column",gap:8}}>

      {ccoMode && (
        <div style={{background:dark?"#1a1000":"#fffbeb",border:"1px solid #f59e0b44",borderRadius:8,padding:"8px 12px"}}>
          <div style={{fontSize:11,color:"#f59e0b",fontWeight:700}}><Ico n="info"/> Registro de visitas fica no CCO</div>
          <div style={{fontSize:10,...S.txt2,marginTop:2}}>Use <strong><Ico n="porta"/> CCO → <Ico n="ferramenta"/> Manutenção</strong> para lançar uma visita. Aqui você cadastra as empresas e vê o histórico de cada uma automaticamente, puxado do CCO pelo nome — sem duplicar registro.</div>
        </div>
      )}

      {empresas.map(emp=>{
        const cco = ccoMode ? historicoCCO(emp.nome) : [];
        const visitas = ccoMode ? cco : (emp.visitas||[]);
        const ultima = visitas[0]||null;
        const dias = ultima ? daysSince(ultima.data) : null;
        const expandido = expandidoId===emp.id;
        if(editId===emp.id) return (
          <div key={emp.id} style={{...S.card,display:"flex",flexDirection:"column",gap:10,border:"1px solid #f59e0b55"}}>
            <div>
              <label style={S.lbl}>Nome da empresa</label>
              <input value={edNome} onChange={e=>setEdNome(e.target.value)} placeholder="Ex: FM Security" style={S.inp}/>
            </div>
            <div>
              <label style={S.lbl}>Observação (o que ela cuida)</label>
              <textarea value={edObs} onChange={e=>setEdObs(e.target.value)} rows={2} placeholder="Ex: CFTV, automação de cancela, controle de acesso" style={{...S.inp,resize:"vertical",fontFamily:"inherit"}}/>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>setEditId(null)} style={{...S.btnSec,flex:1,fontSize:13}}>Cancelar</button>
              <button onClick={gravarEdicao} style={{...S.btn,flex:1,fontSize:13}}><Ico n="check"/> Salvar</button>
            </div>
          </div>
        );
        return (
          <div key={emp.id} style={S.card}>
            <div style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer"}} onClick={()=>setExpandidoId(expandido?null:emp.id)}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:800,...S.txt}}>{emp.nome}</div>
                {emp.observacao && <div style={{fontSize:11,...S.txt2,marginTop:1}}>{emp.observacao}</div>}
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontSize:11,fontWeight:700,color:visitas.length?"#22c55e":(dark?"#475569":"#94a3b8")}}>{visitas.length} registro{visitas.length===1?"":"s"}</div>
                {ultima && <div style={{fontSize:9,...S.txt2}}>há {dias} dia{dias===1?"":"s"}</div>}
              </div>
              <span style={{color:dark?"#475569":"#94a3b8",fontSize:12,transform:expandido?"rotate(90deg)":"none",transition:"transform .15s"}}>▸</span>
            </div>
            {expandido && (
              <div style={{marginTop:10,paddingTop:10,borderTop:`1px solid ${dark?"#0f172a":"#e2e8f0"}`}}>
                {adminAuth && (
                  <div style={{display:"flex",gap:8,marginBottom:10}}>
                    <button onClick={()=>abrirEdicao(emp)} style={{...S.btnSm,flex:1,color:"#f59e0b",border:"1px solid #f59e0b44",fontSize:11}}><Ico n="editar"/> Editar</button>
                    {delId!==emp.id
                      ? <button onClick={()=>setDelId(emp.id)} style={{...S.btnSm,color:"#ef4444",border:"1px solid #ef444433",fontSize:11}}><Ico n="lixeira"/></button>
                      : <button onClick={()=>excluirEmpresa(emp.id)} style={{...S.btnSm,color:"#fff",background:"#dc2626",fontSize:11}}>Confirmar exclusão</button>}
                  </div>
                )}
                {!ccoMode && (
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                    <div style={{fontSize:11,fontWeight:700,...S.txt}}><Ico n="prancheta"/> Histórico</div>
                    <button onClick={()=>setShowAdd(showAdd===emp.id?null:emp.id)} style={{...S.btnSm,color:"#f59e0b",border:"1px solid #f59e0b44",fontSize:10}}>+ Visita</button>
                  </div>
                )}
                {!ccoMode && showAdd===emp.id && (
                  <div style={{background:dark?"#020510":"#f8fafc",borderRadius:8,padding:"10px 12px",marginBottom:10,border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`}}>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
                      <div><label style={S.lbl}>Data</label><CampoData value={novaVisita.data} onChange={(v)=>setNovaVisita(v=>({...v,data:v}))} style={S.inp}/></div>
                      <div><label style={S.lbl}>Técnico</label><input value={novaVisita.tecnico} onChange={e=>setNovaVisita(v=>({...v,tecnico:e.target.value}))} style={S.inp}/></div>
                    </div>
                    <label style={S.lbl}>Resumo</label>
                    <textarea value={novaVisita.resumo} onChange={e=>setNovaVisita(v=>({...v,resumo:e.target.value}))} rows={2} style={{...S.inp,resize:"vertical",fontFamily:"inherit"}}/>
                    <div style={{display:"flex",gap:8,marginTop:8}}>
                      <button onClick={()=>setShowAdd(null)} style={{...S.btnSec,flex:1,fontSize:12}}>Cancelar</button>
                      <button onClick={()=>addVisita(emp.id)} style={{...S.btn,flex:1,fontSize:12}}><Ico n="check"/> Registrar</button>
                    </div>
                  </div>
                )}
                {visitas.length===0 && <div style={{fontSize:11,...S.txt2}}>Nenhum registro ainda.</div>}
                {visitas.slice(0,10).map(v=>(
                  <div key={v.id} style={{background:dark?"#020510":"#f8fafc",borderRadius:8,padding:"8px 12px",marginBottom:6,border:`1px solid ${dark?"#0f172a":"#e2e8f0"}`}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                      <div style={{fontSize:11,fontWeight:700,...S.txt}}>{fmtDate(v.data)} {v.tecnico?`· ${v.tecnico}`:""}</div>
                      {!ccoMode && <button onClick={()=>removeVisita(emp.id,v.id)} style={{...S.btnSm,color:"#ef4444",fontSize:9,padding:"3px 8px"}}>excluir</button>}
                    </div>
                    <div style={{fontSize:11,...S.txt2,marginTop:3}}>{v.resumo||v.servico||"—"}</div>
                  </div>
                ))}
                {visitas.length>10 && <div style={{fontSize:10,...S.txt2,textAlign:"center",marginTop:4}}>+{visitas.length-10} registro(s) mais antigo(s)</div>}
              </div>
            )}
          </div>
        );
      })}

      {empresas.length===0 && <div style={{fontSize:12,...S.txt2,textAlign:"center",padding:"8px 0"}}>Nenhuma empresa de manutenção cadastrada ainda.</div>}

      {editId==="novo" ? (
        <div style={{...S.card,display:"flex",flexDirection:"column",gap:10,border:"1px solid #f59e0b55"}}>
          <div>
            <label style={S.lbl}>Nome da empresa</label>
            <input value={edNome} onChange={e=>setEdNome(e.target.value)} placeholder="Ex: Steel CGL" style={S.inp}/>
          </div>
          <div>
            <label style={S.lbl}>Observação (o que ela cuida)</label>
            <textarea value={edObs} onChange={e=>setEdObs(e.target.value)} rows={2} placeholder="Ex: cancelas e questões mecânicas" style={{...S.inp,resize:"vertical",fontFamily:"inherit"}}/>
          </div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>setEditId(null)} style={{...S.btnSec,flex:1,fontSize:13}}>Cancelar</button>
            <button onClick={gravarEdicao} style={{...S.btn,flex:1,fontSize:13}}><Ico n="check"/> Salvar</button>
          </div>
        </div>
      ) : adminAuth && (
        <button onClick={()=>abrirEdicao(null)} style={S.addBtn}><Ico n="mais"/> Nova Empresa</button>
      )}

      </div>
      </div></div>
    </div>
  );
}

// ── Seção ADM  (INALTERADA)
function SecADM({ data, onSave, adminAuth, dark }) {
  const S = getStyles(dark);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState([...(data||[{nome:"",cargo:""},{nome:"",cargo:""},{nome:"",cargo:""}])]);

  const saveEdit = () => { onSave(form); setEditing(false); };
  const upd = (i,k,v) => { const n=[...form]; n[i]={...n[i],[k]:v}; setForm(n); };

  const [aberto, setAberto] = useState(false);
  const admPreenchidos = form.filter(m=>m&&m.nome).length;
  return (
    <div style={{background:dark?"#060c18":"#fff",border:"1px solid "+(dark?"#0f172a":"#e2e8f0"),borderRadius:14,overflow:"hidden"}}>
      <div onClick={()=>setAberto(a=>!a)} style={{display:"flex", alignItems:"center", gap:10, padding:"14px", cursor:"pointer", userSelect:"none"}}>
        <span style={{fontSize:22}}><Ico n="usuario"/></span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15, fontWeight:800, color:"#a855f7"}}>ADM</div>
          <div style={{fontSize:12, marginTop:2, ...S.txt2}}>{admPreenchidos?`${admPreenchidos} contato(s)`:"Nenhum contato"}</div>
        </div>
        {adminAuth && aberto && !editing && (
          <button onClick={(e)=>{e.stopPropagation();setEditing(true);}} style={{...S.btnSm, color:"#a855f7", border:"1px solid #a855f744", fontSize:11, padding:"6px 12px", flexShrink:0}}><Ico n="editar"/> Editar</button>
        )}
        <span style={{color:dark?"#475569":"#94a3b8",fontSize:14,flexShrink:0,transform:aberto?"rotate(90deg)":"none",transition:"transform .15s"}}>▸</span>
      </div>
      <div style={{display:"grid",gridTemplateRows:aberto?"1fr":"0fr",transition:"grid-template-rows .3s ease"}}><div style={{overflow:"hidden",minHeight:0}}>
      <div style={{padding:"0 14px 14px",display:"flex",flexDirection:"column",gap:8}}>

      {editing ? (
        <div style={{...S.card, display:"flex", flexDirection:"column", gap:10}}>
          {form.map((m,i)=>(
            <div key={i} style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:8}}>
              <div>
                <label style={S.lbl}>Nome {i+1}</label>
                <input value={m.nome||""} onChange={e=>upd(i,"nome",e.target.value)} placeholder="Nome..." style={S.inp}/>
              </div>
              <div>
                <label style={S.lbl}>Cargo</label>
                <input value={m.cargo||""} onChange={e=>upd(i,"cargo",e.target.value)} placeholder="Cargo..." style={S.inp}/>
              </div>
            </div>
          ))}
          <div style={{display:"flex", gap:8}}>
            <button onClick={()=>setEditing(false)} style={{...S.btnSec, flex:1, fontSize:13}}>Cancelar</button>
            <button onClick={saveEdit} style={{...S.btn, flex:1, fontSize:13}}><Ico n="check"/> Salvar</button>
          </div>
        </div>
      ) : (
        <div style={S.card}>
          {(data||[]).filter(m=>m.nome).length === 0 ? (
            <div style={{textAlign:"center", padding:"10px 0", fontSize:12, ...S.txt2}}>Nenhum membro cadastrado</div>
          ) : (
            <div style={{display:"flex", flexDirection:"column", gap:8}}>
              {(data||[]).map((m,i)=> m.nome ? (
                <div key={i} style={{display:"flex", alignItems:"center", gap:10, background:dark?"#020510":"#f8fafc", borderRadius:8, padding:"8px 12px"}}>
                  <div style={{width:32, height:32, borderRadius:8, background:"#120a2e", display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, flexShrink:0}}><Ico n="usuario"/></div>
                  <div>
                    <div style={{fontSize:12, fontWeight:700, ...S.txt}}>{m.nome}</div>
                    <div style={{fontSize:10, ...S.txt2}}>{m.cargo||"—"}</div>
                  </div>
                </div>
              ) : null)}
            </div>
          )}
        </div>
      )}
      </div>
      </div></div>
    </div>
  );
}

// ── App principal
export default function EmpresaInfo({ project, onBack, dark, onToggleTheme, sharedAuth, onAuthGranted }) {
  const S = getStyles(dark);
  const [authLevel, setAuthLevel] = useState(()=>sharedAuth||getAccess(project?.id)||null);
  const [screen, setScreen] = useState(()=>(sharedAuth||getAccess(project?.id))?"main":"pin");
  const [info, setInfo] = useState(null);
  const [manutCCO, setManutCCO] = useState([]);
  const [supervCCO, setSupervCCO] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const adminAuth = authLevel === "admin";
  const ccoMode = temCCO(project.id); // projetos com CCO: visitas de supervisão ficam no CCO

  useEffect(()=>{
    if(ccoMode){
      loadManutencaoCCO(project.id).then(setManutCCO);
      loadSupervisaoCCO(project.id).then(setSupervCCO);
    }
  },[project.id, ccoMode]);

  useEffect(()=>{
    loadInfo(project.id).then(d=>{ setInfo(d); setLoading(false); });
  },[project.id]);

  const saveSection = async (section, data) => {
    setSaving(true);
    const updated = {...info, [section]:data};
    setInfo(updated);
    await saveInfo(project.id, updated);
    setSaving(false);
  };

  if(screen==="pin") return (
    <PinGate project={project} dark={dark} onBack={onBack}
      onSuccess={(level)=>{ grantSession(level, project.id); setAuthLevel(level); setScreen("main"); onAuthGranted?.(level); }}/>
  );

  if(loading) return (
    <div style={{...S.page, alignItems:"center", justifyContent:"center"}}>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:30, marginBottom:10}}><Ico n="predio"/></div>
        <div style={{fontSize:13, ...S.txt2}}>Carregando informações...</div>
      </div>
    </div>
  );

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        {/* Header */}
        <div style={{position:"sticky", top:0, zIndex:10, ...S.hdrBg, padding:"14px 16px"}}>
          <div style={{display:"flex", alignItems:"center", gap:10}}>
            <button onClick={onBack} style={S.backBtn}>← Voltar</button>
            <div style={{flex:1}}>
              <div style={{fontSize:15, fontWeight:800, ...S.txt}}><Ico n="predio"/> Informações</div>
              <div style={{fontSize:11, ...S.txt2}}>{project.id} · {project.name}</div>
            </div>
            {saving && <div style={{fontSize:10, color:"#0ea5e9", fontWeight:700}}>⟳</div>}
            <button onClick={onToggleTheme} style={{background:"transparent", border:`1px solid ${dark?"#1e293b":"#cbd5e1"}`, borderRadius:8, padding:"5px 10px", cursor:"pointer", fontSize:14, ...S.txt2}}>{iconeTema()}</button>
          </div>
        </div>

        <div style={{padding:"12px 16px", display:"flex", flexDirection:"column", gap:14}}>
          {/* Badge acesso */}
          {adminAuth ? (
            <div style={{background:"#021a0d", border:"1px solid #22c55e33", borderRadius:10, padding:"8px 14px", display:"flex", alignItems:"center", justifyContent:"space-between"}}>
              <div style={{fontSize:12, color:"#22c55e", fontWeight:700}}><Ico n="cadeadoAberto"/> Modo Gerencial — pode editar tudo</div>
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>gerarPDFEmpresa(project,info,dark)} style={{...S.btnSm, color:"#a855f7", border:"1px solid #a855f744", fontSize:10}}><Ico n="arquivo"/> PDF</button>
                <button onClick={()=>{clearSession();setAuthLevel(null);setScreen("pin");}} style={{...S.btnSm, color:"#64748b", fontSize:10}}>Sair</button>
              </div>
            </div>
          ) : (
            <div style={{background:"#001a2e", border:"1px solid #0ea5e933", borderRadius:10, padding:"8px 14px", display:"flex", alignItems:"center", justifyContent:"space-between"}}>
              <div style={{fontSize:12, color:"#0ea5e9", fontWeight:700}}><Ico n="olho"/> Somente leitura</div>
              <button onClick={()=>{clearSession();setAuthLevel(null);setScreen("pin");}} style={{...S.btnSm, color:"#64748b", fontSize:10}}>Sair</button>
            </div>
          )}

          {/* Empresa Segurança */}
          <SecSeguranca
            data={info?.seguranca || {nome:"",gerente:"",supervisor:"",visitas:[]}}
            onSave={(d)=>saveSection("seguranca",d)}
            adminAuth={adminAuth}
            dark={dark}
            ccoMode={ccoMode}
            supervCCO={supervCCO}/>

          {/* Empresa Manutenção */}
          <SecManutencao
            data={info?.manutencao || {nome:"",visitas:[]}}
            onSave={(d)=>saveSection("manutencao",d)}
            adminAuth={adminAuth}
            dark={dark}
            ccoMode={ccoMode}
            manutCCO={manutCCO}/>

          {/* ADM */}
          <SecADM
            data={info?.adm || [{nome:"",cargo:""},{nome:"",cargo:""},{nome:"",cargo:""}]}
            onSave={(d)=>saveSection("adm",d)}
            adminAuth={adminAuth}
            dark={dark}/>
        </div>
      </div>
    </div>
  );
}
