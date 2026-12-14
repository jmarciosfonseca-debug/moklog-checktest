// Resumo do Fim de Semana (Marcio, 12/12/2026). Substitui o texto do WhatsApp "RESUMO DE FINAL DE SEMANA".
// Cinco plantões em sequência — sexta noite, sábado dia, sábado noite, domingo dia, domingo noite. Cada líder (o do
// Mapa de Equipe do turno) marca Sim/Não nos itens, conta as RS enviadas e conclui; o próximo abre. Na segunda de
// madrugada sai o painel do fim de semana e a conclusão. Só regra aqui (sem tela e sem banco).
import { horarioDoTurno, HORARIOS_PROJETO } from "../mapaDiario/horarios";

export const PLANTOES = [
  { key: "sexN", dia: 0, turno: "N", rotulo: "Sexta noite", curto: "Sex N" },
  { key: "sabD", dia: 1, turno: "D", rotulo: "Sábado dia", curto: "Sáb D" },
  { key: "sabN", dia: 1, turno: "N", rotulo: "Sábado noite", curto: "Sáb N" },
  { key: "domD", dia: 2, turno: "D", rotulo: "Domingo dia", curto: "Dom D" },
  { key: "domN", dia: 2, turno: "N", rotulo: "Domingo noite", curto: "Dom N" },
];
export const ITENS = [
  { key: "colisao", curto: "Colisão", rotulo: "Ocorrência de colisão", emoji: "🚗" },
  { key: "energia", curto: "Energia", rotulo: "Queda de energia", emoji: "⚡" },
  { key: "eletronica", curto: "Eletrônica", rotulo: "Ocorrência eletrônica", emoji: "📹" },
  { key: "sistemica", curto: "Sistêmica", rotulo: "Ocorrência sistêmica", emoji: "🖥️" },
  { key: "incendio", curto: "Alarme incêndio", rotulo: "Problema no alarme de incêndio", emoji: "🔥" },
  { key: "outros", curto: "Outros", rotulo: "Ocorrência pessoal / outros", emoji: "📌" },
  // Visita da supervisão (Marcio, 14/12/2026): registro, não alteração — "Sim" não deixa o plantão vermelho.
  { key: "supervisao", curto: "Supervisão", rotulo: "Visita da supervisão", emoji: "🧭", positivo: true },
];
export const OCORRENCIAS = ITENS.filter((i) => !i.positivo);
const vDe = (x, k) => ((x && x.itens && x.itens[k]) || {}).v;
const tDe = (x, k) => String(((x && x.itens && x.itens[k]) || {}).txt || "").trim();
export const supervisoes = (resumo) => PLANTOES.filter((p) => vDe(resumo.plantoes[p.key], "supervisao") === "sim").map((p) => ({ p, txt: tDe(resumo.plantoes[p.key], "supervisao") }));
export const PRAZO_SEGUNDA_HORAS = 12; // até segunda 12:00 ainda dá para concluir o fim de semana

const pad = (n) => String(n).padStart(2, "0");
export const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const somaDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return isoLocal(d); };
export const br = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
export const aplica = (pid) => !!HORARIOS_PROJETO[pid];

export const dataDoPlantao = (sexta, p) => somaDias(sexta, p.dia);
// Janela do plantão pelo horário do projeto (noturno vira a meia-noite).
export function janela(pid, sexta, p) {
  const h = horarioDoTurno(pid, p.turno) || (p.turno === "D" ? { inicio: "06:00", fim: "18:00" } : { inicio: "18:00", fim: "06:00" });
  const data = dataDoPlantao(sexta, p);
  const ini = new Date(`${data}T${h.inicio}:00`), fim = new Date(`${data}T${h.fim}:00`);
  if (fim <= ini) fim.setDate(fim.getDate() + 1);
  return { inicio: ini, fim };
}

// Qual fim de semana a tela mostra agora: o que está correndo (sexta noite até segunda 12h) ou o último.
export function fimDeSemanaAtual(pid, agora = new Date()) {
  const d = new Date(agora); d.setHours(12, 0, 0, 0);
  while (d.getDay() !== 5) d.setDate(d.getDate() - 1);
  let sexta = isoLocal(d);
  if (agora < janela(pid, sexta, PLANTOES[0]).inicio) sexta = somaDias(sexta, -7);
  const fecha = new Date(`${somaDias(sexta, 3)}T${pad(PRAZO_SEGUNDA_HORAS)}:00:00`);
  return { sexta, emAndamento: agora >= janela(pid, sexta, PLANTOES[0]).inicio && agora < fecha, fechaEm: fecha };
}

export const novoResumo = (pid, sexta) => ({ projetoId: pid, sexta, plantoes: {}, criadoEm: new Date().toISOString() });
const feito = (r, p) => { const x = r && r.plantoes && r.plantoes[p.key]; return !!(x && (x.concluidoEm || x.naoPreenchido)); };

// Plantão da vez: o primeiro da sequência que ainda não foi concluído nem pulado.
export function plantaoDaVez(resumo) { return PLANTOES.find((p) => !feito(resumo, p)) || null; }
export const completo = (resumo) => PLANTOES.every((p) => feito(resumo, p));

// O que o líder pode fazer com o plantão da vez agora.
export function situacaoDoPlantao(pid, resumo, p, { agora = new Date(), mapa = null } = {}) {
  const j = janela(pid, resumo.sexta, p);
  if (agora < j.inicio) return { pode: false, motivo: `${p.rotulo} começa ${br(isoLocal(j.inicio))} às ${pad(j.inicio.getHours())}:${pad(j.inicio.getMinutes())}.` };
  const podePular = agora >= new Date(j.fim.getTime() + 60 * 60000);
  if (!mapa || mapa.status !== "enviado") return { pode: false, podePular, motivo: `Aguardando o Mapa de Equipe de ${p.rotulo.toLowerCase()} (${br(dataDoPlantao(resumo.sexta, p))}) ser concluído. O líder vem do mapa.` };
  return { pode: true, podePular, janela: j };
}

// Puxados do app, para o líder só conferir.
export function energiaNaJanela(eventos, j) {
  return (eventos || []).filter((e) => e && !e.arquivado && e.inicioQueda && new Date(e.inicioQueda) >= j.inicio && new Date(e.inicioQueda) < j.fim);
}
export function visitasNaJanela(registros, j) {
  return (registros || []).filter((r) => r && !r.arquivado && r.chegadaEm && new Date(r.chegadaEm) >= j.inicio && new Date(r.chegadaEm) < j.fim);
}
export function faltasDoMapa(mapa) {
  const ps = (mapa && mapa.postos) || [];
  return { faltas: ps.filter((p) => p.situacao === "falta").length, ft: ps.filter((p) => p.situacao === "ft").length };
}
const hm = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export function sugestaoEnergia(eventos) {
  if (!eventos.length) return null;
  return eventos.map((e) => `queda às ${hm(e.inicioQueda)}${e.fimQueda || e.retorno ? ` (voltou ${hm(e.fimQueda || e.retorno)})` : ""}`).join("; ");
}

// Para concluir: todos os itens respondidos; "Sim" com uma linha do que foi; RS informada (0 vale).
export function erroDoPlantao(x) {
  const falta = OCORRENCIAS.filter((i) => !x.itens || !x.itens[i.key] || !x.itens[i.key].v);
  if (falta.length) return `Responda Sim ou Não em: ${falta.map((i) => i.rotulo.toLowerCase()).join(", ")}.`;
  const semTexto = ITENS.filter((i) => vDe(x, i.key) === "sim" && !tDe(x, i.key));
  if (semTexto.length) return `Descreva em uma linha o que houve em: ${semTexto.map((i) => i.rotulo.toLowerCase()).join(", ")}.`;
  if (x.rs === "" || x.rs == null || !(Number(x.rs) >= 0)) return "Informe quantas RS foram enviadas no plantão (0 se nenhuma).";
  return null;
}
export const semAlteracao = (x) => !!(x && x.concluidoEm && OCORRENCIAS.every((i) => vDe(x, i.key) !== "sim"));
export const houve = (resumo, item) => PLANTOES.filter((p) => { const x = resumo.plantoes[p.key]; return x && x.itens && x.itens[item] && x.itens[item].v === "sim"; });
export const totalRS = (resumo) => PLANTOES.reduce((s, p) => s + (Number((resumo.plantoes[p.key] || {}).rs) || 0), 0);

// Conclusão de segunda: uma linha por plantão.
export function conclusao(resumo) {
  return PLANTOES.map((p) => {
    const x = resumo.plantoes[p.key];
    const quem = x && x.lider ? ` · ${x.lider}` : "";
    if (!x || (!x.concluidoEm && !x.naoPreenchido)) return { p, txt: "não concluído", tipo: "falta", quem };
    if (x.naoPreenchido) return { p, txt: "não preenchido pelo líder", tipo: "falta", quem };
    const sims = OCORRENCIAS.filter((i) => vDe(x, i.key) === "sim");
    const rs = Number(x.rs) || 0;
    return { p, quem, tipo: sims.length ? "alt" : "ok", rs,
      txt: sims.length ? sims.map((i) => `${i.rotulo.toLowerCase()}: ${x.itens[i.key].txt}`).join(" · ") : "plantão sem alteração" };
  });
}

// WhatsApp (13/12/2026): enxuto — período, RS, o que houve e as observações. Sem lista de líderes.
// Sem nada a relatar, só o texto curto de fim de semana sem alteração.
export function textoWhats(resumo, nomeProjeto = "") {
  const P = resumo.plantoes, segunda = somaDias(resumo.sexta, 3);
  const fatos = conclusao(resumo).filter((c) => c.tipo === "alt").map((c) => `• *${c.p.rotulo} (${br(dataDoPlantao(resumo.sexta, c.p))})* — ${c.txt}`);
  const obs = PLANTOES.map((p) => ({ p, o: String((P[p.key] || {}).obs || "").trim() })).filter((x) => x.o).map((x) => `• *${x.p.rotulo}* — ${x.o}`);
  const faltou = conclusao(resumo).filter((c) => c.tipo === "falta").map((c) => c.p.rotulo.toLowerCase());
  const rs = totalRS(resumo);
  const sup = supervisoes(resumo).map((s) => `${s.p.rotulo.toLowerCase()}${s.txt ? ` (${s.txt})` : ""}`);
  return [
    `📋 *RESUMO DO FIM DE SEMANA · ${resumo.projetoId}*${nomeProjeto ? ` · ${nomeProjeto}` : ""}`,
    `📅 Sexta ${br(resumo.sexta)} (noite) a segunda ${br(segunda)} (05h)`,
    "",
    ...(fatos.length ? ["*O que aconteceu*", ...fatos, ""] : ["✅ Fim de semana sem alteração.", ""]),
    ...(obs.length ? ["*Observações*", ...obs, ""] : []),
    `🧭 Visita da supervisão: ${sup.length ? sup.join(" · ") : "não houve"}`,
    `📝 RS enviadas no fim de semana: *${rs}*`,
    ...(faltou.length ? [`⚠️ Sem preenchimento: ${faltou.join(", ")}`] : []),
    "", "_Moked CheckTest © Moked Security_",
  ].join("\n");
}
