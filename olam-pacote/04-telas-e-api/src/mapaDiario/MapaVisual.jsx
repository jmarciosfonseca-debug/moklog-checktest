// Mapa de Equipe diário — visão de leitura (gerencial): o mapa já preenchido, direto e visual.
// Só mostra; não edita nem grava. Ocorrências (falta, FT, atraso…) em destaque no topo; falta de quem a FT cobriu sempre aparece.
import { ocorrenciasDoMapa, detalheDoPosto, liderDoMapa } from "./consolidado";
import { kmRodado, rotuloBaixa, rotuloCorrecaoKm, rotuloTrocaNoPlantao, semVeiculo } from "./modelo";
import { fotoDaPessoa, iniciais, faltasFtDaPessoa, MESES_FALTAS_FT, noMes, nivelFaltasMes, FALTAS_MES_AMARELO, FALTAS_MES_VERMELHO } from "./fotos";
import { semPostosEncerrados } from "./postos";
import { emAbertoDoMapa, linhaEmAberto } from "./emAberto";
import { feriasDoMapa, feriasDaPessoa, seloFerias } from "./feriasProximas";

export const ESTILO = {
  presente: { cor: "#16a34a", ic: "✓", rot: "Presente" },
  falta: { cor: "#dc2626", ic: "✕", rot: "Falta" },
  ft: { cor: "#2563eb", ic: "↻", rot: "FT" },
  atraso: { cor: "#d97706", ic: "◔", rot: "Atraso" },
  cobertura: { cor: "#7c3aed", ic: "⇄", rot: "Cobertura" },
  troca: { cor: "#0891b2", ic: "⇆", rot: "Troca" },
  vago: { cor: "#64748b", ic: "○", rot: "Sem ninguém" },
};
const est = (s) => ESTILO[s] || ESTILO.presente;
const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
const horaBR = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }); };

export function Pilula({ tipo, children }) {
  const e = est(tipo);
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: e.cor + "22", color: e.cor, border: `1px solid ${e.cor}55`, borderRadius: 999, padding: "2px 9px", fontSize: 11.5, fontWeight: 800, whiteSpace: "nowrap" }}>{e.ic} {children || e.rot}</span>;
}

// Foto do cadastro; sem foto, as iniciais. `fotos` = { porId, porNome } (fotos.js) ou nulo.
export function Avatar({ fotos, pessoaId, nome, tam = 36, dark, cor = "#64748b" }) {
  const src = fotoDaPessoa(fotos, pessoaId, nome);
  const base = { width: tam, height: tam, borderRadius: "50%", flexShrink: 0, border: `2px solid ${cor}` };
  return src
    ? <img src={src} alt={nome || "Colaborador"} data-testid="avatar-foto" style={{ ...base, objectFit: "cover" }} />
    : <span aria-hidden="true" data-testid="avatar-iniciais" style={{ ...base, display: "inline-flex", alignItems: "center", justifyContent: "center", background: dark ? "#1e293b" : "#e2e8f0", color: dark ? "#cbd5e1" : "#475569", fontSize: Math.round(tam * 0.36), fontWeight: 800 }}>{iniciais(nome)}</span>;
}

// Faltas e FT da pessoa (só na visão da gestão): número grande = no MÊS do mapa; embaixo, o acumulado de 12 meses.
// Faltas no mês: 3 = amarelo · 5 = vermelho · acima de 5 = alerta (Marcio, 06/12/2026).
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR_NIVEL = { normal: "#64748b", amarelo: "#d97706", vermelho: "#dc2626", alerta: "#dc2626" };
export function ContadorFaltasFt({ c, mes, dark }) {
  if (!c) return null;
  const m = noMes(c, mes), nivel = nivelFaltasMes(m.faltas), rotMes = MES_CURTO[Number(String(mes).slice(5, 7)) - 1] || "mês";
  const apagado = dark ? "#64748b" : "#94a3b8", bordaApagada = dark ? "#1e293b" : "#e2e8f0";
  const caixa = (n, rot, cor, forte, total, id) => (
    <span data-testid={id} data-nivel={id === "n-faltas" ? nivel : undefined} title={`${rot} em ${rotMes} · ${total} nos últimos ${MESES_FALTAS_FT} meses`} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 7px 2px 2px", borderRadius: 7, lineHeight: 1.1, whiteSpace: "nowrap",
      border: `${forte ? 1.5 : 1}px solid ${n > 0 ? cor + (forte ? "" : "66") : bordaApagada}`, background: n > 0 && forte ? cor + "1f" : "transparent" }}>
      <b style={{ minWidth: 20, height: 20, boxSizing: "border-box", padding: "0 4px", borderRadius: 5, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, background: n > 0 ? cor : (dark ? "#1e293b" : "#e2e8f0"), color: n > 0 ? "#fff" : apagado }}>{n}</b>
      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".02em", textTransform: "uppercase", color: n > 0 ? cor : apagado }}>{rot}</span>
      <span style={{ fontSize: 10, fontWeight: 600, color: apagado }}>· 12m {total}</span>
    </span>);
  return <span data-testid="faltas-ft" style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
    {caixa(m.faltas, m.faltas === 1 ? "falta" : "faltas", m.faltas > 0 && nivel === "normal" ? (dark ? "#94a3b8" : "#475569") : COR_NIVEL[nivel], nivel !== "normal", c.faltas, "n-faltas")}
    {caixa(m.ft, "FT", "#2563eb", false, c.ft, "n-ft")}
  </span>;
}

export default function MapaVisual({ mapa: mapaBruto, dark, fotos = null, onPessoa = null, mostrarFaltas = false }) {
  const mapa = semPostosEncerrados(mapaBruto); // posto extra sem ninguém não é posto nem ocorrência
  // onPessoa (opcional, Área do Cliente): torna foto/nome tocáveis para abrir o cartão de identidade
  const tocar = (info, filho) => (onPessoa && (info.nome || "").trim() ? <button type="button" aria-label={`Ver identificação de ${info.nome}`} onClick={() => onPessoa(info)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", display: "inline-flex", flexShrink: 0 }}>{filho}</button> : filho);
  const txt = dark ? "#f1f5f9" : "#0f172a";
  const txt2 = dark ? "#94a3b8" : "#64748b";
  const borda = dark ? "#1e293b" : "#e2e8f0";
  const fundo = dark ? "#0b1220" : "#f8fafc";
  const postos = mapa.postos || [];
  const ocs = ocorrenciasDoMapa(mapa);
  const lider = liderDoMapa(mapa);
  const mat = mapa.material || { semAlteracao: true };
  const exc = mat.excecoes || [];
  const semVeic = semVeiculo(mapa);
  const veic = (semVeic ? [] : mapa.veiculos || []).map((v) => ({ rotulo: v.rotulo || "Veículo", r: kmRodado(v) })).filter((v) => v.r != null);
  const vis = mapa.visita && typeof mapa.visita.houve === "boolean" ? (mapa.visita.houve ? `Visita de ${mapa.visita.supervisor || "supervisão"} neste plantão` : "Sem visita neste plantão") : "";
  const ult = mapa.supervisao && mapa.supervisao.ultimaData ? `Última visita: ${dataBR(mapa.supervisao.ultimaData)}${mapa.supervisao.supervisor ? ` (${mapa.supervisao.supervisor.trim()})` : ""}` : "";
  const rascunho = mapa.status !== "enviado";
  // Faltas no mês do mapa: quem já chegou a 3 (amarelo), 5 (vermelho) ou passou de 5 (alerta) aparece no topo.
  const mesMapa = String(mapa.data || "").slice(0, 7), nomeMes = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][Number(mesMapa.slice(5, 7)) - 1] || "mês";
  const vistos = new Set();
  const emAtencao = !mostrarFaltas ? [] : postos.map((p) => { const c = faltasFtDaPessoa(fotos, p.pessoaId, p.pessoaNome); const k = p.pessoaId || (p.pessoaNome || "").trim().toLowerCase(); if (!c || !k || vistos.has(k)) return null; vistos.add(k); const n = noMes(c, mesMapa).faltas; return nivelFaltasMes(n) === "normal" ? null : { nome: p.pessoaNome, n, nivel: nivelFaltasMes(n) }; }).filter(Boolean).sort((a, b) => b.n - a.n);

  return (
    <div data-testid="mapa-visual" style={{ background: fundo, border: `1px solid ${borda}`, borderRadius: 12, padding: 8, display: "grid", gap: 7, minWidth: 0, maxWidth: "100%", boxSizing: "border-box", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 12, color: txt2 }}>
        <span>Líder: {onPessoa && lider ? (() => { const pl = postos.find((x) => (x.pessoaNome || "").trim() === String(lider).trim()); const info = { pessoaId: pl?.pessoaId, nome: lider, posto: pl?.rotulo || "Líder", situacao: pl?.situacao || "presente", foto: pl ? fotoDaPessoa(fotos, pl.pessoaId, pl.pessoaNome) : fotoDaPessoa(fotos, "", lider), lider: true };
          return <button type="button" aria-label={`Ver identificação de ${lider}`} onClick={() => onPessoa(info)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: txt, fontWeight: 700, fontSize: "inherit", textDecoration: "underline dotted" }}>{lider}</button>; })() : <b style={{ color: txt }}>{lider || "—"}</b>}</span>
        <span>{rascunho ? <Pilula tipo="atraso">Rascunho — ainda não concluído</Pilula> : `Concluído ${horaBR(mapa.enviadoEm)} · ${dataBR((mapa.enviadoEm || "").slice(0, 10) || mapa.data)}`}</span>
      </div>

      {ocs.length > 0 && (
        <div style={{ border: "1px solid #dc262655", background: "#dc262612", borderRadius: 10, padding: "6px 10px", display: "grid", gap: 4 }}>
          {ocs.map((o, i) => (
            <div key={i} style={{ display: "flex", gap: 7, alignItems: "center", fontSize: 12.5, minWidth: 0 }}>
              {tocar({ pessoaId: o.pessoaId, nome: o.pessoa, posto: o.posto && o.posto !== "—" ? o.posto : "", situacao: o.tipo, foto: fotoDaPessoa(fotos, o.pessoaId, o.pessoa) }, <Avatar fotos={fotos} pessoaId={o.pessoaId} nome={o.pessoa} tam={26} dark={dark} cor={est(o.tipo).cor} />)}
              <Pilula tipo={o.tipo} />
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.25 }}><b style={{ color: txt }}>{o.pessoa || "—"}</b>{" "}
              <span style={{ color: txt2 }}>{o.posto && o.posto !== "—" ? `${o.posto}` : ""}{o.detalhe ? `${o.posto && o.posto !== "—" ? " · " : ""}${o.detalhe}` : ""}</span></span>
            </div>
          ))}
        </div>
      )}

      {emAtencao.length > 0 && (
        <div data-testid="faltas-mes-alerta" style={{ border: `1px solid ${emAtencao[0].nivel === "amarelo" ? "#d9770666" : "#dc262666"}`, background: emAtencao[0].nivel === "amarelo" ? "#d9770614" : "#dc262614", borderRadius: 10, padding: "6px 10px", fontSize: 12.5, color: txt, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "baseline" }}>
          <b>Faltas em {nomeMes}:</b>
          {emAtencao.map((x, i) => <span key={i} style={{ fontWeight: 700, color: x.nivel === "amarelo" ? "#d97706" : "#dc2626", whiteSpace: "nowrap" }}>{x.nivel === "alerta" ? "⚠ " : ""}{x.nome} · {x.n}{i < emAtencao.length - 1 ? <span style={{ color: txt2, fontWeight: 400 }}> ·</span> : ""}</span>)}
        </div>
      )}

      <div style={{ display: "grid", gap: 4 }}>
        {postos.map((p, i) => {
          const e = est(p.situacao || "presente");
          const { detalhe } = p.situacao && p.situacao !== "presente" ? detalheDoPosto(p, postos) : { detalhe: "" };
          const cont = mostrarFaltas ? faltasFtDaPessoa(fotos, p.pessoaId, p.pessoaNome) : null;
          const faltasMes = cont ? noMes(cont, mesMapa).faltas : 0, nivelMes = nivelFaltasMes(faltasMes);
          return (
            <div key={p.id || i} data-testid="posto-linha" onClick={onPessoa && (p.pessoaNome || "").trim() ? (ev) => { if (ev.target.closest("button")) return; onPessoa({ pessoaId: p.pessoaId, nome: p.pessoaNome, posto: p.rotulo, situacao: p.situacao || "presente", foto: fotoDaPessoa(fotos, p.pessoaId, p.pessoaNome), lider: !!p.lider }); } : undefined}
              style={{ display: "flex", alignItems: "flex-start", gap: 9, minWidth: 0, borderLeft: `4px solid ${e.cor}`, background: dark ? "#0f172a" : "#fff", borderRadius: 8, padding: "6px 9px", cursor: onPessoa && (p.pessoaNome || "").trim() ? "pointer" : "default" }}>
              {tocar({ pessoaId: p.pessoaId, nome: p.pessoaNome, posto: p.rotulo, situacao: p.situacao || "presente", foto: fotoDaPessoa(fotos, p.pessoaId, p.pessoaNome) }, <Avatar fotos={fotos} pessoaId={p.pessoaId} nome={p.pessoaNome} dark={dark} cor={e.cor} />)}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 10.5, fontWeight: 700, color: txt2, textTransform: "uppercase", letterSpacing: ".04em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.rotulo || "Posto"}{p.horario ? ` · ${String(p.horario.inicio || "").replace(":", "h")}–${String(p.horario.fim || "").replace(":", "h")}` : ""}</span>
                  <Pilula tipo={p.situacao || "presente"} />
                </div>
                <div data-testid="posto-nome" style={{ fontSize: 14, fontWeight: 800, color: txt, lineHeight: 1.2, overflowWrap: "break-word", wordBreak: "normal" }}>{(p.pessoaNome || "").trim() || "—"}</div>
                {detalhe && <div style={{ fontSize: 11.5, color: txt2 }}>{detalhe}</div>}
                {mostrarFaltas && cont && <div style={{ marginTop: 3 }}><ContadorFaltasFt c={cont} mes={mesMapa} dark={dark} /></div>}
                {nivelMes !== "normal" && <div data-testid="posto-faltas-mes" style={{ fontSize: 11.5, fontWeight: 800, color: nivelMes === "amarelo" ? "#d97706" : "#dc2626" }}>{nivelMes === "alerta" ? `⚠ Alerta: ${faltasMes} faltas em ${nomeMes}` : `${faltasMes} faltas em ${nomeMes}`}</div>}
                {feriasDaPessoa(feriasDoMapa(mapa), p.pessoaId) && <div data-testid="posto-ferias" style={{ fontSize: 11.5, fontWeight: 800, color: "#d97706" }}>🚩 {seloFerias(feriasDaPessoa(feriasDoMapa(mapa), p.pessoaId))}{feriasDaPessoa(feriasDoMapa(mapa), p.pessoaId).cobertura ? ` · cobertura: ${feriasDaPessoa(feriasDoMapa(mapa), p.pessoaId).cobertura}` : " · cobertura não definida"}</div>}
              </div>
            </div>
          );
        })}
        {mostrarFaltas && fotos && fotos.faltasFt && <div data-testid="faltas-ft-legenda" style={{ fontSize: 11, color: txt2 }}>Quadrado = faltas e FT em {nomeMes} · 12m = últimos {MESES_FALTAS_FT} meses. Faltas no mês: {FALTAS_MES_AMARELO} = amarelo · {FALTAS_MES_VERMELHO} = vermelho · acima de {FALTAS_MES_VERMELHO} = alerta.</div>}
      </div>

      <div style={{ display: "grid", gap: 3, fontSize: 12.5, color: txt }}>
        <div><b>Material:</b> {mat.semAlteracao && !exc.length ? <span style={{ color: "#16a34a", fontWeight: 700 }}>✓ Sem alteração{(mat.baixas || []).length ? " no restante" : ""}</span> : <span style={{ color: "#d97706", fontWeight: 700 }}>⚠ Com alteração — {exc.map((x) => `${x.nome} (${x.situacao === "indisponivel" ? "indisponível" : "anomalia"}${x.obs ? `: ${x.obs}` : ""})`).join("; ") || (mat.obs || "")}</span>}</div>
        {(mat.baixas || []).map((b) => <div key={b.id} style={{ color: "#d97706", fontWeight: 700 }}>🔻 {rotuloBaixa(b)}</div>)}
        {emAbertoDoMapa(mapa).map((x) => <div key={`ab:${x.id}`} data-testid="em-aberto" style={{ color: txt2, fontSize: 12 }}><span aria-hidden="true" style={{ color: x.status === "inoperante" ? "#b91c1c" : "#b45309" }}>⚠</span> {linhaEmAberto(x)}</div>)}
        {(mapa.veiculos || []).filter((v) => v && (v.correcaoKm || v.kmAtualCorrigido != null || v.trocaMoto || v.trocaNoPlantao)).map((v) => <div key={`kmc:${v.id}`} style={{ color: txt2 }}>{v.rotulo || "Veículo"}{v.placa ? ` ${v.placa}` : ""}: {[v.correcaoKm ? `km anterior ${rotuloCorrecaoKm(v)}` : "", v.kmAtualCorrigido != null ? `km atual corrigido depois para ${v.kmAtualCorrigido} (era ${v.kmAtual})` : "", v.trocaMoto ? `moto substituída${v.trocaMoto.placaAnterior ? ` (antes ${v.trocaMoto.placaAnterior})` : ""}` : "", rotuloTrocaNoPlantao(v)].filter(Boolean).join(" · ")}</div>)}
        {semVeic && <div><b>Veículo:</b> sem veículo neste plantão</div>}
        {veic.length > 0 && <div><b>Km rodado:</b> {veic.map((v) => (v.r < 0 ? `${v.rotulo} a conferir` : `${v.rotulo} ${v.r} km`)).join(" · ")}</div>}
        {(vis || ult) && <div><b>Supervisão:</b> {[vis, ult].filter(Boolean).join(" · ")}</div>}
        {(mapa.resumo || "").trim() && <div><b>Resumo da passagem:</b> <span style={{ color: txt2 }}>{mapa.resumo.trim()}</span></div>}
        {(mapa.observacoes || "").trim() && <div><b>Observações:</b> <span style={{ color: txt2 }}>{mapa.observacoes.trim()}</span></div>}
      </div>
    </div>
  );
}
