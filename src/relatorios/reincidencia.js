// Índice de reincidência (Marcio, 06/12/2026): o equipamento que SAI, VOLTA e SAI de novo.
// Para cada dispositivo, olha os últimos N testes semanais e conta:
//   ▼ quedas = vezes que entrou em falha (estava operando e falhou; se já começa a janela em falha, conta 1)
//   ▲ voltas = vezes que voltou a operar depois de uma falha
// Reincidente = 2 quedas ou mais na janela. O ranking é por quedas; no empate, por semanas em falha.
// Só cálculo; quem desenha é o laudo semanal e a apresentação.
import { itensDoEstado } from "./metricas";

export const JANELA_REINCIDENCIA = 8;   // testes semanais considerados
export const MIN_TESTES_REINCIDENCIA = 3; // com menos que isso não há como falar em "sai e volta"
const chave = (x) => `${x.catId}|${String(x.unico ? "" : x.item).trim().toLowerCase()}`;

export function indiceReincidencia(project, history, { ateData = null, janela = JANELA_REINCIDENCIA, max = 5 } = {}) {
  const testes = (Array.isArray(history) ? history : [])
    .filter((r) => r && r.state && r.meta && r.meta.date && (!ateData || String(r.meta.date) <= String(ateData)))
    .sort((a, b) => String(a.meta.date).localeCompare(String(b.meta.date))).slice(-janela);
  const datas = testes.map((r) => String(r.meta.date));
  if (testes.length < MIN_TESTES_REINCIDENCIA) return { testes: testes.length, datas, suficiente: false, itens: [], total: 0 };
  // status de cada dispositivo em cada teste: "ok" | "partial" | "inop" | null (não existia / sistema não testado)
  const mapa = new Map();
  testes.forEach((r, i) => {
    const itens = itensDoEstado(project, r.state);
    const cats = new Set(itens.map((x) => x.catId));
    itens.forEach((x) => {
      if (x.agregado) return;
      const k = chave(x);
      if (!mapa.has(k)) mapa.set(k, { key: k, catId: x.catId, cat: x.cat, item: x.unico ? "" : x.item, unico: !!x.unico, camera: !!x.camera, seq: new Array(testes.length).fill(undefined) });
      const d = mapa.get(k); d.seq[i] = x.status; if (!x.unico) d.item = x.item; // fica o nome do registro mais recente
    });
    // Câmera que não está na lista de falhas daquele teste estava operando (o CFTV entra por contagem).
    mapa.forEach((d) => { if (d.seq[i] === undefined) d.seq[i] = d.camera && cats.has(d.catId) ? "ok" : null; });
  });
  const todos = [];
  mapa.forEach((d) => {
    let quedas = 0, voltas = 0, semanasFalha = 0, ant = null;
    d.seq.forEach((s) => {
      if (s == null) return;
      const ruim = s !== "ok";
      if (ruim) semanasFalha++;
      if (ruim && (ant === null || ant === false)) quedas++;
      if (!ruim && ant === true) voltas++;
      ant = ruim;
    });
    const validos = d.seq.filter((s) => s != null);
    todos.push({ ...d, quedas, voltas, semanasFalha, hoje: validos.length ? d.seq[d.seq.length - 1] : null });
  });
  const reinc = todos.filter((d) => d.quedas >= 2)
    .sort((a, b) => b.quedas - a.quedas || b.semanasFalha - a.semanasFalha || b.voltas - a.voltas || a.cat.localeCompare(b.cat, "pt-BR") || a.item.localeCompare(b.item, "pt-BR"));
  return { testes: testes.length, datas, suficiente: true, total: reinc.length, itens: reinc.slice(0, max) };
}
