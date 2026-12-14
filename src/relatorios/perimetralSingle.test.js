import { gerarTestePerimetralHTML } from "./perimetralConsolidado";
import fs from "fs";
test("teste avulso no padrão Moked", () => {
  const zonas = Array.from({ length: 8 }, (_, i) => `Zona ${i + 1}`);
  const pcfg = { zonas, zonaPos: Object.fromEntries(zonas.map((z, i) => [z, { x: 20 + i * 8, y: 20 + i * 8 }])) };
  const mk = (data, inop) => ({ data, turno: "Diurno", hora: "11:32", quemFez: "Rafael Favoreto Klass", zonas: Object.fromEntries(zonas.map(z => [z, { status: z === inop ? "inop" : "ok", obs: z === inop ? "Foram feitos todos os pontos da alfa Sense 07 porém sem sucesso." : "" }])) });
  const t = mk("2026-12-14", "Zona 7");
  const html = gerarTestePerimetralHTML({ teste: t, historico: [t, mk("2026-12-13", "Zona 5"), mk("2026-12-12", "Zona 7")], project: { id: "P311A", name: "Mega CL Curitiba" }, pcfg });
  expect(html).toContain("Teste Perimetral Diário");
  expect(html).toContain("Inoperante");
  expect(html).not.toContain("Frequência histórica");
  
});
