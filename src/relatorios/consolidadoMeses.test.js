import { PROJ, SEMANAS } from "./fixtureP605";
import { montarConsolidado, MAX_COLUNAS_SEMANA } from "../generatePDF";

const HOJE = "2026-12-10T12:00:00";
// 22 testes semanais, de julho a dezembro, reaproveitando os estados reais do P605.
const MUITOS = Array.from({ length: 22 }, (_, i) => { const d = new Date("2026-07-05T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i * 7); const base = SEMANAS[i % SEMANAS.length];
  return { ...base, meta: { ...base.meta, date: d.toISOString().slice(0, 10) } }; });

test("consolidado único de vários meses: colunas por mês, tabela de testes por mês e mesmo padrão", () => {
  const { html } = montarConsolidado(PROJ, MUITOS, { hoje: HOJE, historico: MUITOS });
  expect(MUITOS.length).toBeGreaterThan(MAX_COLUNAS_SEMANA);
  expect(html).toContain("22 semanas de teste · 5 meses");
  expect(html).toContain("Testes por mês");
  expect(html).toContain("22 testes em 5 meses");
  ["jul/26", "ago/26", "set/26", "out/26", "nov/26"].forEach((m) => expect(html).toContain(`<th class="c">${m}<div class="mu">`));
  expect(html).toContain("pior estado e em quantos testes do mês falhou");
  expect(html).toMatch(/<td class="c c-[ip]">[IP] \d\/\d<\/td>/);
  // a matriz não tem mais uma coluna por semana
  const cab = /<table class="hm"><thead><tr>([\s\S]*?)<\/tr>/.exec(html)[1];
  expect((cab.match(/<th class="c">/g) || []).length).toBe(5);
  ["Pendências em aberto", "Evolução por dispositivo", "Execução dos testes", "Destaques do período"].forEach((t) => expect(html).toContain(t));
  if (process.env.PREV) require("fs").writeFileSync("/tmp/claude-0/-home-claude/08f34cef-ad40-5edc-b920-0ad69566219b/scratchpad/consmeses.html", html);
});

test("poucos testes: continua uma coluna por semana, como antes", () => {
  const { html } = montarConsolidado(PROJ, SEMANAS, { hoje: HOJE });
  const cab = /<table class="hm"><thead><tr>([\s\S]*?)<\/tr>/.exec(html)[1];
  expect((cab.match(/<th class="c">/g) || []).length).toBe(SEMANAS.length);
  expect(html).not.toContain("pior estado e em quantos testes do mês falhou");
});
