// CFTV — Tempo de Gravação: contador de dias (Marcio com a operadora da CCO, 09/12/2026).
// A operadora informa a data da gravação mais antiga que a câmera ainda guarda (data inicial); a data da checagem
// (data final) já vem como hoje. O app conta os dias — ela não faz mais a conta de cabeça.
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const meioDia = (iso) => Date.parse(`${iso}T12:00:00Z`);

// Dias entre a gravação mais antiga e a checagem. Datas inválidas ou invertidas → null.
export function diasDeGravacao(desde, ate) {
  if (!ISO.test(String(desde || "")) || !ISO.test(String(ate || ""))) return null;
  const d = Math.round((meioDia(ate) - meioDia(desde)) / 86400000);
  return Number.isFinite(d) && d >= 0 ? d : null;
}

export const dataCurta = (iso) => (ISO.test(String(iso || "")) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "");
export const faixaDias = (dias) => (dias == null ? null : dias < 15 ? "Crítico" : dias < 30 ? "Atenção" : "OK");

// O que gravar na câmera ao registrar a checagem. Com data inicial, os dias são CONTADOS; sem ela, vale o número digitado.
export function checagemDaCamera({ desde, ate, diasDigitados }) {
  if (String(desde || "").trim()) {
    const dias = diasDeGravacao(desde, ate);
    if (dias === null) return { erro: ISO.test(String(ate || "")) ? "A data inicial não pode ser depois da data da checagem." : "Informe a data da checagem." };
    return { diasGravacao: dias, gravacaoDesde: desde, gravacaoAte: ate };
  }
  const n = parseFloat(diasDigitados);
  if (Number.isNaN(n) || n < 0) return { erro: "Informe a data da gravação mais antiga (ou os dias)." };
  return { diasGravacao: n, gravacaoDesde: null, gravacaoAte: ISO.test(String(ate || "")) ? ate : null };
}
