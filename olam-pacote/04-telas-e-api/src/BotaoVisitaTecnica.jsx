// Botão "Visita Técnica" na home do projeto (Marcio, 11/12/2026): como Energia e Ambulância, por fora da CCO.
// Grava na Manutenção da CCO (cco_manutencao) — é a mesma visita; a CCO também abre, completa e registra.
// Com técnico no local o botão fica laranja e mostra há quanto tempo; com visita aguardando entrevista, avisa.
import { useEffect, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { visitasAbertas, rotuloVisita, minutosNoLocal, fmtDur } from "./visitaTecnica";

async function lerVisitas(pid) {
  try {
    const db = getFirestore(getApps()[0] || initializeApp({}));
    const s = await getDoc(doc(db, "cco_manutencao", pid));
    return s.exists() ? (s.data().registros || []) : [];
  } catch (e) {
    try { return JSON.parse(localStorage.getItem(`cco_manutencao_${pid}`) || "[]"); } catch (e2) { return []; }
  }
}

export default function BotaoVisitaTecnica({ projectId, onAbrir, T, ler = lerVisitas, intervaloMs = 60000 }) {
  const [abertas, setAbertas] = useState([]);
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    let vivo = true;
    const buscar = () => ler(projectId).then((r) => { if (vivo) { setAbertas(visitasAbertas(r)); setAgora(new Date()); } });
    buscar();
    const t = setInterval(buscar, intervaloMs);
    return () => { vivo = false; clearInterval(t); };
  }, [projectId, ler, intervaloMs]);
  const emCampo = abertas.filter((r) => !r.saidaEm), aguardando = abertas.filter((r) => r.saidaEm);
  const aberta = abertas[0] || null, noLocal = emCampo.length > 0;
  const cor = noLocal ? "#f59e0b" : "#fb923c";
  const sub = emCampo.length > 1 ? `${emCampo.length} técnicos no local · ${emCampo.map((r) => rotuloVisita(r, agora)).join(" · ")}`
    : noLocal ? `Técnico no local · ${fmtDur(minutosNoLocal(emCampo[0], agora))}${emCampo[0].empresa ? ` · ${emCampo[0].empresa}` : ""}`
    : aguardando.length > 1 ? `${aguardando.length} visitas aguardando a entrevista do líder`
    : aberta ? "Visita aguardando a entrevista do líder" : "Chegada e saída do técnico · entrevista";
  const mod = T && T.mod ? T.mod(cor) : "transparent";
  return (
    <button className="mk-navigation" data-testid="botao-visita-tecnica" onClick={onAbrir}
      style={{ background: mod, border: `1.5px solid ${noLocal ? cor : cor + "44"}`, borderRadius: 16, padding: "16px 14px", cursor: "pointer", width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left", boxShadow: T && T.modShadow, animation: noLocal ? "mkVisitaPulse 2s ease-in-out infinite" : undefined }}>
      <div style={{ width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, background: cor + "22", flexShrink: 0 }}>🛠️</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: T && T.ttl ? T.ttl(cor) : cor }}>Visita Técnica</div>
        <div data-testid="visita-tecnica-sub" style={{ fontSize: 10, color: noLocal || aberta ? cor : "#64748b", marginTop: 1, fontWeight: noLocal || aberta ? 700 : 400 }}>{sub}</div>
      </div>
      <span style={{ color: cor + "88", fontSize: 18 }}>›</span>
      {noLocal && <style>{`@keyframes mkVisitaPulse{0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,.55)}70%{box-shadow:0 0 0 10px rgba(245,158,11,0)}}`}</style>}
    </button>
  );
}
