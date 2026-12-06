// Cenário do P602 (Golgi Mauá), teste de 29/11/2026 — transcrito do PDF real de 5 páginas (43 pendências, T1–T5).
// O teste ANTERIOR (22/11) é montado a partir das datas "desde" do próprio laudo: tudo que começou depois de 22/11
// estava operacional; três itens "voltaram a operar" são ilustrativos (o PDF de 22/11 não faz parte do cenário).
import { canonicalFollowupKey } from "../followups";

const it = (id, label, itemLabels) => ({ id, label, type: "items", itemLabels });
export const projetoP602 = {
  id: "P602", name: "Golgi Mauá",
  categories: [
    it("incendio", "01 - ALARME DE INCÊNDIO", ["Central 01", "Central 02"]),
    it("perimetral", "02 - ALARME PERIMETRAL", ["Zona 01", "Zona 02", "Zona 03", "Zona 04"]),
    it("ar", "03 - AR-CONDICIONADO", ["Split 01", "Split 02"]),
    it("cco", "04 - CCO (EQUIPAMENTOS)", ["CPU 01", "CPU 02", "Joystick", "Nobreak", "Rádio", "Telefone"]),
    { id: "cftv", label: "05 - CFTV", type: "count", total: 49 },
    it("eclusacco", "06 - ECLUSA CCO (ABERTURA)", ["Porta 01 — Local", "Porta 01 — Remota", "Porta 02 — Local", "Porta 02 — Remota"]),
    it("garras", "07 - GARRAS (ECLUSAS)", ["Entrada 01", "Entrada 02", "Saída 01", "Saída 02"]),
    it("internet", "08 - INTERNET", ["Link principal"]),
    it("moncda", "09 - MONITOR CCO CDA (CONTROLE DE ACESSO)", ["Monitor 01"]),
    it("moncftv", "10 - MONITOR CCO CFTV", ["Monitor 01", "Monitor 02"]),
    it("panico", "11 - PÂNICO FIXO", ["Fixo 01"]),
    it("portaria", "12 - PORTARIA", ["Joystick", "CPU", "Monitor", "Interfone"]),
    it("portoes", "13 - PORTÕES ECLUSA", ["Entrada 01", "Entrada 02", "Saída 01", "Saída 02"]),
    it("qreclusas", "14 - QR ECLUSAS", ["Entrada 01", "Entrada 02", "Entrada 03", "Entrada 04", "Saída 01", "Saída 02", "Saída 03", "Saída 04"]),
    it("qrtorn", "15 - QR TORNIQUETES", ["Entrada 01", "Entrada 02", "Saída 01", "Saída 02"]),
    it("torn", "16 - TORNIQUETES", ["Torniquete 01", "Torniquete 02"]),
    it("totem", "17 - TOTEM ATM", ["Entrada", "Saída"]),
  ],
};
const ok = () => ({ status: "ok" });
const f = (status, since, note) => ({ status, since, note });
const cam = (id, since, note) => ({ id, status: "inop", since, note });
const CAMS = [
  cam("Câmera 25 - Perímetro 14", "2026-02-19", "Zona 2"), cam("Câmera 31 - Perimetro 16", "2026-02-25", "Zona 01"), cam("Câmera 33 - Perímetro 15", "2026-03-08", "Zona 01"),
  cam("Câmera 54 - Perimetro 04", "2026-04-07", "Zona 03"), cam("Câmera 26 - Perimetro 03", "2026-06-22", "Zona 04"), cam("Câmera 64 - Perímetro 09", "2026-09-09", "Zona 02"),
  cam("Câmera 80", "2026-09-29", "Vestiário masculino"), cam("Câmera 59 - Perímetro 13", "2026-10-20", "Zona 2"),
  cam("Câmera 38 - apoio ao motorista", "2026-11-12", "Zona 4"), cam("Câmera 39 - ptz 01", "2026-11-12", "Zona 4"), cam("Câmera 49 - perímetro 01", "2026-11-12", "Zona 4"),
  cam("Câmera 48 - perimetro 02", "2026-11-15", "Zona 4"), cam("Câmera 70 - Perímetro 08", "2026-11-24", "Zona 03"), cam("Câmera 58 - PTZ 05", "2026-11-25", "Zona 2"),
];
export const estadoP602 = {
  incendio: [ok(), ok()], perimetral: [ok(), ok(), ok(), ok()], ar: [ok(), ok()],
  cco: [f("partial", "2026-11-12", "Desligando"), ok(), f("partial", "2026-11-12", "Algumas funções inoperante"), ok(), ok(), ok()],
  cftv: { total: 49, inoperative: CAMS },
  eclusacco: [1, 2, 3, 4].map(() => f("inop", "2026-11-12", "Manual")),
  garras: [f("inop", "2026-11-29", "Não sobe"), f("inop", "2026-11-29", "Não sobe"), f("inop", "2026-05-23", "Garra não abre"), f("inop", "2026-09-06", "Garra não abre")],
  internet: [ok()], moncda: [ok()], moncftv: [f("partial", "2026-11-12", "Desligado"), ok()],
  panico: [f("inop", "2026-11-22", "Não tem")],
  portaria: [f("inop", "2026-04-16", "Desabilitado"), ok(), ok(), ok()],
  portoes: [f("inop", "2026-11-12", "Manual"), f("inop", "2026-11-12", "Manual"), f("inop", "2026-11-12", "Manuwl"), f("inop", "2026-11-12", "Manual")],
  qreclusas: [f("partial", "2026-10-27", "Não realizando a leitura"), f("partial", "2026-11-26", "Não realizando a leitura"), f("partial", "2026-11-26", "Não realizando a leitura"), f("partial", "2026-11-26", "Não realizando a leitura"), ok(), ok(), ok(), ok()],
  qrtorn: [1, 2, 3, 4].map(() => f("partial", "2026-11-26", "Falha na leitura")),
  torn: [f("partial", "2026-11-29", "Trava na Catraca"), f("partial", "2026-11-29", "Trava na Catraca")],
  totem: [f("inop", "2026-11-12", "Desligado"), f("inop", "2026-11-12", "Desligado")],
};
// Teste de 22/11: sem as falhas que começaram depois, e com três itens em falha que voltaram a operar em 29/11 (ilustrativos).
const depois = (s) => (s && s.since && s.since > "2026-11-22" ? ok() : s);
export const estadoP602Anterior = {
  ...Object.fromEntries(Object.entries(estadoP602).filter(([k]) => k !== "cftv").map(([k, v]) => [k, v.map(depois)])),
  perimetral: [ok(), ok(), f("inop", "2026-11-08", "Não aciona"), ok()],
  ar: [ok(), f("inop", "2026-11-15", "Não refrigera")],
  cftv: { total: 49, inoperative: CAMS.filter((c) => c.since <= "2026-11-22").concat([cam("Câmera 12 - Doca 02", "2026-11-15", "Sem imagem")]) },
};
export const metaP602 = { date: "2026-11-29", leader: "Mário José", cco: "Juscelia Francisca", moked: "Thaís / Vitória", start: "10:33", end: "11:19", mokedContact: true, mokedTime: "08:30", tempoPreenchimentoSeg: 2760 };
export const metaP602Anterior = { date: "2026-11-22" };
export const hojeP602 = new Date("2026-12-05T15:00:00Z");

const EM = "2026-11-23T14:00:00Z", QUEM = "Empresa de manutenção";
const e = (status, texto, proposta) => ({ id: texto.slice(0, 12), status, em: EM, responsavel: QUEM, texto, ...(proposta ? { proposta } : {}) });
const T1 = e("proposta", "Trocar câmera e instalar caixa vbox, e-mail enviado dia 20/10", { numero: "Link de E-Commerce", valor: "R$ 370,00 + R$ 32,00" });
const T2 = e("proposta", "Trocar câmera, e-mail enviado dia 20/10", { numero: "Link de E-Commerce", valor: "R$ 370,00" });
const T3 = e("execucao", "Foi solicitado pela adm priorização em outras demandas. Será verificado nas próximas visitas não havendo outras prioridades.");
const T4 = e("proposta", "Troca de todo o cabeamento inadequado. Proposta enviado em 20/08.", { numero: "SRV633.2", valor: "R$ 26.500,00" });
const T5 = e("execucao", "Será verificado na próxima visita dia 26/11");
const C25 = e("proposta", "Defeito no Poe do switch, e-mail enviado dia 17/08", { numero: "Link de E-Commerce", valor: "R$ 527,00" });
const C80 = e("executado", "Câmera foi remanejada para a portaria, se a mesma ainda de encontra no Digifort será excluída no dia 26/11.");
const CPU = e("proposta", "Necessario compra de cabo HDMI novo", { numero: "Sem necessidade de proposta", valor: "-" });
const MON = e("executado", "Necessario compra de cabo HDMI novo");
const reg = (cat, item, entry, comQuem) => { const key = canonicalFollowupKey("P602", cat, item); return [key, { key, statusAtual: entry.status, comQuem, entries: [entry] }]; };
const varios = (cat, itens, entry, comQuem) => itens.map((i) => reg(cat, i, entry, comQuem));
export const followupsP602 = Object.fromEntries([
  reg("05 - CFTV", "Câmera 25 - Perímetro 14", C25, "moked"),
  ...varios("05 - CFTV", ["Câmera 31 - Perimetro 16", "Câmera 26 - Perimetro 03", "Câmera 64 - Perímetro 09", "Câmera 59 - Perímetro 13"], T1, "moked"),
  ...varios("05 - CFTV", ["Câmera 33 - Perímetro 15", "Câmera 54 - Perimetro 04"], T2, "moked"),
  reg("12 - PORTARIA", "Joystick", T3, "manutencao"), reg("04 - CCO (EQUIPAMENTOS)", "Joystick", T3, "manutencao"),
  ...varios("07 - GARRAS (ECLUSAS)", ["Entrada 01", "Entrada 02", "Saída 01", "Saída 02"], T4, "moked"),
  ...varios("13 - PORTÕES ECLUSA", ["Entrada 01", "Entrada 02", "Saída 01", "Saída 02"], T4, "moked"),
  reg("05 - CFTV", "Câmera 80", C80, "moked"), reg("04 - CCO (EQUIPAMENTOS)", "CPU 01", CPU, "moked"), reg("10 - MONITOR CCO CFTV", "Monitor 01", MON, "moked"),
  reg("14 - QR ECLUSAS", "Entrada 01", T5, "manutencao"),
  ...varios("05 - CFTV", ["Câmera 38 - apoio ao motorista", "Câmera 39 - ptz 01", "Câmera 49 - perímetro 01", "Câmera 48 - perimetro 02"], T5, "manutencao"),
  ...varios("06 - ECLUSA CCO (ABERTURA)", ["Porta 01 — Local", "Porta 01 — Remota", "Porta 02 — Local", "Porta 02 — Remota"], T5, "manutencao"),
  ...varios("17 - TOTEM ATM", ["Entrada", "Saída"], T5, "manutencao"),
  ...varios("16 - TORNIQUETES", ["Torniquete 01", "Torniquete 02"], T5, "manutencao"),
]);

// Histórico ilustrativo de 5 testes (01/11 a 29/11) para a reincidência: os torniquetes e a Câmera 70 saem e voltam.
const variar = (base, mud) => ({ ...base, ...mud });
const semTorn = [ok(), ok()], comTorn = [f("partial", "", "Trava na Catraca"), f("partial", "", "Trava na Catraca")];
const cams = (extra) => ({ total: 49, inoperative: CAMS.filter((c) => c.since <= "2026-10-20").concat(extra) });
export const historicoP602 = [
  { meta: { date: "2026-11-01" }, state: variar(estadoP602Anterior, { torn: comTorn, cftv: cams([cam("Câmera 70 - Perímetro 08", "", "Zona 03")]), ar: [ok(), ok()], perimetral: [ok(), ok(), ok(), ok()] }) },
  { meta: { date: "2026-11-08" }, state: variar(estadoP602Anterior, { torn: semTorn, cftv: cams([]), ar: [ok(), ok()] }) },
  { meta: { date: "2026-11-15" }, state: variar(estadoP602Anterior, { torn: [comTorn[0], ok()], cftv: cams([cam("Câmera 70 - Perímetro 08", "", "Zona 03")]) }) },
  { meta: metaP602Anterior, state: estadoP602Anterior },
  { meta: metaP602, state: estadoP602 },
];
