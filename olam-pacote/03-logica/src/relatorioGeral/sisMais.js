// Relatório Geral — SIS⁺ da apresentação (formato do kit Moked: camadas + memória de cálculo da tecla X).
// A base é o SIS⁺ que o app já calcula (régua do cliente): cada indicador vira um requisito, com o peso que ele
// tem na nota (peso do pilar × peso do indicador). Só muda o agrupamento: em vez de RT/RH/RA, as camadas físicas.
// SIS⁺ = Σ (peso × atendimento) ÷ Σ pesos — a mesma fórmula do kit; nenhum número é digitado.

export const CAMADAS = [
  { k: "P", name: "Perímetro", ids: ["perimetro", "iluminacao"], desc: "Cerca, detecção e iluminação: a primeira barreira." },
  { k: "A", name: "Acessos", ids: ["acesso", "comunicacao"], desc: "Cancelas, torniquetes, leitores e comunicação da portaria." },
  { k: "I", name: "Áreas internas", ids: ["incendio", "panico", "energia", "infra"], desc: "Incêndio, pânico, energia e demais equipamentos." },
  { k: "M", name: "Monitoramento", ids: ["cftv", "gravacao", "cco", "ctmk"], desc: "Câmeras, gravação, central CCO e CTMK." },
  { k: "H", name: "Pessoas e procedimentos", ids: ["turnover", "treino", "assiduidade", "maturidade", "distancia", "teste", "tratativas", "mapa"], desc: "Equipe estável, treinada e com a rotina em dia." },
];
// Fases da projeção: o que cada uma leva ao teto. Equipamento nunca fica em 100% (sempre há item em manutenção).
const FASES = [
  { rotulo: "Rotina em dia", ids: ["teste", "tratativas", "mapa", "assiduidade"], teto: 1 },
  { rotulo: "Pendências recuperadas", ids: ["perimetro", "iluminacao", "acesso", "comunicacao", "incendio", "panico", "energia", "infra", "cftv", "gravacao", "cco", "ctmk"], teto: 0.95 },
  { rotulo: "Equipe consolidada", ids: ["turnover", "treino", "maturidade", "distancia"], teto: 0.85 },
];
export const ROTULOS_PLANO = ["Hoje", ...FASES.map((f) => f.rotulo)];

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const indice = (rows) => { const w = rows.reduce((s, r) => s + r.w, 0); return w ? Math.round((100 * rows.reduce((s, r) => s + r.w * r.s, 0)) / w) : null; };

// sis = resultado de calcularSIS(p, "cliente"). Devolve null quando não há indicador com valor.
export function montarCalc(sis) {
  if (!sis || !Array.isArray(sis.itens)) return null;
  const validos = sis.itens.filter((i) => typeof i.valor === "number" && typeof i.peso === "number" && i.peso > 0);
  if (!validos.length) return null;
  const pesoPilar = {}; for (const k of Object.keys(sis.pilares || {})) pesoPilar[k] = sis.pilares[k].peso;
  const somaNoPilar = {}; validos.forEach((i) => { somaNoPilar[i.pilar] = (somaNoPilar[i.pilar] || 0) + i.peso; });
  const pilaresAtivos = Object.keys(somaNoPilar).reduce((s, k) => s + (pesoPilar[k] || 0), 0) || 1;
  const linha = (i) => ({ id: i.id, req: i.nome, w: r1(((pesoPilar[i.pilar] || 0) / pilaresAtivos) * (i.peso / somaNoPilar[i.pilar]) * 100), s: r2(i.valor / 100), ev: i.texto || "" });
  const layers = [];
  for (const c of CAMADAS) {
    const rows = validos.filter((i) => c.ids.includes(i.id)).map(linha).filter((r) => r.w > 0);
    if (!rows.length) continue;
    layers.push({ k: c.k, name: c.name, desc: c.desc, v: indice(rows), got: r1(rows.reduce((s, r) => s + r.w * r.s, 0)), max: r1(rows.reduce((s, r) => s + r.w, 0)), rows });
  }
  if (!layers.length) return null;
  const todas = layers.flatMap((l) => l.rows);
  const geral = indice(todas);
  // Projeção: cada fase eleva ao teto os requisitos que ela corrige e o índice é recalculado com a mesma fórmula.
  let atual = todas.map((r) => ({ ...r })); const plan = [geral];
  for (const f of FASES) { atual = atual.map((r) => (f.ids.includes(r.id) ? { ...r, s: Math.max(r.s, f.teto) } : r)); plan.push(Math.min(97, indice(atual))); }
  const camadaH = layers.find((l) => l.k === "H");
  const resid = atual.filter((r) => r.s < 1).map((r) => r.req);
  const semDado = sis.itens.filter((i) => !i.aDefinir && typeof i.valor !== "number").map((i) => i.nome);
  return { layers, geral, got: r1(todas.reduce((s, r) => s + r.w * r.s, 0)), max: r1(todas.reduce((s, r) => s + r.w, 0)), n: todas.length, plan, scen: [camadaH ? camadaH.v : geral, plan[1], plan[plan.length - 1]], resid, semDado };
}

export const camada = (calc, k) => (calc ? calc.layers.find((l) => l.k === k) || null : null);
export const corFaixa = (v) => (typeof v !== "number" ? "#8D94A0" : v >= 86 ? "#23845A" : v >= 61 ? "#C98204" : "#C1121F");
export const nomeFaixa = (v) => (typeof v !== "number" ? "Sem dado" : v >= 86 ? "Bom" : v >= 61 ? "Atenção" : "Crítico");
