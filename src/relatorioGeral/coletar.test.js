// Relatório Geral — o caminho inteiro do clique, com o banco e os arquivos fixos simulados.
// Usa o motor REAL da Análise de Risco para a trajetória (nenhum cálculo é refeito aqui).
import fs from "fs";
import path from "path";
import { PROJ, SEMANAS } from "../relatorios/fixtureP605";
import { gerarRelatorioGeral, coletarRisco } from "./coletar";

const BANCO = {
  equipes: { colaboradores: [{ id: "c1", nome: "Ana Lima", cargo: "VSPP Líder", status: "ativo", dataContratacao: "2022-03-01", historico: [] }], desligados: [], ferias: [] },
  acesso_cco: { registros: [{ data: "2026-12-01", nome: "Téc.", empresa: "Seventh" }] },
};
jest.mock("firebase/app", () => ({ initializeApp: () => ({}), getApps: () => [{}] }));
jest.mock("firebase/firestore", () => ({
  getFirestore: () => ({}), doc: (_db, col, id, ...resto) => ({ col, id, resto }), collection: (_db, ...p) => ({ caminho: p }), query: (r) => r, orderBy: () => ({}), limit: () => ({}), where: () => ({}),
  getDoc: async (ref) => { const d = global.__BANCO[ref.col]; return { exists: () => !!d && !ref.resto.length, data: () => d }; },
  getDocs: async () => ({ docs: [] }), setDoc: async () => {}, onSnapshot: () => () => {},
}));
const publico = path.resolve(__dirname, "../../public");
beforeAll(() => {
  global.__BANCO = BANCO;
  global.fetch = async (url) => {
    const arq = path.join(publico, decodeURIComponent(String(url)));
    if (!fs.existsSync(arq) || /\/mapas\//.test(String(url))) return { ok: false, headers: { get: () => "" } };
    const buf = fs.readFileSync(arq);
    return { ok: true, headers: { get: () => "" }, text: async () => buf.toString("utf8"), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  };
});
const computeHealth = (p, st) => {
  let total = 0, inop = 0, partial = 0;
  for (const c of p.categories) { const s = st[c.id]; if (!s) continue;
    if (c.type === "single") { total++; if (s.status === "inop") inop++; if (s.status === "partial") partial++; }
    else if (c.type === "items") s.forEach((v) => { total++; if (v.status === "inop") inop++; if (v.status === "partial") partial++; });
    else if (c.type === "count") { total += s.total; inop += s.inoperative.length; } }
  return { total, inop, partial, ok: total - inop - partial, pct: Math.round(((total - inop - partial * 0.5) / total) * 100) };
};
const stored = { P605: { history: SEMANAS } };

test("trajetória do risco: um ponto por teste guardado, pelo motor da Análise de Risco", async () => {
  const r = await coletarRisco(PROJ, stored, "2026-12-04");
  expect(r.serie).toHaveLength(SEMANAS.length);
  r.serie.forEach((s, i) => { expect(s.data).toBe(SEMANAS[i].meta.date); expect(s.nivel).toBeGreaterThanOrEqual(1); expect(s.label).toBeTruthy(); });
  expect(r.hoje === null || typeof r.hoje.nivel === "number" || r.hoje.nivel === null).toBe(true);
});

test("clique completo: lê, analisa e devolve apresentação e PDF com o mesmo SIS⁺", async () => {
  const r = await gerarRelatorioGeral({ project: PROJ, stored, computeHealth, ctmk: null, agora: new Date("2026-12-04T15:00:00") });
  expect(r.nomeBase).toBe("relatorio-geral_P605_2026-12-04");
  expect(r.apresentacao).toContain('id="stage"'); expect(r.apresentacao).not.toMatch(/\{\{/); expect((r.apresentacao.match(/@font-face/g) || []).length).toBe(6);
  expect(r.apresentacao).toContain("Golgi Dutra"); expect(r.apresentacao).toContain("Arujá/SP"); expect(r.apresentacao).toContain("Seventh");
  expect(JSON.parse(/const CALC=(\{.*\});\n/.exec(r.apresentacao)[1]).geral).toBe(r.calc.geral);
  expect(r.pdf).toContain(`${r.calc.geral}%`); expect(r.pdf).toContain("Relatório Geral do Projeto");
  expect(r.rg.cco.acessos.n).toBe(1);
});

test("projeto sem teste nem equipe: erro claro em vez de relatório vazio", async () => {
  global.__BANCO = {};
  await expect(gerarRelatorioGeral({ project: { id: "P999", name: "Vazio", categories: [] }, stored: {}, computeHealth, agora: new Date("2026-12-04T15:00:00") })).rejects.toThrow(/não tem dados suficientes/);
  global.__BANCO = BANCO;
});
