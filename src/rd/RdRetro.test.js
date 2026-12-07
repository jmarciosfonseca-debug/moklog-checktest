// MK RD — dia esquecido não se perde: lançamento retroativo, edição completa, cascata que minimiza e lembretes do período.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import RdApp from "./RdApp";
import { avaliarRetro, statusTrecho, moverTrecho, removerTrecho, ultimoKmAntes, seloRetro, ehRetroativo, retroDias } from "./rdCalc";
import { marcoManual } from "./rdGeo";
import { resumoCiclo, csvDetalhado } from "./rdCiclo";
import { htmlRd } from "./rdPdf";
import { consolidarPeriodo, htmlConsolidado } from "./rdConsolidado";

const RealDate = Date;
const AGORA_FIXA = "2026-10-15T20:00:00-03:00";
beforeAll(() => { global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(AGORA_FIXA); } static now() { return new RealDate(AGORA_FIXA).getTime(); } }; });
afterAll(() => { global.Date = RealDate; });

jest.mock("./rdStore", () => ({ criarRdStore: () => mockStore }));
const mockStore = { ler: jest.fn(), dias: jest.fn(), periodo: jest.fn(), salvar: jest.fn(), salvarFoto: jest.fn(), lerFotos: jest.fn(), excluir: jest.fn() };
let marcosCravados = 0;   // função comum: o resetMocks do CRA apagaria um jest.fn
const criarMarcoFn = async () => { marcosCravados++; return { em: "2026-10-15T05:14:00.000-03:00", gps: { lat: -23.6, lng: -46.7, acc: 10 }, endereco: "Taboão da Serra - SP" }; };
const MEM = { rotas: { "MK_HOME>MK602": { viagens: 3, kmMedia: 74, pedagios: [{ descricao: "Pedágio", valor: 5.7 }] } }, pendencias: {}, revisao: 3 };

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });
beforeEach(() => {
  localStorage.clear(); jest.clearAllMocks(); marcosCravados = 0;
  mockStore.ler.mockResolvedValue({ dia: null, memoria: MEM });
  mockStore.dias.mockResolvedValue({ dias: [] });
  mockStore.periodo.mockResolvedValue({ dias: [] });
  let rev = 0;
  mockStore.salvar.mockImplementation(async ({ dia, memoria }) => ({ dia: { ...dia, revisao: ++rev }, memoria: memoria ? { ...memoria, revisao: 4 } : null }));
});

const montar = async (root) => act(async () => root.render(<RdApp auth={{ currentUser: { uid: "u", email: "m@moked" } }} onBack={() => {}} criarMarcoFn={criarMarcoFn} comprimirFotoFn={async () => "x"} />));
const botao = (host, t) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(t));
// Destinos em cascata (06/12/2026): projeto fica dentro da área; se a área está fechada, o teste abre antes (como o usuário faria).
const AREA_DO_CODIGO = (t) => (/^MK6\d\d$/.test(t) ? "Golgi" : /^MK311/.test(t) ? "Mega" : /^MK505$/.test(t) ? "Klog" : /^MK260/.test(t) ? "Jatinox" : null);
const clicar = async (host, t) => {
  if (!botao(host, t) && AREA_DO_CODIGO(t)) { const cab = [...host.querySelectorAll("button.rd-area-cab")].find((x) => x.textContent.startsWith(AREA_DO_CODIGO(t))); if (cab) await act(async () => cab.dispatchEvent(new MouseEvent("click", { bubbles: true }))); }
  const b = botao(host, t); expect(b).toBeDefined(); return act(async () => b.dispatchEvent(new MouseEvent("click", { bubbles: true }))); };
const clicarEl = (el) => act(async () => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const digitar = (el, v) => act(async () => {
  const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
});
const porLabel = (host, texto) => [...host.querySelectorAll("label")].find((l) => l.textContent.includes(texto))?.querySelector("input,textarea,select");
const novo = () => { const host = document.createElement("div"); document.body.appendChild(host); return [host, createRoot(host)]; };
const T = (id, origem, destino, ini, fim, h1, h2, extra = {}) => ({ id, origem, destino, veiculo: "carro", kmInicial: ini, kmFinal: fim, abertura: { em: `2026-10-13T${h1}:00.000-03:00` }, chegada: h2 ? { em: `2026-10-13T${h2}:00.000-03:00` } : null, pedagios: [], gastos: [], atividades: [], obs: "", ...extra });

test("regras puras: limite do retroativo, situação do trecho, ordem, último km e selo", () => {
  expect(avaliarRetro("2026-10-13", "2026-10-15", 45)).toEqual({ ok: true, atras: 2 });
  expect(avaliarRetro("2026-10-15", "2026-10-15", 45)).toEqual({ ok: true, hoje: true });
  expect(avaliarRetro("2026-10-16", "2026-10-15", 45)).toMatchObject({ ok: false, motivo: expect.stringContaining("futura") });
  expect(avaliarRetro("2026-08-01", "2026-10-15", 45).motivo).toContain("há 75 dias. O limite para lançamento retroativo é de 45 dias");
  expect(avaliarRetro("2026-08-01", "2026-10-15", 90).ok).toBe(true);
  expect(avaliarRetro("", "2026-10-15").ok).toBe(false);
  expect(retroDias({})).toBe(45); expect(retroDias({ config: { retroDias: "60" } })).toBe(60); expect(retroDias({ config: { retroDias: 0 } })).toBe(45);

  expect(statusTrecho(T("a", "MK_HOME", "MK602", 100, null, "06:00", null))).toBe("andamento");
  expect(statusTrecho(T("a", "MK_HOME", "MK602", 100, 174, "06:00", "07:00"))).toBe("completo");
  expect(statusTrecho(T("a", "MK602", "MK_HOME", 174, null, "12:00", "13:00"))).toBe("incompleto");  // fechou sem km: fora do reembolso
  expect(statusTrecho(T("a", "MK_HOME", "MK_HOME", null, null, "07:00", "19:00"))).toBe("completo");   // home office não tem km

  const dia = { data: "2026-10-13", trechos: [T("a", "MK_HOME", "MK602", 1, 2, "06:00", "07:00"), T("b", "MK602", "MK604", 2, 3, "08:00", "09:00"), T("c", "MK604", "MK_HOME", 3, 4, "10:00", "11:00")] };
  expect(moverTrecho(dia, "c", -1).trechos.map((t) => t.id)).toEqual(["a", "c", "b"]);
  expect(moverTrecho(dia, "a", -1)).toBe(dia); expect(moverTrecho(dia, "c", 1)).toBe(dia); expect(moverTrecho(dia, "x", 1)).toBe(dia);
  expect(removerTrecho(dia, "b").trechos.map((t) => t.id)).toEqual(["a", "c"]);
  expect(dia.trechos).toHaveLength(3);   // nada muda no original

  expect(ultimoKmAntes([{ data: "2026-10-12", trechos: [T("a", "MK_HOME", "MK602", 10, 84, "06:00", "07:00"), T("b", "MK602", "MK_HOME", 84, null, "12:00", "13:00")] }, { data: "2026-10-09", trechos: [T("z", "MK_HOME", "MK601", 1, 50, "06:00", "07:00")] }, { data: "2026-10-14", trechos: [T("q", "MK_HOME", "MK601", 900, 950, "06:00", "07:00")] }], "2026-10-13")).toEqual({ km: 84, data: "2026-10-12" });
  expect(ultimoKmAntes([], "2026-10-13")).toBeNull();

  const m = marcoManual("2026-10-13", "06:05");
  expect(m.em).toMatch(/^2026-10-13T06:05:00\.000[+-]\d{2}:\d{2}$/); expect(m.retro).toBe(true); expect(m.gps).toBeUndefined();
  expect(marcoManual("2026-10-13", "6h")).toBeNull(); expect(marcoManual("13/10/2026", "06:00")).toBeNull(); expect(marcoManual("2026-10-13", "25:00")).toBeNull();
  expect(seloRetro({ lancadoEm: "2026-12-05T12:07:33.000-03:00" })).toBe("lançado em 05/12 às 12:07 (retroativo)");
  expect(ehRetroativo({ abertura: { em: "x", retro: true } })).toBe(true); expect(ehRetroativo(T("a", "MK_HOME", "MK602", 1, 2, "06:00", "07:00"))).toBe(false);
});

test("o período fica à vista: abre no dia 20 (dia útil), fecha no dia 19 e avisa quando está perto", () => {
  expect(resumoCiclo("2026-10-15").texto).toBe("Período outubro de 26: abriu em 21/09 · fecha em 19/10 · faltam 4 dias");   // 20/09 é domingo
  expect(resumoCiclo("2026-12-05").texto).toBe("Período dezembro de 26: abriu em 23/11 · fecha em 18/12 · faltam 13 dias"); // 20/11 feriado, 21 e 22 fim de semana; 19/12 é sábado
  expect(resumoCiclo("2026-10-19").texto).toContain("FECHA HOJE");
  expect(resumoCiclo("2026-10-18").texto).toContain("fecha amanhã");
  expect(resumoCiclo("2026-12-19").texto).toBe("Período dezembro de 26: fechou em 18/12 · o próximo (janeiro de 27) abre em 21/12");
});

test("lançar dia anterior: escolhe a data, digita as horas, nada usa o relógio nem o GPS e tudo sai marcado", async () => {
  const [host, root] = novo();
  mockStore.periodo.mockResolvedValue({ dias: [{ data: "2026-10-12", trechos: [T("k", "MK_HOME", "MK601", 242000, 242300, "06:00", "07:00")] }] });
  try {
    await montar(root);
    expect(host.textContent).toContain("Período outubro de 26: abriu em 21/09 · fecha em 19/10 · faltam 4 dias");
    await clicar(host, "Lançar dia anterior");
    const campo = host.querySelector('[aria-label="Data do RD a lançar"]');
    expect(campo.max).toBe("2026-10-14"); expect(campo.min).toBe("2026-08-31");
    // fora do limite: explica e não abre
    await digitar(campo, "2026-08-01"); await clicar(host, "Abrir este dia");
    expect(host.textContent).toContain("O limite para lançamento retroativo é de 45 dias");
    expect(mockStore.ler).toHaveBeenLastCalledWith("2026-10-15");
    await digitar(campo, "2026-10-13"); await clicar(host, "Abrir este dia");
    expect(mockStore.ler).toHaveBeenLastCalledWith("2026-10-13");
    expect(host.textContent).toContain("Lançamento retroativo · RD de 13/10/2026 sendo lançado em 15/10/2026");
    expect(host.textContent).toContain("Último km registrado antes deste dia: 242300 (12/10/2026)");
    expect(host.querySelector('[aria-label="Hora de saída"]').value).toBe("06:00");
    // km menor que o do dia anterior: avisa, não bloqueia
    await digitar(porLabel(host, "Km inicial"), "242100");
    expect(host.textContent).toContain("km inicial (242100) menor que o km final do RD de 12/10/2026 (242300)");
    await digitar(porLabel(host, "Km inicial"), "242323");
    await digitar(host.querySelector('[aria-label="Hora de saída"]'), "06:10");
    await clicar(host, "MK602");
    expect(marcosCravados).toBe(0);                                    // nada de relógio nem GPS do aparelho
    let salvo = mockStore.salvar.mock.calls.at(-1)[0];
    expect(salvo.data).toBe("2026-10-13"); expect(salvo.dia.retroativo).toBe(true);
    expect(salvo.dia.trechos[0].abertura.em).toMatch(/^2026-10-13T06:10:00\.000/); expect(salvo.dia.trechos[0].abertura.retro).toBe(true);
    expect(salvo.dia.trechos[0].lancadoEm).toMatch(/^2026-10-1[56]T/);  // hora REAL do lançamento
    expect(salvo.dia.trechos[0].pedagios).toEqual([{ descricao: "Pedágio", valor: 5.7 }]);   // memória de rota continua valendo
    expect(porLabel(host, "Km final").value).toBe("242397");
    expect(host.textContent).toContain("sem localização (retroativo)");
    // chegada: precisa da hora, e ela não pode ser antes da saída
    await clicar(host, "Fechar o trecho com esta chegada");
    expect(host.textContent).toContain("Informe a hora de chegada deste trecho.");
    await digitar(host.querySelector('[aria-label="Hora de chegada"]'), "05:00"); await clicar(host, "Fechar o trecho com esta chegada");
    expect(host.textContent).toContain("A chegada não pode ser antes da saída.");
    await digitar(host.querySelector('[aria-label="Hora de chegada"]'), "12:00"); await clicar(host, "Fechar o trecho com esta chegada");
    salvo = mockStore.salvar.mock.calls.at(-1)[0];
    expect(salvo.dia.trechos[0].chegada.em).toMatch(/^2026-10-13T12:00:00\.000/); expect(salvo.dia.trechos[0].chegada.retro).toBe(true);
    expect(salvo.dia.trechos[0].kmFinal).toBe("242397");
    expect(host.textContent).toContain("Você está em MK602");
    expect(host.textContent).toContain("Para onde agora?");
    expect(host.querySelector('[aria-label="Hora de saída"]').value).toBe("12:00");   // a saída seguinte sugere a chegada anterior
    // volta para casa SEM o km final (ficou em branco no RD original): pede confirmação e fecha
    const confirmar = jest.spyOn(window, "confirm").mockReturnValue(true);
    await clicar(host, "MK Home");
    await digitar(porLabel(host, "Km final"), "");
    await digitar(host.querySelector('[aria-label="Hora de chegada"]'), "13:00"); await clicar(host, "Fechar o trecho com esta chegada");
    expect(confirmar.mock.calls.at(-1)[0]).toContain("SEM o km final");
    salvo = mockStore.salvar.mock.calls.at(-1)[0];
    expect(salvo.dia.trechos[1]).toMatchObject({ origem: "MK602", destino: "MK_HOME", kmFinal: null });
    // arquivar: vai para a pasta do mês da DATA do RD
    const abrirJanela = jest.spyOn(window, "open").mockReturnValue({ document: { open: () => {}, write: () => {}, close: () => {} } });
    await clicar(host, "Concluir e enviar");
    expect(mockStore.salvar.mock.calls.at(-1)[0].dia).toMatchObject({ estado: "fechado", retroativo: true });
    expect(host.textContent).toContain("RD de 13/10/2026 concluído e salvo na pasta outubro de 26 (lançamento retroativo)");
    confirmar.mockRestore(); abrirJanela.mockRestore();
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("dia em aberto de outra data aparece em 'Dias em aberto' e abre para TRABALHAR: trocar destino, apagar, mudar a ordem", async () => {
  const [host, root] = novo();
  const aberto13 = { data: "2026-10-13", estado: "aberto", revisao: 5, trechos: [T("t1", "MK_HOME", "MK260A", 0, 0, "19:00", "19:01", { pedagios: [{ descricao: "Pedágio", valor: 5.7 }] }), T("t2", "MK260A", "MK604", 100, 180, "06:00", "08:00"), T("t3", "MK604", "MK_HOME", 180, 260, "12:00", "13:00")] };
  mockStore.ler.mockImplementation(async (d) => ({ dia: d === "2026-10-13" ? aberto13 : null, memoria: MEM }));
  mockStore.dias.mockResolvedValue({ dias: [{ data: "2026-10-13", estado: "aberto", trechos: 3 }, { data: "2026-10-12", estado: "fechado", trechos: 2 }] });
  const confirmar = jest.spyOn(window, "confirm").mockReturnValue(true);
  try {
    await montar(root);
    expect(host.textContent).toContain("Dias em aberto (falta concluir e enviar):");
    expect(host.textContent).toContain("13/10/2026 · 3 trechos");
    expect(host.textContent).not.toContain("12/10/2026 · 2 trechos");     // arquivado não é pendência
    await clicar(host, "Continuar");
    expect(mockStore.ler).toHaveBeenLastCalledWith("2026-10-13");
    expect(botao(host, "Reabrir para ajustar")).toBeUndefined();            // não é a tela só de consulta
    expect(host.textContent).toContain("Lançamento retroativo · RD de 13/10/2026");
    expect(host.textContent).toContain("Dia em linha · 3 trechos");
    expect(host.textContent).toContain("Você está em MK Home");
    // apagar o trecho de teste errado (Casa → MK260A, 19:00, 0 km)
    await clicarEl(host.querySelector('[aria-label="Apagar o trecho 1"]'));
    expect(confirmar.mock.calls.at(-1)[0]).toContain("Apagar o trecho 1 (MK Home → MK260A)?");
    expect(mockStore.salvar.mock.calls.at(-1)[0].dia.trechos.map((t) => t.id)).toEqual(["t2", "t3"]);
    // corrigir o que sobrou: abre o trecho, edita origem e destino
    await clicarEl(host.querySelector(".rd-trecho-head"));
    await clicar(host, "✎ Editar este trecho");
    await digitar(host.querySelector('[aria-label="Origem do trecho"]'), "MK_HOME");
    await digitar(host.querySelector('[aria-label="Destino do trecho"]'), "MK601");
    await clicar(host, "Salvar alterações");
    expect(mockStore.salvar.mock.calls.at(-1)[0].dia.trechos[0]).toMatchObject({ id: "t2", origem: "MK_HOME", destino: "MK601" });
    // mudar a ordem (salvar fechou a cascata: abre de novo)
    expect(botao(host, "✎ Editar este trecho")).toBeUndefined();
    await clicarEl(host.querySelector(".rd-trecho-head"));
    await clicar(host, "✎ Editar este trecho");
    await clicar(host, "↓ Descer");
    expect(mockStore.salvar.mock.calls.at(-1)[0].dia.trechos.map((t) => t.id)).toEqual(["t3", "t2"]);
  } finally { confirmar.mockRestore(); await act(async () => root.unmount()); host.remove(); }
});

test("cascata: salvar e continuar depois guarda o km digitado; minimizar o trecho não esconde o destino", async () => {
  const [host, root] = novo();
  try {
    await montar(root);
    await digitar(porLabel(host, "Km inicial"), "242323");
    await clicar(host, "MK602");
    await digitar(porLabel(host, "Km final"), "242400");
    await clicar(host, "Salvar e arquivar");
    const salvo = mockStore.salvar.mock.calls.at(-1)[0];
    expect(salvo.dia.trechos[0]).toMatchObject({ kmFinal: "242400", chegada: null });   // continua aberto, com o km guardado
    expect(host.textContent).toContain("nada se perde");
    expect(host.textContent).toContain("em andamento. Toque");                        // cascata minimizada
    expect(botao(host, "Cheguei — marcar a chegada (opcional)")).toBeUndefined();
    await clicarEl(host.querySelector('[aria-label="Abrir a cascata do trecho"]'));
    expect(porLabel(host, "Km final").value).toBe("242400");                             // o km digitado voltou
    await clicar(host, "Cheguei — marcar a chegada (opcional)");
    expect(host.textContent).toContain("Você está em MK602");
    // minimiza o 602 e parte para o próximo: o destino continua na tela
    await clicarEl(host.querySelector('[aria-label="Minimizar a cascata do trecho"]'));
    expect(host.textContent).not.toContain("Visita · MK602");
    expect(host.textContent).toContain("Para onde agora?");
    await clicar(host, "MK604");
    expect(host.textContent).toContain("Em deslocamento · MK602 → MK604");
    expect(host.textContent).toContain("Dia em linha · 2 trechos");
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("arquivado reaberto vira dia de trabalho; em casa dá para sair de novo sem arquivar", async () => {
  const [host, root] = novo();
  const fechado = { data: "2026-10-15", estado: "fechado", revisao: 2, trechos: [{ ...T("t1", "MK_HOME", "MK602", 100, 174, "06:00", "07:00"), abertura: { em: "2026-10-15T06:00:00.000-03:00" }, chegada: { em: "2026-10-15T07:00:00.000-03:00" } }, { ...T("t2", "MK602", "MK_HOME", 174, 248, "12:00", "13:00"), abertura: { em: "2026-10-15T12:00:00.000-03:00" }, chegada: { em: "2026-10-15T13:00:00.000-03:00" } }] };
  mockStore.ler.mockResolvedValue({ dia: fechado, memoria: MEM });
  try {
    await montar(root);
    await clicar(host, "RD de hoje já arquivado");
    expect(host.textContent).toContain("RD de 15/10/2026");
    await clicar(host, "Reabrir para ajustar");
    expect(mockStore.salvar.mock.calls.at(-1)[0].dia.estado).toBe("aberto");
    expect(host.textContent).toContain("Dia em linha · 2 trechos");                      // tela de trabalho, com edição completa
    expect(host.querySelector('[aria-label="Apagar o trecho 1"]')).not.toBeNull();
    expect(botao(host, "Concluir e enviar")).toBeDefined();
    expect(host.textContent).not.toContain("Sair de casa de novo");
    await clicar(host, "Saiu de novo? Abrir outro trecho");
    expect(host.textContent).toContain("Sair de casa de novo — para onde?");
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("CSV completo por trecho, com reembolso e a marca de retroativo", () => {
  const dias = [{ data: "2026-11-25", trechos: [
    { id: "a", origem: "MK_HOME", destino: "MK260A", veiculo: "carro", kmInicial: 244831, kmFinal: 244866, abertura: { em: "2026-11-25T06:00:00.000-03:00", retro: true }, chegada: { em: "2026-11-25T12:00:00.000-03:00", retro: true }, lancadoEm: "2026-12-05T12:07:00.000-03:00",
      pedagios: [{ descricao: "Pedágio", valor: 5.7 }], gastos: [{ descricao: "Almoço", valor: "32,50" }], atividades: [{ tag: "adm", texto: 'Contato com a administração — Reunião; pauta "portão"', status: null }, { texto: "Cobrar orçamento", status: "aberto" }], obs: "Linha 1\nLinha 2" },
    { id: "b", origem: "MK260A", destino: "MK_HOME", veiculo: "moto", kmInicial: 244866, kmFinal: 244917, abertura: { em: "2026-11-25T12:00:00.000-03:00" }, chegada: { em: "2026-11-25T18:00:00.000-03:00" }, pedagios: [], gastos: [], atividades: [], obs: "" },
  ] }];
  const csv = csvDetalhado(dias, { config: { valorKm: "1,10", valorKmMoto: 0.5 } });
  const [cab, l1, l2] = csv.replace("﻿", "").split("\r\n");
  expect(cab).toBe("Data;Trecho;Origem;Destino;Saída;Chegada;Km inicial;Km final;Km rodado;Veículo;Pedágios (R$);Outros gastos (R$);Reembolso km (R$);Contatos e atividades;Observações;Retroativo;Lançado em;Endereço de saída;Endereço de chegada;Mapa da chegada");
  expect(l1).toBe('25/11/2026;1;"MK Home";"MK260A";06:00;12:00;244831;244866;35,0;Carro;5,70;32,50;38,50;"Contato com a administração — Reunião; pauta ""portão"" | Lembrete: Cobrar orçamento";"Linha 1 Linha 2";sim;"05/12/2026 12:07";"";"Rua Roberto Koch, 363 — Vila Independência, São Paulo/SP, 04221-060 (matriz) (endereço do cadastro)";"https://www.google.com/maps?q=-23.5927658,-46.5915028"');
  expect(l2).toBe('25/11/2026;2;"MK260A";"MK Home";12:00;18:00;244866;244917;51,0;Moto;0,00;0,00;25,50;"";"";não;;"Rua Roberto Koch, 363 — Vila Independência, São Paulo/SP, 04221-060 (matriz) (endereço do cadastro)";"";""');
});

test("PDF do dia e consolidado trazem a marca de retroativo", () => {
  const dia = { data: "2026-11-25", estado: "fechado", retroativo: true, trechos: [
    { id: "a", origem: "MK_HOME", destino: "MK260A", veiculo: "carro", kmInicial: 244831, kmFinal: 244866, abertura: { em: "2026-11-25T06:00:00.000-03:00", retro: true }, chegada: { em: "2026-11-25T12:00:00.000-03:00", retro: true }, lancadoEm: "2026-12-05T12:07:00.000-03:00", pedagios: [], gastos: [], atividades: [], obs: "" }] };
  const html = htmlRd(dia, {}, "m@moked");
  expect(html).toContain("lançado em 05/12 às 12:07 (retroativo)");
  expect(html).toContain("hora informada · sem localização");
  expect(html).toContain("com lançamento retroativo");
  expect(html).toContain("Trechos marcados como retroativos foram lançados depois do dia");
  const normal = htmlRd({ ...dia, retroativo: false, trechos: [{ ...dia.trechos[0], lancadoEm: undefined, abertura: { em: dia.trechos[0].abertura.em }, chegada: { em: dia.trechos[0].chegada.em } }] }, {}, "m");
  expect(normal).not.toContain("retroativo");
  const c = consolidarPeriodo([dia], {});
  expect(c.retroativos).toBe(1); expect(c.agenda[0].retro).toBe(true);
  expect(htmlConsolidado(c, {}, "m")).toContain('<span class="rt">retroativo</span>');
  expect(htmlConsolidado(consolidarPeriodo([{ ...dia, trechos: [{ ...dia.trechos[0], lancadoEm: undefined, abertura: { em: dia.trechos[0].abertura.em } }] }], {}), {}, "m")).not.toContain('class="rt">retroativo');
});

// 06/12/2026 (Marcio): marcação sem localização (retroativa ou sem GPS) mostra o endereço do cadastro do projeto.
describe("endereço do cadastro no RD", () => {
  const { localDoCadastro, marcoComLocal, marcoManual } = require("./rdGeo");
  const { csvDetalhado } = require("./rdCiclo");
  test("projeto com endereço cadastrado; casa, escritório e destino avulso não têm", () => {
    expect(localDoCadastro("MK605").endereco).toContain("Arujá/SP");
    expect(localDoCadastro("MK605").gps).toMatchObject({ lat: -23.41005 });
    expect(localDoCadastro("MK311A").endereco).toContain("BR-116");
    expect([localDoCadastro("MK_HOME"), localDoCadastro("MK_OFFICE"), localDoCadastro("MKCLIENTEX"), localDoCadastro(null)]).toEqual([null, null, null, null]);
  });
  test("só completa quando o aparelho não registrou; nunca troca o GPS real", () => {
    const retro = marcoManual("2026-11-25", "09:10");
    const m = marcoComLocal(retro, "MK602");
    expect(m).toMatchObject({ retro: true, cadastro: true });
    expect(m.endereco).toContain("Mauá/SP");
    expect(retro.endereco).toBeUndefined(); // não altera o registro gravado
    const real = { em: "2026-12-01T09:00:00.000-03:00", gps: { lat: -23.5, lng: -46.6, acc: 8 }, endereco: "Rua X, São Paulo - SP" };
    expect(marcoComLocal(real, "MK602")).toBe(real);
    expect(marcoComLocal(retro, "MK_HOME")).toBe(retro);
    expect(marcoComLocal(null, "MK602")).toBeNull();
  });
  test("CSV do ciclo leva os endereços de saída e chegada", () => {
    const dias = [{ data: "2026-11-25", trechos: [{ id: "t1", origem: "MK_HOME", destino: "MK605", veiculo: "carro", kmInicial: 100, kmFinal: 140, abertura: marcoManual("2026-11-25", "08:00"), chegada: marcoManual("2026-11-25", "09:10"), pedagios: [], gastos: [], atividades: [] }] }];
    const [cab, linha] = csvDetalhado(dias, {}).replace("\uFEFF", "").split("\r\n");
    expect(cab).toContain("Endereço de saída;Endereço de chegada;Mapa da chegada");
    expect(linha).toContain("Arujá/SP, 07413-000 (endereço do cadastro)");
    expect(linha).toContain("https://www.google.com/maps?q=-23.41005,-46.3634438");
  });
});

// 06/12/2026 (Marcio): destinos em cascata por área e atalhos de semana/mês na pasta de arquivados.
describe("cascata de destinos e atalhos de período", () => {
  const { gruposDeDestino, grupoDoDestino, atalhosDePeriodo } = require("./rdCalc");
  test("casa e escritório à vista; projetos dentro da área; projeto avulso em Outros", () => {
    const g = gruposDeDestino({ destinosExtras: [{ codigo: "MK077" }] });
    expect(g.fixos.map((d) => d.codigo)).toEqual(["MK_HOME", "MK_OFFICE"]);
    expect(g.grupos.map((x) => [x.rotulo, x.itens.length])).toEqual([["Jatinox", 3], ["Mega", 2], ["Klog", 1], ["Golgi", 6], ["Outros", 1]]);
    expect([grupoDoDestino(null, "MK605"), grupoDoDestino(null, "MK311B"), grupoDoDestino(null, "MK_HOME")]).toEqual(["golgi", "mega", null]);
    expect(gruposDeDestino(null).grupos.some((x) => x.id === "outros")).toBe(false);
  });
  test("semana de segunda a domingo; mês passado vira o ano", () => {
    const a = Object.fromEntries(atalhosDePeriodo("2026-12-06")); // domingo
    expect(a["Esta semana"]).toEqual({ de: "2026-11-30", ate: "2026-12-06" });
    expect(a["Semana passada"]).toEqual({ de: "2026-11-23", ate: "2026-11-29" });
    expect(a["Mês passado"]).toEqual({ de: "2026-11-01", ate: "2026-11-30" });
    expect(Object.fromEntries(atalhosDePeriodo("2027-01-04"))["Mês passado"]).toEqual({ de: "2026-12-01", ate: "2026-12-31" });
    expect(atalhosDePeriodo("2026-12-06", { de: "x", ate: "y" })[0][0]).toBe("Período atual");
  });
});

test("fluxo fluido: o trecho fecha ao escolher o próximo destino, com o mesmo km; tempo geral no cabeçalho; sem '(editado)'", async () => {
  const [host, root] = novo();
  try {
    await montar(root);
    await digitar(porLabel(host, "Km inicial"), "245699");
    await clicar(host, "MK604");
    expect(host.textContent).toContain("Saindo de MK604 — para onde?");
    await digitar(porLabel(host, "Km final"), "245775");
    await clicar(host, "MK Home");                                   // volta para casa: fecha o 604 e abre o retorno
    const salvo = mockStore.salvar.mock.calls.at(-1)[0].dia;
    expect(salvo.trechos).toHaveLength(2);
    expect(salvo.trechos[0]).toMatchObject({ destino: "MK604", kmFinal: "245775" });
    expect(salvo.trechos[0].chegada).toBeTruthy();
    expect(salvo.trechos[1]).toMatchObject({ origem: "MK604", destino: "MK_HOME", kmInicial: "245775", chegada: null });
    expect(host.textContent).toContain("Em deslocamento · MK604 → MK Home");
    expect(host.textContent).toMatch(/dedicado \dh\d\d/);            // tempo geral do trecho 1 (saída → abertura do retorno)
    expect(host.textContent).not.toContain("ficou");
    // editar o horário não escreve "(editado)"
    await clicarEl(host.querySelector(".rd-trecho-head"));
    await clicar(host, "✎ Editar este trecho");
    await digitar(host.querySelector('[aria-label="Horário chegada"]'), "06:30");
    expect(host.textContent).not.toContain("(editado)");
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("fluxo fluido: sem km do painel não troca de trecho", async () => {
  const [host, root] = novo();
  try {
    await montar(root);
    await clicar(host, "MK604");
    await digitar(porLabel(host, "Km final"), "");
    const antes = mockStore.salvar.mock.calls.length;
    await clicar(host, "MK Home");
    expect(mockStore.salvar.mock.calls.length).toBe(antes);
    expect(host.textContent).toContain("Informe o km do painel");
  } finally { await act(async () => root.unmount()); host.remove(); }
});
