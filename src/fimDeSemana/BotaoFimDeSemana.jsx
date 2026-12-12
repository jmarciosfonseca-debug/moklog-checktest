// Botão "Resumo do Fim de Semana" na home do projeto: mostra o plantão da vez ou o último fim de semana.
import { useEffect, useState } from "react";
import { fimDeSemanaAtual, plantaoDaVez, completo, totalRS, br, somaDias } from "./regras";
import { lerResumo } from "./dados";

export default function BotaoFimDeSemana({ projectId, onAbrir, T, ler = lerResumo, agora = () => new Date() }) {
  const [r, setR] = useState(undefined);
  const fds = fimDeSemanaAtual(projectId, agora());
  useEffect(() => { let v = true; ler(projectId, fds.sexta).then((x) => v && setR(x)).catch(() => v && setR(null)); return () => { v = false; }; }, [projectId, fds.sexta, ler]);
  const vez = r ? plantaoDaVez(r) : fds.emAndamento ? { rotulo: "Sexta noite" } : null;
  const ativo = fds.emAndamento && vez;
  const cor = ativo ? "#f59e0b" : "#818cf8";
  const sub = ativo ? `Plantão da vez: ${vez.rotulo}` : r && completo(r) ? `${br(fds.sexta)}–${br(somaDias(fds.sexta, 3))} concluído · ${totalRS(r)} RS` : "Sexta noite a segunda madrugada · 5 plantões";
  return (
    <button className="mk-navigation" data-testid="botao-fds" onClick={onAbrir} style={{ background: T && T.mod ? T.mod(cor) : "transparent", border: `1.5px solid ${ativo ? cor : cor + "44"}`, borderRadius: 16, padding: "16px 14px", cursor: "pointer", width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left", boxShadow: T && T.modShadow }}>
      <div style={{ width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, background: cor + "22", flexShrink: 0 }}>🗓️</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: T && T.ttl ? T.ttl(cor) : cor }}>Resumo do Fim de Semana</div>
        <div data-testid="fds-sub" style={{ fontSize: 10, color: ativo ? cor : "#64748b", marginTop: 1, fontWeight: ativo ? 700 : 400 }}>{sub}</div>
      </div>
      <span style={{ color: cor + "88", fontSize: 18 }}>›</span>
    </button>
  );
}
