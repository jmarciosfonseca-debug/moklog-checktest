// Resumo do mês por projeto (Marcio, 06/12/2026): tudo que foi apontado no mês, num quadro só, com o detalhe em cascata.
//   faltas · FT · equipamento que quebrou · equipamento consertado · visitas da supervisão · visitas da manutenção · acessos à CCO
// Só cálculo, a partir dos documentos que o app já grava. Na Visão 360 entra como INFORMAÇÃO: não mexe na nota.
const ISO = /^(\d{4})-(\d{2})-(\d{2})/, BR = /^(\d{2})\/(\d{2})\/(\d{4})/;
export function dia(v) {
  if (!v) return "";
  if (typeof v === "object" && typeof v.toDate === "function") { try { return dia(v.toDate().toISOString()); } catch { return ""; } }
  const s = String(v).trim();
  let m = ISO.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = BR.exec(s); if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return "";
}
export const mesDe = (iso) => String(iso || "").slice(0, 7);
export function mesVizinho(mes, passo) {
  const [a, m] = String(mes).split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + passo, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeMes = (mes) => `${MESES[Number(String(mes).slice(5, 7)) - 1] || "mês"}/${String(mes).slice(0, 4)}`;
export const mesCurto = (mes) => (MESES[Number(String(mes).slice(5, 7)) - 1] || "").slice(0, 3);
const br = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const txt = (...p) => p.map((x) => String(x || "").trim()).filter(Boolean).join(" · ");

const NOME_SECAO = { armamento: "Armamento", municao: "Munição", radio: "Rádio HT", radios: "Rádio HT", lanterna: "Lanterna", lanternas: "Lanterna", colete: "Colete", coletes: "Colete", bodycam: "Bodycam", moto: "Moto", veiculo: "Veículo", celular: "Celular", tablet: "Tablet" };
const nomeSecao = (k) => NOME_SECAO[k] || (String(k).charAt(0).toUpperCase() + String(k).slice(1));
const nomeItem = (k, it) => txt(nomeSecao(k), it.identificacao || it.nome || it.placa || it.modelo || "");
const diasEntre = (a, b) => (a && b ? Math.max(0, Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000)) : null);

// Eventos de equipamento: cada abertura (quebrou / parcial) e cada fechamento (consertado), com a data.
export function eventosDeEquipamento(equipamentosDoc) {
  const quebrou = [], consertou = [];
  Object.entries(equipamentosDoc && typeof equipamentosDoc === "object" ? equipamentosDoc : {}).forEach(([secao, valor]) => {
    const itens = Array.isArray(valor) ? lista(valor) : valor && typeof valor === "object" && (Array.isArray(valor.ocorrencias) || valor.status) ? [valor] : [];
    itens.forEach((it) => {
      const ocs = lista(it.ocorrencias);
      ocs.forEach((o) => {
        const ab = dia(o.abertaEm), fe = dia(o.fechadaEm);
        const st = o.status === "parcial" || o.status === "baixo" ? "parcial" : "inoperante";
        if (ab) quebrou.push({ data: ab, texto: nomeItem(secao, it), sub: txt(st, o.justificativa) });
        if (fe) consertou.push({ data: fe, texto: nomeItem(secao, it), sub: txt(ab ? `ficou ${diasEntre(ab, fe)} d em aberto` : "", o.fechadaPor) });
      });
      // Item em aberto sem histórico de ocorrência (cadastro antigo): vale a data do problema.
      const dp = dia(it.dataProblem);
      if (dp && it.status && it.status !== "ok" && !ocs.some((o) => !o.fechadaEm)) quebrou.push({ data: dp, texto: nomeItem(secao, it), sub: txt(it.status === "parcial" ? "parcial" : "inoperante", it.justificativa) });
    });
  });
  return { quebrou, consertou };
}

const BLOCOS = [
  { id: "faltas", rotulo: "Faltas", ruim: true },
  { id: "ft", rotulo: "FT" },
  { id: "quebrou", rotulo: "Equip. com defeito", ruim: true },
  { id: "consertou", rotulo: "Equip. consertado", bom: true },
  { id: "supervisao", rotulo: "Visitas da supervisão" },
  { id: "manutencao", rotulo: "Visitas da manutenção" },
  { id: "acessos", rotulo: "Acessos à CCO" },
];

// comNomes = false: faltas e FT saem por função, sem o nome da pessoa (telas que não mostram nomes).
export function resumoDoMes({ mes, equipeDoc = null, supervisaoDoc = null, acessoDoc = null, manutencaoDoc = null, equipamentosDoc = null, comNomes = true }) {
  const ant = mesVizinho(mes, -1);
  const ev = { faltas: [], ft: [], supervisao: [], manutencao: [], acessos: [], ...eventosDeEquipamento(equipamentosDoc) };
  [...lista(equipeDoc && equipeDoc.colaboradores), ...lista(equipeDoc && equipeDoc.desligados)].forEach((c) => lista(c.historico).forEach((h) => {
    const d = dia(h.data); if (!d) return;
    const quem = comNomes ? (c.nome || "Colaborador") : (c.cargo || "Colaborador");
    if (h.tipo === "Falta") ev.faltas.push({ data: d, texto: quem, sub: comNomes ? txt(h.detalhe || txt(c.cargo, h.subtipo, h.motivo || h.obs)) : txt(h.subtipo), pessoa: c.id || c.nome });
    else if (h.tipo === "FT") ev.ft.push({ data: d, texto: quem, sub: comNomes ? txt(h.detalhe || txt(c.cargo, h.label || h.obs)) : "", pessoa: c.id || c.nome });
  }));
  lista(supervisaoDoc && supervisaoDoc.registros).forEach((r) => { const d = dia(r.data); if (d) ev.supervisao.push({ data: d, texto: r.supervisor || "Supervisão", sub: txt(r.turno, lista(r.equipamentos).length ? `${lista(r.equipamentos).length} equipamento(s) verificado(s)` : "") }); });
  lista(manutencaoDoc && manutencaoDoc.registros).forEach((r) => { const d = dia(r.data); if (d) ev.manutencao.push({ data: d, texto: r.empresa || "Manutenção", sub: txt(r.sistema, r.status === "concluida" ? "concluída" : r.status === "pendente" ? "pendente" : r.status) }); });
  lista(acessoDoc && acessoDoc.registros).forEach((r) => { const d = dia(r.data); if (d) ev.acessos.push({ data: d, texto: r.empresa || r.nome || "Acesso", sub: txt(r.empresa ? r.nome : "", r.motivo) }); });
  const blocos = BLOCOS.map((b) => {
    const doMes = ev[b.id].filter((x) => mesDe(x.data) === mes).sort((a, z) => z.data.localeCompare(a.data));
    const n = doMes.length, nAnt = ev[b.id].filter((x) => mesDe(x.data) === ant).length;
    return { ...b, n, ant: nAnt, delta: n - nAnt, linhas: doMes.map((x) => ({ quando: br(x.data), texto: x.texto, sub: x.sub })) };
  });
  // Quem mais faltou e quem mais fez FT no mês (só com nomes).
  const ranking = (id) => { const c = new Map(); ev[id].filter((x) => mesDe(x.data) === mes).forEach((x) => c.set(x.texto, (c.get(x.texto) || 0) + 1)); return [...c.entries()].sort((a, z) => z[1] - a[1] || a[0].localeCompare(z[0], "pt-BR")).map(([nome, n]) => ({ nome, n })); };
  return { mes, mesAnterior: ant, nome: nomeMes(mes), blocos, maisFaltas: comNomes ? ranking("faltas") : [], maisFt: comNomes ? ranking("ft") : [],
    temDado: blocos.some((b) => b.n || b.ant) };
}
