// Cartão "Pendências de equipamento · texto livre" da tela Equipamentos.
// Em cima: o que está em aberto, com "Concluir". Embaixo: o formulário (equipamento + problema, quantos itens quiser, uma data).
import React, { useState } from "react";
import { lista, abertas, montarNovas, concluir, linkWhats, hojeISO } from "./pendenciasLivres";

const br = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const diasDesde = (iso, hoje) => Math.max(0, Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86400000));
const VAZIA = () => ({ equipamento: "", problema: "" });

export default function PendenciasLivres({ data, project, onSalvar, podeEditar = true, por = "", dark = true, hoje = hojeISO(), abrir = (u) => window.open(u, "_blank") }) {
  const c = dark ? { bg: "#0b1220", bd: "#1e293b", tx: "#f1f5f9", sub: "#94a3b8", campo: "#060c18" } : { bg: "#ffffff", bd: "#e2e8f0", tx: "#0f172a", sub: "#64748b", campo: "#f8fafc" };
  const todas = lista(data), emAberto = abertas(todas);
  const [linhas, setLinhas] = useState([VAZIA()]);
  const [desde, setDesde] = useState(hoje);
  const [erros, setErros] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const [enviadas, setEnviadas] = useState(null);   // últimas salvas: link do WhatsApp continua na tela
  const campo = { width: "100%", boxSizing: "border-box", background: c.campo, color: c.tx, border: `1px solid ${c.bd}`, borderRadius: 8, padding: "9px 10px", fontSize: 14 };
  const mudar = (i, patch) => setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const salvar = async () => {
    const { novas, erros: es } = montarNovas(linhas, desde, por);
    setErros(es);
    if (es.length || ocupado) return;
    setOcupado(true);
    const ok = await onSalvar([...todas, ...novas]);
    setOcupado(false);
    if (!ok) return;
    setLinhas([VAZIA()]); setEnviadas(novas);
    try { abrir(linkWhats(project, novas)); } catch (e) { /* o link fica na tela */ }
  };
  const fechar = async (p) => {
    if (ocupado || !window.confirm(`Concluir a pendência "${p.equipamento} — ${p.problema}"? Ela sai da lista e do Mapa de Equipe.`)) return;
    setOcupado(true); await onSalvar(concluir(todas, p.id, hoje, por)); setOcupado(false);
  };

  return (
    <div data-testid="pendencias-livres" style={{ background: c.bg, border: `1px solid ${emAberto.length ? "#b45309" : c.bd}`, borderRadius: 14, padding: "14px 16px", marginBottom: 12 }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: c.tx }}>Pendências de equipamento · texto livre</div>
      <div style={{ fontSize: 11.5, color: c.sub, marginTop: 2 }}>Para o que não está no cadastro (ex.: banco da moto rasgado). Vai para o WhatsApp e aparece em todo Mapa de Equipe até ser concluída.</div>

      {emAberto.length > 0 && <div style={{ marginTop: 10 }}>
        {emAberto.map((p, i) => <div key={p.id} data-testid="pendencia-aberta" style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", borderTop: `1px solid ${c.bd}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.tx }}>{i + 1}. {p.equipamento}</div>
            <div style={{ fontSize: 13, color: c.tx }}>{p.problema}</div>
            <div style={{ fontSize: 11, color: "#f59e0b", fontWeight: 700 }}>desde {br(p.desde)} · {diasDesde(p.desde, hoje) === 0 ? "hoje" : `há ${diasDesde(p.desde, hoje)} dia${diasDesde(p.desde, hoje) === 1 ? "" : "s"}`}</div>
          </div>
          {podeEditar && <button onClick={() => fechar(p)} disabled={ocupado} aria-label={`Concluir pendência ${i + 1}`} style={{ border: "1px solid #16a34a", background: "#16a34a22", color: "#22c55e", borderRadius: 8, padding: "6px 10px", fontSize: 12, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap" }}>✓ Concluir</button>}
        </div>)}
        <a href={linkWhats(project, emAberto)} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#22c55e", fontWeight: 700 }}>Enviar a lista em aberto no WhatsApp</a>
      </div>}

      {podeEditar && <div style={{ marginTop: 12, borderTop: `1px solid ${c.bd}`, paddingTop: 10 }}>
        {linhas.map((l, i) => <div key={i} style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: c.sub, flex: 1 }}>ITEM {i + 1}</div>
            {linhas.length > 1 && <button onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))} aria-label={`Remover item ${i + 1}`} style={{ background: "transparent", border: "none", color: c.sub, fontSize: 16, cursor: "pointer" }}>×</button>}
          </div>
          <input aria-label={`Qual o equipamento? (item ${i + 1})`} placeholder="Qual o equipamento? (ex.: Moto)" value={l.equipamento} onChange={(e) => mudar(i, { equipamento: e.target.value })} style={campo} />
          <textarea aria-label={`Qual o problema? (item ${i + 1})`} placeholder="Qual o problema? (ex.: banco rasgado)" rows={2} value={l.problema} onChange={(e) => mudar(i, { problema: e.target.value })} style={{ ...campo, marginTop: 6, resize: "vertical", fontFamily: "inherit" }} />
        </div>)}
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={() => setLinhas((ls) => [...ls, VAZIA()])} style={{ border: `1px dashed ${c.bd}`, background: "transparent", color: c.tx, borderRadius: 8, padding: "8px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>+ Mais um</button>
          <label style={{ fontSize: 12, color: c.sub, display: "flex", alignItems: "center", gap: 6 }}>Data<input type="date" aria-label="Data da pendência" value={desde} max={hoje} onChange={(e) => setDesde(e.target.value)} style={{ ...campo, width: "auto", padding: "7px 8px" }} /></label>
        </div>
        {erros.length > 0 && <div role="alert" style={{ fontSize: 12, color: "#ef4444", fontWeight: 700, marginTop: 8 }}>{erros.join(" ")}</div>}
        <button onClick={salvar} disabled={ocupado} data-testid="salvar-pendencias" style={{ marginTop: 10, width: "100%", border: "none", borderRadius: 10, padding: "12px", fontSize: 14, fontWeight: 800, color: "#fff", background: "linear-gradient(135deg,#16a34a,#15803d)", cursor: "pointer", opacity: ocupado ? 0.6 : 1 }}>{ocupado ? "Salvando…" : "Salvar e enviar no WhatsApp"}</button>
        {enviadas && <div data-testid="pendencias-salvas" style={{ fontSize: 12, color: "#22c55e", fontWeight: 700, marginTop: 8 }}>✓ {enviadas.length} pendência{enviadas.length === 1 ? "" : "s"} salva{enviadas.length === 1 ? "" : "s"}. Já entra{enviadas.length === 1 ? "" : "m"} no próximo Mapa de Equipe. <a href={linkWhats(project, enviadas)} target="_blank" rel="noopener noreferrer" style={{ color: "#22c55e" }}>Abrir o WhatsApp de novo</a></div>}
      </div>}
    </div>
  );
}
