import { lerLinkApp, limparLinkApp, destinoEfetivo, DESTINOS_APP, SO_GERENCIAL, COM_PERIMETRAL } from "./linkApp";
import { RELATORIOS, htmlInteracoes } from "./interacoes";

test("lê o link só quando destino e projeto são válidos", () => {
  expect(lerLinkApp("?abrir=teste-semanal&p=P607")).toEqual({ destino: "teste-semanal", pid: "P607" });
  expect(lerLinkApp("?abrir=Analise-Risco&p=p311a")).toEqual({ destino: "analise-risco", pid: "P311A" });
  expect(lerLinkApp("?view=P601_abc")).toBeNull();
  expect(lerLinkApp("?abrir=apagar-tudo&p=P601")).toBeNull();
  expect(lerLinkApp("?abrir=equipe&p=<script>")).toBeNull();
  expect(lerLinkApp("?abrir=equipe")).toBeNull();
  expect(lerLinkApp("")).toBeNull();
});

test("todo relatório da tecla R tem destino que o app entende", () => {
  RELATORIOS.forEach((r) => expect(DESTINOS_APP).toContain(r.destino));
  expect(RELATORIOS.filter((r) => r.gerencial).map((r) => r.destino).sort()).toEqual([...SO_GERENCIAL].sort());
  const nomes = RELATORIOS.map((r) => r.nome);
  expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, "pt-BR")));
});

test("perimetral só aparece e só abre onde o módulo existe", () => {
  expect(destinoEfetivo("perimetral", "P505")).toBe("perimetral");
  expect(destinoEfetivo("perimetral", "P607")).toBe("painel");
  expect(destinoEfetivo("energia", "P607")).toBe("energia");
  expect(destinoEfetivo("qualquer", "P607")).toBe("painel");
  expect(htmlInteracoes({ pid: "P607", nome: "Golgi Duque de Caxias" })).not.toContain('data-abrir="perimetral"');
  expect(htmlInteracoes({ pid: COM_PERIMETRAL[0], nome: "X" })).toContain('data-abrir="perimetral"');
});

test("limpa o link da barra de endereço e preserva o resto", () => {
  window.history.replaceState(null, "", "/?abrir=equipe&p=P601&view=P601_tok#x");
  limparLinkApp();
  expect(window.location.search).toBe("?view=P601_tok");
  expect(window.location.hash).toBe("#x");
  limparLinkApp();
  expect(window.location.search).toBe("?view=P601_tok");
  window.history.replaceState(null, "", "/");
});
