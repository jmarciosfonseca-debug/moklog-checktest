# Envio: WhatsApp, e-mail, PDF

## WhatsApp
- `03-logica/src/whatsLink.js` — `waUrl(textoCodificado)`: devolve `https://wa.me/?text=…` em todas as plataformas. **Não usar `intent://…package=com.whatsapp.w4b`** (tentado e revertido em 14/12: o Android perdia os emojis e os textos chegavam com "�"). Quem tem WhatsApp e WhatsApp Business no aparelho escolhe no seletor do Android. Todos os botões de WhatsApp do app usam esta função.
- Textos prontos (puros): `mapaDiario/texto.js` (mapa do plantão), `fimDeSemana/regras.js` → `textoWhats`, `equipamentos/pendenciasLivres.js` → `textoWhats`, energia e RS dentro das telas.
- Padrão dos textos: título em negrito com emoji e código do projeto, data, blocos curtos, rodapé "_Moked CheckTest © Moked Security_". No OLAM trocar o rodapé.

## E-mail
- `04-telas-e-api/src/App.jsx` → `fetch("https://api.emailjs.com/api/v1.0/email/send")` com remetente moklog@moked.com.br. Usado no RS e em avisos pontuais. No OLAM, substituir por Supabase Edge Function + provedor de e-mail. Padrão de e-mail da Moked: Calibri 11.

## PDF / HTML
- Ver 10-paineis-e-relatorios.md (padrão Moked). Nome do arquivo sempre "P601 Golgi Cajamar - <Relatório>".

## Link externo de follow-up
- `api/followup-link.js`: link/QR sem login para a empresa de manutenção e a administração responderem as pendências do teste semanal; válido 15 dias; coleção `followups`.
