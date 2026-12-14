// Quadro do teste a 4 mãos no fim do formulário: "Salvar e arquivar" (passa o teste ao próximo plantão, com confirmação
// do servidor) e a lista do que libera o "Concluir e enviar" — ligada ao Mapa de Equipe noturno e à segunda 05:00.
import React from "react";
import { ROTULO_TURNO, quandoCurto } from "./regras";

export default function PainelConclusao({ sit, turno, faltaArquivar = [], onArquivar, arquivando = false, arquivado = null, erro = "", dark = true }) {
  if (!sit) return null;
  const c = dark ? { bg: "#0b1220", bd: "#1e3a5f", tx: "#e2e8f0", sub: "#94a3b8" } : { bg: "#f8fafc", bd: "#cbd5e1", tx: "#0f172a", sub: "#475569" };
  const podeArquivar = faltaArquivar.length === 0 && !arquivando;
  return (
    <div data-testid="painel-conclusao" style={{ marginTop: 12, background: c.bg, border: `1px solid ${c.bd}`, borderRadius: 12, padding: "12px 14px" }}>
      {!sit.aplica ? <div data-testid="arquivar-fora-domingo" style={{ fontSize: 11, color: c.sub, lineHeight: 1.5 }}>Salve e arquive para continuar depois (ou outro líder continuar). A trava de <b>segunda 05:00</b> para concluir vale para teste com data de domingo.</div> : <>
      <div style={{ fontSize: 12, fontWeight: 800, color: c.tx }}>Teste de domingo · 4 mãos, 2 plantões</div>
      <div style={{ fontSize: 11, color: c.sub, marginTop: 3, lineHeight: 1.5 }}>
        O diurno preenche, assina e <b>salva e arquiva</b>. O noturno continua o mesmo teste, aponta o que mais aparecer e <b>conclui e envia</b> na madrugada de segunda.
      </div>
      <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
        {sit.passos.map((p) => (
          <div key={p.id} data-testid={`passo-${p.id}`} data-ok={p.ok ? "1" : "0"} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, color: "#fff", background: p.ok ? "#16a34a" : p.trava ? "#b45309" : "#64748b" }}>{p.ok ? "✓" : p.trava ? "!" : "–"}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: c.tx }}>{p.rotulo}{p.ok ? "" : p.trava ? " — pendente" : ""}</div>
              {p.detalhe && <div style={{ fontSize: 11, color: c.sub }}>{p.detalhe}</div>}
            </div>
          </div>
        ))}
      </div></>}
      <button type="button" data-testid="btn-arquivar" onClick={onArquivar} disabled={!podeArquivar}
        style={{ marginTop: 12, width: "100%", border: "none", borderRadius: 10, padding: "13px 14px", fontSize: 14, fontWeight: 800, color: "#fff", background: "linear-gradient(135deg,#2563eb,#1e40af)", opacity: podeArquivar ? 1 : 0.5, cursor: podeArquivar ? "pointer" : "not-allowed" }}>
        {arquivando ? "Salvando no servidor…" : `Salvar e arquivar (plantão ${ROTULO_TURNO[turno] || ""})`}
      </button>
      {faltaArquivar.length > 0 && <div style={{ fontSize: 11, color: "#f59e0b", marginTop: 5 }}>Para salvar e arquivar falta: {faltaArquivar.join(", ")}.</div>}
      {erro && <div role="alert" data-testid="arquivo-erro" style={{ fontSize: 12, color: "#ef4444", fontWeight: 700, marginTop: 6 }}>Não foi salvo no servidor: {erro}. Ficou só neste aparelho — tente de novo com conexão.</div>}
      {arquivado && !erro && <div data-testid="arquivo-ok" style={{ fontSize: 12, color: "#22c55e", fontWeight: 700, marginTop: 6 }}>✓ Salvo e arquivado no servidor · {arquivado.lider} · {quandoCurto(arquivado.em)}. {arquivado.turno === "D" ? "O líder da noite continua a partir daqui." : "Conclua e envie quando liberar."}</div>}
      {sit.aplica && !sit.liberado && <div style={{ fontSize: 11, color: c.sub, marginTop: 8 }}>{sit.porGerencial ? "Gerencial: você pode concluir antes da liberação; o que faltava fica registrado no relatório." : "“Concluir e enviar” abre sozinho quando os itens pendentes acima ficarem verdes."}</div>}
    </div>
  );
}
