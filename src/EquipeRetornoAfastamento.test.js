// Ficha: líder registra o retorno de quem estava afastado por plantões (ex.: INSS) e a pessoa volta a contar como ativa.
import React,{act} from "react";
import {createRoot} from "react-dom/client";
const hoje=new Date().toLocaleDateString("sv-SE");
const diasAtras=n=>{const d=new Date(hoje+"T12:00:00");d.setDate(d.getDate()-n);return d.toLocaleDateString("sv-SE");};
const mockDocEquipe={colaboradores:[{id:"c1",nome:"Diego Teste",cargo:"Vigilante Apoio",turno:"Diurno",status:"ativo",escala:"12x36",foto:"",historico:[{id:"f1",tipo:"Falta",data:diasAtras(40),afastamentoPlantoes:45,diasFalta:1,label:"INSS"}],uniforme:{solicitacoes:[]}}],desligados:[]};
jest.mock("firebase/app",()=>({initializeApp:()=>({}),getApps:()=>[{}]}));
jest.mock("firebase/firestore",()=>({getFirestore:()=>({}),doc:(...a)=>({p:a.slice(1).join("/")}),collection:(...a)=>({p:a.slice(1).join("/")}),
  getDoc:async()=>({exists:()=>true,data:()=>JSON.parse(JSON.stringify(mockDocEquipe))}),getDocFromServer:async()=>({exists:()=>true,data:()=>JSON.parse(JSON.stringify(mockDocEquipe))}),
  getDocs:async()=>({forEach:()=>{},docs:[]}),query:r=>r,where:()=>({}),setDoc:jest.fn(),deleteDoc:jest.fn()}));
jest.mock("./fireGuard",()=>({setDoc:jest.fn(),deleteDoc:jest.fn()}));
jest.mock("./session",()=>({...jest.requireActual("./session"),authFetchEquipe:(url,opt)=>global.fetch(url,opt),isDemo:()=>false}));
const EquipeApp=require("./Equipe").default;
beforeAll(()=>{global.IS_REACT_ACT_ENVIRONMENT=true;});
const clicar=async el=>{expect(el).toBeTruthy();await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})));};
const digitar=(el,v)=>act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value").set.call(el,v);el.dispatchEvent(new Event("input",{bubbles:true}));});
test("líder vê 'Afastado' na ficha e registra o retorno com a data; datas inválidas não passam",async()=>{
  const host=document.createElement("div");document.body.appendChild(host);const root=createRoot(host);
  const corpos=[];const fetchReal=global.fetch;
  global.fetch=async(url,opt)=>{let b={};try{b=JSON.parse(opt&&opt.body||"{}");}catch{} corpos.push({url:String(url),b});return {ok:true,status:200,json:async()=>({ok:true,data:b.after||b.data||b.equipe||mockDocEquipe,equipe:b.after||mockDocEquipe})};};
  const t=Date.now();localStorage.setItem("moklog_session_v2",JSON.stringify({token:"x",exp:t+9e5,srvExp:t+9e6,nivel:"equipe",projectId:"P601"}));
  try{
    await act(async()=>root.render(<EquipeApp project={{id:"P601",nome:"Golgi Cajamar"}} onBack={()=>{}} dark sharedAuth="lider" onAuthGranted={()=>{}}/>));
    await act(async()=>{await new Promise(r=>setTimeout(r,50));});
    expect(host.textContent).toMatch(/Afastado — 45 plantões/);                       // na lista da equipe
    const card=[...host.querySelectorAll("div")].find(d=>d.textContent.trim()==="Diego Teste"); await clicar(card.closest("[role='button'],button,div[style*='cursor']")||card);
    await act(async()=>{await new Promise(r=>setTimeout(r,30));});
    const faixa=host.querySelector("[data-testid='afastado-plantoes']");
    expect(faixa.textContent).toContain("45 plantões desde");
    await clicar([...faixa.querySelectorAll("button")].find(b=>b.textContent.includes("Registrar retorno")));
    const data=host.querySelector("input[type='date']"); expect(data.value).toBe(hoje);
    const confirmar=()=>[...host.querySelectorAll("button")].filter(b=>b.textContent.trim()==="Registrar retorno").pop();
    await digitar(data,diasAtras(60)); expect(host.textContent).toContain("O retorno não pode ser antes do início do afastamento."); expect(confirmar().disabled).toBe(true);
    const amanha=new Date(hoje+"T12:00:00");amanha.setDate(amanha.getDate()+1);
    await digitar(data,amanha.toLocaleDateString("sv-SE")); expect(host.textContent).toContain("data futura não entra"); expect(confirmar().disabled).toBe(true);
    await digitar(data,diasAtras(1)); expect(host.textContent).toContain("deixa de aparecer como afastada e volta a contar como ativa"); expect(confirmar().disabled).toBe(false);
    await clicar(confirmar());
    await act(async()=>{await new Promise(r=>setTimeout(r,60));});
    const gravado=JSON.stringify(corpos.map(c=>c.b));
    expect(gravado).toContain(`"retornoEm":"${diasAtras(1)}"`); expect(gravado).toContain('"retornoPor":"Líder (PIN do projeto)"');
    expect(gravado).toContain('"diasFalta":1');                                        // as faltas lançadas não mudam
    expect(host.querySelector("[data-testid='afastado-plantoes']")).toBeNull();        // deu baixa na hora
  }finally{global.fetch=fetchReal;await act(async()=>root.unmount());host.remove();}
});
