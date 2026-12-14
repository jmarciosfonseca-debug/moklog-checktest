// Nome do arquivo PDF (Marcio, 14/12/2026): sempre "P601 Golgi Cajamar - Relatório Semanal de Operacionalidade".
// O navegador usa o <title> da página como nome sugerido ao salvar em PDF, então o padrão é aplicado no título.
export const CONDOMINIOS = {
  P601: "Golgi Cajamar", P602: "Golgi Mauá", P604: "Golgi Jundiaí", P605: "Golgi Dutra",
  P606: "Golgi Duque de Caxias", P607: "Golgi Brasília", P311A: "Mega Curitiba", P311B: "Mega Itajaí",
  P505: "Klog Guarulhos", P260A: "Jatinox Unidade A", P260B: "Jatinox Unidade B", P260C: "Jatinox Unidade C",
};
const NOMES_ANTIGOS = ["Mega CL Curitiba", "Mega CL Itajaí", "Mega Curitiba", "Mega Itajaí"];
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function tituloPadrao(titulo) {
  const t = String(titulo || "");
  const m = t.match(/\b(P\d{3}[A-C]?)\b/);
  if (!m || !CONDOMINIOS[m[1]]) return t;
  const pid = m[1], nome = CONDOMINIOS[pid];
  if (t.startsWith(`${pid} ${nome} - `)) return t;
  let resto = t.replace(new RegExp(`\\b${pid}\\b`), " ");
  for (const n of [nome, ...NOMES_ANTIGOS]) resto = resto.replace(new RegExp(escRe(n), "i"), " ");
  resto = resto.split(/\s+[—·–-]\s+|\s*[—·]\s*/).map((x) => x.trim()).filter(Boolean).filter((x) => x !== "Moked").join(" — ");
  return resto ? `${pid} ${nome} - ${resto}` : `${pid} ${nome}`;
}

// Reescreve o <title> de um documento HTML completo.
export const htmlComTituloPadrao = (html) => typeof html !== "string" ? html
  : html.replace(/<title>([\s\S]*?)<\/title>/i, (_, t) => `<title>${tituloPadrao(t)}</title>`);
