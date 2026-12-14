// ─────────────────────────────────────────────────────────────
// pdfSolicitacoes.js — PDF das solicitações de material/uniforme
// pendentes, padrão Moked, para envio à empresa (GSS etc.).
//
// Duas saídas:
//   gerarPDFSolicitacoesColaborador(project, colaborador)
//   gerarPDFSolicitacoesLote(project, colaboradores)
//
// Reaproveita getTheme() de generatePDF.js (logo Moked + paleta por
// cliente). Mesma mecânica dos laudos: HTML → Blob → janela com botão
// "Imprimir / Salvar PDF" (window.print), compatível com Safari iOS.
// Não cria fonte de verdade: lê uniforme.solicitacoes já existentes.
// ─────────────────────────────────────────────────────────────

import { getTheme } from "./generatePDF";
import { solicitacoesPorAprovacao, situacaoSolicitacao } from "./equipeAprovacao";
import { fmtBRL } from './equipeAprovacao';
import { CAMPANHAS, totalCampanha, totaisExtras, totalGeralCampanha, totalExtra, resumoPorValor } from './campanhasEquipe';
import { LOGO_MOKED_30 } from './fvLogo';
import { htmlComTituloPadrao } from "./nomeArquivo";

const SLA_ALERTA = 5; // dias em aberto para alertar (espelha Equipe.jsx)

function diasAberto(desdeIso) {
  if (!desdeIso) return 0;
  const t = new Date(desdeIso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}

function fmtBR(d) {
  if (!d) return "—";
  try {
    const iso = String(d).length === 10 ? d + "T12:00:00" : d;
    return new Date(iso).toLocaleDateString("pt-BR");
  } catch { return String(d); }
}

const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Extrai as solicitações pendentes de um colaborador (projeção segura).
function pendentesDe(colab) {
  const sl = colab && colab.uniforme && Array.isArray(colab.uniforme.solicitacoes)
    ? colab.uniforme.solicitacoes : [];
  return sl
    .filter(s => s.status === "pendente") // estrito: status ausente NÃO é pendente
    .map(s => {
      const temData = !!s.solicitadoEm; // SLA só com solicitadoEm; sem substitutos
      return {
        item: s.item || s.nome || "Material",
        tamanho: s.tamanho || "",
        marca: s.marca || "",
        motivo: s.motivo || "",
        desde: temData ? s.solicitadoEm : null,
        dias: temData ? diasAberto(s.solicitadoEm) : null, // null = cadastro incompleto
      };
    });
}

const NOMES_PROJETO = {
  P601:"Golgi Cajamar", P602:"Golgi Mauá", P604:"Golgi Jundiaí", P605:"Golgi Dutra",
  P606:"Golgi Duque de Caxias", P607:"Golgi Brasília",
  P311A:"Mega Curitiba", P311B:"Mega Itajaí", P505:"KLOG Guarulhos",
  P260A:"Jatinox A", P260B:"Jatinox B", P260C:"Jatinox C",
};

// Monta as linhas <tr> de uma tabela de itens pendentes.
function linhasItens(pendentes, theme) {
  if (!pendentes.length) {
    return `<tr><td colspan="5" style="padding:12px;text-align:center;color:#64748b;">Sem solicitações pendentes.</td></tr>`;
  }
  return pendentes.map(p => {
    const badge = (p.dias == null)
      ? `<span style="color:#94a3b8;">Cadastro incompleto (sem data)</span>`
      : (p.dias >= SLA_ALERTA
          ? `<span style="color:#b91c1c;font-weight:700;">${p.dias} dia(s) · SLA excedido</span>`
          : `<span style="color:#b45309;">${p.dias} dia(s)</span>`);
    const detalhe = [p.tamanho ? `Tam ${esc(p.tamanho)}` : "", p.marca ? esc(p.marca) : ""].filter(Boolean).join(" · ");
    return `<tr>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;font-weight:600;">${esc(p.item)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${detalhe || "—"}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${esc(p.motivo) || "—"}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${fmtBR(p.desde)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;text-align:center;">${badge}</td>
    </tr>`;
  }).join("");
}

// Bloco de um colaborador (usado no individual e no lote).
function blocoColaborador(colab, pendentes, theme) {
  const funcao = esc(colab.cargo || colab.funcao || "");
  return `
  <div class="bloco">
    <div class="colab-hdr">
      <div class="colab-nome">${esc(colab.nome || "Colaborador")}</div>
      <div class="colab-func">${funcao}${pendentes.length ? ` · ${pendentes.length} item(ns) pendente(s)` : ""}</div>
    </div>
    <table class="tbl">
      <thead>
        <tr>
          <th>Item</th><th>Tam/Marca</th><th>Motivo</th><th>Aberta em</th><th>Em aberto</th>
        </tr>
      </thead>
      <tbody>${linhasItens(pendentes, theme)}</tbody>
    </table>
  </div>`;
}

function css(theme) {
  return `
  *{margin:0;padding:0;box-sizing:border-box;}
  html{background:#565c64;}
  body{font-family:Arial,Helvetica,sans-serif;color:#15181d;line-height:1.45;-webkit-font-smoothing:antialiased;}
  .folha{width:210mm;min-height:297mm;margin:0 auto;background:#fff;padding:16mm 15mm 14mm;box-shadow:0 6px 30px rgba(0,0,0,.28);}
  .topo{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid ${theme.headerBg};padding-bottom:10px;margin-bottom:6px;}
  .topo img{height:46px;}
  .topo .tit{text-align:right;}
  .topo .tit h1{font-size:17px;color:${theme.headerBg};letter-spacing:.5px;}
  .topo .tit .sub{font-size:11px;color:#475569;margin-top:2px;}
  .meta{display:flex;justify-content:space-between;font-size:11px;color:#475569;margin:8px 0 14px;}
  .bloco{margin-bottom:16px;page-break-inside:avoid;}
  .colab-hdr{background:${theme.headerBg};color:#fff;padding:7px 10px;border-radius:6px 6px 0 0;}
  .colab-nome{font-size:13px;font-weight:700;}
  .colab-func{font-size:10.5px;opacity:.9;margin-top:1px;}
  .tbl{width:100%;border-collapse:collapse;font-size:11px;border:1px solid #e5e7eb;border-top:none;}
  .tbl thead th{background:#f1f5f9;color:#334155;text-align:left;padding:7px 9px;font-size:10px;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #cbd5e1;}
  .tbl thead th:last-child{text-align:center;}
  .rodape{margin-top:18px;border-top:1px solid #d2d7dd;padding-top:8px;font-size:9.5px;color:#64748b;display:flex;justify-content:space-between;}
  .no-print{position:fixed;top:12px;right:12px;}
  @media print{ .no-print{display:none!important;} html{background:#fff;} .folha{box-shadow:none;margin:0;width:auto;min-height:auto;padding:12mm;} .bloco{page-break-inside:avoid;} *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;} @page{margin:12mm;} }`;
}

function montarHTML({ theme, projectId, titulo, corpo, totalItens, subtitulo, metaTxt, campanha = false }) {
  const nomeProj = NOMES_PROJETO[projectId] || projectId;
  const hoje = new Date().toLocaleDateString("pt-BR");
  const logo = campanha ? `<img src="${LOGO_MOKED_30}" alt="Moked Security Consulting" style="width:250px;max-width:46%;height:auto;object-fit:contain;"/>` : theme.mokedLogo ? `<img src="${theme.mokedLogo}" alt="Moked"/>` : `<div style="font-weight:800;color:${theme.headerBg};font-size:18px;">MOKED</div>`;
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)} — ${esc(projectId)}</title>
<style>${css(theme)}</style></head>
<body>
  <div class="no-print">
    <button onclick="window.print()" style="background:${theme.headerBg};color:#fff;border:none;border-radius:8px;padding:10px 22px;font-size:14px;font-weight:700;cursor:pointer;">🖨️ Gerar documento para imprimir/salvar em PDF</button>
  </div>
  <div class="folha">
    <div class="topo">
      ${logo}
      <div class="tit"><h1>${esc(titulo)}</h1><div class="sub">${esc(subtitulo || "Solicitações de material pendentes")}</div></div>
    </div>
    <div class="meta">
      <span><b>${esc(projectId)}</b> — ${esc(nomeProj)}</span>
      <span>Emissão: ${hoje} · ${esc(metaTxt || `${totalItens} item(ns) pendente(s)`)}</span>
    </div>
    ${corpo}
    <div class="rodape">
      <span>Moked Consulting Security · Gestão de Uniforme e Material Tático</span>
      <span>Documento gerado automaticamente pelo Moked CheckTest</span>
    </div>
  </div>
</body></html>`;
}

// Abre o HTML como arquivo (mesma mecânica dos laudos, compatível iOS).
function abrir(html, nomeArquivo) {
  const blob = new Blob([htmlComTituloPadrao(html)], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nomeArquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ── PDF individual ────────────────────────────────────────────────────
export function gerarPDFSolicitacoesColaborador(project, colaborador) {
  const projectId = project?.id || project;
  const theme = getTheme(projectId);
  const pend = pendentesDe(colaborador);
  const corpo = blocoColaborador(colaborador, pend, theme);
  const html = montarHTML({
    theme, projectId,
    titulo: "Solicitação de Material",
    corpo, totalItens: pend.length,
  });
  const slug = String(colaborador?.nome || "colaborador").normalize("NFD").replace(/[^\w]+/g, "_").toLowerCase();
  abrir(html, `solicitacoes_${projectId}_${slug}.html`);
  return pend.length;
}

// ── PDF em lote (todo o projeto) ──────────────────────────────────────
// Inclui apenas colaboradores COM pendências; ordena por mais itens.
export function gerarPDFSolicitacoesLote(project, colaboradores) {
  const projectId = project?.id || project;
  const theme = getTheme(projectId);
  const ativos = (colaboradores || []).filter(c => (c.status || "ativo") === "ativo");
  const comPend = ativos
    .map(c => ({ colab: c, pend: pendentesDe(c) }))
    .filter(x => x.pend.length > 0)
    .sort((a, b) => b.pend.length - a.pend.length);

  const totalItens = comPend.reduce((n, x) => n + x.pend.length, 0);
  const corpo = comPend.length
    ? comPend.map(x => blocoColaborador(x.colab, x.pend, theme)).join("")
    : `<div style="padding:24px;text-align:center;color:#64748b;">Nenhuma solicitação pendente neste projeto.</div>`;

  const html = montarHTML({
    theme, projectId,
    titulo: "Solicitações de Material — Equipe",
    corpo, totalItens,
  });
  abrir(html, `solicitacoes_${projectId}_lote.html`);
  return { colaboradores: comPend.length, itens: totalItens };
}

// ─────────────────────────────────────────────────────────────
// ADENDO EQUIPE — PDFs externos (sem FV; valores financeiros NÃO saem).
// ─────────────────────────────────────────────────────────────

// ── PDF de solicitações APROVADAS (para envio à empresa) ─────────────
// Lê apenas aprovacao === "aprovado" no ano informado (solicitadoEm).
export function gerarPDFAprovados(project, colaboradores, ano) {
  const projectId = project?.id || project;
  const theme = getTheme(projectId);
  const ativos = (colaboradores || []).filter(c => (c.status || "ativo") === "ativo");
  const grupos = ativos
    .map(c => ({ colab: c, itens: solicitacoesPorAprovacao(c, "aprovado", ano) }))
    .filter(x => x.itens.length > 0)
    .sort((a, b) => String(a.colab.nome || "").localeCompare(String(b.colab.nome || ""), "pt-BR"));

  const totalItens = grupos.reduce((n, x) => n + x.itens.length, 0);
  const linhas = (itens) => itens.map(s => {
    const detalhe = [s.tamanho ? `Tam ${esc(s.tamanho)}` : "", s.marca ? esc(s.marca) : ""].filter(Boolean).join(" · ");
    return `<tr>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;font-weight:600;">${esc(s.item || s.nome || "Material")}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${detalhe || "—"}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${fmtBR(s.solicitadoEm)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;text-align:center;">${fmtBR(s.aprovadoEm)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;text-align:center;">${esc(s.aprovadoPor || "Gerencial")}</td>
    </tr>`;
  }).join("");

  const corpo = grupos.length
    ? grupos.map(x => `
  <div class="bloco">
    <div class="colab-hdr">
      <div class="colab-nome">${esc(x.colab.nome || "Colaborador")}</div>
      <div class="colab-func">${esc(x.colab.cargo || x.colab.funcao || "")}${x.colab.turno ? ` · ${esc(x.colab.turno)}` : ""} · ${x.itens.length} item(ns) aprovado(s)</div>
    </div>
    <table class="tbl">
      <thead><tr><th>Item</th><th>Tam/Marca</th><th>Solicitado em</th><th>Aprovado em</th><th>Aprovado por</th></tr></thead>
      <tbody>${linhas(x.itens)}</tbody>
    </table>
  </div>`).join("") + `
  <div style="margin-top:6px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
    <b>Total:</b> ${totalItens} item(ns) aprovado(s) · ${grupos.length} colaborador(es)
  </div>`
    : `<div style="padding:24px;text-align:center;color:#64748b;">Nenhuma solicitação aprovada em ${esc(ano)}.</div>`;

  const html = montarHTML({
    theme, projectId,
    titulo: "Solicitações Aprovadas",
    subtitulo: `Material e uniforme aprovados · ${ano}`,
    metaTxt: `${totalItens} item(ns) aprovado(s)`,
    corpo, totalItens,
  });
  abrir(html, `aprovados_${projectId}_${ano}.html`);
  return { colaboradores: grupos.length, itens: totalItens };
}

// ── Linhas de tabela com situação (aprovação/negação) ─────────────────
const ROT_SIT = { aprovado: "Aprovado", negado: "Negado", aguardando: "Aguardando", legado: "Anterior" };
function tabelaComSituacao(itens) {
  const td = "padding:7px 9px;border-bottom:1px solid #e5e7eb;";
  const linhas = itens.map(s => {
    const sit = situacaoSolicitacao(s);
    const cor = sit === "aprovado" ? "#15803d" : sit === "negado" ? "#b91c1c" : "#92400e";
    const detalhe = [s.tamanho ? `Tam ${esc(s.tamanho)}` : "", s.marca ? esc(s.marca) : ""].filter(Boolean).join(" · ");
    return `<tr>
      <td style="${td}font-weight:600;">${esc(s.item || s.nome || "Material")}</td>
      <td style="${td}">${detalhe || "—"} · Qtd ${esc(s.qtd ?? s.quantidade ?? 1)}</td>
      <td style="${td}">${fmtBR(s.solicitadoEm)}</td>
      <td style="${td}text-align:center;font-weight:700;color:${cor};">${ROT_SIT[sit] || sit}</td>
      <td style="${td}text-align:center;">${s.aprovadoEm ? fmtBR(s.aprovadoEm) : "—"}${s.aprovadoPor ? ` · ${esc(s.aprovadoPor)}` : ""}</td>
    </tr>`;
  }).join("");
  return `<table class="tbl"><thead><tr><th>Item</th><th>Detalhe</th><th>Solicitado em</th><th>Situação</th><th>Decisão</th></tr></thead><tbody>${linhas}</tbody></table>`;
}
function blocosPorColaborador(grupos) {
  return grupos.map(x => `
  <div class="bloco">
    <div class="colab-hdr">
      <div class="colab-nome">${esc(x.colab.nome || "Colaborador")}</div>
      <div class="colab-func">${esc(x.colab.cargo || x.colab.funcao || "")}${x.colab.turno ? ` · ${esc(x.colab.turno)}` : ""} · ${x.itens.length} item(ns)</div>
    </div>
    ${tabelaComSituacao(x.itens)}
  </div>`).join("");
}

// ── PDF de APROVAÇÃO do líder: só os itens selecionados para envio ────
// grupos: [{ colab, solicitacoes }]
export function gerarPDFAprovacaoLider(project, grupos) {
  const projectId = project?.id || project;
  const theme = getTheme(projectId);
  const gs = (grupos || []).map(g => ({ colab: g.colab, itens: g.solicitacoes || [] })).filter(g => g.itens.length);
  const totalItens = gs.reduce((n, g) => n + g.itens.length, 0);
  const html = montarHTML({
    theme, projectId,
    titulo: "Aprovação de Material",
    subtitulo: "Itens aprovados pelo gerencial",
    metaTxt: `${totalItens} item(ns) · ${gs.length} colaborador(es)`,
    corpo: gs.length ? blocosPorColaborador(gs) : `<div style="padding:24px;text-align:center;color:#64748b;">Nada selecionado.</div>`,
    totalItens,
  });
  abrir(html, `aprovacao_${projectId}_${new Date().toLocaleDateString("sv-SE")}.html`);
  return totalItens;
}

// ── PDF HISTÓRICO completo da lista (aprovadas, negadas e aguardando) ──
export function gerarPDFHistoricoAprovacoes(project, colaboradores, ano) {
  const projectId = project?.id || project;
  const theme = getTheme(projectId);
  const gs = (colaboradores || [])
    .filter(c => (c.status || "ativo") === "ativo")
    .map(c => ({ colab: c, itens: solicitacoesPorAprovacao(c, null, ano).filter(s => situacaoSolicitacao(s) !== "legado") }))
    .filter(g => g.itens.length)
    .sort((a, b) => String(a.colab.nome || "").localeCompare(String(b.colab.nome || ""), "pt-BR"));
  const totalItens = gs.reduce((n, g) => n + g.itens.length, 0);
  const cont = k => gs.reduce((n, g) => n + g.itens.filter(s => situacaoSolicitacao(s) === k).length, 0);
  const html = montarHTML({
    theme, projectId,
    titulo: "Histórico de Aprovações",
    subtitulo: `Lista completa · ${ano}`,
    metaTxt: `${cont("aprovado")} aprovado(s) · ${cont("negado")} negado(s) · ${cont("aguardando")} aguardando`,
    corpo: gs.length ? blocosPorColaborador(gs) : `<div style="padding:24px;text-align:center;color:#64748b;">Nenhuma solicitação em ${esc(ano)}.</div>`,
    totalItens,
  });
  abrir(html, `historico_aprovacoes_${projectId}_${ano}.html`);
  return totalItens;
}

// ── PDF Cesta de Natal ────────────────────────────────────────────────
// lista: [{ nome, cargo, turno }] — já filtrada pelos documentos
// equipes/{pid}/cestaNatal do ano. Total de cestas no rodapé.
export function gerarPDFCestaNatal(project, lista, ano, opcoes = {}) {
  const tipo = opcoes.tipo || 'natal';
  if(!CAMPANHAS[tipo]) throw Error('Campanha inválida.');
  const nome = CAMPANHAS[tipo].nome;
  const centavos = opcoes.valorCentavos ?? null;
  if(centavos !== null && (!Number.isSafeInteger(centavos) || centavos < 0 || centavos > 100000000)) throw Error('Valor unitário inválido.');
  const projectId = project?.id || project;
  const theme = getTheme(projectId);
  const nomeProj = NOMES_PROJETO[projectId] || projectId;
  // Cada geração é uma versão nova: data/hora no documento e no nome do arquivo (o celular nunca reabre um arquivo antigo de mesmo nome).
  const geradoEm = opcoes.geradoEm instanceof Date && !Number.isNaN(opcoes.geradoEm.getTime()) ? opcoes.geradoEm : new Date();
  const p2 = n => String(n).padStart(2, '0');
  const geradoTxt = `${p2(geradoEm.getDate())}/${p2(geradoEm.getMonth() + 1)}/${geradoEm.getFullYear()} ${p2(geradoEm.getHours())}:${p2(geradoEm.getMinutes())}`;
  const carimbo = `${geradoEm.getFullYear()}-${p2(geradoEm.getMonth() + 1)}-${p2(geradoEm.getDate())}_${p2(geradoEm.getHours())}h${p2(geradoEm.getMinutes())}`;
  const ordenada = [...(lista || [])].sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
  const linhas = ordenada.map((c, i) => `<tr>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;text-align:center;width:36px;">${i + 1}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;font-weight:600;">${esc(c.nome || "—")}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${esc(c.cargo || "—")}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${esc(c.turno || "—")}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${esc(projectId)} · ${esc(nomeProj)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;text-align:center;">1</td>
    </tr>`).join("");

  const extras = Array.isArray(opcoes.extras) ? opcoes.extras : [];
  const fotos = opcoes.fotos || {};
  const totExtras = totaisExtras(extras);
  const geral = totalGeralCampanha(ordenada.length, centavos, extras);
  const principal = opcoes.principal || {};
  const fotoOk = r => r && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(fotos[r] || '');
  const blocoPrincipal = (principal.descricao || principal.obs || fotoOk(principal.fotoRef)) ? `<div style="break-inside:avoid;margin:8px 0;padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;"><b>Modelo (equipe):</b> ${esc(principal.descricao || '—')}${principal.obs ? `<br><small>${esc(principal.obs)}</small>` : ''}${fotoOk(principal.fotoRef) ? `<br><img src="${fotos[principal.fotoRef]}" style="max-width:150px;max-height:110px;margin-top:4px;border-radius:4px;">` : ''}</div>` : '';
  const resumo = resumoPorValor(ordenada.length, centavos, extras);
  const blocoResumo = extras.length ? `<div style="break-inside:avoid;margin-top:8px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;"><b>Resumo por valor</b><br>${resumo.map(l => `${l.qtd} unidade(s) × ${fmtBRL(l.centavos / 100)} = <b>${fmtBRL(l.total)}</b>`).join('<br>')}</div>` : '';
  const tabelaExtras = extras.length ? `
  <div style="margin-top:14px;break-inside:avoid;"><b>Itens adicionais (gerencial)</b>
    <table class="tbl"><thead><tr><th>Item</th><th>Qtd.</th><th>Valor unit.</th><th>Total</th></tr></thead><tbody>${extras.map(x => `<tr>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;"><b>${esc(x.descricao)}</b>${x.obs ? `<br><small>${esc(x.obs)}</small>` : ''}${x.fotoRef && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(fotos[x.fotoRef] || '') ? `<br><img src="${fotos[x.fotoRef]}" style="max-width:150px;max-height:110px;margin-top:4px;border-radius:4px;">` : ''}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;text-align:center;">${esc(x.qtd)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${fmtBRL(x.valorCentavos / 100)}</td>
      <td style="padding:7px 9px;border-bottom:1px solid #e5e7eb;">${fmtBRL(totalExtra(x))}</td></tr>`).join('')}</tbody></table>
    <div style="margin-top:4px;"><b>Subtotal adicionais:</b> ${totExtras.qtd} unidade(s) · ${fmtBRL(totExtras.valor)}</div></div>
  ${blocoResumo}
  <div style="break-inside:avoid;margin-top:8px;padding:10px 12px;border:2px solid #334155;border-radius:6px;font-size:13px;"><b>TOTAL GERAL:</b> ${geral.qtd} unidade(s) · ${geral.baseCalculada || !ordenada.length ? fmtBRL(geral.valor) : 'Não calculado (informe o valor unitário)'}</div>` : '';

  const corpo = (ordenada.length || extras.length) ? `
  <style>@page{size:A4;} .campanha-lista tr{break-inside:avoid;} .campanha-lista thead{display:table-header-group;} .campanha-lista td{overflow-wrap:anywhere;} .campanha-lista td:nth-child(4),.campanha-lista th{white-space:nowrap;}</style>
  ${ordenada.length ? `${blocoPrincipal}<div class="campanha-lista">
    <table class="tbl">
      <thead><tr><th>#</th><th>Colaborador</th><th>Cargo</th><th>Turno</th><th>Unidade</th><th>Qtd.</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
  </div>
  <div style="break-inside:avoid;margin-top:6px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
    <b>Quantidade total:</b> ${ordenada.length} unidade(s)<br>
    <b>Valor unitário:</b> ${centavos === null ? 'Não informado' : fmtBRL(centavos / 100)}<br>
    <b>Total da solicitação:</b> ${centavos === null ? 'Não calculado (informe o valor unitário)' : fmtBRL(totalCampanha(ordenada.length,centavos))}<br>
    <small>Uma unidade por colaborador. Valor estimado para solicitação à empresa; não comprova compra ou entrega.</small>
  </div>` : ''}${tabelaExtras}` : `<div style="padding:24px;text-align:center;color:#64748b;">Nenhuma solicitação de ${esc(nome)} marcada em ${esc(ano)}.</div>`;

  const html = montarHTML({
    theme, projectId,
    titulo: `${nome} ${ano}`,
    campanha: true,
    subtitulo: "Solicitação à empresa - relação de colaboradores e cálculo do lote",
    metaTxt: `${geral.qtd} unidade(s) · versão de ${geradoTxt}`,
    corpo: `<div style="font-size:11px;color:#475569;margin:0 0 6px;">Versão gerada em <b>${geradoTxt}</b> com os valores e o modelo salvos neste momento.</div>${corpo}`, totalItens: geral.qtd,
  });
  abrir(html, `solicitacao_${tipo}_${projectId}_${ano}_${carimbo}.html`);
  return geral.qtd;
}
