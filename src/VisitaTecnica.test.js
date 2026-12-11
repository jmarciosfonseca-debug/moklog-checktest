import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import VisitaTecnica from './VisitaTecnica';
import { empresasUsadas, erroAoConcluir, mesclarVisita } from './visitaTecnica';
jest.mock('firebase/app',()=>({getApps:()=>[{}],initializeApp:()=>({})}));
jest.mock('firebase/firestore',()=>({getFirestore:()=>({}),doc:()=>({}),getDoc:jest.fn()}));
jest.mock('./fireGuard',()=>({setDoc:jest.fn()}));
global.IS_REACT_ACT_ENVIRONMENT=true;
Object.defineProperty(global,'crypto',{configurable:true,value:{randomUUID:()=> 'VT-1'}});

test('regras: empresas sugeridas, mesclar por id e o que falta para concluir', () => {
  expect(empresasUsadas([{ empresa:'HNA', registradoEm:'2026-11-01' }, { empresa:'FM Security', registradoEm:'2026-12-01' }, { empresa:'fm security', registradoEm:'2026-10-01' }])).toEqual(['FM Security','HNA']);
  expect(mesclarVisita([{ id:'a', x:1 }, { id:'b' }], { id:'a', x:2 }).map((r)=>[r.id,r.x])).toEqual([['a',2],['b',undefined]]);
  const base = { tecnicos:['Carlos'], empresa:'FM', chegadaEm:'2026-12-11T11:00:00Z', saidaEm:'2026-12-11T12:00:00Z', servico:'ok' };
  expect(erroAoConcluir(base)).toBeNull();
  expect(erroAoConcluir({ ...base, saidaEm:'' })).toMatch(/Pare o cronômetro/);
  expect(erroAoConcluir({ ...base, tecnicos:[''] })).toMatch(/técnico/);
});

describe('tela própria', () => {
  let host, root, banco, api;
  const q=(s)=>host.querySelector(s), tid=(id)=>q(`[data-testid="${id}"]`);
  const digitar=async(el,v)=>act(async()=>{const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));});
  beforeEach(async()=>{
    jest.useFakeTimers('modern'); jest.setSystemTime(new Date('2026-12-11T14:30:00'));
    banco=[{ id:'velha', empresa:'FM Security', registradoEm:'2026-12-01', rascunho:false }];
    api={ ler: jest.fn(async()=>banco), gravar: jest.fn(async(pid, reg)=>{ banco=[reg, ...banco.filter(r=>r.id!==reg.id)]; return banco; }) };
    host=document.createElement('div');document.body.appendChild(host);root=createRoot(host);
    await act(async()=>root.render(<VisitaTecnica project={{id:'P601',name:'Golgi Cajamar'}} api={api}/>));
  });
  afterEach(async()=>{ await act(async()=>root.unmount()); host.remove(); jest.useRealTimers(); });

  test('esqueceu o start: digita 08:00, cronômetro corre, para, conta o que fez e conclui ali mesmo', async () => {
    expect(q('[aria-label="Empresa"]').value).toBe('FM Security');            // já sugere a última empresa
    await digitar(q('[aria-label="Nome do técnico 1"]'),'Carlos');
    await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent.includes('Mais um técnico')).click());
    await digitar(q('[aria-label="Nome do técnico 2"]'),'Pedro');
    await digitar(q('[aria-label="Hora de chegada"]'),'08:00');
    await act(async()=>{ jest.advanceTimersByTime(10); });
    expect(banco[0]).toMatchObject({ id:'VT-1', rascunho:true, tecnico:'Carlos, Pedro', empresa:'FM Security' });
    expect(tid('cronometro-visita').textContent).toBe('06:30:00');
    // concluir sem parar é barrado
    await act(async()=>tid('concluir-visita').click());
    expect(tid('visita-msg').textContent).toMatch(/Pare o cronômetro/);
    await act(async()=>tid('parar-visita').click());
    await act(async()=>{ jest.advanceTimersByTime(10); });
    expect(tid('duracao-visita').textContent).toBe('Tempo no local: 6h30');
    // saída também editável
    await digitar(q('[aria-label="Hora de saída"]'),'11:15');
    expect(tid('duracao-visita').textContent).toBe('Tempo no local: 3h15');
    await digitar(q('[aria-label="O que o técnico fez"]'),'Trocou a fonte da câmera 14');
    await act(async()=>tid('concluir-visita').click());
    expect(banco[0]).toMatchObject({ id:'VT-1', rascunho:false, status:'concluida', servico:'Trocou a fonte da câmera 14', tecnicos:['Carlos','Pedro'], origem:'botao-visita' });
    expect(tid('visita-msg').textContent).toBe('Visita registrada · 08:00–11:15 · 3h15. Já está na Manutenção da CCO.');
    expect(banco.find(r=>r.id==='velha')).toBeTruthy();                      // não apaga o que a CCO já tinha
    expect(tid('nova-visita')).not.toBeNull();
  });

  test('técnico chegou agora: um toque e o cronômetro começa', async () => {
    await digitar(q('[aria-label="Nome do técnico 1"]'),'Carlos');
    await act(async()=>tid('tecnico-chegou').click());
    await act(async()=>{ jest.advanceTimersByTime(65*60*1000); });
    expect(tid('cronometro-visita').textContent).toBe('01:05:00');
    expect(banco[0].chegadaEm).toBe(new Date('2026-12-11T14:30:00').toISOString());
  });
});
