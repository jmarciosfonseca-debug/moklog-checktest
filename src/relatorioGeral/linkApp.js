// Relatório Geral — link que a tecla R da apresentação abre: https://…/?abrir=<destino>&p=<projeto>.
// Aqui só se LÊ e valida o link. Quem decide se abre é o app, respeitando a sessão e os PINs de sempre:
// o link nunca libera nada sozinho.
export const DESTINOS_APP = ["analise-risco", "cco", "energia", "equipe", "painel", "perimetral", "teste-semanal", "visao-360"];
// Só com sessão gerencial (o Painel Gerencial pede o PIN dele antes de mostrar).
export const SO_GERENCIAL = ["analise-risco", "visao-360"];
// Projetos que têm o módulo de Teste Perimetral no app.
export const COM_PERIMETRAL = ["P505", "P311A"];

export function lerLinkApp(search) {
  try {
    const p = new URLSearchParams(search || "");
    const destino = String(p.get("abrir") || "").toLowerCase(), pid = String(p.get("p") || "").toUpperCase();
    if (!DESTINOS_APP.includes(destino) || !/^P\d{3}[A-Z]?$/.test(pid)) return null;
    return { destino, pid };
  } catch { return null; }
}

// Tira o link da barra de endereço depois de lido, para um F5 não reabrir o mesmo relatório.
export function limparLinkApp() {
  try {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("abrir") && !u.searchParams.has("p")) return;
    u.searchParams.delete("abrir"); u.searchParams.delete("p");
    window.history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
  } catch { /* sem History API: fica como está */ }
}

// O destino que de fato abre: perimetral só onde o módulo existe; gerencial só com sessão gerencial
// (sem ela, quem trata é o Painel Gerencial, que pede o PIN). O resto cai no Painel do Projeto.
export function destinoEfetivo(destino, pid) {
  if (destino === "perimetral" && !COM_PERIMETRAL.includes(pid)) return "painel";
  return DESTINOS_APP.includes(destino) ? destino : "painel";
}
