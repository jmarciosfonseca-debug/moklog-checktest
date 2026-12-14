// Tela do Resumo do Fim de Semana — botão na home do projeto (Marcio, 12/12/2026).
import { useEffect, useRef, useState } from "react";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { getApps, initializeApp } from "firebase/app";
import { PLANTOES, ITENS, br, dataDoPlantao, somaDias, fimDeSemanaAtual, novoResumo, plantaoDaVez, completo, situacaoDoPlantao, janela,
  energiaNaJanela, visitasNaJanela, faltasDoMapa, sugestaoEnergia, erroDoPlantao, conclusao, totalRS, textoWhats, OCORRENCIAS } from "./regras";
import { lerResumo, gravarPlantao } from "./dados";
import { montarRelatorioFds } from "./relatorio";
import { loadMapa } from "../mapaDiario/dados";
import { chaveMapa } from "../mapaDiario/regras";
import { liderDe } from "../mapaDiario/conferencia";
import { abrirParaImpressao } from "../relatorios/padraoMoked";
import { waUrl } from "../whatsLink";

const lerDoc = async (col, pid) => { try { const s = await getDoc(doc(getFirestore(getApps()[0] || initializeApp({})), col, pid)); return s.exists() ? s.data() : {}; } catch (e) { return {}; } };
const API = {
  lerResumo, gravarPlantao,
  lerMapa: (pid, data, turno) => loadMapa(pid, chaveMapa(pid, data, turno)).catch(() => null),
  lerEnergia: async (pid) => ((await lerDoc("energia_ocorrencias", pid)).eventos || []),
  lerVisitas: async (pid) => ((await lerDoc("cco_manutencao", pid)).registros || []),
};

export default function ResumoFimDeSemana({ project, onBack, dark = true, api = API, agora: agoraFn = () => new Date(), abrirWhats = (u) => window.open(u, "_blank") }) {
  const c = dark ? { bg: "#050a14", card: "#0b1220", bd: "#1e293b", tx: "#f1f5f9", sub: "#94a3b8", campo: "#060c18", alt: "#2a0d0d" } : { bg: "#f1f5f9", card: "#fff", bd: "#e2e8f0", tx: "#0f172a", sub: "#64748b", campo: "#f8fafc", alt: "#fef2f2" };
  const pid = project.id;
  const [fds] = useState(() => fimDeSemanaAtual(pid, agoraFn()));
  const [resumo, setResumo] = useState(null);
  const [vez, setVez] = useState(null);       // { p, sit, mapa, lider, auto }
  const [x, setX] = useState(null);           // plantão em edição
  const [msg, setMsg] = useState({ tipo: "", txt: "" });
  const [ocupado, setOcupado] = useState(false);
  const timer = useRef(null);

  const preparar = async (r) => {
    setResumo(r);
    const p = plantaoDaVez(r);
    if (!p || !fds.emAndamento) { setVez(p ? { p, sit: { pode: false, motivo: "O prazo deste fim de semana terminou (segunda 12h)." } } : null); setX(null); return; }
    const data = dataDoPlantao(r.sexta, p);
    const mapa = await api.lerMapa(pid, data, p.turno);
    const sit = situacaoDoPlantao(pid, r, p, { agora: agoraFn(), mapa });
    if (!sit.pode) { setVez({ p, sit }); setX(null); return; }
    const [ev, vis] = await Promise.all([api.lerEnergia(pid), api.lerVisitas(pid)]);
    const j = janela(pid, r.sexta, p), en = energiaNaJanela(ev, j), auto = { energia: en.length, visitas: visitasNaJanela(vis, j).length, ...faltasDoMapa(mapa) };
    const lider = (liderDe(mapa) || {}).nome || "";
    const salvo = r.plantoes[p.key] || {};
    const itens = { ...Object.fromEntries(ITENS.map((i) => [i.key, { v: "", txt: "" }])), ...(salvo.itens || {}) };
    if (!salvo.itens && en.length) itens.energia = { v: "sim", txt: sugestaoEnergia(en), auto: true };
    setVez({ p, sit, mapa, lider, auto });
    setX({ key: p.key, data, turno: p.turno, lider, itens, rs: salvo.rs ?? "", obs: salvo.obs || "", auto });
  };
  useEffect(() => {
    api.lerResumo(pid, fds.sexta).then((r) => preparar(r || novoResumo(pid, fds.sexta)))
      .catch(() => setMsg({ tipo: "erro", txt: "Não consegui abrir o resumo agora. Verifique a conexão." }));
    return () => timer.current && clearTimeout(timer.current);
  }, [pid]); // eslint-disable-line

  const guardar = async (px, extra = {}) => { const r = await api.gravarPlantao(pid, fds.sexta, px.key, { ...px, ...extra, atualizadoEm: new Date().toISOString() }, resumo); setResumo(r); return r; };
  const mudar = (patch) => setX((a) => { const n = { ...a, ...patch }; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => guardar(n).catch(() => {}), 2000); return n; });
  const item = (k, patch) => mudar({ itens: { ...x.itens, [k]: { ...x.itens[k], ...patch } } });
  const concluir = async () => {
    const er = erroDoPlantao(x); if (er) { setMsg({ tipo: "erro", txt: er }); return; }
    if (timer.current) clearTimeout(timer.current);
    setOcupado(true);
    try { const r = await guardar(x, { rs: Number(x.rs), concluidoEm: new Date().toISOString() }); setMsg({ tipo: "ok", txt: `${vez.p.rotulo} concluído. ${plantaoDaVez(r) ? `Próximo: ${plantaoDaVez(r).rotulo}.` : "Fim de semana completo."}` }); await preparar(r); }
    catch (e) { setMsg({ tipo: "erro", txt: "Não foi salvo no servidor (sem conexão). Tente de novo." }); }
    setOcupado(false);
  };
  const pular = async () => {
    if (!window.confirm(`Marcar ${vez.p.rotulo.toLowerCase()} como "não preenchido pelo líder" e seguir para o próximo plantão?`)) return;
    setOcupado(true);
    try { const r = await api.gravarPlantao(pid, fds.sexta, vez.p.key, { key: vez.p.key, naoPreenchido: true, em: new Date().toISOString() }, resumo); await preparar(r); } catch (e) { setMsg({ tipo: "erro", txt: "Sem conexão. Tente de novo." }); }
    setOcupado(false);
  };

  const card = { background: c.card, border: `1px solid ${c.bd}`, borderRadius: 14, padding: 14, marginBottom: 12 };
  const pill = (on, cor) => ({ border: `1px solid ${on ? cor : c.bd}`, background: on ? cor : "transparent", color: on ? "#fff" : c.tx, borderRadius: 8, padding: "7px 14px", fontSize: 13, fontWeight: 800, cursor: "pointer" });
  const campo = { width: "100%", boxSizing: "border-box", background: c.campo, color: c.tx, border: `1px solid ${c.bd}`, borderRadius: 10, padding: "10px 12px", fontSize: 14 };
  const P = resumo ? resumo.plantoes : {};
  const estado = (pp) => { const y = P[pp.key]; if (y && y.naoPreenchido) return { t: "✗", cor: "#94a3b8" }; if (y && y.concluidoEm) return OCORRENCIAS.some((i) => (y.itens[i.key] || {}).v === "sim") ? { t: "●", cor: "#ef4444" } : { t: "✓", cor: "#22c55e" }; if (vez && vez.p.key === pp.key) return { t: "▶", cor: "#f59e0b" }; return { t: "·", cor: c.sub }; };

  return (
    <div style={{ minHeight: "100vh", background: c.bg, color: c.tx }}>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "14px 16px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <button onClick={onBack} style={{ background: "transparent", border: `1px solid ${c.bd}`, color: c.tx, borderRadius: 10, padding: "8px 12px", fontSize: 14, cursor: "pointer" }}>← Voltar</button>
          <div style={{ minWidth: 0 }}><div style={{ fontSize: 18, fontWeight: 900 }}>Resumo do Fim de Semana</div>
            <div style={{ fontSize: 12, color: c.sub }}>{pid} · {br(fds.sexta)} sexta noite → {br(somaDias(fds.sexta, 3))} segunda madrugada</div></div>
        </div>
        {msg.txt && <div role={msg.tipo === "erro" ? "alert" : "status"} data-testid="fds-msg" style={{ ...card, borderColor: msg.tipo === "erro" ? "#ef4444" : "#16a34a", color: msg.tipo === "erro" ? "#fca5a5" : "#4ade80", fontWeight: 700, fontSize: 14 }}>{msg.txt}</div>}
        {resumo && <div data-testid="fds-painel" style={{ ...card, padding: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(86px,1.3fr) repeat(5,1fr)", gap: 3, fontSize: 11, alignItems: "center" }}>
            <div />
            {PLANTOES.map((pp) => { const y = P[pp.key], s = estado(pp); return <div key={pp.key} data-testid={`fds-col-${pp.key}`} style={{ textAlign: "center", padding: "6px 2px", borderRadius: 8, background: vez && vez.p.key === pp.key ? "#f59e0b22" : "transparent", border: vez && vez.p.key === pp.key ? "1px solid #f59e0b" : "1px solid transparent" }}>
              <div style={{ fontWeight: 900 }}>{pp.curto}</div><div style={{ color: c.sub }}>{br(dataDoPlantao(fds.sexta, pp))}</div>
              <div style={{ color: c.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{y && y.lider ? y.lider.split(" ")[0] : "—"}</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: s.cor }}>{s.t}</div></div>; })}
            {ITENS.map((i) => [<div key={i.key} style={{ color: c.sub, padding: "3px 0" }}>{i.emoji} {i.curto}</div>,
              ...PLANTOES.map((pp) => { const y = P[pp.key]; const v = y && y.concluidoEm ? (y.itens[i.key] || {}).v : null; return <div key={pp.key + i.key} style={{ textAlign: "center", fontWeight: 900, color: v === "sim" ? (i.positivo ? "#3b82f6" : "#ef4444") : v === "nao" ? "#22c55e" : c.sub }}>{v === "sim" ? "●" : v === "nao" ? "✓" : "·"}</div>; })])}
            <div style={{ fontWeight: 800, padding: "4px 0" }}>📝 RS ({totalRS(resumo)})</div>
            {PLANTOES.map((pp) => <div key={pp.key + "rs"} style={{ textAlign: "center", fontWeight: 900 }}>{P[pp.key] && P[pp.key].concluidoEm ? Number(P[pp.key].rs) || 0 : "·"}</div>)}
          </div>
        </div>}

        {vez && !x && <div data-testid="fds-aguardando" style={{ ...card, borderColor: "#f59e0b88" }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>Plantão da vez: {vez.p.rotulo} · {br(dataDoPlantao(fds.sexta, vez.p))}</div>
          <div style={{ fontSize: 13, color: c.sub }}>{vez.sit.motivo}</div>
          {vez.sit.podePular && <button data-testid="fds-pular" disabled={ocupado} onClick={pular} style={{ ...pill(false, "#64748b"), marginTop: 10 }}>Plantão não preenchido — seguir para o próximo</button>}
        </div>}

        {x && <div data-testid="fds-form" style={{ ...card, borderColor: "#f59e0b" }}>
          <div style={{ fontSize: 15, fontWeight: 900 }}>{vez.p.rotulo} · {br(x.data)}</div>
          <div style={{ fontSize: 13, color: c.sub, marginBottom: 6 }}>Líder: <b style={{ color: c.tx }}>{x.lider || "—"}</b> <span>(do Mapa de Equipe)</span></div>
          <div data-testid="fds-auto" style={{ fontSize: 12, color: c.sub, marginBottom: 10 }}>Do app neste plantão: {x.auto.energia} queda{x.auto.energia === 1 ? "" : "s"} de energia · {x.auto.visitas} visita{x.auto.visitas === 1 ? "" : "s"} técnica{x.auto.visitas === 1 ? "" : "s"} · {x.auto.faltas} falta{x.auto.faltas === 1 ? "" : "s"} · {x.auto.ft} FT</div>
          {ITENS.map((i) => { const it = x.itens[i.key] || { v: "", txt: "" }; return <div key={i.key} style={{ padding: "8px 0", borderTop: `1px solid ${c.bd}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 150, fontSize: 14, fontWeight: 700 }}>{i.emoji} {i.rotulo}</div>
              <button aria-label={`${i.rotulo}: Não`} onClick={() => item(i.key, { v: "nao", txt: "" })} style={pill(it.v === "nao", "#16a34a")}>Não</button>
              <button aria-label={`${i.rotulo}: Sim`} onClick={() => item(i.key, { v: "sim" })} style={pill(it.v === "sim", i.positivo ? "#2563eb" : "#dc2626")}>Sim</button>
            </div>
            {it.v === "sim" && <input aria-label={`O que houve: ${i.rotulo}`} value={it.txt} placeholder={i.positivo ? "Quem veio e horário (ex.: Christian, 22:40)" : "O que houve, em uma linha"} onChange={(ev) => item(i.key, { txt: ev.target.value })} style={{ ...campo, marginTop: 6 }} />}
            {it.auto && <div style={{ fontSize: 11, color: "#f59e0b", marginTop: 3 }}>Preenchido pelo módulo de Energia — confira.</div>}
          </div>; })}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 0", borderTop: `1px solid ${c.bd}` }}>
            <div style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>📝 RS enviadas no plantão</div>
            <button aria-label="Menos uma RS" onClick={() => mudar({ rs: Math.max(0, (Number(x.rs) || 0) - 1) })} style={pill(false, "#334155")}>−</button>
            <input aria-label="RS enviadas" inputMode="numeric" value={x.rs} onChange={(ev) => mudar({ rs: ev.target.value.replace(/\D/g, "") })} style={{ ...campo, width: 60, textAlign: "center", fontWeight: 900 }} />
            <button aria-label="Mais uma RS" onClick={() => mudar({ rs: (Number(x.rs) || 0) + 1 })} style={pill(false, "#334155")}>+</button>
          </div>
          <textarea aria-label="Observação do plantão" rows={2} value={x.obs} placeholder="Observação (opcional) — ex.: choveu a madrugada inteira" onChange={(ev) => mudar({ obs: ev.target.value })} style={{ ...campo, resize: "vertical", fontFamily: "inherit" }} />
          <button data-testid="fds-concluir" disabled={ocupado} onClick={concluir} style={{ marginTop: 12, width: "100%", border: "none", borderRadius: 12, padding: 15, fontSize: 16, fontWeight: 900, color: "#fff", background: "#16a34a", cursor: "pointer" }}>{ocupado ? "Salvando…" : "✓ Concluir meu plantão"}</button>
          <div style={{ fontSize: 11, color: c.sub, textAlign: "center", marginTop: 6 }}>Salva sozinho enquanto você marca. Ao concluir, abre para o próximo líder.</div>
        </div>}

        {resumo && (completo(resumo) || !fds.emAndamento) && <div data-testid="fds-conclusao" style={card}>
          <div style={{ fontSize: 15, fontWeight: 900, marginBottom: 8 }}>Conclusão do fim de semana · {totalRS(resumo)} RS</div>
          {conclusao(resumo).map((k) => <div key={k.p.key} style={{ fontSize: 13, padding: "6px 0", borderTop: `1px solid ${c.bd}` }}>
            <b>{k.p.rotulo}</b> <span style={{ color: c.sub }}>{br(dataDoPlantao(fds.sexta, k.p))}{k.quem}</span><br />
            <span style={{ color: k.tipo === "ok" ? "#22c55e" : k.tipo === "alt" ? "#f87171" : c.sub, fontWeight: 700 }}>{k.txt}</span>{k.rs != null && <span style={{ color: c.sub }}> · {k.rs} RS</span>}</div>)}
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            <button data-testid="fds-whats" onClick={() => abrirWhats(waUrl(encodeURIComponent(textoWhats(resumo, project.name))))} style={{ flex: 1, border: "none", borderRadius: 10, padding: 12, fontWeight: 800, color: "#fff", background: "#16a34a", cursor: "pointer" }}>Enviar no WhatsApp</button>
            <button data-testid="fds-pdf" onClick={() => abrirParaImpressao(montarRelatorioFds(project, resumo), `resumo-fim-de-semana_${pid}_${fds.sexta}.html`)} style={{ flex: 1, border: `1px solid ${c.bd}`, borderRadius: 10, padding: 12, fontWeight: 800, color: c.tx, background: "transparent", cursor: "pointer" }}>Relatório (PDF)</button>
          </div>
        </div>}
      </div>
    </div>
  );
}
