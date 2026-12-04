// O Universo SIS⁺ 3D do app vai dentro da apresentação (tecla U) como um pacote gerado.
import fs from "fs";
import path from "path";
import { montarApresentacao, montarUniverso, extrasDoUniverso3D } from "./apresentacao";
import { analisarProjeto } from "./analisar";
import { montarCalc } from "./sisMais";

const { assinatura, dadosDoApp, SAIDA } = require("../../scripts/gerar-universo-relatorio");
const pacote = fs.readFileSync(SAIDA, "utf8");
const molde = fs.readFileSync(path.join(__dirname, "../../public/relatorio-geral/molde.html"), "utf8");

test("o pacote do universo está em dia com o universo do app", () => {
  // Falhou? O universo do app mudou: rode `node scripts/gerar-universo-relatorio.js` e publique junto.
  expect(/origem:([0-9a-f]{16})/.exec(pacote.slice(0, 400))[1]).toBe(assinatura());
  expect(pacote).toContain("__RGU3D");
  expect(pacote).not.toMatch(/<\/script/i);
  expect(pacote).not.toMatch(/(?:src|href)=["']https?:/); // nada buscado da internet
  expect(pacote.length).toBeLessThan(900000);
});

test("os módulos e as ligações são os mesmos da abertura do app", () => {
  const { MODS, LIG } = dadosDoApp(), ids = MODS.map((m) => m[0]);
  expect(MODS.length).toBeGreaterThanOrEqual(29);
  ["eq", "pe", "pr", "out"].forEach((g) => expect(MODS.some((m) => m[1] === g)).toBe(true));
  LIG.forEach(([a, b]) => { expect(ids).toContain(a); expect(ids).toContain(b); });
  MODS.forEach((m) => expect(pacote).toContain(m[2])); // o nome de cada módulo está no pacote
});

test("os números do projeto entram no módulo certo, com o texto escapado", () => {
  const ex = extrasDoUniverso3D([{ nome: "Teste semanal", valor: "97%" }, { nome: "Semanas com teste", valor: "12/12" }, { nome: "Faltas", valor: '<img src=x onerror="x">' }, { nome: "Sem módulo", valor: "1" }]);
  expect(Object.keys(ex).sort()).toEqual(["mapadia", "tsem"]);
  expect(ex.tsem).toContain("Teste semanal: 97% · Semanas com teste: 12/12");
  expect(ex.tsem).toContain('data-pct="97"'); expect(ex.mapadia).not.toContain("data-pct");
  expect(ex.mapadia).not.toContain("<img"); expect(ex.mapadia).toContain("&lt;img");
  const ids = dadosDoApp().MODS.map((m) => m[0]);
  Object.keys(extrasDoUniverso3D(["Teste semanal", "Semanas com teste", "Análise de risco", "Energia", "Sistemas", "Equipe", "Rotatividade", "Treinamento", "Faltas", "Mapa de equipe", "Ronda virtual", "Supervisão", "Acessos à CCO"].map((nome) => ({ nome, valor: "1" })))).forEach((m) => expect(ids).toContain(m));
});

test("a apresentação leva o pacote inteiro e continua sem endereço externo; sem pacote, sai sem ele", () => {
  const rg = analisarProjeto({ pid: "P605", project: { id: "P605", name: "Golgi Dutra", categories: [] }, history: [], computeHealth: () => ({ pct: 0 }), docs: { equipeDoc: { colaboradores: [{ id: "1", nome: "A", funcao: "VSPP Líder", status: "ativo", admissao: "2024-01-01" }] } }, hojeISO: "2026-12-04" });
  const calc = montarCalc(rg.sis) || { layers: [], geral: 0, got: 0, max: 0, n: 0, plan: [], scen: [], resid: [], semDado: [] };
  expect(Array.isArray(montarUniverso(rg, calc))).toBe(true);
  const com = montarApresentacao({ rg, calc, molde, fontesCss: "", logo: "x", universo3d: pacote }), sem = montarApresentacao({ rg, calc, molde, fontesCss: "", logo: "x" });
  expect(com).toContain("__RGU3D"); expect(sem).not.toContain("window.__RGU3D=");
  expect(com.length - sem.length).toBeGreaterThan(pacote.length - 2000);
  expect(com).not.toMatch(/(?:src|href)=["']https?:/);
});

test("o script da apresentação é JavaScript válido (um erro de sintaxe apagaria R, M e U em silêncio)", () => {
  const { SCRIPT_INTERACOES } = require("./interacoes");
  // eslint-disable-next-line no-new-func
  expect(() => new Function(SCRIPT_INTERACOES)).not.toThrow();
  expect(SCRIPT_INTERACOES).not.toMatch(/=>|\bconst\b|\blet\b|`/); // ES5: roda igual em qualquer navegador
});
