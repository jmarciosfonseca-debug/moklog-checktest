// Visita Técnica — tela própria, aberta pelo botão da home (Marcio, 11/12/2026). Onde começa, termina:
// técnico(s), empresa, chegada (agora ou digitada), cronômetro, parar (agora ou digitada), o que fez, concluir.
// Grava na Manutenção da CCO (cco_manutencao): a CCO vê a mesma visita, sem ninguém abrir a CCO para isso.
import { useEffect, useRef, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { setDoc } from "./fireGuard";
import { horaDe, horaParaIso, minutosNoLocal, fmtDur, visitaAberta, mesclarVisita, empresasUsadas, nomesDosTecnicos, erroAoConcluir, resumoTempo } from "./visitaTecnica";

const COL = "cco_manutencao";
const dbDe = () => getFirestore(getApps()[0] || initializeApp({}));
const hoje = () => new Date().toLocaleDateString("sv-SE");
const novoId = () => { try { return crypto.randomUUID(); } catch (e) { return `vt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; } };
const turnoDe = (iso) => { const h = new Date(iso || Date.now()).getHours(); return h >= 6 && h < 18 ? "diurno" : "noturno"; };

async function lerLista(pid) {
  const s = await getDoc(doc(dbDe(), COL, pid));
  return s.exists() ? (s.data().registros || []) : [];
}
// Lê de novo antes de gravar e funde por id: não apaga o que a CCO gravou no meio tempo.
async function gravar(pid, visita) {
  const atual = await lerLista(pid);
  const lista = mesclarVisita(atual, visita);
  await setDoc(doc(dbDe(), COL, pid), { registros: lista, updatedAt: new Date().toISOString() });
  try { localStorage.setItem(`${COL}_${pid}`, JSON.stringify(lista)); } catch (e) { /* só cache */ }
  return lista;
}

function Cronometro({ desde }) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((agora - new Date(desde)) / 1000)), p = (n) => String(n).padStart(2, "0");
  return <div data-testid="cronometro-visita" style={{ fontSize: 40, fontWeight: 900, color: "#f59e0b", fontVariantNumeric: "tabular-nums", textAlign: "center", letterSpacing: 1 }}>{p(Math.floor(s / 3600))}:{p(Math.floor(s / 60) % 60)}:{p(s % 60)}</div>;
}

export default function VisitaTecnica({ project, onBack, dark = true, api = { ler: lerLista, gravar } }) {
  const c = dark ? { bg: "#050a14", card: "#0b1220", bd: "#1e293b", tx: "#f1f5f9", sub: "#94a3b8", campo: "#060c18" } : { bg: "#f1f5f9", card: "#ffffff", bd: "#e2e8f0", tx: "#0f172a", sub: "#64748b", campo: "#f8fafc" };
  const [carregado, setCarregado] = useState(false);
  const [lista, setLista] = useState([]);
  const [v, setV] = useState(null);
  const [msg, setMsg] = useState({ tipo: "", txt: "" });
  const [salvando, setSalvando] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    let vivo = true;
    api.ler(project.id).then((l) => {
      if (!vivo) return;
      setLista(l);
      const ab = visitaAberta(l);
      const ultimaEmpresa = empresasUsadas(l)[0] || "";
      setV(ab ? { ...ab, tecnicos: ab.tecnicos && ab.tecnicos.length ? ab.tecnicos : String(ab.tecnico || "").split(",").map((x) => x.trim()).filter(Boolean).concat(ab.tecnico ? [] : [""]) }
        : { id: novoId(), data: hoje(), empresa: ultimaEmpresa, tecnicos: [""], chegadaEm: "", saidaEm: "", servico: "", proximoPasso: "", sistema: "", origem: "botao-visita" });
      setCarregado(true);
    }).catch(() => { if (vivo) { setMsg({ tipo: "erro", txt: "Não consegui abrir as visitas agora. Verifique a conexão e tente de novo." }); setCarregado(true); } });
    return () => { vivo = false; if (timer.current) clearTimeout(timer.current); };
  }, [project.id]);

  // Salva sozinho como visita aberta (aparece na CCO e no botão da home) — 2s depois da última mudança.
  const persistir = async (nv, { concluir = false } = {}) => {
    const reg = { ...nv, tecnico: nomesDosTecnicos(nv.tecnicos).join(", "), turno: nv.turno || turnoDe(nv.chegadaEm), status: String(nv.proximoPasso || "").trim() ? "parcial" : "concluida",
      rascunho: !concluir, arquivado: false, registradoEm: nv.registradoEm || new Date().toISOString(), updatedAt: new Date().toISOString() };
    const l = await api.gravar(project.id, reg);
    setLista(l);
    return reg;
  };
  const mudar = (patch, { agora = false } = {}) => {
    setV((a) => {
      const nv = { ...a, ...patch };
      if (timer.current) clearTimeout(timer.current);
      const tem = nv.chegadaEm || nomesDosTecnicos(nv.tecnicos).length;
      if (tem) timer.current = setTimeout(() => { persistir(nv).catch(() => setMsg({ tipo: "erro", txt: "Não foi salvo no servidor (sem conexão). Continue; tento de novo na próxima mudança." })); }, agora ? 0 : 2000);
      return nv;
    });
  };
  const concluir = async () => {
    const e = erroAoConcluir(v);
    if (e) { setMsg({ tipo: "erro", txt: e }); return; }
    if (timer.current) clearTimeout(timer.current);
    setSalvando(true);
    try { await persistir(v, { concluir: true }); setMsg({ tipo: "ok", txt: `Visita registrada · ${resumoTempo(v)}. Já está na Manutenção da CCO.` }); setV(null); }
    catch (err) { setMsg({ tipo: "erro", txt: "Não foi possível registrar agora (sem conexão). Nada foi perdido: tente de novo." }); }
    setSalvando(false);
  };

  const campo = { width: "100%", boxSizing: "border-box", background: c.campo, color: c.tx, border: `1px solid ${c.bd}`, borderRadius: 10, padding: "11px 12px", fontSize: 15 };
  const lbl = { fontSize: 12, fontWeight: 700, color: c.sub, marginBottom: 5, display: "block" };
  const card = { background: c.card, border: `1px solid ${c.bd}`, borderRadius: 14, padding: 14, marginBottom: 12 };
  const grande = (bg, cor = "#fff") => ({ width: "100%", border: "none", borderRadius: 12, padding: "15px", fontSize: 16, fontWeight: 900, color: cor, background: bg, cursor: "pointer" });
  const empresas = empresasUsadas(lista);
  const noLocal = v && v.chegadaEm && !v.saidaEm;

  return (
    <div style={{ minHeight: "100vh", background: c.bg, color: c.tx, fontFamily: "inherit" }}>
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "14px 16px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <button onClick={onBack} style={{ background: "transparent", border: `1px solid ${c.bd}`, color: c.tx, borderRadius: 10, padding: "8px 12px", fontSize: 14, cursor: "pointer" }}>← Voltar</button>
          <div><div style={{ fontSize: 18, fontWeight: 900 }}>Visita Técnica</div><div style={{ fontSize: 12, color: c.sub }}>{project.id} · {project.name}</div></div>
        </div>
        {msg.txt && <div role={msg.tipo === "erro" ? "alert" : "status"} data-testid="visita-msg" style={{ ...card, borderColor: msg.tipo === "erro" ? "#ef4444" : "#16a34a", color: msg.tipo === "erro" ? "#fca5a5" : "#4ade80", fontWeight: 700, fontSize: 14 }}>{msg.txt}</div>}
        {!carregado && <div style={{ color: c.sub }}>Abrindo…</div>}
        {carregado && !v && <button data-testid="nova-visita" onClick={() => { setMsg({ tipo: "", txt: "" }); setV({ id: novoId(), data: hoje(), empresa: empresas[0] || "", tecnicos: [""], chegadaEm: "", saidaEm: "", servico: "", proximoPasso: "", sistema: "", origem: "botao-visita" }); }} style={grande("#f59e0b", "#111")}>+ Nova visita técnica</button>}
        {v && <>
          <div style={card}>
            <label style={lbl}>Técnico{v.tecnicos.length > 1 ? "s" : ""}</label>
            {v.tecnicos.map((t, i) => <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <input aria-label={`Nome do técnico ${i + 1}`} value={t} placeholder="Nome do técnico" onChange={(e) => mudar({ tecnicos: v.tecnicos.map((x, j) => (j === i ? e.target.value : x)) })} style={campo} />
              {v.tecnicos.length > 1 && <button aria-label={`Remover técnico ${i + 1}`} onClick={() => mudar({ tecnicos: v.tecnicos.filter((_, j) => j !== i) })} style={{ background: "transparent", border: "none", color: c.sub, fontSize: 20, cursor: "pointer" }}>×</button>}
            </div>)}
            <button onClick={() => mudar({ tecnicos: [...v.tecnicos, ""] })} style={{ background: "transparent", border: `1px dashed ${c.bd}`, color: c.tx, borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>+ Mais um técnico</button>
            <label style={{ ...lbl, marginTop: 12 }}>Empresa</label>
            <input aria-label="Empresa" list="vt-empresas" value={v.empresa} placeholder="Empresa" onChange={(e) => mudar({ empresa: e.target.value })} style={campo} />
            <datalist id="vt-empresas">{empresas.map((e) => <option key={e} value={e} />)}</datalist>
          </div>

          <div style={{ ...card, borderColor: noLocal ? "#f59e0b" : c.bd }}>
            {!v.chegadaEm ? <>
              <button data-testid="tecnico-chegou" onClick={() => mudar({ chegadaEm: new Date().toISOString(), data: hoje() }, { agora: true })} style={grande("#f59e0b", "#111")}>▶ Técnico chegou agora</button>
              <label style={{ ...lbl, marginTop: 12 }}>Não deu o start na hora? Informe a chegada:</label>
              <input type="time" aria-label="Hora de chegada" onChange={(e) => { const iso = horaParaIso(hoje(), e.target.value); if (iso) mudar({ chegadaEm: iso, data: hoje() }, { agora: true }); }} style={campo} />
            </> : <>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div><label style={lbl}>Chegada</label><input type="time" aria-label="Hora de chegada" value={horaDe(v.chegadaEm)} onChange={(e) => { const iso = horaParaIso(v.data, e.target.value); if (iso) mudar({ chegadaEm: iso }); }} style={campo} /></div>
                <div><label style={lbl}>Saída</label><input type="time" aria-label="Hora de saída" value={horaDe(v.saidaEm)} onChange={(e) => { const iso = horaParaIso(v.data, e.target.value, v.chegadaEm); mudar({ saidaEm: iso }, { agora: true }); }} style={campo} /></div>
              </div>
              {noLocal ? <>
                <Cronometro desde={v.chegadaEm} />
                <button data-testid="parar-visita" onClick={() => mudar({ saidaEm: new Date().toISOString() }, { agora: true })} style={grande("#dc2626")}>■ Parar — técnico saiu</button>
              </> : <div data-testid="duracao-visita" style={{ fontSize: 22, fontWeight: 900, color: "#22c55e", textAlign: "center", marginTop: 10 }}>Tempo no local: {fmtDur(minutosNoLocal(v))}</div>}
            </>}
          </div>

          <div style={card}>
            <label style={lbl}>O que o técnico fez?</label>
            <textarea aria-label="O que o técnico fez" rows={3} value={v.servico} placeholder="Ex.: trocou a fonte da câmera 14, ajustou o foco da doca 3..." onChange={(e) => mudar({ servico: e.target.value })} style={{ ...campo, resize: "vertical", fontFamily: "inherit" }} />
            <label style={{ ...lbl, marginTop: 10 }}>Ficou algo pendente? (opcional)</label>
            <input aria-label="Ficou pendente" value={v.proximoPasso} placeholder="Ex.: aguardando peça, volta na quinta" onChange={(e) => mudar({ proximoPasso: e.target.value })} style={campo} />
          </div>

          <button data-testid="concluir-visita" disabled={salvando} onClick={concluir} style={grande("#16a34a")}>{salvando ? "Registrando…" : "✓ Concluir visita"}</button>
          <div style={{ fontSize: 12, color: c.sub, marginTop: 8, textAlign: "center" }}>Tudo é salvo sozinho enquanto você preenche e já aparece na Manutenção da CCO.</div>
        </>}
      </div>
    </div>
  );
}
