// Exportação do Teste Semanal para outra plataforma (OLAM) — Marcio, 30/11/2026.
// Somente leitura: monta, a partir do que o app já tem carregado, a lista de itens de cada projeto e o histórico de testes
// com o percentual de saúde calculado pela MESMA conta do app (computeHealth). Nada é gravado.
// As regras do app (saúde, semana, status, vigência) entram por parâmetro para não duplicar a conta aqui.
export const SCHEMA_EXPORTACAO = "checktest.teste-semanal.v1";

const texto = (v) => (v == null ? "" : String(v));
const lista = (v) => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.keys(v).sort((a, b) => +a - +b).map((k) => v[k]) : []);

function categoriaExportada(cat) {
  const base = { id: cat.id, nome: cat.label, tipo: cat.type };
  if (cat.type === "items") { base.itens = [...(cat.itemLabels || [])]; base.quantidade = base.itens.length; }
  if (cat.type === "count") base.quantidade = cat.total;
  if (cat.type === "single") base.quantidade = 1;
  if (cat.ate) base.retiradaApos = cat.ate; // última data de relatório em que a categoria ainda existe
  return base;
}

function pendenciasDoRelatorio(project, state, resolveStatus) {
  const out = [];
  for (const cat of project.categories || []) {
    const s = state?.[cat.id]; if (!s) continue;
    if (cat.type === "single") {
      const st = resolveStatus(s);
      if (st !== "ok") out.push({ categoriaId: cat.id, categoria: cat.label, item: "", status: st, desde: texto(s.since), descricao: texto(s.note) });
    } else if (cat.type === "items") {
      lista(s).forEach((v, i) => {
        const st = resolveStatus(v);
        if (st !== "ok") out.push({ categoriaId: cat.id, categoria: cat.label, item: texto(cat.itemLabels?.[i] ?? `Item ${i + 1}`), status: st, desde: texto(v?.since), descricao: texto(v?.note) });
      });
    } else if (cat.type === "count") {
      lista(s.inoperative).forEach((it) => out.push({ categoriaId: cat.id, categoria: cat.label, item: texto(it?.id), status: "inop", desde: texto(it?.since), descricao: texto(it?.note) }));
    }
  }
  return out;
}

export function montarExportacaoTesteSemanal({ projetos, stored, computeHealth, getWeekLabel, resolveStatus, maxHistorico = null, agora = new Date() }) {
  const saida = {
    schema: SCHEMA_EXPORTACAO, origem: "Moked CheckTest", divisao: "MokLog", geradoEm: agora.toISOString(),
    observacoes: [
      maxHistorico ? `O app guarda os últimos ${maxHistorico} testes de cada projeto; testes mais antigos não existem mais no banco.` : "",
      "status: ok | partial | inop. Saúde: ok vale 1, partial vale 0,5, inop vale 0; pct = round(ok/total*100).",
      "As fotos dos testes não fazem parte desta exportação.",
    ].filter(Boolean),
    projetos: [],
  };
  for (const p of projetos) {
    const hist = lista(stored?.[p.id]?.history).filter((r) => r && r.state && typeof r.state === "object")
      .sort((a, b) => texto(a.meta?.date).localeCompare(texto(b.meta?.date)));
    saida.projetos.push({
      id: p.id, nome: p.name, nomeCurto: p.short || p.name,
      categorias: (p.categories || []).map(categoriaExportada),
      totalDeTestes: hist.length,
      historico: hist.map((r) => {
        const h = computeHealth(p, r.state), m = r.meta || {};
        const manut = (p.categories || []).filter((c) => c.type === "maintenance").flatMap((c) => lista(r.state[c.id]?.visits));
        const notas = (p.categories || []).filter((c) => c.type === "notes").flatMap((c) => lista(r.state[c.id]?.items).map((it) => ({ categoriaId: c.id, categoria: c.label, ...((it && typeof it === "object") ? it : { texto: texto(it) }) })));
        return {
          data: texto(m.date), semana: getWeekLabel(m.date), gravadoEm: texto(r.savedAt),
          saude: { pct: h.pct, total: h.total, ok: h.ok, parcial: h.partial, inoperante: h.inop },
          cabecalho: { inicio: texto(m.start), termino: texto(m.end), lider: texto(m.leader), cco: texto(m.cco), operadorMoked: texto(m.moked), contatoMoked: !!m.mokedContact, horaContatoMoked: texto(m.mokedTime), observacoes: texto(m.obs), assinatura: texto(m.signature), tempoPreenchimentoSeg: m.tempoPreenchimentoSeg ?? null },
          pendencias: pendenciasDoRelatorio(p, r.state, resolveStatus),
          visitasTecnicas: manut, anotacoes: notas,
          estadoOriginal: r.state,
        };
      }),
    });
  }
  return saida;
}

const csvCel = (v) => { const s = texto(v); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
// Uma linha por teste: a série do percentual, do primeiro ao último, para planilha.
export function exportacaoEmCSV(exp) {
  const cab = ["projeto", "nome", "data", "semana", "saude_pct", "total_itens", "ok", "parcial", "inoperante", "lider", "cco", "assinatura", "inicio", "termino", "tempo_min"];
  const linhas = [cab.join(";")];
  for (const p of exp.projetos) for (const r of p.historico) {
    const t = r.cabecalho.tempoPreenchimentoSeg;
    linhas.push([p.id, p.nome, r.data, r.semana, r.saude.pct, r.saude.total, r.saude.ok, r.saude.parcial, r.saude.inoperante, r.cabecalho.lider, r.cabecalho.cco, r.cabecalho.assinatura, r.cabecalho.inicio, r.cabecalho.termino, t == null ? "" : Math.round(t / 60)].map(csvCel).join(";"));
  }
  return "﻿" + linhas.join("\r\n") + "\r\n"; // BOM: o Excel abre os acentos certos
}

export function baixarArquivo(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
