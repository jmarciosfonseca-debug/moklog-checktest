import { pidDoCodigo, plantaoEmCampo, resumoDaEquipe, equipeParaRd } from "./rdEquipe";

const MAPA = { status: "enviado", postos: [
  { rotulo: "Vigilante Líder", pessoaNome: "Nilton Ferreira" }, { rotulo: "Porteiro CCO", pessoaNome: "Mathaus Nogueira" },
  { rotulo: "Vigilante Tático", pessoaNome: "Wagner Lima", situacao: "ft" }, { rotulo: "Vigilante Apoio", pessoaNome: "" }] };

test("código do RD → projeto do mapa", () => {
  expect(pidDoCodigo("MK604")).toBe("P604");
  expect(pidDoCodigo("MK311A")).toBe("P311A");
  expect(pidDoCodigo("MK_HOME")).toBeNull();
  expect(pidDoCodigo("MK077")).toBeNull();
});

test("plantão em campo pela hora: 05:00 é o noturno da véspera, 07:00 o diurno; P606 troca às 07h", () => {
  expect(plantaoEmCampo("P604", new Date("2026-12-14T05:00:00"))).toEqual({ turno: "N", data: "2026-12-13" });
  expect(plantaoEmCampo("P604", new Date("2026-12-14T07:00:00"))).toEqual({ turno: "D", data: "2026-12-14" });
  expect(plantaoEmCampo("P604", new Date("2026-12-14T19:00:00"))).toEqual({ turno: "N", data: "2026-12-14" });
  expect(plantaoEmCampo("P606", new Date("2026-12-14T06:30:00"))).toEqual({ turno: "N", data: "2026-12-13" });
});

test("resumo da equipe e texto da chavinha", async () => {
  expect(resumoDaEquipe(MAPA)).toBe("Líder Nilton Ferreira · Porteiro CCO Mathaus Nogueira · Tático Wagner Lima (FT)");
  const ler = jest.fn(async () => MAPA);
  expect(await equipeParaRd("MK604", new Date("2026-12-14T05:10:00"), ler)).toBe("Equipe (noturno 13/12): Líder Nilton Ferreira · Porteiro CCO Mathaus Nogueira · Tático Wagner Lima (FT).");
  expect(ler.mock.calls[0][1]).toContain("2026-12-13");
  expect(await equipeParaRd("MK604", new Date("2026-12-14T07:10:00"), async () => null)).toBe("Equipe (diurno 14/12): mapa ainda não enviado — completar à mão.");
  expect(await equipeParaRd("MK_HOME", new Date(), ler)).toBeNull();
});
