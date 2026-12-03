// Férias próximas no Mapa de Equipe (Marcio, 03/12/2026): 15 dias antes, todo mapa avisa "sairá de férias dia tal".
import { proximaFeriasDe, feriasProximasDoMapa, feriasDoMapa, feriasDaPessoa, linhaFerias, seloFerias, coberturaDefinida } from "./feriasProximas";
import { montarTextoWhatsApp } from "./texto";

const ferias = [
  { colabId: "cco", dataInicio: "2026-12-23", dataRetorno: "2027-01-22", cobertura: "" },
  { colabId: "cco", dataInicio: "2026-06-01", dataRetorno: "2026-06-30" },          // passada
  { colabId: "lider", dataInicio: "2027-01-23", dataRetorno: "2027-02-22", cobertura: "Mirandes" },
  { colabId: "apoio", dataInicio: "2026-12-12", dataRetorno: "2027-01-11", cobertura: "A DEFINIR" },
];
const colabs = [["lider", "Bruno"], ["cco", "Marize"], ["apoio", "Júlio"]].map(([id, nome]) => ({ id, nome, proximaFerias: proximaFeriasDe(id, ferias, "2026-12-10") }));
const mapa = (data, extra = {}) => ({ projetoId: "P604", data, turno: "D", postos: [
  { id: "1", rotulo: "VSPP Líder", pessoaId: "lider", pessoaNome: "Bruno", situacao: "presente" },
  { id: "2", rotulo: "Vig CCO", pessoaId: "cco", pessoaNome: "Marize", situacao: "presente" },
  { id: "3", rotulo: "VSPP Apoio", pessoaId: "apoio", pessoaNome: "Júlio", situacao: "presente" },
  { id: "4", rotulo: "Posto extra", pessoaId: "", pessoaNome: "Avulso", situacao: "presente" } ], ...extra });

test("próxima saída: só a futura mais próxima; passada não conta", () => {
  expect(proximaFeriasDe("cco", ferias, "2026-12-10")).toEqual({ inicio: "2026-12-23", retorno: "2027-01-22", cobertura: "" });
  expect(proximaFeriasDe("cco", ferias, "2026-12-24")).toBeNull();
  expect(proximaFeriasDe("ninguem", ferias, "2026-12-10")).toBeNull();
});

test("no mapa: entra quem sai em até 15 dias da data do mapa, do mais próximo para o mais distante, e se repete até a saída", () => {
  const l = feriasProximasDoMapa(mapa("2026-12-10"), colabs);
  expect(l.map((x) => [x.nome, x.posto, x.dias, x.cobertura])).toEqual([["Júlio", "VSPP Apoio", 2, ""], ["Marize", "Vig CCO", 13, ""]]); // líder sai em 44 dias: ainda não
  expect(feriasProximasDoMapa(mapa("2026-12-07"), colabs).map((x) => x.nome)).toEqual(["Júlio"]); // CCO a 16 dias: ainda não
  expect(feriasProximasDoMapa(mapa("2026-12-08"), colabs).map((x) => [x.nome, x.dias])).toEqual([["Júlio", 4], ["Marize", 15]]); // no 15º dia entra
  expect(feriasProximasDoMapa(mapa("2026-12-12"), colabs)[0]).toMatchObject({ nome: "Júlio", dias: 0 }); // no dia da saída ainda avisa
  expect(feriasProximasDoMapa(mapa("2026-12-13"), colabs).map((x) => x.nome)).toEqual(["Marize"]); // saiu: some
  const faltou = mapa("2026-12-10"); faltou.postos[2].situacao = "falta";
  expect(feriasProximasDoMapa(faltou, colabs).map((x) => x.nome)).toEqual(["Marize"]); // quem faltou não está no plantão
});

test("texto: diz o dia, quantos dias faltam e a cobertura (ou que não está definida)", () => {
  const [julio, marize] = feriasProximasDoMapa(mapa("2026-12-10"), colabs);
  expect(seloFerias(marize)).toBe("Sairá de férias em 23/12/2026 (faltam 13 dias)");
  expect(linhaFerias(julio)).toBe("Júlio (VSPP Apoio) sairá de férias em 12/12/2026 — faltam 2 dias · retorno 11/01/2027 · COBERTURA NÃO DEFINIDA");
  expect(linhaFerias({ ...marize, dias: 1, cobertura: "Mirandes" })).toContain("amanhã · retorno 22/01/2027 · cobertura: Mirandes");
  expect(coberturaDefinida("A definir")).toBe(false); expect(coberturaDefinida(" - ")).toBe(false); expect(coberturaDefinida("Jhonatans Assunção")).toBe(true);
});

test("mapa concluído: o aviso fica gravado e sai no texto do WhatsApp; mapa antigo sem o campo não quebra", () => {
  const m = mapa("2026-12-10", { feriasProximas: feriasProximasDoMapa(mapa("2026-12-10"), colabs), horario: { inicio: "06:00", fim: "18:00" } });
  expect(feriasDoMapa(m)).toHaveLength(2);
  expect(feriasDaPessoa(feriasDoMapa(m), "cco").inicio).toBe("2026-12-23");
  expect(feriasDaPessoa(feriasDoMapa(m), "")).toBeNull();
  const t = montarTextoWhatsApp(m);
  expect(t).toContain("🚩 *ATENÇÃO — FÉRIAS PRÓXIMAS*");
  expect(t).toContain("Marize (Vig CCO) sairá de férias em 23/12/2026 — faltam 13 dias");
  expect(feriasDoMapa(mapa("2026-12-10"))).toEqual([]);
  expect(montarTextoWhatsApp(mapa("2026-12-10", { horario: { inicio: "06:00", fim: "18:00" } }))).not.toContain("FÉRIAS PRÓXIMAS");
});
