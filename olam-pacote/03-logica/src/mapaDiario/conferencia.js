// Conferência do líder nos mapas 12x36 (Marcio, 07/12/2026 — P311A noturno saiu com o líder da outra turma).
// No 12x36 a turma volta a cada 2 dias. O mapa novo abria copiando o ÚLTIMO mapa de 2 dias antes: se aquele saiu com
// outro líder (troca, cobertura, ou concluído sem conferir), o erro passava para todos os plantões seguintes.
// Aqui: (1) a base passa a ser o líder que MAIS aparece nos últimos plantões da turma; (2) o que não fecha vira aviso;
// (3) a mesma regra confere os mapas já enviados (últimos dias) para o gerencial ver onde a sequência quebrou.
import { diasEntre, somarDias } from "./regras";
import { projetoPuxaEquipe } from "./postos";

const nome = (p) => String((p && p.pessoaNome) || "").trim();
export function liderDe(mapa) {
  const ps = (mapa && mapa.postos) || [];
  const p = ps.find((x) => x.lider && (x.pessoaId || nome(x))) || ps.find((x) => /l[ií]der/i.test(x.rotulo || "") && (x.pessoaId || nome(x))) || null;
  return p ? { id: p.pessoaId || `nome:${nome(p).toLowerCase()}`, nome: nome(p) || "(sem nome)" } : null;
}
const br = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;

// `enviados` = mapas enviados do MESMO turno, anteriores a `data` (qualquer ordem). Devolve a base e o que conferir.
export function escolherBase(enviados, data, { olhar = 3 } = {}) {
  const lista = [...(enviados || [])].filter((m) => m && m.data < data).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const pares = lista.filter((m) => Math.abs(diasEntre(m.data, data)) % 2 === 0);
  const impares = lista.filter((m) => Math.abs(diasEntre(m.data, data)) % 2 === 1);
  if (!pares.length) return { base: null, conferir: "" };
  const recentes = pares.slice(0, olhar);
  const votos = new Map();
  recentes.forEach((m) => { const l = liderDe(m); if (l) votos.set(l.id, (votos.get(l.id) || 0) + 1); });
  const primeiro = liderDe(recentes[0]);
  let escolhido = primeiro;
  votos.forEach((n, id) => { if (n > (votos.get(escolhido && escolhido.id) || 0)) escolhido = liderDe(recentes.find((m) => (liderDe(m) || {}).id === id)); });
  const base = recentes.find((m) => (liderDe(m) || {}).id === (escolhido && escolhido.id)) || recentes[0];
  const avisos = [];
  if (escolhido && primeiro && primeiro.id !== escolhido.id) avisos.push(`o plantão de ${br(recentes[0].data)} saiu com ${primeiro.nome}; a turma habitual é a de ${escolhido.nome}`);
  const ontem = impares[0] && liderDe(impares[0]);
  if (escolhido && ontem && ontem.id === escolhido.id) avisos.push(`${escolhido.nome} também consta como líder do plantão de ${br(impares[0].data)}, que é da outra turma`);
  return { base, conferir: avisos.length ? `Confira o líder deste plantão: ${avisos.join("; ")}.` : "" };
}

// Mapas enviados (vários projetos) → pontos em que a sequência 12x36 não fecha, de `de` até `ate`.
export function conferirSequencia(mapas, { de, ate }) {
  const grupos = new Map();
  (mapas || []).filter((m) => m && m.status === "enviado" && projetoPuxaEquipe(m.projetoId) && (m.turno === "D" || m.turno === "N")).forEach((m) => {
    const k = `${m.projetoId}|${m.turno}`; if (!grupos.has(k)) grupos.set(k, new Map()); grupos.get(k).set(m.data, m);
  });
  const achados = [];
  grupos.forEach((porData, k) => {
    const [projetoId, turno] = k.split("|");
    [...porData.keys()].sort().forEach((data) => {
      if (data < de || data > ate) return;
      const l = liderDe(porData.get(data)); if (!l) return;
      const m2 = porData.get(somarDias(data, -2)), m1 = porData.get(somarDias(data, -1));
      const l2 = m2 && liderDe(m2), l1 = m1 && liderDe(m1);
      if (l2 && l2.id !== l.id) achados.push({ projetoId, turno, data, lider: l.nome, tipo: "mudou", texto: `líder ${l.nome}; em ${br(m2.data)} (mesma turma) foi ${l2.nome}` });
      if (l1 && l1.id === l.id) achados.push({ projetoId, turno, data, lider: l.nome, tipo: "seguido", texto: `líder ${l.nome}, o mesmo de ${br(m1.data)} (dia anterior, outra turma)` });
    });
  });
  achados.sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(a.projetoId).localeCompare(String(b.projetoId)) || (a.turno === "D" ? -1 : 1));
  const conferidos = [...grupos.values()].reduce((n, g) => n + [...g.keys()].filter((d) => d >= de && d <= ate).length, 0);
  return { achados, conferidos };
}
