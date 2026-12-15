import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import AcessoCCO from './AcessoCCO';
import {getDoc} from 'firebase/firestore';
import {setDoc} from './fireGuard';
import { horaParaIso, minutosNoLocal, fmtDur, resumoTempo, erroDaVisita, tempoDasVisitas } from './visitaTecnica';
import { montarRelatorioCCO } from './relatorios/ccoRelatorio';
jest.mock('firebase/app',()=>({getApps:()=>[{}],initializeApp:()=>({})}));
jest.mock('firebase/firestore',()=>({getFirestore:()=>({}),doc:(_db,col,id)=>({col,id}),getDoc:jest.fn()}));
jest.mock('./fireGuard',()=>({setDoc:jest.fn(async()=>{})}));
jest.mock('./session',()=>({getAccess:()=>null,checkPin:jest.fn(),grantSession:jest.fn()}));
jest.mock('./RondaVirtual',()=>()=>null);
jest.mock('./TempoGravacao',()=>()=>null);
jest.mock('./BodycamSection',()=>()=>null);
global.IS_REACT_ACT_ENVIRONMENT=true;
Object.defineProperty(global,'crypto',{configurable:true,value:{randomUUID:()=> 'VISITA-1'}});

describe('regras', () => {
  test('tempo no local, virada da noite e textos', () => {
    const r = { chegadaEm: horaParaIso('2026-12-10','08:12'), saidaEm: horaParaIso('2026-12-10','10:40') };
    expect(minutosNoLocal(r)).toBe(148);
    expect(fmtDur(148)).toBe('2h28');
    expect(resumoTempo(r)).toBe('08:12–10:40 · 2h28');
    const noite = { chegadaEm: horaParaIso('2026-12-10','23:30') }; noite.saidaEm = horaParaIso('2026-12-10','01:00', noite.chegadaEm);
    expect(minutosNoLocal(noite)).toBe(90);
    expect(resumoTempo({ chegadaEm: r.chegadaEm }, new Date(new Date(r.chegadaEm).getTime() + 65*60000))).toBe('chegou 08:12 · no local há 1h05');
    expect(erroDaVisita({ chegadaEm: r.chegadaEm })).toMatch(/Técnico saiu/);
    expect(erroDaVisita({})).toBeNull();
    expect(tempoDasVisitas([r, noite, { chegadaEm: r.chegadaEm }, {}])).toEqual({ comTempo: 2, totalMin: 238, mediaMin: 119 });
  });

  test('relatório da manutenção mostra o tempo e a entrevista', () => {
    const r = { data: '2026-12-10', empresa: 'HNA', tecnico: 'Carlos', sistema: 'CFTV', status: 'parcial', servico: 'Trocou a fonte', ocorrido: 'Câmera 14 sem imagem', ondeAtuou: 'Doca 3', proximoPasso: 'Aguardando lente',
      chegadaEm: horaParaIso('2026-12-10','08:12'), saidaEm: horaParaIso('2026-12-10','10:40') };
    const { html } = montarRelatorioCCO('manutencao', { id: 'P601', name: 'Golgi Cajamar' }, [r], { agora: new Date('2026-12-10T15:00:00') });
    expect(html).toContain('08:12–10:40 · 2h28');
    expect(html).toContain('2h28 no local, média 2h28');
    expect(html).toContain('Encontrou: Câmera 14 sem imagem');
    expect(html).toContain('Onde: Doca 3');
    expect(html).toContain('Pendente: Aguardando lente');
  });
});

test('na tela: técnico chegou → salva e cronometra; técnico saiu → tempo; registrar conclui', async () => {
  jest.useFakeTimers('modern'); jest.setSystemTime(new Date('2026-12-10T11:12:00Z'));
  localStorage.clear(); getDoc.mockImplementation(async()=>({exists:()=>false}));
  const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host);
  const btn=(t)=>[...host.querySelectorAll('button')].find(b=>b.textContent.includes(t));
  const q=(id)=>host.querySelector(`[data-testid="${id}"]`);
  const digitar=async(el,v)=>act(async()=>{const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));});
  await act(async()=>root.render(<AcessoCCO project={{id:'P601',name:'Golgi'}} sharedAuth="admin" dark onBack={()=>{}}/>));
  await act(async()=>btn('Manutenção').click());
  await act(async()=>btn('+ Registrar Manutenção').click());
  await act(async()=>q('tecnico-chegou').click());
  const ultimo=()=>setDoc.mock.calls.at(-1)[1].registros[0];
  expect(ultimo()).toMatchObject({ id:'VISITA-1', rascunho:true, chegadaEm:'2026-12-10T11:12:00.000Z' });
  await act(async()=>{ jest.advanceTimersByTime(65*60*1000); });
  expect(q('cronometro-visita').textContent).toBe('01:05:00');
  // registrar sem marcar a saída é barrado
  const alerta=jest.spyOn(window,'alert').mockImplementation(()=>{});
  await digitar([...host.querySelectorAll('input')].find(i=>i.placeholder==='Empresa...'),'HNA');
  await digitar([...host.querySelectorAll('textarea')].find(t=>t.placeholder==='Descreva o serviço executado...'),'Trocou a fonte');
  await digitar(host.querySelector('[aria-label="Onde atuou"]'),'Doca 3');
  await act(async()=>btn('Registrar').click());
  expect(alerta.mock.calls.at(-1)[0]).toMatch(/Técnico saiu/);
  await act(async()=>q('tecnico-saiu').click());
  expect(q('duracao-visita').textContent).toBe('Tempo no local: 1h05');
  await act(async()=>btn('Registrar').click());
  expect(ultimo()).toMatchObject({ rascunho:false, empresa:'HNA', ondeAtuou:'Doca 3', chegadaEm:'2026-12-10T11:12:00.000Z', saidaEm:'2026-12-10T12:17:00.000Z' });
  expect(host.querySelector('[data-testid="tempo-visita-lista"]').textContent).toContain('1h05');
  alerta.mockRestore();
  await act(async()=>root.unmount());host.remove();jest.useRealTimers();
});

test('botão da home: técnico no local, aguardando entrevista ou nenhum', async () => {
  const BotaoVisitaTecnica = require('./BotaoVisitaTecnica').default;
  const { visitaAberta } = require('./visitaTecnica');
  const ch = '2026-12-11T13:00:00.000Z';
  expect(visitaAberta([{ rascunho:true, chegadaEm:ch, saidaEm:'2026-12-11T14:00:00.000Z' }, { id:'a', rascunho:true, chegadaEm:ch }]).id).toBe('a');
  expect(visitaAberta([{ rascunho:false, chegadaEm:ch }])).toBeNull();
  const { visitasAbertas, rotuloVisita } = require('./visitaTecnica');
  // várias ao mesmo tempo: no local primeiro (chegada mais antiga antes), depois as que aguardam entrevista
  const varias=[{ id:'b', rascunho:true, chegadaEm:'2026-12-11T13:30:00.000Z', empresa:'FM' }, { id:'c', rascunho:true, chegadaEm:ch, saidaEm:'2026-12-11T14:00:00.000Z', empresa:'Elevadores' }, { id:'a', rascunho:true, chegadaEm:ch, empresa:'HNA' }, { id:'x', rascunho:false, chegadaEm:ch }];
  expect(visitasAbertas(varias).map(r=>r.id)).toEqual(['a','b','c']);
  expect(rotuloVisita(varias[0], new Date('2026-12-11T14:05:00Z'))).toBe('FM · 35 min');
  expect(rotuloVisita(varias[1])).toBe('Elevadores · aguardando entrevista');
  jest.useFakeTimers('modern'); jest.setSystemTime(new Date('2026-12-11T14:05:00Z'));
  const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host);
  const onAbrir=jest.fn();
  let lista=[{ id:'a', rascunho:true, chegadaEm:ch, empresa:'HNA' }];
  const ler=jest.fn(async()=>lista);
  await act(async()=>root.render(<BotaoVisitaTecnica projectId="P601" onAbrir={onAbrir} ler={ler} intervaloMs={1000}/>));
  expect(host.querySelector('[data-testid="visita-tecnica-sub"]').textContent).toBe('Técnico no local · 1h05 · HNA');
  lista=[{ id:'a', rascunho:true, chegadaEm:ch, empresa:'HNA' }, { id:'b', rascunho:true, chegadaEm:'2026-12-11T13:45:00.000Z', empresa:'FM' }];
  await act(async()=>{ jest.advanceTimersByTime(1100); });
  expect(host.querySelector('[data-testid="visita-tecnica-sub"]').textContent).toBe('2 técnicos no local · HNA · 1h05 · FM · 20 min');
  lista=[{ id:'a', rascunho:true, chegadaEm:ch, saidaEm:'2026-12-11T14:00:00.000Z' }];
  await act(async()=>{ jest.advanceTimersByTime(1100); });
  expect(host.querySelector('[data-testid="visita-tecnica-sub"]').textContent).toBe('Visita aguardando a entrevista do líder');
  lista=[];
  await act(async()=>{ jest.advanceTimersByTime(1100); });
  expect(host.querySelector('[data-testid="visita-tecnica-sub"]').textContent).toMatch(/Chegada e saída/);
  await act(async()=>host.querySelector('button').click());
  expect(onAbrir).toHaveBeenCalled();
  await act(async()=>root.unmount());host.remove();jest.useRealTimers();
});

test('aberto pelo botão da home: vai direto para a visita em andamento', async () => {
  localStorage.clear();
  getDoc.mockImplementation(async()=>({exists:()=>true,data:()=>({registros:[{ id:'V9', data:'2026-12-11', rascunho:true, empresa:'HNA', tecnico:'Carlos', chegadaEm:'2026-12-11T13:00:00.000Z' }]})}));
  const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host);
  await act(async()=>root.render(<AcessoCCO project={{id:'P601',name:'Golgi'}} sharedAuth="admin" dark onBack={()=>{}} abasPermitidas={["manutencao"]} modoVisita/>));
  expect(host.querySelector('[data-testid="tecnico-saiu"]')).not.toBeNull();
  expect([...host.querySelectorAll('input')].some(i=>i.value==='Carlos')).toBe(true);
  await act(async()=>root.unmount());host.remove();
  // sem visita aberta: abre uma nova, com o botão de chegada
  getDoc.mockImplementation(async()=>({exists:()=>false}));
  const h2=document.createElement('div');document.body.appendChild(h2);const r2=createRoot(h2);
  await act(async()=>r2.render(<AcessoCCO project={{id:'P602',name:'Golgi'}} sharedAuth="admin" dark onBack={()=>{}} abasPermitidas={["manutencao"]} modoVisita/>));
  expect(h2.querySelector('[data-testid="tecnico-chegou"]')).not.toBeNull();
  await act(async()=>r2.unmount());h2.remove();
});
