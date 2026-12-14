// Quantos testes semanais o app guarda por projeto (Marcio, 06/12/2026: "faz o melhor").
// Eram 26 (≈ 6 meses): cada teste novo apagava o mais antigo. Passa a 52 (um ano).
// Por que não 104: o histórico de cada projeto fica num ÚNICO documento do banco, que tem teto de 1 MiB, e também na
// cópia do aparelho. Um teste ocupa de 5 a 15 KB; 104 testes de um projeto grande estourariam o teto e o teste novo
// deixaria de salvar. Com 52 há folga — e, por garantia, se o conjunto passar do limite seguro, saem os mais antigos
// até caber (nunca o teste que está sendo salvo).
export const MAX_HISTORY = 52;
export const LIMITE_SEGURO_BYTES = 700 * 1024;

const tamanho = (v) => { try { return new TextEncoder().encode(JSON.stringify(v)).length; } catch { return JSON.stringify(v).length * 2; } };

// Lista em ordem cronológica (mais antigo primeiro). Devolve os mais recentes que cabem na quantidade e no tamanho.
export function limitarHistorico(lista, { max = MAX_HISTORY, limiteBytes = LIMITE_SEGURO_BYTES } = {}) {
  let out = (Array.isArray(lista) ? lista : []).slice(-max);
  while (out.length > 1 && tamanho(out) > limiteBytes) out = out.slice(1);
  return out;
}
