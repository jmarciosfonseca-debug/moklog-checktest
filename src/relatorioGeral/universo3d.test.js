// Tecla U: o universo DO PROJETO desenhado no motor 3D do Universo SIS⁺ do app, que vai dentro da apresentação como pacote gerado.
import fs from "fs";
import path from "path";
import { montarApresentacao, montarUniverso, projetoUniverso3D } from "./apresentacao";
import { analisarProjeto } from "./analisar";
import { montarCalc } from "./sisMais";

const { assinatura, SAIDA } = require("../../scripts/gerar-universo-relatorio");
const pacote = fs.readFileSync(SAIDA, "utf8");
const molde = fs.readFileSync(path.join(__dirname, "../../public/relatorio-geral/molde.html"), "utf8");
const motor = fs.readFileSync(path.join(__dirname, "../entrada/universo3d.js"), "utf8");

test("o pacote está em dia com o motor 3D do app", () => {
  // Falhou? O motor do universo mudou: rode `node scripts/gerar-universo-relatorio.js` e publique junto.
  expect(/origem:([0-9a-f]{16})/.exec(pacote.slice(0, 400))[1]).toBe(assinatura());
  expect(pacote).toContain("__RGU3D");
  expect(pacote).not.toMatch(/<\/script/i);
  expect(pacote).not.toMatch(/(?:src|href)=["']https?:/); // nada buscado da internet
  expect(pacote.length).toBeLessThan(900000);
});

test("o motor tem o modo projeto e ele não mexe no universo do app", () => {
  expect(motor).toContain("dados.projeto");
  expect(motor).toContain("if(!PRJ)AREAS.forEach"); // núcleo do projeto não leva às áreas
  expect(motor).toContain("if(trava<=0&&!PRJ)"); // nem atravessa de nível no zoom
  expect(motor).toContain("if(PRJ){dT=clamp(dT*f,1.6,MAXD);return}"); // afastar não sobe de nível
  expect(motor).toContain("rotinas<br>do projeto");
  // tudo que entra em tela no modo projeto passa por esc()
  const cartao = /if\(PRJ\)\{var hp=[\s\S]*?return\}/.exec(motor)[0];
  expect(cartao).toContain("esc(n.nome)"); expect(cartao).toContain("'<p>'+esc(l)+'</p>'"); expect(cartao).not.toMatch(/\+n\.desc\+|\+l\+/);
});

const rgDe = (docs = {}, history = []) => analisarProjeto({ pid: "P605", project: { id: "P605", name: "Golgi Dutra", categories: [] }, history, computeHealth: () => ({ pct: 0 }), docs: { equipeDoc: { colaboradores: [{ id: "1", nome: "A", funcao: "VSPP Líder", status: "ativo", admissao: "2024-01-01" }] }, ...docs }, hojeISO: "2026-12-04" });

test("o universo do projeto vira núcleo + rotinas com número, nos pilares do SIS⁺", () => {
  const U = [
    { id: "tsem", pilar: "eq", nome: "Teste semanal", valor: "97%", st: "ok", linhas: ["Subiu de 95% para 97%.", "2 itens fora."] },
    { id: "equipe", pilar: "pe", nome: "Equipe", valor: "15", st: "ok", linhas: ["15 ativos."] },
    { id: "mapa", pilar: "pr", nome: "Mapa de equipe", valor: "99%", st: "ok", linhas: [] },
    { id: "risco", pilar: "out", nome: "Análise de risco", valor: "Moderado", st: "at", linhas: ["Nível moderado."] },
  ];
  const p = projetoUniverso3D({ pid: "P605", nome: "Golgi Dutra", inicioISO: "2026-05-01", hojeISO: "2026-12-04" }, { geral: 86 }, U);
  expect(p).toMatchObject({ nome: "Golgi Dutra", pid: "P605", sis: "86%", st: "ok" });
  expect(p.mods).toHaveLength(4);
  expect(p.mods[0]).toEqual(["tsem", "eq", "Teste semanal", "Subiu de 95% para 97%.", "97%", "ok", ["Subiu de 95% para 97%.", "2 itens fora."]]);
  expect(p.mods.map((m) => m[1])).toEqual(["eq", "pe", "pr", "out"]);
  expect(p.lig).toEqual(expect.arrayContaining([["tsem", "risco"], ["equipe", "mapa"], ["mapa", "risco"]]));
  p.lig.forEach(([a, b]) => { expect(["tsem", "equipe", "mapa", "risco"]).toContain(a); expect(["tsem", "equipe", "mapa", "risco"]).toContain(b); }); // nunca liga a rotina que o projeto não tem
  expect(p.linhas.join(" ")).toContain("SIS⁺ de hoje: 86%");
  expect(projetoUniverso3D({ pid: "P1", nome: "X", inicioISO: "2026-05-01", hojeISO: "2026-12-04" }, { geral: 55 }, U).st).toBe("cr");
});

test("cada rotina do projeto tem id próprio e pilar válido", () => {
  const rg = rgDe(), calc = montarCalc(rg.sis), U = montarUniverso(rg, calc);
  expect(U.length).toBeGreaterThan(0);
  expect(new Set(U.map((u) => u.id)).size).toBe(U.length);
  U.forEach((u) => { expect(["eq", "pe", "pr", "out"]).toContain(u.pilar); expect(["pr", "pe", "op"]).toContain(u.g); });
});

test("a apresentação leva o motor e os dados do projeto, sem endereço externo; sem pacote, sai sem ele", () => {
  const rg = rgDe(), calc = montarCalc(rg.sis);
  const com = montarApresentacao({ rg, calc, molde, fontesCss: "", logo: "x", universo3d: pacote }), sem = montarApresentacao({ rg, calc, molde, fontesCss: "", logo: "x" });
  expect(com).toContain("__RGU3D"); expect(sem).not.toContain("window.__RGU3D=");
  expect(com.length - sem.length).toBeGreaterThan(pacote.length - 2000);
  expect(com).not.toMatch(/(?:src|href)=["']https?:/);
  const dados = JSON.parse(/window\.__RG=(\{.*\});<\/script>/.exec(sem)[1]);
  expect(dados.u3).toMatchObject({ nome: "Golgi Dutra", pid: "P605" }); expect(dados.u3.mods.length).toBe(dados.universo.length);
  expect(com).toContain("Universo de <em>Golgi Dutra</em>");
});

test("o script da apresentação é JavaScript válido (um erro de sintaxe apagaria R, M e U em silêncio)", () => {
  const { SCRIPT_INTERACOES } = require("./interacoes");
  // eslint-disable-next-line no-new-func
  expect(() => new Function(SCRIPT_INTERACOES)).not.toThrow();
  expect(SCRIPT_INTERACOES).not.toMatch(/=>|\bconst\b|\blet\b|`/); // ES5: roda igual em qualquer navegador
});
