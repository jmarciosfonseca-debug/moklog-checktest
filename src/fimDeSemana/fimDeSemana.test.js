import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import { fimDeSemanaAtual, janela, PLANTOES, plantaoDaVez, situacaoDoPlantao, erroDoPlantao, conclusao, textoWhats, totalRS, energiaNaJanela, novoResumo } from './regras';
import { faixaDoTesteSemanal, montarRelatorioFds } from './relatorio';
import ResumoFimDeSemana from './ResumoFimDeSemana';
jest.mock('firebase/app',()=>({getApps:()=>[{}],initializeApp:()=>({})}));
jest.mock('firebase/firestore',()=>({getFirestore:()=>({}),doc:()=>({}),getDoc:jest.fn()}));
jest.mock('../fireGuard',()=>({setDoc:jest.fn()}));
jest.mock('../relatorios/padraoMoked',()=>({...jest.requireActual('../relatorios/padraoMoked'),abrirParaImpressao:jest.fn()}));
global.IS_REACT_ACT_ENVIRONMENT=true;

const SEX='2026-12-11';
const NAO = () => ({ colisao:{v:'nao'}, energia:{v:'nao'}, eletronica:{v:'nao'}, sistemica:{v:'nao'}, incendio:{v:'nao'}, outros:{v:'nao'} });
const pl = (key, lider, rs, itens = NAO()) => ({ key, lider, rs, itens, concluidoEm:'2026-12-12T05:50:00Z' });

describe('regras', () => {
  test('qual fim de semana: sexta 18h abre; segunda 12h fecha; meio de semana mostra o último', () => {
    expect(fimDeSemanaAtual('P601', new Date('2026-12-11T17:59:00'))).toMatchObject({ sexta:'2026-12-04', emAndamento:false });
    expect(fimDeSemanaAtual('P601', new Date('2026-12-11T18:00:00'))).toMatchObject({ sexta:SEX, emAndamento:true });
    expect(fimDeSemanaAtual('P601', new Date('2026-12-14T11:59:00'))).toMatchObject({ sexta:SEX, emAndamento:true });
    expect(fimDeSemanaAtual('P601', new Date('2026-12-14T12:00:00'))).toMatchObject({ sexta:SEX, emAndamento:false });
    const j = janela('P606', SEX, PLANTOES[0]);
    expect([j.inicio.getHours(), j.fim.getDate(), j.fim.getHours()]).toEqual([19, 12, 7]);
  });

  test('sequência: só abre depois do mapa do turno; pular depois que o plantão acabou', () => {
    const r = novoResumo('P601', SEX);
    expect(plantaoDaVez(r).key).toBe('sexN');
    expect(situacaoDoPlantao('P601', r, PLANTOES[0], { agora:new Date('2026-12-11T20:00:00'), mapa:{ status:'rascunho' } })).toMatchObject({ pode:false, podePular:false });
    expect(situacaoDoPlantao('P601', r, PLANTOES[0], { agora:new Date('2026-12-11T20:00:00'), mapa:{ status:'enviado' } }).pode).toBe(true);
    expect(situacaoDoPlantao('P601', r, PLANTOES[0], { agora:new Date('2026-12-12T07:30:00'), mapa:null }).podePular).toBe(true);
    r.plantoes.sexN = pl('sexN','Nilton',2);
    expect(plantaoDaVez(r).key).toBe('sabD');
  });

  test('para concluir: tudo respondido, Sim com descrição e RS informada', () => {
    expect(erroDoPlantao({ itens:{}, rs:'' })).toMatch(/Responda Sim ou Não/);
    const it = NAO(); it.outros = { v:'sim', txt:'' };
    expect(erroDoPlantao({ itens:it, rs:1 })).toMatch(/Descreva/);
    expect(erroDoPlantao({ itens:NAO(), rs:'' })).toMatch(/RS/);
    expect(erroDoPlantao({ itens:NAO(), rs:0 })).toBeNull();
  });

  test('energia puxada do módulo pela janela do plantão', () => {
    const j = janela('P601', SEX, PLANTOES[2]);
    expect(energiaNaJanela([{ inicioQueda:'2026-12-12T23:10:00' }, { inicioQueda:'2026-12-12T12:00:00' }], j)).toHaveLength(1);
  });

  const COMPLETO = () => { const r = novoResumo('P311A', SEX); const it = NAO(); it.outros = { v:'sim', txt:'Lacre de hidrante violado em frente ao G200, doca 55/17. RS feita.' };
    r.plantoes = { sexN:pl('sexN','Nilton Ferreira',2), sabD:pl('sabD','Wagner Lima',1), sabN:pl('sabN','Nilton Ferreira',3,it), domD:pl('domD','Wagner Lima',1), domN:{ key:'domN', naoPreenchido:true } }; return r; };

  test('conclusão de segunda, WhatsApp, relatório e faixa do teste semanal', () => {
    const r = COMPLETO();
    expect(totalRS(r)).toBe(7);
    expect(conclusao(r).map((c)=>[c.p.key,c.tipo])).toEqual([['sexN','ok'],['sabD','ok'],['sabN','alt'],['domD','ok'],['domN','falta']]);
    r.plantoes.sabD.obs = 'Choveu a madrugada inteira.';
    const t = textoWhats(r, 'Mega Curitiba');
    expect(t).toContain('📅 Sexta 11/12 (noite) a segunda 14/12 (05h)');
    expect(t).toContain('• *Sábado noite (12/12)* — ocorrência pessoal / outros: Lacre de hidrante violado');
    expect(t).toContain('*Observações*\n• *Sábado dia* — Choveu a madrugada inteira.');
    expect(t).toContain('📝 RS enviadas no fim de semana: *7*');
    expect(t).toContain('⚠️ Sem preenchimento: domingo noite');
    expect(t).not.toContain('Nilton');
    const vazio = novoResumo('P601', SEX); vazio.plantoes = { sexN:pl('sexN','A',0), sabD:pl('sabD','B',0), sabN:pl('sabN','A',0), domD:pl('domD','B',0), domN:pl('domN','A',0) };
    const tv = textoWhats(vazio);
    expect(tv).toContain('✅ Fim de semana sem alteração.');
    expect(tv).not.toContain('Observações');
    expect(montarRelatorioFds({ id:'P311A', name:'Mega Curitiba' }, r)).toContain('Resumo do Fim de Semana');
    const f = faixaDoTesteSemanal(r);
    expect(f).toContain('Fim de semana');
    expect((f.match(/sem alteração/g)||[]).length).toBe(3);
    expect(faixaDoTesteSemanal(null)).toBe('');
  });
});

test('tela: líder do mapa, energia puxada, marca, conta RS e conclui — abre o próximo', async () => {
  let banco = { projetoId:'P601', sexta:SEX, plantoes:{} };
  const api = {
    lerResumo: jest.fn(async()=>banco),
    gravarPlantao: jest.fn(async(pid,sexta,key,p)=>{ banco={...banco,plantoes:{...banco.plantoes,[key]:p}}; return banco; }),
    lerMapa: jest.fn(async(pid,data,turno)=> data==='2026-12-11'&&turno==='N' ? { status:'enviado', postos:[{ lider:true, pessoaId:'n', pessoaNome:'Nilton Ferreira' }, { situacao:'ft', pessoaNome:'X' }] } : null),
    lerEnergia: jest.fn(async()=>[{ inicioQueda:'2026-12-11T22:15:00' }]),
    lerVisitas: jest.fn(async()=>[]),
  };
  const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host);
  const q=(s)=>host.querySelector(s), tid=(id)=>q(`[data-testid="${id}"]`);
  await act(async()=>root.render(<ResumoFimDeSemana project={{id:'P601',name:'Golgi Cajamar'}} api={api} agora={()=>new Date('2026-12-12T05:30:00')}/>));
  expect(tid('fds-form').textContent).toContain('Líder: Nilton Ferreira');
  expect(tid('fds-auto').textContent).toBe('Do app neste plantão: 1 queda de energia · 0 visitas técnicas · 0 faltas · 1 FT');
  expect(q('[aria-label="O que houve: Queda de energia"]').value).toBe('queda às 22:15');
  for (const k of ['Ocorrência de colisão','Ocorrência eletrônica','Ocorrência sistêmica','Problema no alarme de incêndio','Ocorrência pessoal / outros'])
    await act(async()=>q(`[aria-label="${k}: Não"]`).click());
  await act(async()=>q('[aria-label="Mais uma RS"]').click());
  await act(async()=>q('[aria-label="Mais uma RS"]').click());
  await act(async()=>tid('fds-concluir').click());
  expect(banco.plantoes.sexN).toMatchObject({ lider:'Nilton Ferreira', rs:2, itens:{ energia:{ v:'sim' } } });
  expect(tid('fds-msg').textContent).toBe('Sexta noite concluído. Próximo: Sábado dia.');
  expect(tid('fds-aguardando').textContent).toMatch(/Sábado dia começa 12\/12 às 06:00/);
  expect(tid('fds-col-sexN').textContent).toContain('●');
  await act(async()=>root.unmount());host.remove();
});

test('rodapé do teste semanal aparece mesmo sem ninguém preencher', () => {
  const f = faixaDoTesteSemanal({ projetoId:'P602', sexta:SEX, plantoes:{}, vazio:true });
  expect(f).toContain('Nenhum plantão preencheu o Resumo do Fim de Semana');
  expect((f.match(/não concluído/g)||[]).length).toBe(5);
  expect(faixaDoTesteSemanal({ projetoId:'P602', sexta:SEX, plantoes:{}, erro:true })).toContain('Não foi possível ler');
});

test('resumo do teste: sempre devolve algo para projeto MokLog', async () => {
  const fs = require('firebase/firestore');
  fs.getDoc.mockResolvedValueOnce({ exists: () => false });
  const { resumoDoTeste } = require('./dados');
  expect(await resumoDoTeste('P602', '2026-12-13')).toMatchObject({ sexta:SEX, vazio:true });
  fs.getDoc.mockRejectedValueOnce(new Error('x'));
  expect(await resumoDoTeste('P602', '2026-12-14')).toMatchObject({ sexta:SEX, erro:true });
  expect(await resumoDoTeste('SINGLE-1', '2026-12-13')).toBeNull();
});
