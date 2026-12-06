// Resumo do mês do projeto — quadro de contagens (toque abre o detalhe em cascata) com troca de mês.
// Usado na Visão 360 (informação; não altera a nota) e no Painel do Projeto.
import { useEffect, useMemo, useState } from "react";
import { resumoDoMes, mesVizinho, mesCurto } from "./calcular";
import { carregarDocsResumoMes } from "./carregar";

const mesDeHoje = (agora) => { const d = agora || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export default function ResumoMes({ pid, dark = true, comNomes = true, ler = carregarDocsResumoMes, agora = null }) {
  const [docs, setDocs] = useState(null);
  const [erro, setErro] = useState(false);
  const [mes, setMes] = useState(() => mesDeHoje(agora));
  const [aberto, setAberto] = useState(null);
  useEffect(() => {
    let vivo = true; setDocs(null); setErro(false);
    Promise.resolve().then(() => ler(pid)).then((d) => { if (vivo) setDocs(d || {}); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [pid, ler]);
  const r = useMemo(() => (docs ? resumoDoMes({ mes, ...docs, comNomes }) : null), [docs, mes, comNomes]);
  const c = dark ? { txt: "#f1f5f9", txt2: "#94a3b8", borda: "#1e293b", fundo: "#0b1220", caixa: "#0f172a" } : { txt: "#0f172a", txt2: "#64748b", borda: "#e2e8f0", fundo: "#f8fafc", caixa: "#ffffff" };
  const atual = mes === mesDeHoje(agora);
  const seta = { background: "none", border: `1px solid ${c.borda}`, color: c.txt, borderRadius: 8, width: 30, height: 28, fontSize: 15, cursor: "pointer", lineHeight: 1 };
  if (erro) return <div role="alert" style={{ fontSize: 12, color: "#dc2626", padding: "6px 2px" }}>Não consegui ler o resumo do mês agora. Tente de novo em instantes.</div>;
  if (!r) return <div role="status" style={{ fontSize: 12, color: c.txt2, padding: "6px 2px" }}>Lendo o resumo do mês…</div>;
  const bloco = r.blocos.find((b) => b.id === aberto);
  return (
    <div data-testid="resumo-mes" style={{ background: c.fundo, border: `1px solid ${c.borda}`, borderRadius: 12, padding: 9, display: "grid", gap: 8, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: c.txt2 }}>Resumo do mês</div>
          <div data-testid="resumo-mes-nome" style={{ fontSize: 14, fontWeight: 800, color: c.txt }}>{r.nome}{atual ? " · até hoje" : ""}</div>
        </div>
        <button type="button" aria-label="Mês anterior" style={seta} onClick={() => { setMes(mesVizinho(mes, -1)); setAberto(null); }}>‹</button>
        <button type="button" aria-label="Mês seguinte" disabled={atual} style={{ ...seta, opacity: atual ? 0.35 : 1, cursor: atual ? "default" : "pointer" }} onClick={() => { setMes(mesVizinho(mes, 1)); setAberto(null); }}>›</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))", gap: 6 }}>
        {r.blocos.map((b) => {
          const cor = b.n === 0 ? c.txt2 : b.ruim ? "#dc2626" : b.bom ? "#16a34a" : b.id === "ft" ? "#2563eb" : c.txt;
          const sel = aberto === b.id;
          const sobe = b.delta > 0, corDelta = b.delta === 0 ? c.txt2 : b.ruim ? (sobe ? "#dc2626" : "#16a34a") : b.bom ? (sobe ? "#16a34a" : c.txt2) : c.txt2;
          return (
            <button key={b.id} type="button" data-testid={`resumo-${b.id}`} aria-expanded={sel} onClick={() => setAberto(sel ? null : b.id)}
              style={{ textAlign: "left", background: c.caixa, border: `${sel ? 2 : 1}px solid ${sel ? cor : c.borda}`, borderRadius: 10, padding: "7px 9px", cursor: "pointer", minWidth: 0, font: "inherit" }}>
              <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color: cor }}>{b.n}</div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: c.txt, marginTop: 3, lineHeight: 1.15 }}>{b.rotulo}</div>
              <div style={{ fontSize: 10, color: corDelta, marginTop: 2, whiteSpace: "nowrap" }}>{mesCurto(r.mesAnterior)}: {b.ant}{b.delta !== 0 ? ` ${sobe ? "▲" : "▼"}${Math.abs(b.delta)}` : ""}</div>
            </button>
          );
        })}
      </div>
      {bloco && (
        <div data-testid="resumo-detalhe" style={{ background: c.caixa, border: `1px solid ${c.borda}`, borderRadius: 10, padding: "7px 10px" }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: c.txt, marginBottom: 4 }}>{bloco.rotulo} em {r.nome} · {bloco.n}</div>
          {bloco.id === "faltas" && r.maisFaltas.length > 0 && <div style={{ fontSize: 11.5, color: c.txt2, marginBottom: 4 }}>Quem mais faltou: {r.maisFaltas.slice(0, 5).map((x) => `${x.nome} (${x.n})`).join(" · ")}</div>}
          {bloco.id === "ft" && r.maisFt.length > 0 && <div style={{ fontSize: 11.5, color: c.txt2, marginBottom: 4 }}>Quem mais fez FT: {r.maisFt.slice(0, 5).map((x) => `${x.nome} (${x.n})`).join(" · ")}</div>}
          {bloco.linhas.length === 0 && <div style={{ fontSize: 12, color: c.txt2 }}>Nada registrado neste mês.</div>}
          {bloco.linhas.slice(0, 40).map((l, i) => (
            <div key={i} style={{ display: "flex", gap: 8, fontSize: 12, padding: "3px 0", borderTop: i ? `1px solid ${c.borda}` : "none", minWidth: 0 }}>
              <span style={{ color: c.txt2, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{l.quando}</span>
              <span style={{ minWidth: 0, color: c.txt }}><b>{l.texto}</b>{l.sub ? <span style={{ color: c.txt2 }}> · {l.sub}</span> : null}</span>
            </div>
          ))}
          {bloco.linhas.length > 40 && <div style={{ fontSize: 11.5, color: c.txt2, paddingTop: 3 }}>… e mais {bloco.linhas.length - 40}</div>}
        </div>
      )}
      {(docs.falhas || []).length > 0 && <div role="alert" style={{ fontSize: 11, color: "#d97706" }}>Não foi possível ler: {docs.falhas.join(", ")}. Esses números podem estar incompletos.</div>}
      <div style={{ fontSize: 10.5, color: c.txt2 }}>Toque num quadro para ver os registros. Comparação com {mesCurto(r.mesAnterior)}. Informativo: não altera a nota.</div>
    </div>
  );
}
