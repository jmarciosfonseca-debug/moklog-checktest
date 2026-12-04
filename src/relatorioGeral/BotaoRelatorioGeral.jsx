// Relatório Geral do Projeto (Marcio, 04/12/2026) — o "botão do consultor": escolhe o projeto e, em um clique,
// baixa a apresentação no padrão do kit Moked. O PDF irmão fica ao lado, com os mesmos números.
// Só leitura: nada é gravado no banco. O gerador é carregado só no clique.
import { useState } from "react";
import { baixarHtml, abrirParaImpressao } from "../relatorios/padraoMoked";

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
      {estado.fase === "gerando" && <div data-testid="rg-status" style={{ fontSize: 12, color: "#fbbf24", marginTop: 8 }}>Lendo os dados de {pid} e montando a apresentação…</div>}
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
