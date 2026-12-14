import { waUrl } from "../whatsLink";
// Pendências de equipamento em TEXTO LIVRE (Marcio, 07/12/2026): o que não é item do cadastro — banco da moto rasgado,
// giroflex apagado, pneu careca. O líder diz o equipamento e o problema, a data entra junto, sai a mensagem do WhatsApp
// e a pendência aparece em todo Mapa de Equipe até alguém concluir. Só regra aqui (sem tela, sem banco).
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_EQUIPAMENTO = 80, MAX_PROBLEMA = 300, MAX_CONCLUIDAS = 100;
const limpo = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
export const hojeISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const br = (iso) => (ISO.test(String(iso || "")) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
export const novoId = () => `pl${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const lista = (data) => (Array.isArray(data && data.pendenciasLivres) ? data.pendenciasLivres.filter((p) => p && p.id) : []);
export const abertas = (ps) => (ps || []).filter((p) => p && !p.concluidaEm).sort((a, b) => String(a.desde).localeCompare(String(b.desde)));

// Linhas do formulário → pendências novas, todas com a mesma data. Linha em branco é ignorada; linha pela metade é erro.
export function montarNovas(linhas, desde, por = "", gerarId = novoId) {
  const erros = [], novas = [];
  if (!ISO.test(String(desde || ""))) erros.push("Informe a data.");
  (linhas || []).forEach((l, i) => {
    const equipamento = limpo(l && l.equipamento, MAX_EQUIPAMENTO), problema = limpo(l && l.problema, MAX_PROBLEMA);
    if (!equipamento && !problema) return;
    if (!equipamento) erros.push(`Item ${i + 1}: diga qual é o equipamento.`);
    else if (!problema) erros.push(`Item ${i + 1}: diga qual é o problema.`);
    else novas.push({ id: gerarId(), equipamento, problema, desde, ...(por ? { por: limpo(por, 120) } : {}) });
  });
  if (!erros.length && !novas.length) erros.push("Escreva pelo menos uma pendência.");
  return { novas, erros };
}

// Concluir tira da lista em aberto (fica guardada como concluída, para o histórico; as mais antigas saem depois de 100).
export function concluir(ps, id, hoje = hojeISO(), por = "") {
  const out = (ps || []).map((p) => (p && String(p.id) === String(id) && !p.concluidaEm ? { ...p, concluidaEm: hoje, ...(por ? { concluidaPor: limpo(por, 120) } : {}) } : p));
  const fechadas = out.filter((p) => p.concluidaEm).sort((a, b) => String(b.concluidaEm).localeCompare(String(a.concluidaEm))).slice(0, MAX_CONCLUIDAS);
  return out.filter((p) => !p.concluidaEm || fechadas.includes(p));
}

export function textoWhats(project, itens) {
  const datas = [...new Set(itens.map((p) => p.desde))];
  return [
    `⚠️ *[${project.id}] Pendência de equipamento*`,
    `📍 ${project.name || project.id}`,
    ...(datas.length === 1 ? [`📅 ${br(datas[0])}`] : []),
    "",
    ...itens.map((p, i) => `*Item ${i + 1} · ${p.equipamento}*\n${p.problema}${datas.length > 1 ? `\n📅 ${br(p.desde)}` : ""}`),
    "",
    "⏳ Aguardando resolução",
    "",
    "_Moked CheckTest © Moked Security_",
  ].join("\n");
}
export const linkWhats = (project, itens) => waUrl(encodeURIComponent(textoWhats(project, itens)));

// Para o Mapa de Equipe: mesmo formato dos itens "em aberto" (emAberto.js), com status "pendência".
export function paraOMapa(data, hoje = hojeISO()) {
  const dias = (de) => (ISO.test(String(de || "")) ? Math.max(0, Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400000)) : null);
  return abertas(lista(data)).map((p) => ({ id: `livre:${p.id}`, categoria: "pendencia", rotuloCategoria: "Pendência", nome: p.equipamento, status: "pendência", desde: ISO.test(String(p.desde || "")) ? p.desde : "", dias: dias(p.desde), motivo: String(p.problema || "").slice(0, 140) }));
}
