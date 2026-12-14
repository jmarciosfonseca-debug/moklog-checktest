// Movimento semana a semana (Marcio, 06/12/2026): de um teste para o seguinte, o que ENTROU em falha (▼) e o que
// VOLTOU a operar (▲), em todo o histórico guardado do projeto. É onde aparece o salto brusco — ex.: o raio em Mauá
// entre dois testes: num teste poucas falhas, no seguinte muitas. Só cálculo; o desenho fica em cada relatório.
// Mesma identidade de dispositivo do índice de reincidência (câmera pelo nome, sem diferenciar maiúscula/espaço).
import { itensDoEstado, resumo } from "./metricas";

const chave = (x) => `${x.catId}|${String(x.unico ? "" : x.item).trim().toLowerCase()}`;
const arred = (x) => Math.round(x * 10) / 10;
export const nomeSistemaMov = (lbl) => String(lbl || "").replace(/^\s*\d+[A-Za-z]?\s*[-–.]\s*/, "").trim();
// Salto brusco: a semana em que entraram em falha pelo menos este número de itens E pelo menos o dobro da média das demais.
export const SALTO_MINIMO = 4;

export function movimentoSemanal(project, history, { ateData = null, desde = null } = {}) {
  const testes = (Array.isArray(history) ? history : [])
    .filter((r) => r && r.state && r.meta && r.meta.date && (!ateData || String(r.meta.date) <= String(ateData)) && (!desde || String(r.meta.date) >= String(desde)))
    .sort((a, b) => String(a.meta.date).localeCompare(String(b.meta.date)));
  const linhas = [];
  let antes = null;
  testes.forEach((r) => {
    const itens = itensDoEstado(project, r.state);
    const res = resumo(itens);
    const falhas = new Map(itens.filter((x) => x.status !== "ok" && !x.agregado).map((x) => [chave(x), x]));
    const cats = new Set(itens.map((x) => x.catId));
    const linha = { data: String(r.meta.date), saude: arred(res.saude), total: res.total, inop: res.inop, parcial: res.parcial, emFalha: falhas.size, delta: null, entraram: [], voltaram: [], primeiro: !antes };
    if (antes) {
      linha.delta = arred(linha.saude - antes.saude);
      falhas.forEach((x, k) => { if (!antes.falhas.has(k) && antes.cats.has(x.catId)) linha.entraram.push(x); });
      antes.falhas.forEach((x, k) => { if (!falhas.has(k) && cats.has(x.catId)) linha.voltaram.push(x); });
    }
    linhas.push(linha);
    antes = { falhas, cats, saude: linha.saude };
  });
  const comp = linhas.filter((l) => !l.primeiro);
  const totalEntradas = comp.reduce((s, l) => s + l.entraram.length, 0), totalSaidas = comp.reduce((s, l) => s + l.voltaram.length, 0);
  const pico = (campo) => comp.reduce((m, l) => (l[campo].length > (m ? m[campo].length : 0) ? l : m), null);
  const maiorEntrada = pico("entraram"), maiorSaida = pico("voltaram");
  // Salto: a pior semana se destaca das outras (não é só "a maior de uma série parecida").
  let salto = null;
  if (maiorEntrada && maiorEntrada.entraram.length >= SALTO_MINIMO) {
    const outras = comp.filter((l) => l !== maiorEntrada);
    const media = outras.length ? outras.reduce((s, l) => s + l.entraram.length, 0) / outras.length : 0;
    if (!outras.length || maiorEntrada.entraram.length >= 2 * Math.max(1, media)) salto = { ...maiorEntrada, anterior: linhas[linhas.indexOf(maiorEntrada) - 1].data, mediaDasOutras: arred(media) };
  }
  return { testes: linhas.length, de: linhas[0]?.data || null, ate: linhas[linhas.length - 1]?.data || null, linhas, totalEntradas, totalSaidas, maiorEntrada, maiorSaida, salto,
    ultimo: comp.length ? comp[comp.length - 1] : null, suficiente: linhas.length >= 2 };
}

// "CFTV: Câmera 38, Câmera 39 · TOTEM ATM: Entrada" — agrupado por sistema; `max` limita os nomes (o resto vira "+N").
export function itensPorSistema(lista, { esc = (s) => String(s), max = 0, negrito = true } = {}) {
  const m = new Map();
  (lista || []).forEach((x) => { const s = nomeSistemaMov(x.cat); if (!m.has(s)) m.set(s, []); if (!x.unico) m.get(s).push(x.item); });
  let usados = 0;
  const partes = [];
  for (const [s, its] of [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt-BR"))) {
    const cabem = max ? Math.max(0, max - usados) : its.length;
    if (max && !cabem && its.length) break;
    const mostra = its.slice(0, cabem || its.length);
    usados += Math.max(1, mostra.length);
    partes.push(`${negrito ? "<b>" : ""}${esc(s)}${negrito ? "</b>" : ""}${mostra.length ? `: ${mostra.map(esc).join(", ")}${its.length > mostra.length ? ` +${its.length - mostra.length}` : ""}` : ""}`);
  }
  const total = (lista || []).length, mostrados = Math.min(total, max || total);
  return partes.join(" · ") + (max && total > mostrados && partes.length < m.size ? ` · e mais ${m.size - partes.length} sistema(s)` : "");
}

const dm = (d) => `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}`;
// Frase curta do salto, para destaques e avisos.
export function fraseDoSalto(mov, { esc = (s) => String(s) } = {}) {
  const s = mov && mov.salto;
  if (!s) return "";
  return `Maior entrada de falhas: entre ${dm(s.anterior)} e ${dm(s.data)} entraram <b>${s.entraram.length} itens</b> em falha de uma vez (${itensPorSistema(s.entraram, { esc, max: 10 })}); nas outras semanas a média foi ${String(s.mediaDasOutras).replace(".", ",")}. Vale registrar a causa (queda de energia, raio, obra).`;
}

// Linhas <tr> da tabela "Movimento semana a semana" (mais recente primeiro). Classes passadas por quem chama.
export function linhasMovimentoHTML(mov, { esc, cls = {}, maxItens = 12, rotulo = null } = {}) {
  const c = { up: "mv-up", dn: "mv-dn", mu: "mv-mu", num: "num", salto: "mv-salto", ...cls };
  return [...mov.linhas].reverse().map((l) => {
    const eSalto = mov.salto && mov.salto.data === l.data;
    const d = l.delta == null ? `<span class="${c.mu}">1º teste</span>` : l.delta > 0 ? `<span class="${c.up}">▲ +${String(l.delta).replace(".", ",")}</span>` : l.delta < 0 ? `<span class="${c.dn}">▼ −${String(Math.abs(l.delta)).replace(".", ",")}</span>` : `<span class="${c.mu}">=</span>`;
    const cel = (lista, classe, seta) => (l.primeiro ? `<span class="${c.mu}">—</span>` : lista.length ? `<b class="${classe}">${seta} ${lista.length}</b> <span class="mv-it">${itensPorSistema(lista, { esc, max: maxItens })}</span>` : `<span class="${c.mu}">nenhum</span>`);
    return `<tr${eSalto ? ` class="${c.salto}"` : ""}><td><b>${rotulo ? esc(rotulo(l.data)) : dm(l.data) + "/" + String(l.data).slice(0, 4)}</b>${eSalto ? `<div class="${c.dn}">salto de falhas</div>` : ""}</td>
      <td class="${c.num}"><b>${String(l.saude).replace(".", ",")}%</b><div>${d}</div></td>
      <td>${cel(l.entraram, c.dn, "▼")}</td><td>${cel(l.voltaram, c.up, "▲")}</td><td class="${c.num}">${l.emFalha}</td></tr>`;
  }).join("");
}
export const LEGENDA_MOVIMENTO = "Cada linha compara o teste com o teste anterior. ▼ entrou em falha: estava operando no teste anterior e apareceu inoperante ou parcial neste. ▲ voltou a operar: estava em falha no teste anterior e operou neste. “Em falha no teste” é o total de itens inoperantes ou parciais naquele dia. Item que segue em falha de uma semana para a outra não aparece nas setas.";
