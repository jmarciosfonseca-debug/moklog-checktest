import { montarPdfCarteira, analisarCarteiraEquip, resumoGravacao } from "./pdfCarteira";

const s = (data, pct) => ({ data, pct });
const item = (nome, o = {}) => ({ nome, vezes: 3, episodios: 1, seguidos: 0, aberto: false, desde: null, ultima: "2026-10-04", ...o });
const mk = (pid, nome, vals, extra = {}) => ({ pid, nome, gravacao: extra.gravacao, rg: { cco: { manutencao: extra.manut || { usa: false } }, equip: {
  serie: vals.map((v, i) => s(`2026-${String(6 + i).padStart(2, "0")}-10`, v)), inicio: { data: "2026-06-10", pct: vals[0] }, hoje: { data: "2026-12-10", pct: vals[vals.length - 1] }, totalItens: extra.total || 100,
  inventario: { itens: extra.total || 100, grupos: extra.grupos || [{ nome: "CFTV", total: 60 }, { nome: "Perímetro", total: 40 }] }, categorias: extra.categorias || [], abertos: extra.abertos || [], intermitentes: extra.intermitentes || [], piores: extra.piores || [],
  queda: extra.queda || null, alta: extra.alta || null, movimento: { totalEntradas: 9, totalSaidas: 7 } } } });

const ITENS = [
  mk("P601", "Golgi Cajamar", [88, 90, 93, 91, 95, 96, 97], { total: 220, grupos: [{ nome: "CFTV", total: 150 }, { nome: "Perímetro", total: 40 }, { nome: "Iluminação", total: 30 }], categorias: [{ cat: "CFTV", falhas: 40, itens: 12, abertos: 3 }],
    abertos: [item("CFTV · CAM 14 Doca", { aberto: true, seguidos: 9, desde: "2026-10-11" })], intermitentes: [item("CFTV · CAM 02 Portaria", { episodios: 4, vezes: 8 })], piores: [item("Cerca · Zona 3")],
    queda: { delta: -6, data: "2026-09-13", de: 94, para: 88, itens: ["CFTV · CAM 14 Doca", "CFTV · CAM 15"] }, alta: { delta: 5, data: "2026-10-04", de: 88, para: 93, itens: ["Cerca · Zona 3"] },
    manut: { usa: true, n: 5, concluidas: 4, pendentes: 1, sistemas: [{ nome: "CFTV", n: 3 }], empresas: [{ nome: "HNA", n: 5 }] },
    gravacao: { cameras: [{ diasGravacao: 96, ultimaChecagem: "2026-12-09T10:00:00Z" }, { diasGravacao: 21, ultimaChecagem: "2026-12-01T10:00:00Z" }, { diasGravacao: null }] } }),
  mk("P602", "Golgi Mauá", [92, 91, 89, 90, 78, 82, 85], { abertos: [item("SPDA · Para-raios Bloco A", { aberto: true, seguidos: 4, desde: "2026-11-12", nota: "aguardando proposta" })], gravacao: null }),
];

test("tempo de gravação: menor, maior, abaixo de 30 e última checagem", () => {
  expect(resumoGravacao(ITENS[0].gravacao)).toEqual({ cameras: 3, checadas: 2, menor: 21, maior: 96, abaixo30: 1, ultima: "2026-12-09" });
  expect(resumoGravacao(null).cameras).toBe(0);
});

test("análise: meses, melhor e pior mês, variação e abertos do mais antigo para o mais recente", () => {
  const a = analisarCarteiraEquip(ITENS, "2026-12-10");
  expect(a.meses).toHaveLength(7);
  expect(a.projetos.map((p) => [p.pid, p.melhor.mes, p.pior.mes, p.delta])).toEqual([["P601", "2026-12", "2026-06", 9], ["P602", "2026-06", "2026-10", -7]]);
  expect(a.abertos.map((x) => [x.pid, x.dias])).toEqual([["P601", 60], ["P602", 28]]);
  expect(a.itens).toBe(320);
  expect(a.sistemas[0]).toBe("CFTV");
});

test("PDF: só equipamentos — quantidade por sistema, mês a mês, queda e recuperação, oscilação, abertos, superado, visitas e gravação", () => {
  const html = montarPdfCarteira({ rotulo: "Golgi", itens: ITENS, hoje: new Date("2026-12-10T12:00:00"), pulados: ["P607"] });
  ["1. Quantidade de equipamentos por sistema", "2. Teste semanal mês a mês", "3. O que piorou e o que melhorou", "4. Sistemas que mais apresentam problema", "5. Itens que mais oscilam", "6. Continua em aberto", "7. O que foi superado", "8. Visitas técnicas de manutenção", "9. Tempo de gravação das câmeras"].forEach((t) => expect(html).toContain(t));
  expect(html).toContain("Carteira Golgi · 2 projetos · período 10/06/2026 a 10/12/2026");
  expect(html).toContain("▼ 6 pts</b> em 13/09/2026 (94% → 88%)");
  expect(html).toContain("▲ 5 pts</b> em 04/10/2026");
  expect(html).toContain("CFTV · CAM 02 Portaria");
  expect(html).toContain("aguardando proposta");
  expect(html).toContain("HNA (5)");
  expect(html).toContain("A CCO ainda não registrou o tempo de gravação.");
  expect(html).toContain("fora deste relatório: P607");
  expect(html).not.toMatch(/falta|FT |turnover|risco/i);
  if (process.env.PREV) require("fs").writeFileSync("/tmp/claude-0/-home-claude/08f34cef-ad40-5edc-b920-0ad69566219b/scratchpad/pdfcarteira.html", html);
});
