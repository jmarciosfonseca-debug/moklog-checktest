import { LOGO_MOKED_OFICIAL } from "./logoOficial";
import { Ico } from "./Icones";
import { iconeTema } from "./temaClaro";
import { checkPin } from "./session";
import { avisarFalhaServidor } from "./avisoSalvar";
import { montarRelatorioEnergia } from "./relatorios/energiaRelatorio";
// ─────────────────────────────────────────────────────────────
// EnergiaOcorrencias.jsx — Ocorrências de Energia (redesign v2)
// Baseado no mockup + spec aprovados em 12/07/2026. Todos os projetos.
//
// Estrutura da tela (home):
// 1. Card do condomínio — recolhido (concessionária + telefone), expande
//    ao tocar mostrando todos os dados + "Editar dados" (bottom sheet)
// 2. Ocorrência em aberto (cartão vermelho, cronômetro ao vivo) OU botão
//    "➕ Registrar falta de energia" — nunca os dois ao mesmo tempo
// 3. Últimos registros — 6 mais recentes + "Ver todos"; toca abre detalhe
// 4. Relatório por período (gerencial) no rodapé
//
// Regras: só uma ocorrência aberta por vez; duração sempre calculada
// (nunca digitada); rascunho aberto persiste se o app fechar; contador
// de estabilidade conta desde a config (se não houver quedas) ou desde
// o fim da última queda concluída.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from "react";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { setDoc } from "./fireGuard";
import { getAccess, grantSession } from "./session";
import { waUrl } from "./whatsLink";
import { htmlComTituloPadrao } from "./nomeArquivo";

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




const COR = { purple:"#8b7cf6", red:"#e0524f", redBg:"#2a1215", redBorder:"#57262a", green:"#3fbf7f", amber:"#f5b942" };

// ── Módulo Diesel / Geradores ────────────────────────────────────────────
// Ativado por projeto via lista (só P601 hoje; escala adicionando o id).
const DIESEL_ELIGIBLE = ["P601"];
// Fornecedores padrão (podem ser sobrescritos por config no futuro).
const DIESEL_FORNECEDORES = [
  { nome:"Petroserv",     telefone:"11947129169", exibicao:"(11) 94712-9169" },
  { nome:"Disbra Diesel", telefone:"11988048046", exibicao:"(11) 98804-8046" },
  { nome:"Sol Diesel",    telefone:"11976312482", exibicao:"(11) 97631-2482" },
];
// Feriados nacionais fixos (MM-DD) para a janela operacional. Réplica enxuta
// da lógica que já existe no RondaVirtual; se a data cair em fim de semana ou
// feriado, ou fora do horário comercial, libera o acionamento pela segurança.
const DIESEL_FERIADOS_FIXOS = ["01-01","04-21","05-01","09-07","10-12","11-02","11-15","11-20","12-25"];
function dieselEhFeriado(d){
  const mmdd = `${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  return DIESEL_FERIADOS_FIXOS.includes(mmdd);
}
// Retorna a janela operacional atual: comercial (dia útil 8h-18h) x liberada.
function dieselJanelaAgora(){
  const d = new Date();
  const dow = d.getDay();               // 0=dom ... 6=sáb
  const h = d.getHours();
  const fimDeSemana = dow===0 || dow===6;
  const feriado = dieselEhFeriado(d);
  const comercial = !fimDeSemana && !feriado && h>=8 && h<18;
  if(comercial) return { tipo:"weekday_commercial", liberada:false, label:"☀️ Horário comercial — acionamento sob responsabilidade da Manutenção" };
  if(fimDeSemana || feriado) return { tipo:"weekend_holiday", liberada:true, label:(feriado?"🎌 Feriado":"📅 Fim de semana")+" — acionamento liberado para a segurança" };
  return { tipo:"night_shift", liberada:true, label:"🌙 Fora do horário comercial — acionamento liberado para a segurança" };
}
function dieselFmtDur(iniIso, fimMs){
  if(!iniIso) return "—";
  const diff = Math.max(0, (fimMs||Date.now()) - new Date(iniIso).getTime());
  const h=Math.floor(diff/3600000), m=Math.floor((diff%3600000)/60000), s=Math.floor((diff%60000)/1000);
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}
const MOKED_LOGO = LOGO_MOKED_OFICIAL; // logo oficial com selos ISO (src/logoOficial.js)

function newId(){ try { return crypto.randomUUID(); } catch { return "id-"+Date.now()+"-"+Math.random().toString(36).slice(2,8); } }
function pad2(n){ return String(n).padStart(2,"0"); }
function fmtDataHora(iso){ if(!iso) return "—"; try { const d=new Date(iso); return d.toLocaleDateString("pt-BR")+" "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); } catch { return "—"; } }
function fmtHora(iso){ if(!iso) return "—"; try { return new Date(iso).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); } catch { return "—"; } }
// Hora "HH:MM" no fuso local a partir de um ISO (para pré-preencher inputs type=time)
function isoParaHoraLocal(iso){ try{ const d=iso?new Date(iso):new Date(); const h=String(d.getHours()).padStart(2,"0"); const m=String(d.getMinutes()).padStart(2,"0"); return `${h}:${m}`; }catch{ return ""; } }
// Combina a DATA de um ISO base (ou hoje) com uma hora "HH:MM" digitada, gerando
// novo ISO no fuso local — evita o bug de UTC de toISOString().split.
function horaLocalParaIso(horaHHMM, isoBase){
  try{
    if(!horaHHMM) return isoBase || new Date().toISOString();
    const base = isoBase ? new Date(isoBase) : new Date();
    const [h,m] = horaHHMM.split(":").map(n=>parseInt(n,10));
    if(Number.isNaN(h)||Number.isNaN(m)) return isoBase || new Date().toISOString();
    base.setHours(h, m, 0, 0);
    return base.toISOString();
  }catch{ return isoBase || new Date().toISOString(); }
}
function fmtDiaMes(iso){ if(!iso) return {d:"—",m:""}; try { const d=new Date(iso); return { d: pad2(d.getDate()), m: d.toLocaleDateString("pt-BR",{month:"short"}).replace(".","") }; } catch { return {d:"—",m:""}; } }
function turnoAgora(){ const h=new Date().getHours(); return (h>=6&&h<18) ? "Diurno" : "Noturno"; }
function duracaoFmt(msIni, msFim){
  const toMs = (x)=> x==null ? Date.now() : (typeof x==="number" ? x : (x instanceof Date ? x.getTime() : new Date(x).getTime()));
  const diff = Math.max(0, toMs(msFim)-toMs(msIni));
  const h = Math.floor(diff/3600000), m = Math.floor((diff%3600000)/60000);
  return `${h}h ${pad2(m)}min`;
}

async function loadEnergia(projectId){
  let data = null;
  try {
    const snap = await getDoc(doc(db,"energia_ocorrencias",projectId));
    if(snap.exists()){ data=snap.data(); try{localStorage.setItem(`energia_${projectId}`,JSON.stringify(data));}catch(e){} }
  } catch(e){}
  if(!data){ try{ const l=localStorage.getItem(`energia_${projectId}`); if(l) data=JSON.parse(l); }catch(e){} }
  data = data || {};
  return { config: data.config||{}, eventos: data.eventos||[] };
}
async function saveEnergia(projectId, data){
  const payload = { ...data, updatedAt:new Date().toISOString() };
  try { await setDoc(doc(db,"energia_ocorrencias",projectId), payload); } catch(e){ avisarFalhaServidor("Ocorrências de Energia", e); }
  try { localStorage.setItem(`energia_${projectId}`, JSON.stringify(payload)); } catch(e){}
}

// ── Puxado pelo relatório semanal (App.jsx) — resumo dos últimos 7 dias
export async function loadEnergiaResumoParaPDF(projectId, diasJanela=7){
  const { eventos } = await loadEnergia(projectId);
  const corte = Date.now() - diasJanela*86400000;
  const doPeriodo = eventos.filter(e=>e.inicioQueda && new Date(e.inicioQueda).getTime()>=corte);
  const tempoTotalMs = doPeriodo.reduce((a,e)=>a+(e.fimQueda?(new Date(e.fimQueda)-new Date(e.inicioQueda)):0),0);
  return { quedas: doPeriodo.length, tempoTotalMs, eventos: doPeriodo };
}

function comprimirFoto(file){
  return new Promise((resolve)=>{
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const MAX=640; let w=img.width,h=img.height;
          const s=Math.min(1,MAX/Math.max(w,h));
          w=Math.max(1,Math.round(w*s)); h=Math.max(1,Math.round(h*s));
          const c=document.createElement("canvas"); c.width=w; c.height=h;
          c.getContext("2d").drawImage(img,0,0,w,h);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL("image/jpeg",0.6));
        } catch(e){ resolve(null); }
      };
      img.onerror=()=>{URL.revokeObjectURL(url);resolve(null);};
      img.src=url;
    } catch(e){ resolve(null); }
  });
}

// ── Mensagem pronta pro WhatsApp (o usuário escolhe o grupo/contato ao compartilhar)
function montarMensagemWhats(project, config, ev){
  const linhas = [
    `⚡ *QUEDA DE ENERGIA — ${project.id} ${project.name||""}*`,
    ``,
    `🕐 De ${fmtDataHora(ev.inicioQueda)} até ${fmtDataHora(ev.fimQueda)} (${duracaoFmt(new Date(ev.inicioQueda),new Date(ev.fimQueda))})`,
    `🏭 Turno: ${ev.turno||"—"}`,
    `📋 Protocolo concessionária: ${ev.protocolo||"—"}`,
    `☎️ ${config.concessionaria||"—"} · ${config.telefoneConcessionaria||"—"}`,
    ``,
    `🔌 Gerador acionado: ${ev.gerador==="sim"?"Sim":"Não"}${ev.gerador!=="sim"&&ev.obsGerador?` — ${ev.obsGerador}`:""}`,
    `🔧 Manutencista acionado: ${ev.manutencista?"Sim":"Não"}`,
    `🏢 Impacto na operação: ${ev.impactoOperacao?"Sim":"Não"}${ev.impactoOperacao&&ev.obsImpacto?` — ${ev.obsImpacto}`:""}`,
    `👥 Inquilino(s) impactado(s): ${ev.inquilinoImpactado?(ev.inquilinosAfetados||"Sim"):"Não"}`,
  ];
  if(ev.obs) linhas.push(``, `📝 ${ev.obs}`);
  linhas.push(``, `Operador: ${ev.operador||"—"} · Registrado via Moked CheckTest`);
  return linhas.join("\\n");
}
function abrirWhatsApp(project, config, ev){
  const msg = montarMensagemWhats(project, config, ev);
  window.open(waUrl(encodeURIComponent(msg)), "_blank");
}

// Relatório específico da solicitação avulsa de diesel (layout próprio, não
// usa o de queda de energia). Foca em: solicitante, empresa, tempos, litros.
function gerarPdfDieselAvulso(project, ev){
  const dz = ev.diesel || {};
  const fmtH = (iso)=> iso ? new Date(iso).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "—";
  const durEntre = (a,b)=>{ if(!a||!b) return "—"; const ms=new Date(b)-new Date(a); const h=Math.floor(ms/3600000),m=Math.floor((ms%3600000)/60000); return `${h>0?h+"h ":""}${m}min`; };
  const tempoResposta = durEntre(dz.contatoEfetuadoEm, dz.entregaChegouEm);
  const tempoTotal = durEntre(dz.contatoEfetuadoEm, dz.abastecimentoCompletoEm);
  const statusTxt = dz.abastecimentoCompletoEm ? "Concluído" : dz.entregaChegouEm ? "Em abastecimento" : dz.acionado ? "Aguardando entrega" : "Aberto";
  const janelaTxt = dz.janela==="weekday_commercial" ? "Horário comercial" : dz.janela==="weekend_holiday" ? "Fim de semana / feriado" : dz.janela==="night_shift" ? "Fora do horário comercial" : "—";
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Solicitação de Diesel ${project.id}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Segoe UI',system-ui,sans-serif;color:#0f172a;padding:22px;max-width:760px;margin:0 auto;background:#fff}
  .cab{background:linear-gradient(135deg,#7c2d12 0%,#9a3412 55%,#c2410c 100%);color:#fff;border-radius:16px;padding:22px 24px;position:relative;overflow:hidden}
  .cab .marca{font-size:10px;letter-spacing:2px;text-transform:uppercase;opacity:.75;font-weight:600}
  .cab h1{font-size:22px;font-weight:800;margin-top:6px;letter-spacing:-.4px}
  .cab .sub{font-size:12.5px;opacity:.9;margin-top:4px}
  .cab .logo{position:absolute;top:20px;right:22px;width:190px;height:auto;object-fit:contain;background:#fff;border-radius:10px;padding:7px 10px;border:2px solid rgba(255,255,255,.2)}
  .cab .meta{margin-top:14px;display:flex;gap:22px;flex-wrap:wrap;font-size:11px;opacity:.92;border-top:1px solid rgba(255,255,255,.2);padding-top:12px}
  .cab .meta b{display:block;font-size:13px;font-weight:800;margin-top:2px}
  .intro{background:#fff7ed;border:1px solid #fed7aa;border-left:4px solid #c2410c;border-radius:10px;padding:13px 16px;margin:16px 0;font-size:11.5px;line-height:1.6;color:#7c2d12}
  .kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:11px;margin-bottom:18px}
  .kpi{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:15px 10px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.04)}
  .kpi-val{font-size:20px;font-weight:900;color:#c2410c}
  .kpi-lbl{font-size:8.5px;color:#64748b;font-weight:700;text-transform:uppercase;margin-top:4px;letter-spacing:.4px}
  .sec-title{font-size:12px;font-weight:800;color:#c2410c;text-transform:uppercase;letter-spacing:.5px;margin:16px 0 9px}
  .card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden}
  .row{display:flex;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:12.5px}
  .row:last-child{border:none} .row .lbl{color:#64748b;font-weight:700}
  .foto{margin-top:14px} .foto img{width:100%;max-width:420px;border-radius:10px;border:1px solid #e2e8f0}
  .assinatura{margin-top:20px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;border-top:2px solid #c2410c;padding-top:14px}
  .assinatura .resp{font-size:11px;color:#475569} .assinatura .resp b{font-size:13px;color:#0f172a}
  .assinatura .selo{text-align:right;font-size:10px;color:#64748b}
  .footer{text-align:center;margin-top:16px;font-size:9.5px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:10px}
  @media print{body{padding:8px}@page{margin:10mm}.no-print{display:none}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}}
</style></head><body>
<div class="no-print" style="text-align:center;margin-bottom:14px"><button onclick="window.print()" style="background:#c2410c;color:#fff;border:none;border-radius:8px;padding:11px 30px;font-size:14px;font-weight:700;cursor:pointer">🖨️ Imprimir / Salvar PDF</button></div>
<div class="cab">
  <img class="logo" src="${MOKED_LOGO}" alt="Moked">
  <div class="marca">Moked Consulting Security</div>
  <h1>⛽ Solicitação de Diesel</h1>
  <div class="sub">${project.id} — ${project.name||""} · Abastecimento de geradores (sem queda de energia)</div>
  <div class="meta">
    <div>Gerado em<b>${new Date().toLocaleDateString("pt-BR")}</b></div>
    <div>Status<b>${statusTxt}</b></div>
    <div>Solicitado por<b>${dz.solicitante||"—"}</b></div>
  </div>
</div>
<div class="intro">
  Este registro documenta uma <b>solicitação avulsa de abastecimento de diesel</b> para os geradores do site, aberta pela equipe de segurança sem vínculo com queda de energia. Inclui a empresa acionada, os horários cravados de cada etapa, o tempo de resposta do fornecedor e a quantidade abastecida — gerado pelo sistema <b>Moked CheckTest</b>.
</div>
<div class="kpis">
  <div class="kpi"><div class="kpi-val">${tempoResposta}</div><div class="kpi-lbl">Tempo de resposta</div></div>
  <div class="kpi"><div class="kpi-val">${dz.litros||"—"}</div><div class="kpi-lbl">Litros abastecidos</div></div>
  <div class="kpi"><div class="kpi-val">${dz.fornecedor?.nome||"—"}</div><div class="kpi-lbl">Empresa acionada</div></div>
</div>
<div class="sec-title">📋 Detalhamento da solicitação</div>
<div class="card">
  <div class="row"><span class="lbl">Solicitado por</span><span>${dz.solicitante||"—"}</span></div>
  <div class="row"><span class="lbl">Janela operacional</span><span>${janelaTxt}</span></div>
  <div class="row"><span class="lbl">Empresa acionada</span><span>${dz.fornecedor?.nome||"—"}${dz.fornecedor?.telefone?` · ${dz.fornecedor.telefone}`:""}</span></div>
  <div class="row"><span class="lbl">Contato efetuado em</span><span>${fmtH(dz.contatoEfetuadoEm)}</span></div>
  <div class="row"><span class="lbl">Entrega chegou em</span><span>${fmtH(dz.entregaChegouEm)}</span></div>
  <div class="row"><span class="lbl">Abastecimento concluído em</span><span>${fmtH(dz.abastecimentoCompletoEm)}</span></div>
  <div class="row"><span class="lbl">Tempo de resposta (contato→chegada)</span><span>${tempoResposta}</span></div>
  <div class="row"><span class="lbl">Tempo total (contato→conclusão)</span><span>${tempoTotal}</span></div>
  <div class="row"><span class="lbl">Litros abastecidos</span><span>${dz.litros||"—"}</span></div>
  <div class="row"><span class="lbl">Geradores / descrição</span><span>${dz.descricao||"—"}</span></div>
</div>
${dz.foto?`<div class="foto"><div class="sec-title">📷 Evidência — bomba do caminhão</div><img src="${dz.foto}" alt="Foto do abastecimento"/></div>`:""}
<div class="assinatura">
  <div class="resp">Responsável pela extração<br><b>José Fonseca</b><br>Gestor de Divisão — MokLog</div>
  <div class="selo"><b>Moked Consulting Security</b><br>30+ anos · ISO 9001:2015 · ISO 37001:2016</div>
</div>
<div class="footer">Moked CheckTest © Moked Consulting Security · Solicitação de Diesel · ${project.id} — ${project.name||""}</div>
</body></html>`;
  const blob = new Blob([htmlComTituloPadrao(html)],{type:"text/html"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=`diesel_avulso_${project.id}_${new Date(ev.inicioQueda||Date.now()).toLocaleDateString("sv-SE")}.html`; a.click();
}

function gerarPdfEvento(project, config, ev){
  // Solicitação avulsa de diesel tem relatório próprio.
  if(ev.tipoRegistro==="diesel_avulso"){ return gerarPdfDieselAvulso(project, ev); }
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Queda de Energia ${project.id}</title>
<style>
  body{font-family:'Segoe UI',system-ui,sans-serif;color:#0f172a;padding:20px;max-width:760px;margin:0 auto}
  h1{font-size:18px;margin:0} .sub{font-size:12px;color:#64748b;margin-top:2px}
  .card{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin-top:12px}
  .row{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid #f1f5f9;font-size:12px}
  .lbl{color:#64748b;font-weight:700}
  @media print{body{padding:8px}@page{margin:10mm}.no-print{display:none}}
</style></head><body>
<div class="no-print" style="text-align:center;margin-bottom:14px"><button onclick="window.print()" style="background:#1d4ed8;color:#fff;border:none;border-radius:8px;padding:10px 28px;font-size:14px;font-weight:700;cursor:pointer">🖨️ Imprimir / Salvar PDF</button></div>
<h1>⚡ Queda de Energia — ${project.id}</h1>
<div class="sub">${project.name||""} · ${config.concessionaria||"—"} (${config.telefoneConcessionaria||"—"})</div>
<div class="card">
  <div class="row"><span class="lbl">Início</span><span>${fmtDataHora(ev.inicioQueda)}</span></div>
  <div class="row"><span class="lbl">Retorno</span><span>${fmtDataHora(ev.fimQueda)}</span></div>
  <div class="row"><span class="lbl">Duração</span><span>${duracaoFmt(new Date(ev.inicioQueda),new Date(ev.fimQueda))}</span></div>
  <div class="row"><span class="lbl">Turno</span><span>${ev.turno||"—"}</span></div>
  <div class="row"><span class="lbl">Protocolo</span><span>${ev.protocolo||"—"}</span></div>
  <div class="row"><span class="lbl">Operador</span><span>${ev.operador||"—"}</span></div>
  <div class="row"><span class="lbl">Gerador acionado</span><span>${ev.gerador==="sim"?"Sim":"Não"}${ev.obsGerador?` — ${ev.obsGerador}`:""}</span></div>
  <div class="row"><span class="lbl">Manutencista acionado</span><span>${ev.manutencista?"Sim":"Não"}</span></div>
  <div class="row"><span class="lbl">Impacto na operação</span><span>${ev.impactoOperacao?"Sim":"Não"}${ev.obsImpacto?` — ${ev.obsImpacto}`:""}</span></div>
  <div class="row"><span class="lbl">Inquilino impactado</span><span>${ev.inquilinoImpactado?(ev.inquilinosAfetados||"Sim"):"Não"}</span></div>
  <div class="row" style="border:none;flex-direction:column;align-items:flex-start;gap:4px"><span class="lbl">Observações:</span><span style="white-space:pre-wrap;word-break:break-word;padding-left:8px">${ev.obs||"—"}</span></div>
</div>
${ev.foto?`<div class="card"><img src="${ev.foto}" style="width:100%;border-radius:8px"/></div>`:""}
</body></html>`;
  const blob = new Blob([htmlComTituloPadrao(html)],{type:"text/html"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=`energia_${project.id}_${new Date(ev.inicioQueda).toLocaleDateString("sv-SE")}.html`; a.click();
}

// Núcleo: monta o HTML profissional do relatório de energia a partir de uma
// lista já filtrada de eventos. Reutilizado por período e por seleção manual.
// Relatório por período/seleção: padrão Moked em ./relatorios/energiaRelatorio.js

function baixarHtml(html, nomeArquivo){
  const blob = new Blob([htmlComTituloPadrao(html)],{type:"text/html"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=nomeArquivo; a.click();
}

// PDF por período (dias=null → completo)
function gerarPdfPeriodo(project, eventos, dias, label, interno=false){
  const completo = dias==null;
  const corte = completo ? 0 : Date.now() - dias*86400000;
  const lista = eventos.filter(e=>e.inicioQueda && (completo || new Date(e.inicioQueda).getTime()>=corte));
  const subtitulo = completo ? "Histórico completo" : `Últimos ${dias} dias`;
  const { html } = montarRelatorioEnergia(project, lista, { subtitulo, interno });
  baixarHtml(html, `energia_${label.toLowerCase().replace(/\s+/g,"_")}_${project.id}_${new Date().toLocaleDateString("sv-SE")}.html`);
}

// PDF por seleção manual de ocorrências
function gerarPdfSelecao(project, eventos, ids, interno=false){
  const lista = eventos.filter(e=>ids.includes(e.id));
  const subtitulo = `Seleção manual · ${lista.length} de ${eventos.length}`;
  const { html } = montarRelatorioEnergia(project, lista, { subtitulo, interno });
  baixarHtml(html, `energia_selecao_${project.id}_${new Date().toLocaleDateString("sv-SE")}.html`);
}

function getStyles(dark){
  return {
    page:{minHeight:"100vh",background:dark?"#05070f":"#f1f5f9",display:"flex",justifyContent:"center",padding:"0 0 90px",fontFamily:"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,system-ui,sans-serif"},
    wrap:{width:"100%",maxWidth:480,display:"flex",flexDirection:"column",position:"relative"},
    card:{background:dark?"#10162b":"#fff",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,borderRadius:16,padding:"14px 16px"},
    btn:{background:`linear-gradient(135deg,${COR.red},#c23a37)`,color:"#fff",border:"none",borderRadius:14,padding:"15px 16px",fontSize:15,fontWeight:800,cursor:"pointer",width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8},
    btnSec:{background:dark?"#10162b":"#f8fafc",color:dark?"#eef1fa":"#475569",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,borderRadius:12,padding:"13px 16px",fontSize:14,fontWeight:700,cursor:"pointer",width:"100%",display:"flex",alignItems:"center",justifyContent:"center"},
    btnSm:{background:dark?"#151c36":"#f8fafc",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:dark?"#eef1fa":"#475569",borderRadius:6,padding:"5px 10px",fontSize:11,cursor:"pointer",fontWeight:700},
    backBtn:{width:42,height:42,borderRadius:12,background:dark?"#10162b":"#fff",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:dark?"#eef1fa":"#0f172a",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0},
    inp:{width:"100%",background:dark?"#05070f":"#fff",border:`1px solid ${dark?"#232b4a":"#cbd5e1"}`,borderRadius:12,color:dark?"#eef1fa":"#1e293b",padding:"13px 14px",fontSize:15,boxSizing:"border-box",outline:"none"},
    lbl:{display:"block",fontSize:12,color:dark?"#8f97b5":"#64748b",fontWeight:700,marginBottom:6,textTransform:"uppercase",letterSpacing:.6},
    txt:{color:dark?"#eef1fa":"#0f172a",fontWeight:700}, txt2:{color:dark?"#8f97b5":"#64748b",fontWeight:500},
  };
}

function Toggle({ value, onChange, disabled, dark }){
  return (
    <button disabled={disabled} onClick={()=>!disabled&&onChange(!value)}
      style={{width:46,height:27,borderRadius:14,border:"none",cursor:disabled?"default":"pointer",flexShrink:0,
        background:value?COR.green:(dark?"#232b4a":"#cbd5e1"),position:"relative",transition:"background .2s",opacity:disabled?.6:1}}>
      <div style={{width:21,height:21,borderRadius:"50%",background:"#fff",position:"absolute",top:3,left:value?22:3,transition:"left .2s"}}/>
    </button>
  );
}

function PinGate({ project, onSuccess, onBack, dark }){
  const S = getStyles(dark);
  const [mode,setMode]=useState(null); const [pin,setPin]=useState(""); const [err,setErr]=useState(false);
  const tryPin=async ()=>{ const level=await checkPin(pin,{projectId:project?.id}); if(level) { onSuccess(level === 'demo' ? 'admin' : level); } else setErr(true); };
  return (
    <div style={{...S.page,alignItems:"center",justifyContent:"center"}}>
      <div style={{...S.card,maxWidth:320,width:"100%",margin:16,textAlign:"center"}}>
        <div style={{fontSize:32,marginBottom:8}}><Ico n="raio"/></div>
        <div style={{fontSize:16,fontWeight:800,...S.txt,marginBottom:4}}>Ocorrências de Energia</div>
        <div style={{fontSize:12,...S.txt2,marginBottom:20}}>{project.id} · {project.name}</div>
        {!mode ? (
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <button onClick={()=>setMode("lider")} style={{...S.btn,fontSize:13}}><Ico n="capacete"/> Acesso Líder</button>
            <button onClick={()=>setMode("admin")} style={{...S.btnSec,fontSize:13,color:COR.amber,borderColor:"#f5b94255"}}><Ico n="chave"/> Acesso Gerencial</button>
            <button onClick={onBack} style={{...S.btnSec,fontSize:13,marginTop:4}}>← Voltar</button>
          </div>
        ) : (
          <>
            <div style={{fontSize:12,...S.txt2,marginBottom:12}}>{mode==="lider"?"PIN do projeto":"PIN gerencial"}</div>
            <input type="password" inputMode="numeric" placeholder="PIN" maxLength={8} value={pin}
              onChange={e=>{setPin(e.target.value);setErr(false);}} onKeyDown={e=>{if(e.key==="Enter") tryPin();}}
              style={{...S.inp,textAlign:"center",fontSize:22,letterSpacing:10,marginBottom:8}}/>
            {err&&<div role="alert" style={{fontSize:12,color:COR.red,marginBottom:8}}>PIN incorreto</div>}
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>{setMode(null);setPin("");setErr(false);}} style={{...S.btnSec,flex:1,fontSize:13}}>← Voltar</button>
              <button onClick={tryPin} style={{...S.btn,flex:1,fontSize:13}}>Entrar</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Toast simples (feedback de ações rápidas)
function Toast({ msg, dark }){
  if(!msg) return null;
  return (
    <div style={{position:"fixed",left:"50%",bottom:24,transform:"translateX(-50%)",background:dark?"#1c2444":"#1e293b",
      color:"#eef1fa",padding:"11px 18px",borderRadius:12,fontSize:13.5,fontWeight:600,zIndex:999,whiteSpace:"nowrap",
      boxShadow:"0 8px 24px rgba(0,0,0,.35)"}}>{msg}</div>
  );
}

// ── Bottom sheet de edição dos dados do condomínio
function EditSheet({ cfgForm, setCfgForm, erro, onSave, onClose, saving, dark, S }){
  return (
    <>
      <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.55)",zIndex:40}}/>
      <div style={{position:"fixed",left:0,right:0,bottom:0,maxWidth:480,margin:"0 auto",background:dark?"#131a33":"#fff",
        borderRadius:"22px 22px 0 0",padding:"10px 18px 24px",zIndex:41,borderTop:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,
        maxHeight:"85vh",overflowY:"auto"}}>
        <div style={{width:42,height:5,borderRadius:99,background:dark?"#232b4a":"#e2e8f0",margin:"6px auto 16px"}}/>
        <div style={{fontSize:17,fontWeight:800,...S.txt,marginBottom:14}}>Editar dados do condomínio</div>
        <label style={S.lbl}>Concessionária *</label>
        <input value={cfgForm.concessionaria||""} onChange={e=>setCfgForm(f=>({...f,concessionaria:e.target.value}))} placeholder="Ex: Enel" style={{...S.inp,marginBottom:12}}/>
        <label style={S.lbl}>Telefone (0800) *</label>
        <input value={cfgForm.telefoneConcessionaria||""} onChange={e=>setCfgForm(f=>({...f,telefoneConcessionaria:e.target.value}))} placeholder="0800..." style={{...S.inp,marginBottom:12}}/>
        <label style={S.lbl}>CNPJ *</label>
        <input value={cfgForm.cnpj||""} onChange={e=>setCfgForm(f=>({...f,cnpj:e.target.value}))} placeholder="00.000.000/0000-00" style={{...S.inp,marginBottom:12}}/>
        <label style={S.lbl}>Nº da instalação *</label>
        <input value={cfgForm.numeroInstalacao||""} onChange={e=>setCfgForm(f=>({...f,numeroInstalacao:e.target.value}))} placeholder="Ex: 123456789" style={{...S.inp,marginBottom:12}}/>
        <label style={S.lbl}>Endereço *</label>
        <input value={cfgForm.endereco||""} onChange={e=>setCfgForm(f=>({...f,endereco:e.target.value}))} placeholder="Rua, número, bairro, cidade" style={{...S.inp,marginBottom:12}}/>
        <label style={S.lbl}>Empresa de Manutenção (opcional)</label>
        <input value={cfgForm.empresaManutencao||""} onChange={e=>setCfgForm(f=>({...f,empresaManutencao:e.target.value}))} placeholder="Ex: Álamo" style={S.inp}/>
        {erro && <div role="alert" style={{fontSize:12,color:COR.red,marginTop:10,textAlign:"center"}}>{erro}</div>}
        <button onClick={onSave} disabled={saving} style={{width:"100%",marginTop:18,padding:15,borderRadius:13,border:"none",background:COR.purple,color:"#fff",fontSize:15.5,fontWeight:800,cursor:"pointer"}}>
          {saving?"Salvando…":"Salvar alterações"}
        </button>
      </div>
    </>
  );
}

// ── Modal: quem solicitou o abastecimento avulso ─────────────────────────
function DieselAvulsoModal({ dark, onConfirm, onCancel }){
  const [quem, setQuem] = useState("");
  const [papel, setPapel] = useState("Segurança");
  const papeis = ["Segurança","Manutencista","Facilities","Gerência"];
  const txt=dark?"#e8ecf5":"#0f172a", txt2=dark?"#94a3b8":"#64748b", card=dark?"#0b1220":"#fff";
  const podeOk = quem.trim().length>=3;
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.6)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:16}}>
      <div style={{background:card,borderRadius:14,padding:"20px 18px",width:"100%",maxWidth:410,border:`1px solid ${dark?"#1e293b":"#e2e8f0"}`}}>
        <div style={{fontSize:16,fontWeight:800,color:txt,marginBottom:4}}><Ico n="combustivel"/> Solicitar diesel (sem queda)</div>
        <div style={{fontSize:12,color:txt2,marginBottom:14}}>Informe quem está solicitando o abastecimento.</div>
        <div style={{fontSize:12,fontWeight:700,color:txt,marginBottom:6}}>Função</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:12}}>
          {papeis.map(p=>(
            <button key={p} onClick={()=>setPapel(p)} style={{background:papel===p?"#8b7cf6":"transparent",border:`1px solid ${papel===p?"#8b7cf6":(dark?"#1e293b":"#cbd5e1")}`,color:papel===p?"#fff":txt2,borderRadius:7,padding:"7px 11px",fontSize:11.5,fontWeight:700,cursor:"pointer"}}>{p}</button>
          ))}
        </div>
        <div style={{fontSize:12,fontWeight:700,color:txt,marginBottom:6}}>Nome do solicitante</div>
        <input value={quem} onChange={e=>setQuem(e.target.value)} placeholder="Nome de quem solicitou"
          style={{width:"100%",background:dark?"#0f172a":"#f8fafc",border:`1px solid ${dark?"#1e293b":"#cbd5e1"}`,borderRadius:8,padding:"9px 11px",fontSize:14,color:txt,marginBottom:16,boxSizing:"border-box"}}/>
        <div style={{display:"flex",gap:8}}>
          <button onClick={onCancel} style={{flex:1,background:"transparent",border:`1px solid ${dark?"#1e293b":"#cbd5e1"}`,color:txt2,borderRadius:8,padding:"11px",fontSize:13,fontWeight:700,cursor:"pointer"}}>Cancelar</button>
          <button disabled={!podeOk} onClick={()=>podeOk&&onConfirm(`${papel} — ${quem.trim()}`)}
            style={{flex:1,background:podeOk?"linear-gradient(135deg,#8b7cf6,#6d28d9)":"#1e293b",border:"none",color:podeOk?"#fff":"#475569",borderRadius:8,padding:"11px",fontSize:13,fontWeight:700,cursor:podeOk?"pointer":"not-allowed"}}>Abrir solicitação</button>
        </div>
      </div>
    </div>
  );
}

// ── Timeline do fluxo de diesel dentro da ocorrência em aberto ───────────
function DieselFluxo({ evento, agora, dark, fornSel, setFornSel, onContato, onEntrega, onFinalizar }){
  const aberto = evento;
  const d = aberto.diesel || {};
  const janela = dieselJanelaAgora();
  const [cascataAberta, setCascataAberta] = useState(false);
  const [litros, setLitros] = useState("");
  const [descricao, setDescricao] = useState("");
  const [foto, setFoto] = useState(null);

  const passo1Feito = !!d.contatoEfetuadoEm;
  const passo2Feito = !!d.entregaChegouEm;
  const passo3Feito = !!d.abastecimentoCompletoEm;

  const addFotoDiesel = async (file) => {
    if(!file) return;
    const b64 = await comprimirFoto(file);
    if(b64) setFoto(b64);
  };

  const stepStyle = (ativo, feito) => ({
    position:"relative", marginBottom:10, background:dark?"#10162b":"#f8fafc",
    border:`1px solid ${feito?"#3fbf7f44":ativo?"#8b7cf655":(dark?"#1c2438":"#e2e8f0")}`,
    borderRadius:12, padding:"12px 13px", opacity: (ativo||feito)?1:.5
  });
  const dotStyle = (ativo, feito) => ({
    position:"absolute", left:-29, top:13, width:22, height:22, borderRadius:"50%",
    background:feito?"#3fbf7f":ativo?"#8b7cf6":"#1c2438", border:`2px solid ${feito?"#3fbf7f":ativo?"#8b7cf6":"#2a3450"}`,
    display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:900, color:feito||ativo?"#fff":"#64748b"
  });

  return (
    <div style={{marginTop:16,paddingTop:14,borderTop:`1px solid ${COR.redBorder}`}}>
      <div style={{fontSize:11,fontWeight:700,letterSpacing:.6,textTransform:"uppercase",color:COR.amber,marginBottom:4}}><Ico n="combustivel"/> Abastecimento de diesel</div>
      <div style={{fontSize:10.5,padding:"7px 10px",borderRadius:8,marginBottom:12,fontWeight:600,
        background:janela.liberada?"rgba(63,191,127,.1)":"rgba(245,185,66,.1)",
        color:janela.liberada?COR.green:COR.amber,border:`1px solid ${janela.liberada?"#2a5c42":"#7a5c1a"}`}}>
        {janela.label}
      </div>

      <div style={{position:"relative",paddingLeft:32}}>
        <div style={{position:"absolute",left:10,top:6,bottom:6,width:2,background:dark?"#1c2438":"#e2e8f0"}}/>

        {/* PASSO 1 — solicitar diesel */}
        <div style={stepStyle(!passo1Feito, passo1Feito)}>
          <div style={dotStyle(!passo1Feito, passo1Feito)}>{passo1Feito?<><Ico n="check"/></>:"1"}</div>
          <div style={{fontSize:13,fontWeight:700,color:dark?"#e8ecf5":"#0f172a"}}>Solicitar diesel ao fornecedor</div>
          {passo1Feito ? (
            <div style={{fontSize:11,color:"#94a3b8",marginTop:3}}>
              {d.fornecedor?.nome} · contato às {fmtHora(d.contatoEfetuadoEm)}
            </div>
          ) : (janela.liberada || aberto.tipoRegistro==="diesel_avulso") ? (
            <>
              <button onClick={()=>setCascataAberta(v=>!v)} style={{width:"100%",marginTop:8,padding:"9px",borderRadius:8,border:`1px solid ${COR.purple}55`,background:"transparent",color:COR.purple,fontSize:12.5,fontWeight:700,cursor:"pointer"}}>
                <Ico n="combustivel"/> Fornecedor de diesel ▾
              </button>
              {cascataAberta && (
                <div style={{marginTop:6}}>
                  {DIESEL_FORNECEDORES.map(f=>(
                    <div key={f.nome} onClick={()=>setFornSel(f)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",background:dark?"#0d1424":"#fff",border:`1px solid ${fornSel?.nome===f.nome?"#3fbf7f":(dark?"#1c2438":"#e2e8f0")}`,borderRadius:9,padding:"9px 12px",marginBottom:6,cursor:"pointer"}}>
                      <span style={{fontSize:12.5,fontWeight:700,color:dark?"#e8ecf5":"#0f172a"}}>{fornSel?.nome===f.nome?<><Ico n="check"/>{" "}</>:""}{f.nome}</span>
                      <a href={`tel:${f.telefone}`} onClick={e=>e.stopPropagation()} style={{fontSize:12,color:COR.green,fontWeight:700,textDecoration:"none"}}><Ico n="telefone"/> {f.exibicao}</a>
                    </div>
                  ))}
                  {fornSel && (
                    <button onClick={()=>onContato(aberto.id, fornSel)} style={{width:"100%",marginTop:4,padding:"10px",borderRadius:8,border:"none",background:COR.green,color:"#fff",fontSize:12.5,fontWeight:700,cursor:"pointer"}}>
                      <Ico n="check"/> Contato efetuado → cravar horário e iniciar contagem
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div style={{fontSize:11,color:COR.amber,marginTop:6}}>Registro apenas — acionamento é da Manutenção neste horário.</div>
          )}
        </div>

        {/* PASSO 2 — aguardando entrega (cronômetro do diesel) */}
        {passo1Feito && (
          <div style={stepStyle(!passo2Feito, passo2Feito)}>
            <div style={dotStyle(!passo2Feito, passo2Feito)}>{passo2Feito?<><Ico n="check"/></>:"2"}</div>
            <div style={{fontSize:13,fontWeight:700,color:dark?"#e8ecf5":"#0f172a"}}>Aguardando entrega</div>
            <div style={{background:dark?"#1a1000":"#fffbeb",border:`1px solid ${dark?"#7a5c1a":"#fde68a"}`,borderRadius:10,padding:10,marginTop:8,textAlign:"center"}}>
              <div style={{fontSize:9.5,color:COR.amber,textTransform:"uppercase",letterSpacing:.5,fontWeight:700}}><Ico n="cronometro"/> Tempo de resposta (contato → chegada)</div>
              <div style={{fontSize:22,fontWeight:900,color:COR.amber,fontVariantNumeric:"tabular-nums"}}>
                {dieselFmtDur(d.contatoEfetuadoEm, passo2Feito?new Date(d.entregaChegouEm).getTime():agora)}
              </div>
            </div>
            {passo2Feito ? (
              <div style={{fontSize:11,color:"#94a3b8",marginTop:6}}>Entrega chegou às {fmtHora(d.entregaChegouEm)}</div>
            ) : (
              <button onClick={()=>onEntrega(aberto.id)} style={{width:"100%",marginTop:8,padding:"10px",borderRadius:8,border:"none",background:COR.green,color:"#fff",fontSize:12.5,fontWeight:700,cursor:"pointer"}}>
                <Ico n="caminhao"/> Entrega chegou → cravar horário
              </button>
            )}
          </div>
        )}

        {/* PASSO 3 — abastecimento */}
        {passo2Feito && (
          <div style={stepStyle(!passo3Feito, passo3Feito)}>
            <div style={dotStyle(!passo3Feito, passo3Feito)}>{passo3Feito?<><Ico n="check"/></>:"3"}</div>
            <div style={{fontSize:13,fontWeight:700,color:dark?"#e8ecf5":"#0f172a"}}>Abastecimento</div>
            {passo3Feito ? (
              <div style={{fontSize:11,color:"#94a3b8",marginTop:4}}>
                {d.litros?`${d.litros} · `:""}{d.descricao||"Concluído"} · finalizado às {fmtHora(d.abastecimentoCompletoEm)}
              </div>
            ) : (
              <>
                <input value={litros} onChange={e=>setLitros(e.target.value)} placeholder="Quantidade de litros (ex.: 800L)"
                  style={{width:"100%",background:dark?"#0d1424":"#fff",border:`1px solid ${dark?"#1c2438":"#e2e8f0"}`,borderRadius:8,padding:"9px",color:dark?"#e8ecf5":"#0f172a",fontSize:13,marginTop:8,boxSizing:"border-box"}}/>
                <textarea value={descricao} onChange={e=>setDescricao(e.target.value)} rows={2} placeholder="Todos abastecidos · ou 'só Gerador 03' · 'Gerador 07 não precisou'"
                  style={{width:"100%",background:dark?"#0d1424":"#fff",border:`1px solid ${dark?"#1c2438":"#e2e8f0"}`,borderRadius:8,padding:"9px",color:dark?"#e8ecf5":"#0f172a",fontSize:13,marginTop:7,resize:"vertical",fontFamily:"inherit",boxSizing:"border-box"}}/>
                {foto ? (
                  <div style={{position:"relative",width:80,height:80,marginTop:8}}>
                    <img src={foto} alt="" style={{width:80,height:80,objectFit:"cover",borderRadius:8}}/>
                    <button onClick={()=>setFoto(null)} style={{position:"absolute",top:-6,right:-6,background:COR.red,color:"#fff",border:"none",borderRadius:"50%",width:20,height:20,fontSize:11,cursor:"pointer"}}>×</button>
                  </div>
                ) : (
                  <label style={{display:"block",marginTop:8,padding:"12px",borderRadius:10,border:`1.5px dashed ${dark?"#2a3450":"#cbd5e1"}`,textAlign:"center",fontSize:12,color:"#64748b",cursor:"pointer"}}>
                    <Ico n="camera"/> Foto da bomba do caminhão (1)
                    <input type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={e=>{addFotoDiesel(e.target.files?.[0]);e.target.value="";}}/>
                  </label>
                )}
                <button onClick={()=>onFinalizar(aberto.id,litros,descricao,foto)} style={{width:"100%",marginTop:8,padding:"11px",borderRadius:8,border:"none",background:COR.green,color:"#fff",fontSize:12.5,fontWeight:800,cursor:"pointer"}}>
                  <Ico n="check"/> Finalizar abastecimento → para cronômetro do diesel
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <div style={{fontSize:10,color:"#94a3b8",textAlign:"center",marginTop:4}}>
        A queda de energia continua em aberto até você registrar o restabelecimento acima.
      </div>
    </div>
  );
}

export default function EnergiaOcorrencias({ project, onBack, dark, onToggleTheme, sharedAuth, onAuthGranted }){
  const [relInterno, setRelInterno] = useState(false);   // relatório com a conferência do registro (versão interna)
  const S = getStyles(dark);
  const [authLevel,setAuthLevel]=useState(()=>sharedAuth||getAccess(project?.id)||null);
  const [screen,setScreen]=useState(()=>(sharedAuth||getAccess(project?.id))?"home":"pin"); // pin|home|concluir|detalhe
  const [data,setData]=useState({config:{},eventos:[]});
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [agora,setAgora]=useState(Date.now());
  const [toastMsg,setToastMsg]=useState(null);
  const adminAuth = authLevel==="admin";
  const liderAuth = authLevel==="lider" || authLevel==="admin";

  const [condAberto,setCondAberto]=useState(false);
  const [showSheet,setShowSheet]=useState(false);
  const [verTodos,setVerTodos]=useState(false);
  const [modoSel,setModoSel]=useState(false); // modo seleção de ocorrências p/ PDF
  const [selPDF,setSelPDF]=useState([]);       // ids selecionados
  const dieselOn = DIESEL_ELIGIBLE.includes(project?.id);
  const [dieselFornSel,setDieselFornSel]=useState(null); // fornecedor selecionado (cascata)
  const [dieselAvulsoModal,setDieselAvulsoModal]=useState(false); // modal "quem solicitou"
  const [cfgForm,setCfgForm]=useState({});
  const [form,setForm]=useState({});
  const [erro,setErro]=useState(null);
  const [editandoId,setEditandoId]=useState(null);
  const [viewId,setViewId]=useState(null);
  const [confirmDelId,setConfirmDelId]=useState(null);
  const [modoRegistro,setModoRegistro]=useState(false); // mostra card de hora antes de registrar a queda
  const [horaQueda,setHoraQueda]=useState("");          // "HH:MM" da queda (registro/edição)
  const [horaRetorno,setHoraRetorno]=useState("");      // "HH:MM" do retorno (conclusão/edição)

  useEffect(()=>{ loadEnergia(project.id).then(d=>{setData(d);setLoading(false);}); },[project.id]);
  useEffect(()=>{ const t=setInterval(()=>setAgora(Date.now()),15000); return ()=>clearInterval(t); },[]);
  useEffect(()=>{ if(!toastMsg) return; const t=setTimeout(()=>setToastMsg(null),2200); return ()=>clearTimeout(t); },[toastMsg]);

  const eventos = data.eventos||[];
  const aberto = eventos.find(e=>!e.concluido && e.tipoRegistro!=="diesel_avulso");
  // Chamados de diesel ainda pendentes: (a) quedas com diesel acionado mas sem
  // abastecimento completo, e (b) solicitações avulsas ainda não finalizadas
  // (mesmo antes de escolher a empresa, para o passo 1 aparecer).
  const dieselPendentes = eventos.filter(e=>{
    if(aberto && e.id===aberto.id) return false; // o da queda aberta aparece no cartão dela
    const dz = e.diesel || {};
    if(dz.abastecimentoCompletoEm) return false; // já finalizado
    if(e.tipoRegistro==="diesel_avulso") return true; // avulso sempre aparece até finalizar
    return dz.acionado; // queda: só se o diesel foi acionado
  });
  const concluidos = [...eventos].filter(e=>{
    // Avulsos: só aparecem no histórico depois de finalizados (senão estão no cartão pendente).
    if(e.tipoRegistro==="diesel_avulso") return !!(e.diesel && e.diesel.abastecimentoCompletoEm);
    return e.concluido;
  }).sort((a,b)=>(b.inicioQueda||"").localeCompare(a.inicioQueda||""));
  const ultimaConcluida = concluidos[0];
  const baseContagem = ultimaConcluida?.fimQueda || data.config?.monitorandoDesde || null;
  const diasSemQueda = baseContagem ? Math.floor((agora-new Date(baseContagem).getTime())/86400000) : null;

  const persist = async (next) => { setSaving(true); setData(next); await saveEnergia(project.id,next); setSaving(false); };

  const abrirRegistro = () => { setHoraQueda(isoParaHoraLocal(null)); setModoRegistro(true); };
  const registrarQueda = async () => {
    const inicioIso = horaLocalParaIso(horaQueda, null);
    const ev = { id:newId(), inicioQueda:inicioIso, turnoInicio:turnoAgora(), turno:turnoAgora(), concluido:false, arquivado:false, criadoEm:new Date().toISOString() };
    await persist({ ...data, eventos:[...eventos, ev] });
    setModoRegistro(false);
    setToastMsg("Queda registrada — em aberto ⏳");
  };

  // ── Fluxo diesel: grava de forma aditiva o objeto `diesel` num evento.
  // Aceita eventId para funcionar mesmo após a queda ser concluída (diesel
  // pendente) e para solicitações avulsas.
  const patchDiesel = async (eventId, patch) => {
    const alvo = eventId || aberto?.id;
    if(!alvo) return;
    await persist({ ...data, eventos:eventos.map(e=>e.id===alvo?{...e, diesel:{...(e.diesel||{}), ...patch}}:e) });
  };
  const dieselContatoEfetuado = async (eventId, forn) => {
    const f = forn || dieselFornSel;
    if(!f) return;
    await patchDiesel(eventId, {
      acionado:true,
      fornecedor:{ nome:f.nome, telefone:f.exibicao },
      janela:dieselJanelaAgora().tipo,
      acionadoPor: (sharedAuth?.nome)||"Segurança",
      contatoEfetuadoEm:new Date().toISOString(),
    });
    setToastMsg("Contato efetuado — cronômetro do diesel iniciado ⛽");
  };
  const dieselEntregaChegou = async (eventId) => {
    await patchDiesel(eventId, { entregaChegouEm:new Date().toISOString() });
    setToastMsg("Entrega registrada 🚚");
  };
  const dieselFinalizar = async (eventId, litros, descricao, foto) => {
    await patchDiesel(eventId, {
      abastecimentoCompletoEm:new Date().toISOString(),
      litros: litros||"", descricao: descricao||"", foto: foto||null,
      status:"completed",
    });
    setToastMsg("Abastecimento finalizado ✓");
  };
  // Solicitação avulsa de diesel (sem queda de energia vinculada).
  const registrarDieselAvulso = async () => {
    // Impede abrir mais de uma solicitação avulsa ao mesmo tempo.
    const jaAberto = eventos.some(e=>e.tipoRegistro==="diesel_avulso" && !(e.diesel&&e.diesel.abastecimentoCompletoEm));
    if(jaAberto){ setToastMsg("Já existe uma solicitação de diesel em andamento ⛽"); return; }
    setDieselAvulsoModal(true);
  };
  // Confirma a solicitação avulsa após informar quem solicitou.
  const confirmarDieselAvulso = async (solicitante) => {
    const ev = {
      id:newId(), tipoRegistro:"diesel_avulso", concluido:true,
      inicioQueda:new Date().toISOString(), // usado só para ordenação no histórico
      turno:turnoAgora(), criadoEm:new Date().toISOString(), arquivado:false,
      diesel:{ acionado:false, solicitante: solicitante||"" },
    };
    await persist({ ...data, eventos:[...eventos, ev] });
    setDieselAvulsoModal(false);
    setToastMsg("Solicitação de diesel aberta ⛽");
  };

  const abrirConcluir = () => {
    setEditandoId(null);
    setHoraRetorno(isoParaHoraLocal(null));
    setForm({ protocolo:"", operador:"", gerador:"", obsGerador:"", manutencista:false, impactoOperacao:false, obsImpacto:"", inquilinoImpactado:false, inquilinosAfetados:"", obs:"", foto:null });
    setErro(null); setScreen("concluir");
  };
  const abrirEdicao = (ev) => {
    setEditandoId(ev.id);
    setHoraQueda(isoParaHoraLocal(ev.inicioQueda));
    setHoraRetorno(ev.fimQueda ? isoParaHoraLocal(ev.fimQueda) : "");
    setForm({ protocolo:ev.protocolo||"", operador:ev.operador||"", gerador:ev.gerador||"", obsGerador:ev.obsGerador||"",
      manutencista:!!ev.manutencista, impactoOperacao:!!ev.impactoOperacao, obsImpacto:ev.obsImpacto||"",
      inquilinoImpactado:!!ev.inquilinoImpactado, inquilinosAfetados:ev.inquilinosAfetados||"", obs:ev.obs||"", foto:ev.foto||null });
    setErro(null); setScreen("concluir");
  };
  const addFoto = async (file) => {
    if(!file) return;
    const b64 = await comprimirFoto(file);
    if(b64) setForm(f=>({...f,foto:b64})); else setErro("Não consegui processar essa foto.");
  };
  const concluir = async () => {
    if(!form.operador.trim()){ setErro("Informe o nome do operador."); return; }
    if(!form.gerador){ setErro("Informe se o gerador foi acionado."); return; }
    if(form.gerador!=="sim" && !form.obsGerador.trim()){ setErro("Explique por que o gerador não foi acionado."); return; }
    if(form.impactoOperacao && !form.obsImpacto.trim()){ setErro("Descreva o impacto na operação."); return; }
    if(form.inquilinoImpactado && !form.inquilinosAfetados.trim()){ setErro("Informe qual(is) inquilino(s) foi(ram) impactado(s)."); return; }
    if(editandoId){
      const evAntigo = eventos.find(e=>e.id===editandoId) || {};
      const novoInicio = horaLocalParaIso(horaQueda, evAntigo.inicioQueda);
      const novoFim = evAntigo.fimQueda!==undefined && evAntigo.fimQueda!==null && horaRetorno
        ? horaLocalParaIso(horaRetorno, evAntigo.fimQueda)
        : (horaRetorno ? horaLocalParaIso(horaRetorno, evAntigo.inicioQueda) : evAntigo.fimQueda);
      await persist({ ...data, eventos:eventos.map(e=>e.id===editandoId?{...e,...form,inicioQueda:novoInicio,fimQueda:novoFim}:e) });
      setToastMsg("Alterações salvas ✅");
    } else {
      let fimIso = horaLocalParaIso(horaRetorno, aberto.inicioQueda);
      // Virada de dia: se o retorno ficou antes do início, é no dia seguinte.
      if(new Date(fimIso).getTime() < new Date(aberto.inicioQueda).getTime()){
        fimIso = new Date(new Date(fimIso).getTime() + 86400000).toISOString();
      }
      const evFinal = { ...aberto, ...form, fimQueda:fimIso, turnoFim:turnoAgora(), concluido:true };
      await persist({ ...data, eventos:eventos.map(e=>e.id===aberto.id?evFinal:e) });
      setToastMsg("Ocorrência concluída ✅");
    }
    setEditandoId(null);
    setScreen("home");
  };
  const arquivar = async (id) => { await persist({ ...data, eventos:eventos.map(e=>e.id===id?{...e,arquivado:true}:e) }); setToastMsg("Arquivada 📥"); setScreen("home"); };
  const excluirEvento = async (id) => { await persist({ ...data, eventos:eventos.filter(e=>e.id!==id) }); setConfirmDelId(null); setScreen("home"); setToastMsg("Registro excluído"); };

  const abrirSheet = () => { setCfgForm({...data.config}); setErro(null); setShowSheet(true); };
  const salvarConfig = async () => {
    if(!cfgForm.concessionaria?.trim()){ setErro("Informe a concessionária."); return; }
    if(!cfgForm.telefoneConcessionaria?.trim()){ setErro("Informe o telefone da concessionária."); return; }
    if(!cfgForm.cnpj?.trim()){ setErro("Informe o CNPJ do condomínio."); return; }
    if(!cfgForm.numeroInstalacao?.trim()){ setErro("Informe o número de instalação."); return; }
    if(!cfgForm.endereco?.trim()){ setErro("Informe o endereço do condomínio."); return; }
    const cfgFinal = data.config?.monitorandoDesde ? cfgForm : { ...cfgForm, monitorandoDesde:new Date().toISOString() };
    await persist({ ...data, config:cfgFinal });
    setShowSheet(false);
    setToastMsg("Dados salvos ✅");
  };

  if(screen==="pin") return <PinGate project={project} dark={dark} onBack={onBack} onSuccess={(l)=>{grantSession(l,project.id);setAuthLevel(l);setScreen("home");onAuthGranted?.(l);}}/>;
  if(loading) return <div style={{...S.page,alignItems:"center",justifyContent:"center"}}><div style={{...S.txt2,fontSize:13}}>Carregando…</div></div>;

  const Header = (
    <div style={{display:"flex",alignItems:"center",gap:12,padding:"16px 14px 14px"}}>
      <button onClick={()=>{ if(screen==="home") onBack(); else setScreen("home"); }} style={S.backBtn}>←</button>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:19,fontWeight:700,...S.txt}}><Ico n="raio"/> Ocorrências de Energia</div>
        <div style={{fontSize:12.5,...S.txt2,fontWeight:500}}>{project.id} · {project.name}</div>
      </div>
      {onToggleTheme && <button onClick={onToggleTheme} style={S.btnSm}>{iconeTema()}</button>}
    </div>
  );

  // ── Concluir / Editar
  if(screen==="concluir" && (aberto || editandoId)) return (
    <div style={S.page}><div style={S.wrap}>
      {Header}
      <div style={{padding:"0 14px",display:"flex",flexDirection:"column",gap:10}}>
        <div style={S.card}>
          <div style={{fontSize:15,fontWeight:800,...S.txt}}>{editandoId?<><Ico n="editar"/>{" Editando ocorrência"}</>:<><Ico n="checkCirculo"/>{" Voltou a energia"}</>}</div>
          {editandoId ? (
            <div style={{fontSize:12,...S.txt2,marginTop:2}}>{(()=>{const ev=eventos.find(e=>e.id===editandoId);return ev?`Queda de ${fmtDataHora(ev.inicioQueda)} até ${fmtDataHora(ev.fimQueda)}`:"";})()}</div>
          ) : (
            <div style={{fontSize:12,...S.txt2,marginTop:2}}>Queda iniciada em {fmtDataHora(aberto.inicioQueda)} · retorno registrado agora ({fmtHora(new Date().toISOString())})</div>
          )}
          <div style={{display:"grid",gridTemplateColumns:editandoId?"1fr 1fr":"1fr",gap:10,marginTop:12}}>
            {editandoId && (
              <div>
                <label style={S.lbl}>Hora da queda</label>
                <input type="time" value={horaQueda} onChange={e=>setHoraQueda(e.target.value)} style={{...S.inp,marginTop:6}}/>
              </div>
            )}
            <div>
              <label style={S.lbl}>Hora do retorno</label>
              <input type="time" value={horaRetorno} onChange={e=>setHoraRetorno(e.target.value)} style={{...S.inp,marginTop:6}}/>
            </div>
          </div>
        </div>
        <div style={S.card}>
          <label style={S.lbl}>Operador</label>
          <input value={form.operador} onChange={e=>{setForm(f=>({...f,operador:e.target.value}));setErro(null);}} placeholder="Seu nome" style={{...S.inp,marginBottom:12}}/>
          <label style={S.lbl}>Protocolo junto à concessionária</label>
          <input value={form.protocolo} onChange={e=>setForm(f=>({...f,protocolo:e.target.value}))} placeholder="Nº do protocolo (opcional)" style={S.inp}/>
        </div>
        <div style={S.card}>
          <label style={S.lbl}>Gerador foi acionado?</label>
          <div style={{display:"flex",gap:8,marginTop:8}}>
            <button onClick={()=>{setForm(f=>({...f,gerador:"sim"}));setErro(null);}}
              style={{flex:1,padding:"12px",borderRadius:11,fontWeight:900,fontSize:14,cursor:"pointer",
                border:`2px solid ${form.gerador==="sim"?COR.green:(dark?"#232b4a":"#e2e8f0")}`,
                background:form.gerador==="sim"?COR.green:(dark?"#151c36":"#fff"),
                color:form.gerador==="sim"?"#04140b":(dark?"#eef1fa":"#475569")}}><Ico n="checkCirculo"/> Sim</button>
            <button onClick={()=>{setForm(f=>({...f,gerador:"nao"}));setErro(null);}}
              style={{flex:1,padding:"12px",borderRadius:11,fontWeight:900,fontSize:14,cursor:"pointer",
                border:`2px solid ${form.gerador==="nao"?COR.red:(dark?"#232b4a":"#e2e8f0")}`,
                background:form.gerador==="nao"?COR.red:(dark?"#151c36":"#fff"),
                color:form.gerador==="nao"?"#2a0303":(dark?"#eef1fa":"#475569")}}><Ico n="xCirculo"/> Não</button>
          </div>
          {form.gerador==="nao" && (
            <input value={form.obsGerador} onChange={e=>{setForm(f=>({...f,obsGerador:e.target.value}));setErro(null);}} placeholder="Por que não acionou? Qual o impacto?" style={{...S.inp,marginTop:10,fontSize:13}}/>
          )}
        </div>
        <div style={S.card}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <label style={S.lbl}>Manutencista acionado?</label>
            <Toggle value={form.manutencista} onChange={v=>setForm(f=>({...f,manutencista:v}))} dark={dark}/>
          </div>
        </div>
        <div style={S.card}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <label style={S.lbl}>Impactou a operação?</label>
            <Toggle value={form.impactoOperacao} onChange={v=>{setForm(f=>({...f,impactoOperacao:v}));setErro(null);}} dark={dark}/>
          </div>
          {form.impactoOperacao && (
            <textarea value={form.obsImpacto} onChange={e=>{setForm(f=>({...f,obsImpacto:e.target.value}));setErro(null);}} rows={2} placeholder="Descreva o impacto..." style={{...S.inp,marginTop:8,resize:"vertical",fontFamily:"inherit"}}/>
          )}
        </div>
        <div style={S.card}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <label style={S.lbl}>Algum inquilino impactado?</label>
            <Toggle value={form.inquilinoImpactado} onChange={v=>{setForm(f=>({...f,inquilinoImpactado:v}));setErro(null);}} dark={dark}/>
          </div>
          {form.inquilinoImpactado && (
            <input value={form.inquilinosAfetados} onChange={e=>{setForm(f=>({...f,inquilinosAfetados:e.target.value}));setErro(null);}} placeholder="Qual(is)? Ex: GAC — voltou mas não atualizou pro inquilino" style={{...S.inp,marginTop:8,fontSize:13}}/>
          )}
        </div>
        <div style={S.card}>
          <label style={S.lbl}>Observações extras</label>
          <textarea value={form.obs} onChange={e=>setForm(f=>({...f,obs:e.target.value}))} rows={2} placeholder="Ex: pico de energia queimou o componente X" style={{...S.inp,resize:"vertical",fontFamily:"inherit"}}/>
          <label style={{...S.lbl,marginTop:10}}>Foto (opcional)</label>
          {form.foto ? (
            <div style={{position:"relative",width:88,height:88,marginTop:4}}>
              <img src={form.foto} alt="" style={{width:88,height:88,objectFit:"cover",borderRadius:8,border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`}}/>
              <button onClick={()=>setForm(f=>({...f,foto:null}))} style={{position:"absolute",top:-6,right:-6,background:COR.red,color:"#fff",border:"none",borderRadius:"50%",width:21,height:21,fontSize:12,cursor:"pointer"}}>×</button>
            </div>
          ) : (
            <div style={{display:"flex",gap:8,marginTop:4}}>
              <label style={{...S.btnSec,fontSize:12,cursor:"pointer",width:"auto",padding:"9px 13px"}}><Ico n="camera"/> Câmera<input type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={e=>{addFoto(e.target.files?.[0]);e.target.value="";}}/></label>
              <label style={{...S.btnSec,fontSize:12,cursor:"pointer",width:"auto",padding:"9px 13px"}}><Ico n="imagem"/> Galeria<input type="file" accept="image/*" style={{display:"none"}} onChange={e=>{addFoto(e.target.files?.[0]);e.target.value="";}}/></label>
            </div>
          )}
        </div>
        {erro && <div role="alert" style={{fontSize:12,color:COR.red,textAlign:"center"}}>{erro}</div>}
        <button onClick={()=>{setEditandoId(null);setScreen("home");}} style={{...S.btnSec,fontSize:13}}>Cancelar</button>
        <button onClick={concluir} disabled={saving} style={S.btn}>{saving?"Salvando…":(editandoId?<><Ico n="disquete"/>{" Salvar Edição"}</>:<><Ico n="check"/>{" Concluir Ocorrência"}</>)}</button>
      </div>
    </div></div>
  );

  // ── Detalhe de um registro do histórico
  if(screen==="detalhe" && viewId){
    const ev = eventos.find(e=>e.id===viewId);
    if(!ev) { setScreen("home"); return null; }
    const isAvulso = ev.tipoRegistro==="diesel_avulso";
    const dz = ev.diesel || {};
    const durEntre = (a,b)=>{ if(!a||!b) return "—"; const ms=new Date(b)-new Date(a); const h=Math.floor(ms/3600000),m=Math.floor((ms%3600000)/60000); return `${h>0?h+"h ":""}${m}min`; };
    return (
      <div style={S.page}><div style={S.wrap}>
        {Header}
        <div style={{padding:"0 14px",display:"flex",flexDirection:"column",gap:10}}>
          {isAvulso ? (
            <>
              <div style={S.card}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div style={{fontSize:15,fontWeight:800,...S.txt}}><Ico n="combustivel"/> Solicitação de diesel</div>
                  <span style={{fontSize:10.5,fontWeight:700,padding:"4px 9px",borderRadius:999,background:"rgba(194,65,12,.14)",color:"#f59e0b"}}>
                    {dz.abastecimentoCompletoEm?"Concluído":dz.entregaChegouEm?"Em abastecimento":dz.acionado?"Aguardando":"Aberto"}
                  </span>
                </div>
                <div style={{fontSize:12,...S.txt2,marginTop:4}}>Sem queda de energia · {fmtDataHora(ev.inicioQueda)}</div>
              </div>
              <div style={S.card}>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Solicitado por: <b style={S.txt}>{dz.solicitante||"—"}</b></div>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Empresa acionada: <b style={{color:COR.green}}>{dz.fornecedor?.nome||"—"}</b></div>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Contato efetuado: <b style={S.txt}>{dz.contatoEfetuadoEm?fmtDataHora(dz.contatoEfetuadoEm):"—"}</b></div>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Entrega chegou: <b style={S.txt}>{dz.entregaChegouEm?fmtDataHora(dz.entregaChegouEm):"—"}</b></div>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Concluído: <b style={S.txt}>{dz.abastecimentoCompletoEm?fmtDataHora(dz.abastecimentoCompletoEm):"—"}</b></div>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Tempo de resposta: <b style={{color:COR.amber}}>{durEntre(dz.contatoEfetuadoEm,dz.entregaChegouEm)}</b></div>
                <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Litros: <b style={S.txt}>{dz.litros||"—"}</b></div>
                <div style={{fontSize:12,...S.txt2}}>Geradores / descrição: <b style={S.txt}>{dz.descricao||"—"}</b></div>
              </div>
              {dz.foto && <div style={S.card}><img src={dz.foto} alt="" style={{width:"100%",borderRadius:8}}/></div>}
            </>
          ) : (
          <>
          <div style={S.card}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontSize:15,fontWeight:800,...S.txt}}>{fmtDataHora(ev.inicioQueda)} → {fmtHora(ev.fimQueda)}</div>
              <span style={{fontSize:10.5,fontWeight:700,padding:"4px 9px",borderRadius:999,letterSpacing:.4,
                background:ev.turno==="Diurno"?"rgba(245,185,66,.12)":"rgba(139,124,246,.14)",
                color:ev.turno==="Diurno"?COR.amber:COR.purple}}>{ev.turno}</span>
            </div>
            <div style={{fontSize:12,...S.txt2,marginTop:4}}>Duração: {duracaoFmt(new Date(ev.inicioQueda),new Date(ev.fimQueda))}{ev.arquivado?" · Arquivada":""}</div>
          </div>
          <div style={S.card}>
            <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Protocolo: <b style={S.txt}>{ev.protocolo||"—"}</b></div>
            <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Operador: <b style={S.txt}>{ev.operador||"—"}</b></div>
            <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Gerador acionado: <b style={{color:ev.gerador==="sim"?COR.green:COR.red}}>{ev.gerador==="sim"?"Sim":"Não"}</b>{ev.obsGerador?` — ${ev.obsGerador}`:""}</div>
            <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Manutencista: <b style={S.txt}>{ev.manutencista?"Sim":"Não"}</b></div>
            <div style={{fontSize:12,...S.txt2,marginBottom:6}}>Impacto na operação: <b style={{color:ev.impactoOperacao?COR.red:S.txt.color}}>{ev.impactoOperacao?"Sim":"Não"}</b>{ev.obsImpacto?` — ${ev.obsImpacto}`:""}</div>
            <div style={{fontSize:12,...S.txt2}}>Inquilino impactado: <b style={S.txt}>{ev.inquilinoImpactado?(ev.inquilinosAfetados||"Sim"):"Não"}</b></div>
            {ev.obs && <div style={{fontSize:12,...S.txt2,marginTop:6}}><Ico n="notas"/> {ev.obs}</div>}
          </div>
          {ev.foto && <div style={S.card}><img src={ev.foto} alt="" style={{width:"100%",borderRadius:10}}/></div>}
          </>
          )}
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>gerarPdfEvento(project,data.config,ev)} style={{...S.btnSec,flex:1,fontSize:12,color:COR.purple}}><Ico n="arquivo"/> PDF</button>
            <button onClick={()=>abrirWhatsApp(project,data.config,ev)} style={{...S.btnSec,flex:1,fontSize:12,color:COR.green}}><Ico n="celular"/> WhatsApp</button>
          </div>
          {liderAuth && !ev.arquivado && <button onClick={()=>abrirEdicao(ev)} style={{...S.btnSec,fontSize:13,color:COR.amber}}><Ico n="editar"/> Editar</button>}
          {liderAuth && !ev.arquivado && <button onClick={()=>arquivar(ev.id)} style={{...S.btnSec,fontSize:13}}><Ico n="download"/> Arquivar</button>}
          {adminAuth && (confirmDelId===ev.id
            ? <button onClick={()=>excluirEvento(ev.id)} style={{...S.btn,background:"#dc2626"}}>Confirmar exclusão</button>
            : <button onClick={()=>setConfirmDelId(ev.id)} style={{...S.btnSec,fontSize:13,color:COR.red}}><Ico n="lixeira"/> Excluir registro</button>)}
          <button onClick={()=>{setViewId(null);setConfirmDelId(null);setScreen("home");}} style={{...S.btnSec,fontSize:13}}>← Voltar</button>
        </div>
      </div></div>
    );
  }

  // ── Home
  const historicoVisivel = verTodos ? concluidos : concluidos.slice(0,6);

  return (
    <div style={S.page}><div style={S.wrap}>
      {Header}
      <div style={{padding:"0 14px",display:"flex",flexDirection:"column",gap:12}}>

        {/* Card do condomínio — recolhido/expansível */}
        {data.config?.concessionaria ? (
          <div style={{background:dark?"linear-gradient(160deg,#151c36,#10162b)":"#fff",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,borderRadius:16,overflow:"hidden"}}>
            <div onClick={()=>setCondAberto(o=>!o)} style={{padding:16,display:"flex",alignItems:"center",gap:12,cursor:"pointer"}}>
              <div style={{width:44,height:44,borderRadius:12,background:"rgba(139,124,246,.14)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}><Ico n="predio"/></div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:17,fontWeight:700,...S.txt}}>{data.config.concessionaria}</div>
                <div style={{fontSize:15,color:COR.purple,fontWeight:600,marginTop:2}}><Ico n="telefone"/> {data.config.telefoneConcessionaria}</div>
              </div>
              <span style={{color:S.txt2.color,fontSize:14,transform:condAberto?"rotate(180deg)":"none",transition:"transform .25s",flexShrink:0}}>▼</span>
            </div>
            {condAberto && (
              <div style={{padding:"0 16px 16px",borderTop:`1px solid ${dark?"#232b4a":"#e2e8f0"}`}}>
                {[["Concessionária",data.config.concessionaria],["Telefone",data.config.telefoneConcessionaria,`tel:${(data.config.telefoneConcessionaria||"").replace(/\\D/g,"")}`],["CNPJ",data.config.cnpj],["Nº da instalação",data.config.numeroInstalacao],["Endereço",data.config.endereco],["Manutenção",data.config.empresaManutencao||"—"]].map(([k,v,href],i)=>(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",padding:"11px 0",borderBottom:i<5?`1px solid ${dark?"#232b4a88":"#f1f5f9"}`:"none"}}>
                    <span style={{fontSize:12,color:S.txt2.color,textTransform:"uppercase",letterSpacing:.6}}>{k}</span>
                    {href ? <a href={href} style={{fontSize:14,fontWeight:600,color:COR.purple,textDecoration:"none"}}>{v}</a>
                      : <span style={{fontSize:14,fontWeight:600,...S.txt,textAlign:"right"}}>{v}</span>}
                  </div>
                ))}
                {liderAuth && <button onClick={abrirSheet} style={{...S.btnSec,marginTop:8,fontSize:13}}><Ico n="editar"/> Editar dados</button>}
              </div>
            )}
          </div>
        ) : liderAuth ? (
          <div style={{...S.card,border:"1px solid #f5b94255",background:dark?"#1a1000":"#fffbeb"}}>
            <div style={{fontSize:13,fontWeight:800,color:COR.amber}}><Ico n="alerta"/> Cadastro pendente</div>
            <div style={{fontSize:12,...S.txt2,marginTop:2,marginBottom:10}}>Configure a concessionária uma única vez. O registro de ocorrências continua liberado enquanto isso.</div>
            <button onClick={abrirSheet} style={{...S.btnSec,fontSize:13}}><Ico n="engrenagem"/> Configurar agora</button>
          </div>
        ) : null}

        {/* Ocorrência em aberto OU botão de registrar (nunca os dois) */}
        {aberto ? (
          <div style={{background:COR.redBg,border:`1px solid ${COR.redBorder}`,borderRadius:16,padding:16}}>
            <div style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:11.5,fontWeight:700,letterSpacing:.8,textTransform:"uppercase",
              color:COR.red,background:"rgba(224,82,79,.12)",padding:"5px 10px",borderRadius:999,marginBottom:10}}>
              <span style={{width:8,height:8,borderRadius:"50%",background:COR.red,animation:"mkEnergyPulse 1.4s infinite"}}/>
              Em aberto — aguardando retorno
            </div>
            <style>{`@keyframes mkEnergyPulse{0%{box-shadow:0 0 0 0 rgba(224,82,79,.5)}70%{box-shadow:0 0 0 7px rgba(224,82,79,0)}100%{box-shadow:0 0 0 0 rgba(224,82,79,0)}}`}</style>
            <div style={{fontSize:17,fontWeight:700,color:"#fff",marginBottom:4}}><Ico n="raio"/> Queda de energia</div>
            <div style={{fontSize:13.5,color:"#d8a5a5",marginBottom:4}}>Início: {fmtDataHora(aberto.inicioQueda)}</div>
            {/* Turno de início x turno atual (cobre ocorrência intermediária) */}
            <div style={{display:"flex",gap:6,margin:"6px 0"}}>
              <span style={{fontSize:10,fontWeight:700,padding:"4px 9px",borderRadius:7,background:(aberto.turnoInicio||aberto.turno)==="Diurno"?"rgba(245,185,66,.14)":"rgba(139,124,246,.16)",color:(aberto.turnoInicio||aberto.turno)==="Diurno"?COR.amber:COR.purple}}>
                {(aberto.turnoInicio||aberto.turno)==="Diurno"?<><Ico n="sol"/></>:<><Ico n="lua"/></>} Início: {aberto.turnoInicio||aberto.turno}
              </span>
              {turnoAgora()!==(aberto.turnoInicio||aberto.turno) && (
                <span style={{fontSize:10,fontWeight:700,padding:"4px 9px",borderRadius:7,background:turnoAgora()==="Diurno"?"rgba(245,185,66,.14)":"rgba(139,124,246,.16)",color:turnoAgora()==="Diurno"?COR.amber:COR.purple}}>
                  {turnoAgora()==="Diurno"?<><Ico n="sol"/></>:<><Ico n="lua"/></>} Agora: {turnoAgora()}
                </span>
              )}
            </div>
            <div style={{fontSize:26,fontWeight:800,letterSpacing:.5,margin:"8px 0 14px",color:"#fff"}}>
              {duracaoFmt(new Date(aberto.inicioQueda),agora)} <small style={{fontSize:13,color:"#d8a5a5",fontWeight:500}}>sem energia</small>
            </div>
            <button onClick={abrirConcluir} style={{width:"100%",padding:15,borderRadius:13,border:"none",
              background:`linear-gradient(135deg,${COR.green},#2e9c66)`,color:"#06130c",fontSize:15.5,fontWeight:800,cursor:"pointer"}}>
              <Ico n="raio"/> Energia restabelecida? — cravar horário
            </button>

            {/* Fluxo de diesel (só projetos elegíveis) */}
            {dieselOn && (
              <DieselFluxo
                evento={aberto} agora={agora} dark={dark}
                fornSel={dieselFornSel} setFornSel={setDieselFornSel}
                onContato={dieselContatoEfetuado}
                onEntrega={dieselEntregaChegou}
                onFinalizar={dieselFinalizar}
              />
            )}
          </div>
        ) : (
          <>
            <div style={{...S.card,textAlign:"center",border:diasSemQueda!=null&&diasSemQueda<3?"1px solid #f5b94255":`1px solid ${dark?"#1e4a35":"#bbf7d0"}`}}>
              <div style={{fontSize:11,...S.txt2,fontWeight:700,textTransform:"uppercase",letterSpacing:.6}}>Estabilidade da rede</div>
              <div style={{fontSize:30,fontWeight:900,color:diasSemQueda==null?S.txt2.color:(diasSemQueda<3?COR.amber:COR.green),marginTop:4}}>
                {diasSemQueda==null?"—":diasSemQueda}
              </div>
              <div style={{fontSize:12,...S.txt2}}>{diasSemQueda==null?"Configure a concessionária para iniciar a contagem":`dia${diasSemQueda===1?"":"s"} sem quedas de energia${!ultimaConcluida?" · desde a configuração":""}`}</div>
            </div>
            {modoRegistro ? (
              <div style={{...S.card}}>
                <label style={S.lbl}>Que horas a energia caiu?</label>
                <input type="time" value={horaQueda} onChange={e=>setHoraQueda(e.target.value)} style={{...S.inp,marginTop:8}}/>
                <div style={{fontSize:11.5,...S.txt2,marginTop:6}}>Já vem preenchido com o horário atual. Ajuste se a queda foi antes.</div>
                <div style={{display:"flex",gap:8,marginTop:12}}>
                  <button onClick={()=>setModoRegistro(false)} style={{...S.btnSec,fontSize:13}}>Cancelar</button>
                  <button onClick={registrarQueda} disabled={saving} style={S.btn}>{saving?"Salvando…":<><Ico n="check"/>{" Confirmar queda"}</>}</button>
                </div>
              </div>
            ) : (
              <button onClick={abrirRegistro} disabled={saving} style={S.btn}><Ico n="mais"/> Registrar falta de energia</button>
            )}
            {/* Solicitação avulsa de diesel (sem queda) — só projetos elegíveis */}
            {dieselOn && !modoRegistro && (
              <button onClick={registrarDieselAvulso} disabled={saving} style={{...S.btnSec,fontSize:13,marginTop:8,borderColor:COR.amber,color:COR.amber}}>
                <Ico n="combustivel"/> Solicitar diesel (sem queda de energia)
              </button>
            )}
          </>
        )}

        {/* Cartões de diesel pendente (energia já voltou, mas abastecimento não chegou; ou avulso) */}
        {dieselOn && dieselPendentes.map(ev=>(
          <div key={ev.id} style={{background:dark?"#1a1000":"#fffbeb",border:`2px solid ${COR.amber}`,borderRadius:16,padding:16}}>
            <div style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:11.5,fontWeight:700,letterSpacing:.8,textTransform:"uppercase",
              color:COR.amber,background:"rgba(245,185,66,.12)",padding:"5px 10px",borderRadius:999,marginBottom:10}}>
              <Ico n="combustivel"/> Abastecimento em andamento
            </div>
            <div style={{fontSize:15,fontWeight:700,color:dark?"#fff":"#0f172a"}}>
              {ev.tipoRegistro==="diesel_avulso" ? "Solicitação de diesel (sem queda)" : "Diesel pendente — energia já restabelecida"}
            </div>
            {ev.tipoRegistro==="diesel_avulso" && ev.diesel?.solicitante && (
              <div style={{fontSize:11,...S.txt2,marginTop:2}}>Solicitado por: {ev.diesel.solicitante}</div>
            )}
            {ev.tipoRegistro!=="diesel_avulso" && ev.fimQueda && (
              <div style={{fontSize:11,...S.txt2,marginTop:2}}>Queda concluída · {duracaoFmt(new Date(ev.inicioQueda),new Date(ev.fimQueda))} sem energia</div>
            )}
            <DieselFluxo
              evento={ev} agora={agora} dark={dark}
              fornSel={dieselFornSel} setFornSel={setDieselFornSel}
              onContato={dieselContatoEfetuado}
              onEntrega={dieselEntregaChegou}
              onFinalizar={dieselFinalizar}
            />
          </div>
        ))}

        {/* Últimos registros */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",margin:"6px 2px 0"}}>
          <div style={{fontSize:13,fontWeight:700,color:S.txt2.color,textTransform:"uppercase",letterSpacing:1}}>Últimos registros</div>
          {concluidos.length>6 && <button onClick={()=>setVerTodos(v=>!v)} style={{background:"none",border:"none",fontSize:13,color:COR.purple,fontWeight:600,cursor:"pointer"}}>{verTodos?"Ver menos":"Ver todos"}</button>}
        </div>
        {concluidos.length===0 ? (
          <div style={{...S.card,textAlign:"center",fontSize:12,...S.txt2}}>Nenhum registro concluído ainda</div>
        ) : (
          <div style={{background:dark?"#10162b":"#fff",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,borderRadius:16,overflow:"hidden"}}>
            {historicoVisivel.map((ev,i)=>{
              const dm = fmtDiaMes(ev.inicioQueda);
              const sel = selPDF.includes(ev.id);
              return (
                <div key={ev.id} onClick={()=>{
                    if(modoSel){ setSelPDF(s=>s.includes(ev.id)?s.filter(x=>x!==ev.id):[...s,ev.id]); }
                    else { setViewId(ev.id);setConfirmDelId(null);setScreen("detalhe"); }
                  }}
                  style={{display:"flex",alignItems:"center",gap:12,padding:"13px 14px",cursor:"pointer",
                    background: modoSel&&sel ? (dark?"#1a1533":"#f5f3ff") : "transparent",
                    borderBottom:i<historicoVisivel.length-1?`1px solid ${dark?"#232b4a88":"#f1f5f9"}`:"none"}}>
                  {modoSel && (
                    <div style={{flexShrink:0,width:20,height:20,borderRadius:5,border:`2px solid ${sel?COR.purple:(dark?"#3a4468":"#cbd5e1")}`,background:sel?COR.purple:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:12,fontWeight:900}}>{sel?<><Ico n="check"/></>:""}</div>
                  )}
                  <div style={{textAlign:"center",flexShrink:0,width:44}}>
                    <div style={{fontSize:16,fontWeight:800,...S.txt}}>{dm.d}</div>
                    <div style={{fontSize:10.5,color:S.txt2.color,textTransform:"uppercase",letterSpacing:.5}}>{dm.m}</div>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    {ev.tipoRegistro==="diesel_avulso" ? (
                      <>
                        <div style={{fontSize:14,fontWeight:600,...S.txt}}><Ico n="combustivel"/> Abastecimento avulso{ev.diesel?.fornecedor?.nome?` · ${ev.diesel.fornecedor.nome}`:""}</div>
                        <div style={{fontSize:12.5,color:S.txt2.color,marginTop:2}}>
                          {ev.diesel?.litros?`${ev.diesel.litros}`:"—"}{ev.diesel?.solicitante?` · ${ev.diesel.solicitante}`:""}
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{fontSize:14,fontWeight:600,...S.txt}}>{fmtHora(ev.inicioQueda)} → {fmtHora(ev.fimQueda)}{ev.arquivado?<>{" "}<Ico n="download"/></>:""}{ev.diesel?.acionado?<>{" "}<Ico n="combustivel"/></>:""}</div>
                        <div style={{fontSize:12.5,color:S.txt2.color,marginTop:2}}>Duração: {duracaoFmt(new Date(ev.inicioQueda),new Date(ev.fimQueda))}</div>
                      </>
                    )}
                  </div>
                  <span style={{fontSize:10.5,fontWeight:700,padding:"4px 9px",borderRadius:999,letterSpacing:.4,flexShrink:0,
                    background:ev.turno==="Diurno"?"rgba(245,185,66,.12)":"rgba(139,124,246,.14)",
                    color:ev.turno==="Diurno"?COR.amber:COR.purple}}>{ev.turno}</span>
                  {!modoSel && (
                    <button title="Baixar relatório" onClick={(e)=>{e.stopPropagation();gerarPdfEvento(project,data.config,ev);}}
                      style={{flexShrink:0,background:"transparent",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,borderRadius:9,padding:"6px 9px",fontSize:14,cursor:"pointer",color:COR.purple}}><Ico n="arquivo"/></button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Relatório (gerencial) */}
        {adminAuth && eventos.length>0 && (
          <div style={{...S.card,marginTop:6}}>
            <div style={{fontSize:12,color:S.txt2.color,textTransform:"uppercase",letterSpacing:.8,marginBottom:10,fontWeight:700}}><Ico n="arquivo"/> Relatório de ocorrências (gerencial)</div>

            {/* Modo seleção manual */}
            {modoSel ? (
              <div style={{marginBottom:10}}>
                <div style={{display:"flex",gap:8,marginBottom:8}}>
                  <button onClick={()=>setSelPDF(historicoVisivel.map(e=>e.id))} style={{flex:1,padding:"9px 4px",borderRadius:10,background:"transparent",border:`1px solid ${COR.purple}44`,color:COR.purple,fontSize:12.5,fontWeight:700,cursor:"pointer"}}><Ico n="check"/> Selecionar todos ({historicoVisivel.length})</button>
                  <button onClick={()=>setSelPDF([])} style={{flex:1,padding:"9px 4px",borderRadius:10,background:"transparent",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:S.txt2.color,fontSize:12.5,fontWeight:700,cursor:"pointer"}}><Ico n="x"/> Limpar</button>
                </div>
                <button disabled={selPDF.length===0} onClick={()=>{gerarPdfSelecao(project,eventos,selPDF,relInterno);}}
                  style={{width:"100%",padding:"12px 4px",borderRadius:11,background:selPDF.length?`linear-gradient(135deg,${COR.purple},#6d28d9)`:(dark?"#151c36":"#e2e8f0"),border:"none",color:selPDF.length?"#fff":"#94a3b8",fontSize:13.5,fontWeight:800,cursor:selPDF.length?"pointer":"not-allowed",marginBottom:8}}>
                  <Ico n="arquivo"/> Gerar PDF da seleção ({selPDF.length})
                </button>
                <button onClick={()=>{setModoSel(false);setSelPDF([]);}} style={{width:"100%",padding:"9px 4px",borderRadius:10,background:"transparent",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:S.txt2.color,fontSize:12.5,fontWeight:600,cursor:"pointer"}}>Cancelar seleção</button>
              </div>
            ) : (
              <>
                <button onClick={()=>{setModoSel(true);setSelPDF([]);setVerTodos(true);}}
                  style={{width:"100%",padding:"11px 4px",borderRadius:11,background:"transparent",border:`1.5px dashed ${COR.purple}66`,color:COR.purple,fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:10}}>
                  <Ico n="quadradoCheck"/> Selecionar ocorrências para PDF
                </button>
                <label style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:S.txt2.color,margin:"2px 0 10px",cursor:"pointer"}}>
                  <input type="checkbox" checked={relInterno} onChange={ev=>setRelInterno(ev.target.checked)}/> Versão interna (com conferência do registro)
                </label>
                <div style={{fontSize:10,color:S.txt2.color,textTransform:"uppercase",letterSpacing:.6,marginBottom:6,fontWeight:700}}>Ou por período:</div>
                <div style={{display:"flex",gap:8,marginBottom:8}}>
                  <button onClick={()=>gerarPdfPeriodo(project,eventos,7,"Semanal",relInterno)} style={{flex:1,padding:"11px 4px",borderRadius:11,background:"transparent",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:COR.purple,fontSize:13.5,fontWeight:600,cursor:"pointer"}}>Semanal</button>
                  <button onClick={()=>gerarPdfPeriodo(project,eventos,15,"Quinzenal",relInterno)} style={{flex:1,padding:"11px 4px",borderRadius:11,background:"transparent",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:COR.purple,fontSize:13.5,fontWeight:600,cursor:"pointer"}}>Quinzenal</button>
                  <button onClick={()=>gerarPdfPeriodo(project,eventos,30,"Mensal",relInterno)} style={{flex:1,padding:"11px 4px",borderRadius:11,background:"transparent",border:`1px solid ${dark?"#232b4a":"#e2e8f0"}`,color:COR.purple,fontSize:13.5,fontWeight:600,cursor:"pointer"}}>Mensal</button>
                </div>
                <button onClick={()=>gerarPdfPeriodo(project,eventos,null,"Histórico Completo",relInterno)} style={{width:"100%",padding:"12px 4px",borderRadius:11,background:`linear-gradient(135deg,${COR.purple},#6d28d9)`,border:"none",color:"#fff",fontSize:13.5,fontWeight:800,cursor:"pointer"}}><Ico n="livro"/> Histórico Completo ({eventos.length})</button>
              </>
            )}
          </div>
        )}
      </div>

      {showSheet && <EditSheet cfgForm={cfgForm} setCfgForm={setCfgForm} erro={erro} onSave={salvarConfig} onClose={()=>setShowSheet(false)} saving={saving} dark={dark} S={S}/>}
      {dieselAvulsoModal && <DieselAvulsoModal dark={dark} onConfirm={confirmarDieselAvulso} onCancel={()=>setDieselAvulsoModal(false)}/>}
      <Toast msg={toastMsg} dark={dark}/>
    </div></div>
  );
}
