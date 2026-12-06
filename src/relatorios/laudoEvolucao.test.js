// 06/12/2026 (Marcio): laudo semanal com "semana anterior × esta semana" e follow-up em funil (casos, não linhas repetidas).
import { montarLaudoSemanal, pendenciasDoLaudo } from "./laudoSemanal";
import { itensDoEstado, resumo } from "./metricas";
import { relatorioAnterior, compararSemanas, casosDoFunil, etapaDaPendencia, valorBRL } from "./laudoEvolucao";
import { projetoP602, estadoP602, estadoP602Anterior, metaP602, metaP602Anterior, followupsP602, hojeP602, historicoP602 } from "./laudoEvolucao.fixture";

const anterior = { state: estadoP602Anterior, meta: metaP602Anterior };
const html = (opts = {}) => montarLaudoSemanal(projetoP602, estadoP602, metaP602, { followupsInfo: followupsP602, hoje: hojeP602, anterior, ...opts });
const pend = () => pendenciasDoLaudo(projetoP602, itensDoEstado(projetoP602, estadoP602), followupsP602, hojeP602);

test("o cenário reproduz o PDF real do P602: 100 ativos, 30 inoperantes, 13 parciais, 63,5%", () => {
  const r = resumo(itensDoEstado(projetoP602, estadoP602));
  expect([r.total, r.inop, r.parcial, Math.round(r.saude * 10) / 10]).toEqual([100, 30, 13, 63.5]);
  expect(pend()).toHaveLength(43);
});

test("relatorioAnterior: o teste imediatamente anterior pela data, nunca o próprio nem um posterior", () => {
  const h = [{ meta: { date: "2026-11-15" }, state: {} }, { meta: { date: "2026-11-29" }, state: {} }, { meta: { date: "2026-11-22" }, state: { a: 1 } }, { meta: { date: "2026-12-06" }, state: {} }];
  expect(relatorioAnterior(h, { date: "2026-11-29" }).meta.date).toBe("2026-11-22");
  expect(relatorioAnterior(h, { date: "2026-11-15" })).toBeNull();
  expect(relatorioAnterior(null, { date: "2026-11-29" })).toBeNull();
  expect(relatorioAnterior(h, {})).toBeNull();
});

test("compararSemanas: o que voltou a operar, o que é falha nova e a variação da saúde", () => {
  const c = compararSemanas(projetoP602, estadoP602, estadoP602Anterior);
  expect(c.voltaram.map((x) => x.item).sort()).toEqual(["Câmera 12 - Doca 02", "Split 02", "Zona 03"]);
  expect(c.novas).toHaveLength(13); // 2 garras, 2 torniquetes, 2 câmeras, 3 QR eclusas, 4 QR torniquetes
  expect(c.iguais).toBe(30);
  expect([c.antes.saude, c.atual.saude, c.delta]).toEqual([69, 63.5, -5.5]);
  expect(c.porCat.get("torn")).toBe(-50);
  expect(c.porCat.get("ar")).toBe(50);
  expect(c.porCat.get("internet")).toBe(0);
  expect(compararSemanas(projetoP602, estadoP602, null)).toBeNull();
});

test("compararSemanas: parcial que vira inoperante é agravamento, não falha nova", () => {
  const p = { id: "X", categories: [{ id: "c", label: "CANCELAS", type: "items", itemLabels: ["A", "B"] }] };
  const c = compararSemanas(p, { c: [{ status: "inop" }, { status: "partial" }] }, { c: [{ status: "partial" }, { status: "inop" }] });
  expect([c.agravaram.length, c.atenuaram.length, c.novas.length, c.voltaram.length]).toEqual([1, 1, 0, 0]);
});

test("etapa do follow-up vem do registro mais recente; quem aprova é a administração", () => {
  const p = (status) => ({ trat: { statusAtual: status, entries: [{ status, em: "2026-11-23" }] } });
  expect(etapaDaPendencia({ trat: null })).toBe("sem");
  expect(etapaDaPendencia(p("aguardando"))).toBe("manutencao");
  expect(etapaDaPendencia(p("proposta"))).toBe("aprovacao");
  expect(["aprovado", "execucao", "executado"].map((s) => etapaDaPendencia(p(s)))).toEqual(["execucao", "execucao", "execucao"]);
  expect(etapaDaPendencia({ trat: { statusAtual: "proposta", entries: [{ status: "aguardando", em: "2026-10-01" }, { status: "proposta", em: "2026-11-01" }] } })).toBe("aprovacao");
});

test("funil do P602: 33 itens com follow-up viram 9 casos; total aguardando aprovação sem contar proposta duas vezes", () => {
  const f = casosDoFunil(pend(), hojeP602, "2026-11-22");
  expect(f.contagem).toEqual({ sem: 10, manutencao: 0, aprovacao: 16, execucao: 17 });
  expect(f.casos).toHaveLength(9);
  expect(f.casos.reduce((s, c) => s + c.itens.length, 0)).toBe(33);
  const cabeamento = f.casos.find((c) => c.registro.proposta?.numero === "SRV633.2");
  expect(cabeamento.itens).toHaveLength(8);
  expect(cabeamento.diasAberto).toBe(196);
  expect(f.totalAprovacao).toBe(27799); // 527 + (370 + 32) + 370 + 26.500
  expect(f.propostasSemValor).toBe(1); // CPU 01: "Sem necessidade de proposta"
  expect(f.casos.every((c) => c.novidade)).toBe(true); // registros de 23/11, depois do teste de 22/11
  expect(casosDoFunil(pend(), hojeP602, "2026-11-29").casos.some((c) => c.novidade)).toBe(false);
});

test("valorBRL lê os formatos que a manutenção digita", () => {
  expect(valorBRL("R$ 26.500,00")).toBe(26500);
  expect(valorBRL("R$ 370,00 + R$ 32,00")).toBe(402);
  expect(valorBRL("1234.5")).toBe(1234.5);
  expect([valorBRL("-"), valorBRL(""), valorBRL(null)]).toEqual([null, null, null]);
});

test("laudo: bloco semana anterior × esta semana com setas, e coluna de tendência por sistema", () => {
  const h = html();
  expect(h).toContain("Semana anterior × esta semana");
  expect(h).toContain("S4 Novembro (22/11/2026) → S5 Novembro (29/11/2026)");
  expect(h).toContain("▲ Voltaram a operar · 3");
  expect(h).toContain("▼ Novas falhas · 13");
  expect(h).toContain("▼ −5,5");
  expect(h).toContain("vs. sem. anterior");
  expect(h).toContain("▼ nova");
  const semAnterior = html({ anterior: null });
  expect(semAnterior).not.toContain("Semana anterior × esta semana");
  expect(semAnterior).not.toContain("vs. sem. anterior");
});

test("laudo: follow-up em funil — cada caso uma vez, 'administração' e nunca 'Com a Moked'; a lista item a item continua", () => {
  const h = html();
  const cont = (re) => (h.match(re) || []).length;
  expect(h).toContain("Follow-up das pendências");
  expect(h).toContain("aguardando aprovação · administração");
  expect(h).not.toContain("Com a Moked");
  expect(cont(/Troca de todo o cabeamento inadequado/g)).toBe(1); // era impresso em T4 + remissões
  expect(cont(/Será verificado na próxima visita dia 26\/11/g)).toBe(1);
  expect(h).toContain("27.799,00");
  expect(h).toContain("Serviço executado · falha persiste no teste");
  expect(h).toContain("Sem tratativa");
  expect(h).toContain("Itens em aberto, por sistema");
  // nenhum item some do documento
  ["Câmera 25 - Perímetro 14", "Fixo 01", "Torniquete 01, Torniquete 02", "Porta 02 — Remota", "CPU 01"].forEach((n) => expect(h).toContain(n));
  expect(h).not.toContain("Registros que valem para vários itens");
});

test("item que voltou a operar no teste não aparece no follow-up, mesmo com registro aberto", () => {
  const estado = { ...estadoP602, torn: [{ status: "ok" }, { status: "ok" }] };
  const f = casosDoFunil(pendenciasDoLaudo(projetoP602, itensDoEstado(projetoP602, estado), followupsP602, hojeP602), hojeP602);
  expect(f.casos.flatMap((c) => c.itens).some((p) => p.cat.includes("TORNIQUETES") && !p.cat.includes("QR"))).toBe(false);
  expect(f.contagem.execucao).toBe(15);
});

test("laudo: bloco de reincidência com ranking, ▼ caiu / ▲ voltou e legenda; sem histórico suficiente não aparece", () => {
  const h = html({ historico: historicoP602 });
  expect(h).toContain("o que mais sai e volta · últimos 5 testes · 01/11 a 29/11");
  const bloco = h.slice(h.indexOf("o que mais sai e volta"), h.indexOf("Disponibilidade por sistema"));
  expect(bloco).toContain("Torniquete 01");
  expect(bloco).toContain("▼ 3");
  expect(bloco).toContain("▲ 2");
  expect(bloco).toContain("vezes que o equipamento entrou em falha");
  expect(bloco.indexOf("Torniquete 01")).toBeLessThan(bloco.indexOf("Torniquete 02")); // 3 quedas antes de 2
  expect(html()).not.toContain("o que mais sai e volta");
  expect(html({ historico: historicoP602.slice(-2) })).not.toContain("o que mais sai e volta");
  expect(h).toContain("melhorou ·"); // legenda das setas do comparativo
});
