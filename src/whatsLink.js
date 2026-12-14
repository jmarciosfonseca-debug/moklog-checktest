// WhatsApp Business (Marcio, 14/12/2026): o aparelho corporativo tem dois WhatsApps
// (particular e Business). No Android o link abre direto o Business (com.whatsapp.w4b);
// se ele não estiver instalado, o Chrome cai no wa.me normal. iPhone e computador seguem no wa.me.
export const PACOTE_BUSINESS = "com.whatsapp.w4b";
const ehAndroid = (ua) => /Android/i.test(ua || (typeof navigator !== "undefined" ? navigator.userAgent : ""));

// textoCodificado: já passado por encodeURIComponent.
export function waUrl(textoCodificado, ua) {
  const normal = `https://wa.me/?text=${textoCodificado}`;
  if (!ehAndroid(ua)) return normal;
  return `intent://send?text=${textoCodificado}#Intent;scheme=whatsapp;package=${PACOTE_BUSINESS};S.browser_fallback_url=${encodeURIComponent(normal)};end`;
}
