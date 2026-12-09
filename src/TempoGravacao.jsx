import { diasDeGravacao, checagemDaCamera, dataCurta, faixaDias } from "./gravacaoDias";
import { Ico } from "./Icones";
import { useState, useEffect } from "react";
import { montarRelatorioGravacao } from "./relatorios/gravacaoRelatorio";
import { baixarHtml } from "./relatorios/padraoMoked";

const COL = "cftv_gravacao";

function todayStr(){ return new Date().toLocaleDateString("sv-SE"); }
function fmtDate(d){ if(!d) return "—"; try{ return new Date(d+"T12:00:00").toLocaleDateString("pt-BR"); }catch{ return d; } }
function fmtDateTime(ts){ if(!ts) return "—"; try{ const d=new Date(ts); return d.toLocaleDateString("pt-BR")+" "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); }catch{ return ts; } }

// ── Teste quinzenal de gravação — sempre aos domingos ──────────────────
// Âncora do 1º ciclo: 09/08/2026 (domingo). Cada ciclo = +14 dias (preserva
// o domingo). Trava de segurança: se a data calculada não for domingo, ajusta
// para o domingo mais próximo (à frente).
const TQ_ANCORA = "2026-08-09"; // domingo
function tqParseISO(iso){ return new Date(iso+"T12:00:00"); }
function tqISO(d){ return d.toLocaleDateString("sv-SE"); }
function tqAjustaDomingo(d){
  // getDay(): 0 = domingo. Empurra para o próximo domingo se necessário.
  const diff = (7 - d.getDay()) % 7;
  if(diff!==0){ const nd = new Date(d); nd.setDate(nd.getDate()+diff); return nd; }
  return d;
}
function tqProximoAPartirDe(baseISO){
  // soma 14 dias à base e garante domingo
  const b = tqParseISO(baseISO);
  b.setDate(b.getDate()+14);
  return tqISO(tqAjustaDomingo(b));
}
// Retorna o próximo domingo-alvo vigente considerando a âncora, caso ainda
// não exista registro. Avança em blocos de 14 dias até ficar >= hoje.
function tqAlvoInicial(){
  let alvo = tqParseISO(TQ_ANCORA);
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  while(alvo < hoje){ alvo.setDate(alvo.getDate()+14); }
  return tqISO(tqAjustaDomingo(alvo));
}
function tqDiasRestantes(alvoISO){
  const alvo = tqParseISO(alvoISO); alvo.setHours(0,0,0,0);
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  return Math.round((alvo - hoje)/86400000);
}

function gerarPDFGravacao(project, cameras) {
  const hoje = new Date();
  const { html } = montarRelatorioGravacao(project, cameras, { hoje });
  baixarHtml(html, `cftv_gravacao_${project.id}_${hoje.toLocaleDateString("pt-BR").replace(/\//g,"-")}.html`);
}

export default function TempoGravacao({ project, dark, S, adminAuth, db, doc, setDoc, getDoc, loadEquipe }) {
  const [cameras, setCameras] = useState([]);
  const [equipe, setEquipe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addNome, setAddNome] = useState("");
  const [addEspec, setAddEspec] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editDias, setEditDias] = useState("");
  const [editDesde, setEditDesde] = useState(""); // data da gravação mais antiga (contador de dias, 09/12/2026)
  const [editAte, setEditAte] = useState("");     // data da checagem (padrão: hoje)
  const [editPor, setEditPor] = useState("");
  const [editCamId, setEditCamId] = useState(null);
  const [editCamNome, setEditCamNome] = useState("");
  const [editCamEspec, setEditCamEspec] = useState("");
  const [filtro, setFiltro] = useState("todos"); // todos | alerta | ok
  const [tq, setTq] = useState(null); // { alvo, ultimoRegistro:{data,assinadoPor,ts} }
  const [tqAssinando, setTqAssinando] = useState(false);
  const [tqAssinatura, setTqAssinatura] = useState("");

  useEffect(()=>{
    (async()=>{
      try{
        const snap = await getDoc(doc(db,COL,project.id));
        if(snap.exists()){
          const d = snap.data();
          setCameras(d.cameras||[]);
          setTq(d.testeQuinzenal||null);
        }
      }catch(e){}
      try{
        const eq = await loadEquipe(project.id);
        setEquipe((eq||[]).filter(c=>c.status==="ativo"));
      }catch(e){}
      setLoading(false);
    })();
  },[project.id]);

  const salvar = async (lista, tqOverride) => {
    setSaving(true);
    setCameras(lista);
    const tqAtual = tqOverride!==undefined ? tqOverride : tq;
    try{ await setDoc(doc(db,COL,project.id),{ cameras:lista, testeQuinzenal:tqAtual||null, updatedAt:new Date().toISOString() }); }catch(e){ console.error(e); }
    setSaving(false);
  };

  // Registra o teste quinzenal feito hoje: assina, zera o ciclo e crava o
  // próximo domingo (+14 dias). Liberado para equipe (acesso normal) e gerencial.
  const registrarTesteQuinzenal = async () => {
    const assinatura = (tqAssinatura||"").trim();
    if(!assinatura){ alert("Informe quem realizou/assina o teste."); return; }
    const hojeISO = todayStr();
    const novoTq = {
      alvo: tqProximoAPartirDe(hojeISO),
      ultimoRegistro: { data: hojeISO, assinadoPor: assinatura, ts: new Date().toISOString() },
    };
    setTq(novoTq);
    setTqAssinando(false);
    setTqAssinatura("");
    setSaving(true);
    try{ await setDoc(doc(db,COL,project.id),{ cameras, testeQuinzenal:novoTq, updatedAt:new Date().toISOString() }); }catch(e){ console.error(e); }
    setSaving(false);
  };

  const addCamera = () => {
    if(!addNome.trim()) return;
    const nova = { id:crypto.randomUUID(), nome:addNome.trim(), especificacao:addEspec.trim(), diasGravacao:null, ultimaChecagem:null, checadoPor:"" };
    salvar([...cameras, nova]);
    setAddNome(""); setAddEspec(""); setShowAdd(false);
  };

  const removeCamera = (id) => {
    if(!window.confirm("Remover esta câmera da lista?")) return;
    salvar(cameras.filter(c=>c.id!==id));
  };

  const registrarChecagem = (id) => {
    // 09/12/2026: a operadora informa a data da gravação mais antiga e o app conta os dias até a data da checagem.
    const r = checagemDaCamera({ desde:editDesde, ate:editAte||todayStr(), diasDigitados:editDias });
    if(r.erro){ alert(r.erro); return; }
    const lista = cameras.map(c=>c.id===id?{...c, ...r, ultimaChecagem:new Date().toISOString(), checadoPor:editPor||"—"}:c);
    salvar(lista);
    setEditingId(null); setEditDias(""); setEditPor(""); setEditDesde(""); setEditAte("");
  };

  const abrirEdicaoCamera = (cam) => {
    setEditingId(null); setEditDias(""); setEditPor("");
    setEditCamId(cam.id); setEditCamNome(cam.nome||""); setEditCamEspec(cam.especificacao||"");
  };

  const salvarEdicaoCamera = (id) => {
    if(!editCamNome.trim()){ alert("O nome da c\u00e2mera n\u00e3o pode ficar vazio."); return; }
    const lista = cameras.map(c=>c.id===id?{...c, nome:editCamNome.trim(), especificacao:editCamEspec.trim()}:c);
    salvar(lista);
    setEditCamId(null); setEditCamNome(""); setEditCamEspec("");
  };

  if(loading) return(
    <div style={{textAlign:"center",padding:"40px 0"}}>
      <div style={{fontSize:28,marginBottom:8}}><Ico n="video"/></div>
      <div style={{fontSize:13,...S.txt2}}>Carregando câmeras...</div>
    </div>
  );

  const filtradas = filtro==="alerta" ? cameras.filter(c=>c.diasGravacao!==null&&c.diasGravacao<30) :
                    filtro==="ok"     ? cameras.filter(c=>c.diasGravacao>=30) : cameras;
  const abaixo30 = cameras.filter(c=>c.diasGravacao!==null&&c.diasGravacao!==undefined&&c.diasGravacao<30).length;
  const semChecagem = cameras.filter(c=>c.diasGravacao===null||c.diasGravacao===undefined).length;

  return(
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      {/* KPIs */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
        <div style={{...S.card,textAlign:"center",padding:"10px"}}>
          <div style={{fontSize:20,fontWeight:900,color:"#0ea5e9"}}>{cameras.length}</div>
          <div style={{fontSize:10,...S.txt2,fontWeight:700}}>TOTAL</div>
        </div>
        <div style={{...S.card,textAlign:"center",padding:"10px",border:abaixo30>0?"1px solid #ef444444":undefined}}>
          <div style={{fontSize:20,fontWeight:900,color:abaixo30>0?"#ef4444":"#22c55e"}}>{abaixo30}</div>
          <div style={{fontSize:10,...S.txt2,fontWeight:700}}>{"<"} 30 DIAS</div>
        </div>
        <div style={{...S.card,textAlign:"center",padding:"10px"}}>
          <div style={{fontSize:20,fontWeight:900,color:semChecagem>0?"#f59e0b":"#22c55e"}}>{semChecagem}</div>
          <div style={{fontSize:10,...S.txt2,fontWeight:700}}>SEM CHECK</div>
        </div>
      </div>

      {/* Teste Quinzenal de Gravação — sempre aos domingos */}
      {(() => {
        const alvo = (tq && tq.alvo) ? tq.alvo : tqAlvoInicial();
        const dias = tqDiasRestantes(alvo);
        const vencido = dias < 0;
        const hoje0 = dias === 0;
        const cor = vencido ? "#ef4444" : hoje0 ? "#f59e0b" : dias<=2 ? "#f59e0b" : "#22c55e";
        const bg = vencido ? "#ef444415" : hoje0 ? "#f59e0b15" : (dark?"#060c18":"#f8fafc");
        const txtDias = vencido ? `Atrasado ${Math.abs(dias)}d` : hoje0 ? "É hoje!" : `Faltam ${dias}d`;
        const ultimo = tq && tq.ultimoRegistro;
        return (
          <div style={{...S.card, border:`1px solid ${cor}44`, background:bg, display:"flex", flexDirection:"column", gap:8}}>
            <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", gap:8}}>
              <div>
                <div style={{fontSize:12, fontWeight:800, color:dark?"#f8fafc":"#0f172a"}}><Ico n="video"/> Teste Quinzenal de Gravação</div>
                <div style={{fontSize:11, ...S.txt2, marginTop:2}}>Próximo: <strong>domingo, {fmtDate(alvo)}</strong></div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:16, fontWeight:900, color:cor}}>{txtDias}</div>
              </div>
            </div>
            {ultimo && (
              <div style={{fontSize:10, ...S.txt2}}>
                Último: {fmtDate(ultimo.data)} · assinado por <strong>{ultimo.assinadoPor}</strong>
              </div>
            )}
            {!tqAssinando ? (
              <button onClick={()=>setTqAssinando(true)}
                style={{...S.btnSm, color:cor, borderColor:`${cor}66`, fontWeight:700, padding:"9px 14px", fontSize:12}}>
                <Ico n="check"/> Registrar teste realizado
              </button>
            ) : (
              <div style={{display:"flex", flexDirection:"column", gap:8}}>
                {equipe.length>0 ? (
                  <select value={tqAssinatura} onChange={e=>setTqAssinatura(e.target.value)} style={S.inp}>
                    <option value="">Quem realizou/assina o teste...</option>
                    {equipe.map(c=><option key={c.id||c.nome} value={c.nome}>{c.nome} · {c.cargo||""}</option>)}
                  </select>
                ) : (
                  <input value={tqAssinatura} onChange={e=>setTqAssinatura(e.target.value)} placeholder="Nome de quem assina..." style={S.inp}/>
                )}
                <div style={{display:"flex", gap:8}}>
                  <button onClick={()=>{setTqAssinando(false); setTqAssinatura("");}} style={{...S.btnSec, flex:1, fontSize:13}}>Cancelar</button>
                  <button onClick={registrarTesteQuinzenal} style={{...S.btn, flex:1, fontSize:13}}><Ico n="check"/> Assinar e zerar</button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Ações */}
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button onClick={()=>setShowAdd(true)} style={{...S.btnSm,color:"#22c55e",borderColor:"#22c55e44",fontWeight:700,padding:"8px 14px",fontSize:12}}>+ Adicionar Câmera</button>
        <button onClick={()=>gerarPDFGravacao(project, cameras)} style={{...S.btnSm,color:"#0ea5e9",borderColor:"#0ea5e944",fontWeight:700,padding:"8px 14px",fontSize:12}}><Ico n="arquivo"/> PDF</button>
        <div style={{marginLeft:"auto",display:"flex",gap:4}}>
          {[["todos","Todos"],["alerta","⚠ <30d"],["ok","✅ OK"]].map(([k,l])=>(
            <button key={k} onClick={()=>setFiltro(k)}
              style={{...S.btnSm,fontSize:11,padding:"6px 10px",fontWeight:filtro===k?700:500,
                background:filtro===k?(k==="alerta"?"#ef444422":k==="ok"?"#22c55e22":"#1d4ed822"):"transparent",
                color:filtro===k?(k==="alerta"?"#ef4444":k==="ok"?"#22c55e":"#60a5fa"):(dark?"#94a3b8":"#64748b"),
                borderColor:filtro===k?(k==="alerta"?"#ef444466":k==="ok"?"#22c55e66":"#1d4ed866"):(dark?"#0f172a":"#e2e8f0")
              }}>{l}</button>
          ))}
        </div>
      </div>

      {/* Form de adicionar */}
      {showAdd&&(
        <div style={{...S.card,display:"flex",flexDirection:"column",gap:8,border:"1px solid #22c55e44"}}>
          <div style={{fontSize:12,fontWeight:700,...S.txt}}>Nova Câmera</div>
          <input value={addNome} onChange={e=>setAddNome(e.target.value)} placeholder="Nome da câmera (ex: CAM-01 Doca Norte)" style={{...S.inp,fontSize:13}}/>
          <input value={addEspec} onChange={e=>setAddEspec(e.target.value)} placeholder="Especificação (ex: Hikvision DS-2CD2T47, 4MP)" style={{...S.inp,fontSize:12}}/>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>{setShowAdd(false);setAddNome("");setAddEspec("");}} style={{...S.btnSec,flex:1,fontSize:13}}>Cancelar</button>
            <button onClick={addCamera} style={{...S.btn,flex:1,fontSize:13}}><Ico n="check"/> Adicionar</button>
          </div>
        </div>
      )}

      {/* Lista de câmeras */}
      {filtradas.length===0&&(
        <div style={{textAlign:"center",padding:"30px 0",...S.txt2,fontSize:13}}>
          {cameras.length===0?"Nenhuma câmera cadastrada — toque em + Adicionar":"Nenhuma câmera neste filtro."}
        </div>
      )}

      {filtradas.map(cam=>{
        const dias = cam.diasGravacao;
        const temDias = dias!==null&&dias!==undefined;
        const cor = !temDias?"#94a3b8":dias<15?"#ef4444":dias<30?"#f59e0b":"#22c55e";
        const isEditing = editingId===cam.id;
        const isEditingCam = editCamId===cam.id;
        return(
          <div key={cam.id} style={{...S.card,border:`1px solid ${temDias&&dias<30?cor+"44":(dark?"#0f172a":"#e2e8f0")}`}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:42,height:42,borderRadius:10,background:dark?"#0a0f1e":"#f1f5f9",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <span style={{fontSize:20}}><Ico n="video"/></span>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:800,...S.txt}}>{cam.nome}</div>
                {cam.especificacao&&<div style={{fontSize:11,...S.txt2,marginTop:1}}>{cam.especificacao}</div>}
                <div style={{display:"flex",gap:10,marginTop:4,flexWrap:"wrap",alignItems:"center"}}>
                  <span style={{fontSize:13,fontWeight:900,color:cor}}>{temDias?dias+"d":"—"}</span>
                  {temDias&&<span style={{fontSize:10,padding:"2px 7px",borderRadius:5,fontWeight:700,
                    background:dias<15?"#fef2f2":dias<30?"#fffbeb":"#f0fdf4",
                    color:cor,border:`1px solid ${cor}33`}}>{dias<15?"Crítico":dias<30?"Atenção":"OK"}</span>}
                  {cam.gravacaoDesde&&cam.gravacaoAte&&<span data-testid="periodo-gravacao" style={{fontSize:10,...S.txt2}}>grava de {dataCurta(cam.gravacaoDesde)} a {dataCurta(cam.gravacaoAte)}</span>}
                  {cam.ultimaChecagem&&<span style={{fontSize:10,...S.txt2}}>Check: {fmtDateTime(cam.ultimaChecagem)}</span>}
                </div>
              </div>
              <button onClick={()=>{setEditCamId(null);setEditingId(isEditing?null:cam.id);setEditDias(temDias&&!cam.gravacaoDesde?String(dias):"");setEditDesde(cam.gravacaoDesde||"");setEditAte(todayStr());setEditPor("");}}
                style={{...S.btnSm,color:"#0ea5e9",borderColor:"#0ea5e944",padding:"7px 10px",fontSize:11,fontWeight:700,flexShrink:0}}>
                {isEditing?<><Ico n="x"/></>:<><Ico n="notas"/>{" Check"}</>}
              </button>
              <button onClick={()=>{isEditingCam?setEditCamId(null):abrirEdicaoCamera(cam);}}
                style={{...S.btnSm,color:"#f59e0b",borderColor:"#f59e0b44",padding:"7px 10px",fontSize:11,fontWeight:700,flexShrink:0}}>
                {isEditingCam?<><Ico n="x"/></>:<><Ico n="editar"/></>}
              </button>
            </div>

            {isEditingCam&&(
              <div style={{marginTop:10,padding:"10px 12px",background:dark?"#020510":"#f8fafc",borderRadius:8,display:"flex",flexDirection:"column",gap:8,border:"1px solid #f59e0b33"}}>
                <div style={{fontSize:11,fontWeight:800,color:"#f59e0b",textTransform:"uppercase",letterSpacing:".5px"}}><Ico n="editar"/> Editar Câmera</div>
                <div>
                  <label style={S.lbl}>Nome da câmera</label>
                  <input value={editCamNome} onChange={e=>setEditCamNome(e.target.value)} placeholder="Ex: CAM-01 Doca Norte" style={{...S.inp,fontSize:13,fontWeight:700}}/>
                </div>
                <div>
                  <label style={S.lbl}>Especificação</label>
                  <input value={editCamEspec} onChange={e=>setEditCamEspec(e.target.value)} placeholder="Ex: Hikvision DS-2CD2T47, 4MP" style={{...S.inp,fontSize:12}}/>
                </div>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>{setEditCamId(null);setEditCamNome("");setEditCamEspec("");}} style={{...S.btnSec,flex:1,fontSize:13}}>Cancelar</button>
                  <button onClick={()=>salvarEdicaoCamera(cam.id)} style={{...S.btn,flex:1,fontSize:13}}><Ico n="check"/> Salvar</button>
                </div>
              </div>
            )}

            {isEditing&&(
              <div style={{marginTop:10,padding:"10px 12px",background:dark?"#020510":"#f8fafc",borderRadius:8,display:"flex",flexDirection:"column",gap:8}}>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  <div style={{flex:1,minWidth:140}}>
                    <label style={S.lbl}>Gravação mais antiga (data inicial)</label>
                    <input type="date" aria-label="Data da gravação mais antiga" value={editDesde} max={editAte||todayStr()} onChange={e=>setEditDesde(e.target.value)} style={{...S.inp,fontSize:14,fontWeight:700}}/>
                  </div>
                  <div style={{flex:1,minWidth:140}}>
                    <label style={S.lbl}>Data da checagem (data final)</label>
                    <input type="date" aria-label="Data da checagem" value={editAte} max={todayStr()} onChange={e=>setEditAte(e.target.value)} style={{...S.inp,fontSize:14,fontWeight:700}}/>
                  </div>
                </div>
                {(()=>{ const n=editDesde?diasDeGravacao(editDesde,editAte||todayStr()):null; const c=n===null?"#94a3b8":n<15?"#ef4444":n<30?"#f59e0b":"#22c55e";
                  return <div data-testid="contador-gravacao" style={{fontSize:15,fontWeight:900,color:c}}>{!editDesde?"Informe a data inicial e o app conta os dias.":n===null?"Data inicial depois da data da checagem.":`${n} dia${n===1?"":"s"} de gravação · ${faixaDias(n)}`}</div>; })()}
                {!editDesde&&<div>
                  <label style={S.lbl}>Ou informe os dias direto</label>
                  <input type="number" inputMode="decimal" min="0" step="1" value={editDias}
                    onChange={e=>setEditDias(e.target.value)} placeholder="Ex: 25" style={{...S.inp,fontSize:14,fontWeight:700}}/>
                </div>}
                <div>
                  <label style={S.lbl}>Checado por</label>
                  {equipe.length>0?(
                    <select value={editPor} onChange={e=>setEditPor(e.target.value)} style={S.inp}>
                      <option value="">— Selecione —</option>
                      {equipe.map(c=><option key={c.id||c.nome} value={c.nome}>{c.nome} · {c.cargo||""}</option>)}
                    </select>
                  ):(
                    <input value={editPor} onChange={e=>setEditPor(e.target.value)} placeholder="Nome..." style={S.inp}/>
                  )}
                </div>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>setEditingId(null)} style={{...S.btnSec,flex:1,fontSize:13}}>Cancelar</button>
                  <button onClick={()=>registrarChecagem(cam.id)} style={{...S.btn,flex:1,fontSize:13}}><Ico n="check"/> Registrar</button>
                </div>
              </div>
            )}

            {!isEditing&&!isEditingCam&&(
              <div style={{marginTop:6,display:"flex",justifyContent:"flex-end"}}>
                <button onClick={()=>removeCamera(cam.id)} style={{background:"transparent",border:"none",color:"#ef444466",fontSize:11,cursor:"pointer",padding:"4px 8px"}}><Ico n="lixeira"/> Remover</button>
              </div>
            )}
          </div>
        );
      })}

      {saving&&<div style={{textAlign:"center",fontSize:12,...S.txt2}}>Salvando...</div>}
    </div>
  );
}
