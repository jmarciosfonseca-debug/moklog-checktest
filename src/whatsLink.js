// Link de WhatsApp (14/12/2026): wa.me em todas as plataformas.
// A tentativa de abrir direto o WhatsApp Business no Android (intent://…package=com.whatsapp.w4b) quebrou os emojis
// do texto (saíam como "�") e foi revertida no mesmo dia. Quem usa dois WhatsApps escolhe o app no seletor do Android.
export const PACOTE_BUSINESS = "com.whatsapp.w4b";

// textoCodificado: já passado por encodeURIComponent.
export function waUrl(textoCodificado) {
  return `https://wa.me/?text=${textoCodificado}`;
}
