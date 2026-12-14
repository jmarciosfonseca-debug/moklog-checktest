import { exportarTudo } from "./ExportarOlam";
test("exporta todas as coleções, paginando, e baixa um arquivo por coleção mais o índice", async () => {
  const respostas = {
    "/api/exportar-olam": { ok: true, exportadoEm: "2026-12-14T18:00:00Z", colecoes: ["equipes", "perimetral"] },
    "/api/exportar-olam?colecao=equipes": { ok: true, colecao: "equipes", total: 2, documentos: [{ caminho: "equipes/P601", colecao: "equipes", projeto: "P601", dados: {} }], proximoCursor: "P601" },
    "/api/exportar-olam?colecao=equipes&cursor=P601": { ok: true, colecao: "equipes", total: 2, documentos: [{ caminho: "equipes/P602", colecao: "equipes", projeto: "P602", dados: {} }, { caminho: "equipes/P602/mapas/x", colecao: "equipes/P602/mapas", projeto: "P602", dados: {} }], proximoCursor: null },
    "/api/exportar-olam?colecao=perimetral": { ok: true, colecao: "perimetral", total: 1, documentos: [{ caminho: "perimetral/P311A", colecao: "perimetral", projeto: "P311A", dados: { testes: [] } }], proximoCursor: null },
  };
  const fetchFn = async (u) => ({ ok: true, json: async () => respostas[u] });
  const baixados = [];
  const idx = await exportarTudo({ fetchFn, baixarFn: (n, c) => baixados.push([n, JSON.parse(c)]) });
  expect(baixados.map((b) => b[0])).toEqual(["equipes.json", "perimetral.json", "_indice.json"]);
  expect(baixados[0][1]).toHaveLength(3);
  expect(idx.colecoes.equipes).toEqual({ documentosRaiz: 2, documentosComSub: 3 });
});
