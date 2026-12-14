// Conferência dos líderes nos mapas 12x36 dos últimos 7 dias (gerencial, em Registros › Mapa de Equipe diário).
// Somente leitura. Mostra onde a sequência das turmas não fecha: líder diferente do de 2 dias antes, ou o mesmo em dias seguidos.
import { useState } from "react";
import { PROJETOS_DO_MAPA, dataBrasilia } from "./painel";
import { somarDias } from "./regras";
import { projetoPuxaEquipe } from "./postos";
import { loadMapasPeriodo } from "./dados";
import { conferirSequencia } from "./conferencia";

const br = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default function ConferenciaLideres({ dark, nomeProj = (p) => p, projetos = PROJETOS_DO_MAPA.filter(projetoPuxaEquipe), ler = loadMapasPeriodo, agora = () => new Date(), dias = 7 }) {
  const txt = dark ? "#f1f5f9" : "#0f172a", txt2 = dark ? "#94a3b8" : "#64748b", borda = dark ? "#1e293b" : "#e2e8f0";
  const [estado, setEstado] = useState({ fase: "parado" });
  const conferir = async () => {
    setEstado({ fase: "lendo" });
    try {
      const ate = dataBrasilia(agora()), de = somarDias(ate, -(dias - 1));
      const mapas = await ler(projetos, somarDias(de, -2), ate);   // 2 dias a mais para comparar o primeiro dia
      setEstado({ fase: "pronto", de, ate, ...conferirSequencia(mapas, { de, ate }) });
    } catch (e) { setEstado({ fase: "erro" }); }
  };
  return (
    <div data-testid="conferencia-lideres" style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${borda}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: txt }}>Conferir líderes · últimos {dias} dias</div>
          <div style={{ fontSize: 11, color: txt2 }}>Projetos 12x36: a turma volta a cada 2 dias. Mostra onde o líder do mapa não segue essa sequência.</div>
        </div>
        <button onClick={conferir} disabled={estado.fase === "lendo"} style={{ border: "1px solid #7c3aed", background: "#7c3aed22", color: "#a78bfa", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 800, cursor: "pointer" }}>{estado.fase === "lendo" ? "Lendo…" : "Conferir"}</button>
      </div>
      {estado.fase === "erro" && <div role="alert" style={{ fontSize: 12, color: "#ef4444", fontWeight: 700, marginTop: 8 }}>Não consegui ler os mapas agora. Nada foi conferido — tente de novo.</div>}
      {estado.fase === "pronto" && <div style={{ marginTop: 8 }}>
        <div data-testid="conferencia-resumo" style={{ fontSize: 12, fontWeight: 700, color: estado.achados.length ? "#f59e0b" : "#22c55e" }}>
          {br(estado.de)} a {br(estado.ate)} · {estado.conferidos} mapa{estado.conferidos === 1 ? "" : "s"} conferido{estado.conferidos === 1 ? "" : "s"} · {estado.achados.length ? `${estado.achados.length} ponto${estado.achados.length === 1 ? "" : "s"} para conferir` : "sequência de líderes fechou em todos"}
        </div>
        {estado.achados.map((a, i) => <div key={i} style={{ fontSize: 12, color: txt, padding: "5px 0", borderTop: `1px solid ${borda}`, marginTop: 5 }}>
          <b>{nomeProj(a.projetoId)}</b> · {br(a.data)} {a.turno === "N" ? "noturno" : "diurno"} — {a.texto}
        </div>)}
        {estado.achados.length > 0 && <div style={{ fontSize: 11, color: txt2, marginTop: 6 }}>Troca de plantão ou cobertura combinada também aparece aqui: o que importa é o mapa estar no nome de quem trabalhou. Mapa errado se corrige abrindo o mapa do dia e trocando o líder.</div>}
      </div>}
    </div>
  );
}
