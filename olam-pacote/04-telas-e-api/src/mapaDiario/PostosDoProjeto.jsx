// Postos do projeto no painel gerencial do Mapa de Equipe (Marcio, 02/12/2026): encerrar um posto que o cliente reduziu.
// Posto encerrado sai do mapa daquele turno a partir da data: não vira posto vago, não trava o envio e não entra na contagem.
// Só o gerencial chega aqui (o painel é dele). O posto de líder não se encerra por aqui.
import { useEffect, useState } from "react";
import { postosDoEscopo } from "./postos";
import { registroDoEncerrado } from "./encerrados";
import { carregarEncerrados, encerrarPosto, reabrirPosto } from "./dados";
import { hojeISO } from "../datas";

const TURNOS = [["D", "Diurno"], ["N", "Noturno"]];
const dm = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

export default function PostosDoProjeto({ projetoId, dark, onMudou = null, io = { carregarEncerrados, encerrarPosto, reabrirPosto }, hoje = hojeISO() }) {
  const txt = dark ? "#f1f5f9" : "#0f172a";
  const txt2 = dark ? "#94a3b8" : "#64748b";
  const borda = dark ? "#1e293b" : "#e2e8f0";
  const [aberto, setAberto] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [confirmar, setConfirmar] = useState(null); // { turno, rotulo, acao }
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [, setVersao] = useState(0);

  useEffect(() => {
    let vivo = true;
    if (!aberto) return undefined;
    setPronto(false);
    Promise.resolve(io.carregarEncerrados(projetoId, { forcar: true })).catch(() => {}).then(() => { if (vivo) setPronto(true); });
    return () => { vivo = false; };
  }, [aberto, projetoId, io]);

  const executar = async () => {
    if (!confirmar || busy) return;
    setBusy(true); setErro("");
    try {
      if (confirmar.acao === "encerrar") await io.encerrarPosto(projetoId, { turno: confirmar.turno, rotulo: confirmar.rotulo, desde: hoje });
      else await io.reabrirPosto(projetoId, { turno: confirmar.turno, rotulo: confirmar.rotulo });
      setConfirmar(null); setVersao((v) => v + 1);
      if (onMudou) onMudou();
    } catch (e) { setErro((e && e.message) || "Não consegui gravar. Tente de novo."); }
    finally { setBusy(false); }
  };
  const bt = (cor) => ({ fontSize: 11, fontWeight: 800, color: cor, background: "transparent", border: `1px solid ${cor}66`, borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontFamily: "inherit" });

  return (
    <div data-testid="postos-do-projeto" style={{ margin: "2px 0 10px 17px", border: `1px solid ${borda}`, borderRadius: 8 }}>
      <div onClick={() => setAberto((a) => !a)} role="button" aria-expanded={aberto} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 9px", cursor: "pointer" }}>
        <div style={{ flex: 1, fontSize: 12, fontWeight: 800, color: txt }}>Postos do projeto</div>
        <span style={{ fontSize: 11, color: txt2 }}>encerrar ou reabrir posto</span>
        <span style={{ color: txt2, fontSize: 15 }}>{aberto ? "⌄" : "›"}</span>
      </div>
      {aberto && (
        <div style={{ padding: "2px 9px 9px" }}>
          {!pronto ? <div style={{ fontSize: 12, color: txt2 }}>Lendo…</div> : TURNOS.map(([t, nome]) => (
            <div key={t} style={{ marginTop: 6 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: txt2 }}>{nome}</div>
              {postosDoEscopo(projetoId, t).map((p) => {
                const enc = registroDoEncerrado(projetoId, t, p.rotulo);
                const pede = confirmar && confirmar.turno === t && confirmar.rotulo === p.rotulo;
                return (
                  <div key={p.rotulo} data-testid={`posto-${t}-${p.rotulo}`} style={{ borderTop: `1px dashed ${borda}`, padding: "5px 0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <div style={{ flex: 1, minWidth: 120, fontSize: 12.5, fontWeight: 700, color: enc ? txt2 : txt, textDecoration: enc ? "line-through" : "none" }}>{p.rotulo}</div>
                      {enc ? <>
                        <span style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", border: "1px solid #94a3b855", borderRadius: 6, padding: "2px 7px" }}>POSTO ENCERRADO{enc.desde ? ` desde ${dm(enc.desde)}` : ""}</span>
                        {!pede && <button type="button" style={bt("#38bdf8")} onClick={() => { setErro(""); setConfirmar({ turno: t, rotulo: p.rotulo, acao: "reabrir" }); }}>Reabrir</button>}
                      </> : p.lider ? <span style={{ fontSize: 11, color: txt2 }}>posto de líder</span>
                        : !pede && <button type="button" style={bt("#f59e0b")} onClick={() => { setErro(""); setConfirmar({ turno: t, rotulo: p.rotulo, acao: "encerrar" }); }}>Encerrar posto</button>}
                    </div>
                    {pede && (
                      <div role="alertdialog" aria-label="Confirmar" style={{ marginTop: 6, background: dark ? "#0b1220" : "#f8fafc", border: `1px solid ${borda}`, borderRadius: 8, padding: 9 }}>
                        <div style={{ fontSize: 12.5, color: txt, lineHeight: 1.45 }}>
                          {confirmar.acao === "encerrar"
                            ? <>Encerrar o posto <b>{p.rotulo}</b> do {nome.toLowerCase()} a partir de hoje ({dm(hoje)})? Ele sai do mapa e deixa de contar como posto vago. Mapas anteriores não mudam.</>
                            : <>Reabrir o posto <b>{p.rotulo}</b> do {nome.toLowerCase()}? Ele volta a aparecer no mapa.</>}
                        </div>
                        {erro && <div role="alert" style={{ fontSize: 12, color: "#dc2626", marginTop: 5 }}>{erro}</div>}
                        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                          <button type="button" disabled={busy} data-testid="posto-confirmar" onClick={executar} style={{ ...bt("#fff"), background: confirmar.acao === "encerrar" ? "#b45309" : "#0369a1", border: 0, padding: "6px 12px", opacity: busy ? 0.6 : 1 }}>{busy ? "Gravando…" : confirmar.acao === "encerrar" ? "Encerrar posto" : "Reabrir posto"}</button>
                          <button type="button" disabled={busy} onClick={() => { setConfirmar(null); setErro(""); }} style={{ ...bt(txt2), padding: "6px 12px" }}>Cancelar</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
