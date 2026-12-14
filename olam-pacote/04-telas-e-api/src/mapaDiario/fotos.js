// Mapa de Equipe diário — foto do colaborador cadastrado (somente leitura), para o "Ver" na tela e para o PDF consolidado.
// Reaproveita o resolvedor único da Equipe (fotoDe): foto por referência imutável (equipes/{pid}/fotos) ou legada no cadastro.
// Posto com nome digitado sem cadastro, ou colaborador sem foto, fica sem foto (a tela mostra as iniciais) — nunca quebra.
import { getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { carregarFotos, fotoDe } from "../fotosEquipe";

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const normNome = norm;

export const iniciais = (nome) => {
  const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

// Faltas e FT de cada colaborador (Marcio, 06/12/2026): no mapa visual, ao lado do nome, para ver quem mais falta e quem
// mais faz FT. Fonte: a ficha do colaborador (o próprio mapa lança falta e FT nela). Janela: últimos 12 meses.
export const MESES_FALTAS_FT = 12;
export function contarFaltasFt(colaboradores, agora = new Date()) {
  const corte = new Date(agora); corte.setMonth(corte.getMonth() - MESES_FALTAS_FT);
  const desde = corte.toISOString().slice(0, 10), ate = new Date(agora.getTime() + 86400000).toISOString().slice(0, 10);
  const porId = {}, porNome = {};
  for (const c of colaboradores || []) {
    if (!c || typeof c !== "object") continue;
    const r = { faltas: 0, ft: 0, porMes: {} }; // porMes: { "2026-12": { faltas, ft } }
    for (const h of c.historico || []) {
      const d = String((h && h.data) || "").slice(0, 10);
      if (!h || !d || d < desde || d > ate || (h.tipo !== "Falta" && h.tipo !== "FT")) continue;
      const m = r.porMes[d.slice(0, 7)] || (r.porMes[d.slice(0, 7)] = { faltas: 0, ft: 0 });
      if (h.tipo === "Falta") { r.faltas++; m.faltas++; } else { r.ft++; m.ft++; }
    }
    if (c.id) porId[c.id] = r;
    const n = norm(c.nome);
    if (n && !porNome[n]) porNome[n] = r;
  }
  return { porId, porNome };
}
// Limites de faltas NO MÊS (Marcio, 06/12/2026): 3 = amarelo · 5 = vermelho · acima de 5 = alerta na pessoa.
export const FALTAS_MES_AMARELO = 3, FALTAS_MES_VERMELHO = 5;
export const nivelFaltasMes = (n) => (n > FALTAS_MES_VERMELHO ? "alerta" : n >= FALTAS_MES_VERMELHO ? "vermelho" : n >= FALTAS_MES_AMARELO ? "amarelo" : "normal");
// Faltas e FT da pessoa no mês informado ("AAAA-MM"), a partir da contagem.
export const noMes = (c, mes) => (c && c.porMes && c.porMes[mes]) || { faltas: 0, ft: 0 };

// { faltas, ft } da pessoa; null = não está no cadastro (nome digitado, cobertura da base) ou contagem não carregada.
export function faltasFtDaPessoa(fotos, pessoaId, nome) {
  const c = fotos && fotos.faltasFt;
  if (!c) return null;
  return (pessoaId && c.porId[pessoaId]) || (nome && c.porNome[norm(nome)]) || null;
}

// colaboradores: itens do cadastro (com fotoRef/foto/temFoto); mapaFotos: { ref: dataUrl }. Devolve dados simples { porId, porNome }.
export function montarFotos(colaboradores, mapaFotos, agora = new Date()) {
  const porId = {}, porNome = {};
  for (const c of colaboradores || []) {
    const f = fotoDe(c, mapaFotos);
    if (!f) continue;
    if (c.id) porId[c.id] = f;
    const n = norm(c.nome);
    if (n && !porNome[n]) porNome[n] = f;
  }
  return { porId, porNome, faltasFt: contarFaltasFt(colaboradores, agora) };
}

// Foto de uma pessoa: pelo id do cadastro; sem id (ou sem foto), pelo nome completo igual ao do cadastro.
export function fotoDaPessoa(fotos, pessoaId, nome) {
  if (!fotos) return "";
  return (pessoaId && fotos.porId[pessoaId]) || (nome && fotos.porNome[norm(nome)]) || "";
}

const cache = new Map();
const VALIDADE_MS = 2 * 60 * 1000; // curto: a contagem de faltas/FT acompanha os mapas que vão sendo concluídos ao longo do dia
export function limparCacheFotosMapa() { cache.clear(); }

export async function loadFotosProjeto(pid) {
  const c = cache.get(pid);
  if (c && Date.now() - c.em < VALIDADE_MS) return c.fotos;
  const app = getApps()[0];
  if (!app) throw new Error("Firebase não iniciado");
  const db = getFirestore(app);
  const [snap, mapaFotos] = await Promise.all([getDoc(doc(db, "equipes", pid)), carregarFotos(db, pid)]);
  const d = snap.exists() ? snap.data() : {};
  const fotos = montarFotos([...(d.colaboradores || []), ...(d.desligados || [])], mapaFotos);
  cache.set(pid, { fotos, em: Date.now() });
  return fotos;
}
