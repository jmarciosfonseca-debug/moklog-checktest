// Relatório Geral do Projeto (Marcio, 04/12/2026) — o "botão do consultor": escolhe o projeto e, em um clique,
// baixa a apresentação no padrão do kit Moked. O PDF irmão fica ao lado, com os mesmos números.
// Só leitura: nada é gravado no banco. O gerador é carregado só no clique.
import { useState } from "react";
import { baixarHtml, abrirParaImpressao } from "../relatorios/padraoMoked";
import { carteiras } from "./carteira";

export default function BotaoRelatorioGeral({ projetos, stored, computeHealth, ctmkData }) {
  const [pid, setPid] = useState("");
  const [estado, setEstado] = useState({ fase: "parado" }); // parado | gerando | pronto | erro
  const lista = (projetos || []).filter((p) => p && (p.categories || []).length > 0);

  async function gerar(id) {
    const project = lista.find((p) => p.id === id); if (!project) return;
    setPid(id); setEstado({ fase: "gerando" });
    try {
      const { gerarRelatorioGeral } = await import("./coletar");
      const r = await gerarRelatorioGeral({ project, stored, computeHealth, ctmk: ctmkData?.[id] || null });
      baixarHtml(r.apresentacao, `${r.nomeBase}_apresentacao.html`);
      setEstado({ fase: "pronto", r });
    } catch (e) { setEstado({ fase: "erro", msg: e && e.message ? e.message : "Não foi possível gerar o relatório." }); }
  }
  // Carteira (10/12/2026): um arquivo só com uma aba por projeto do cliente e o comparativo no fim.
  const grupos = carteiras(lista);
  async function gerarCarteira(g) {
    setPid(g.id); setEstado({ fase: "gerando", carteira: g.rotulo, passo: "" });
    try {
      const { gerarRelatorioGeral, lerGravacao } = await import("./coletar");
      const { montarCarteira } = await import("./carteira");
      const { montarPdfCarteira } = await import("./pdfCarteira");
      const itens = [], pulados = [];
      for (let i = 0; i < g.projetos.length; i++) {
        const project = g.projetos[i];
        setEstado({ fase: "gerando", carteira: g.rotulo, passo: `${project.id} (${i + 1} de ${g.projetos.length})` });
        try { const r = await gerarRelatorioGeral({ project, stored, computeHealth, ctmk: ctmkData?.[project.id] || null }); const gravacao = lerGravacao ? await lerGravacao(project.id) : undefined;
          itens.push({ pid: project.id, nome: project.name, curto: project.short || project.name, html: r.apresentacao, rg: r.rg, calc: r.calc, gravacao }); }
        catch (e) { pulados.push(project.id); }
      }
      if (itens.length < 2) throw new Error(`A carteira ${g.rotulo} precisa de pelo menos 2 projetos com dados para o relatório conjunto.`);
      const html = montarCarteira({ rotulo: g.rotulo, itens, pulados });
      const nome = `relatorio-geral_carteira-${g.id}_${new Date().toLocaleDateString("sv-SE")}.html`;
      baixarHtml(html, nome);
      const pdf = montarPdfCarteira({ rotulo: g.rotulo, itens, pulados });
      setEstado({ fase: "pronto-carteira", carteira: g.rotulo, html, nome, pdf, nomePdf: nome.replace("relatorio-geral_carteira", "equipamentos_carteira"), n: itens.length, pulados });
    } catch (e) { setEstado({ fase: "erro", msg: e && e.message ? e.message : "Não foi possível gerar o relatório da carteira." }); }
  }
  const r = estado.r;
  const chip = (ativo) => ({ background: ativo ? "#b21e2733" : "transparent", border: `1px solid ${ativo ? "#b21e27" : "#1e293b"}`, color: ativo ? "#fecaca" : "#cbd5e1", borderRadius: 8, padding: "8px 10px", fontSize: 12, fontWeight: 700, cursor: estado.fase === "gerando" ? "wait" : "pointer", textAlign: "left" });
  const btn = { background: "#b21e27", border: "none", color: "#fff", borderRadius: 8, padding: "9px 12px", fontSize: 12, fontWeight: 800, cursor: "pointer" };

  return (
    <div data-testid="relatorio-geral" style={{ border: "1px solid #b21e2766", borderRadius: 12, padding: 12, marginBottom: 10, background: "#0b1220" }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: "#f1f5f9" }}>Relatório Geral do Projeto</div>
      <div style={{ fontSize: 11, color: "#94a3b8", margin: "2px 0 8px" }}>Toque no projeto para baixar a apresentação: equipamentos, equipe, operação, risco e SIS⁺ em um arquivo só.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 6 }}>
        {lista.map((p) => (
          <button key={p.id} data-testid={`rg-${p.id}`} disabled={estado.fase === "gerando"} onClick={() => gerar(p.id)} style={chip(pid === p.id)}>
            <span style={{ color: "#f87171" }}>{p.id}</span> · {p.short || p.name}
          </button>
        ))}
      </div>
      {grupos.length > 0 && <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid #1e293b" }}>
        <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6 }}>Carteira completa: um arquivo só, com uma aba por projeto e o comparativo entre eles no fim.</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {grupos.map((g) => <button key={g.id} data-testid={`rg-carteira-${g.id}`} disabled={estado.fase === "gerando"} onClick={() => gerarCarteira(g)} style={chip(pid === g.id)}><span style={{ color: "#f87171" }}>{g.rotulo}</span> · {g.projetos.length} projetos</button>)}
        </div>
      </div>}
      {estado.fase === "gerando" && estado.carteira && <div data-testid="rg-status" style={{ fontSize: 12, color: "#fbbf24", marginTop: 8 }}>Carteira {estado.carteira}: lendo {estado.passo || "os projetos"}…</div>}
      {estado.fase === "pronto-carteira" && <div data-testid="rg-status" style={{ marginTop: 8, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12, color: "#4ade80", flex: "1 1 220px" }}>Carteira {estado.carteira}: arquivo baixado com {estado.n} projetos e o comparativo.{estado.pulados.length ? ` Sem dados suficientes: ${estado.pulados.join(", ")}.` : ""}</span>
        <button style={btn} onClick={() => baixarHtml(estado.html, estado.nome)}>Baixar de novo</button>
        <button data-testid="rg-carteira-pdf" style={{ ...btn, background: "#111827", border: "1px solid #334155" }} onClick={() => abrirParaImpressao(estado.pdf, estado.nomePdf)}>PDF de equipamentos</button>
      </div>}
      {estado.fase === "gerando" && !estado.carteira && <div data-testid="rg-status" style={{ fontSize: 12, color: "#fbbf24", marginTop: 8 }}>Lendo os dados de {pid} e montando a apresentação…</div>}
      {estado.fase === "erro" && <div data-testid="rg-status" style={{ fontSize: 12, color: "#f87171", marginTop: 8 }}>{estado.msg}</div>}
      {estado.fase === "pronto" && r && (
        <div data-testid="rg-status" style={{ marginTop: 8, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "#4ade80", flex: "1 1 220px" }}>{pid}: apresentação baixada. SIS⁺ {r.calc.geral}% · {r.rg.registros.toLocaleString("pt-BR")} registros lidos.</span>
          <button style={btn} onClick={() => baixarHtml(r.apresentacao, `${r.nomeBase}_apresentacao.html`)}>Baixar de novo</button>
          <button data-testid="rg-pdf" style={{ ...btn, background: "#111827", border: "1px solid #334155" }} onClick={() => abrirParaImpressao(r.pdf, `${r.nomeBase}.html`)}>Versão PDF</button>
        </div>
      )}
      <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 8 }}>Para apresentar: abra o arquivo baixado no navegador. → avança · X mostra o cálculo do SIS⁺ · F tela cheia.</div>
    </div>
  );
}
