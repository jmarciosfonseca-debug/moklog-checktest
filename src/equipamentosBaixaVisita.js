// Visita da supervisão → aba Equipamentos, numa ação só.
// Quando a visita marca um equipamento como "Trocado/Resolvido", a pendência é baixada aqui: o item volta para
// "ok" na aba Equipamentos, com o fechamento registrado no histórico do item (mesma regra do botão
// "Marcar como Resolvido"). Nada de fazer o mesmo procedimento duas vezes.
import { reconciliarItem, reconciliarLista } from "./equipamentosOcorrencias";

const danificado = (s) => s === "inop" || s === "critico" || s === "parcial" || s === "baixo";
const mesmo = (item, eq) => (eq.id !== "" && eq.id != null && item && String(item.id) === String(eq.id))
  || ((eq.id === "" || eq.id == null) && item && String(item.identificacao || "") === String(eq.identificacao || "") && !!eq.identificacao);
const rotulo = (eq) => `${eq.catLabel || eq.catKey}${eq.identificacao ? ` (${eq.identificacao})` : ""}`;

// ler(): documento atual de equipamentos/{pid}; gravar(pid, secao, antes, depois): grava a seção e devolve o documento.
// Devolve { baixados:[rótulo], falhas:[{ rotulo, erro }], doc }. Nunca lança: a visita não pode se perder por causa da baixa.
export async function baixarPendenciasDaVisita(pid, equipamentos, { ler, gravar, por = "Visita da supervisão", agora = new Date() } = {}) {
  const trocados = (equipamentos || []).filter((e) => e && e.acao === "trocado" && e.catKey);
  const out = { baixados: [], falhas: [], doc: null };
  if (!trocados.length) return out;
  let doc;
  try { doc = (await ler()) || {}; } catch (e) { out.falhas = trocados.map((eq) => ({ rotulo: rotulo(eq), erro: "não foi possível ler os equipamentos" })); return out; }
  const secoes = [...new Set(trocados.map((e) => e.catKey))];
  for (const secao of secoes) {
    const daSecao = trocados.filter((e) => e.catKey === secao);
    try {
      let depois, feitos = [];
      if (secao === "moto") {
        const moto = doc.moto;
        if (!moto || !danificado(moto.status)) { out.baixados.push(...daSecao.map(rotulo)); continue; } // já estava em ordem
        depois = reconciliarItem(moto, { ...moto, status: "ok", justificativa: "", dataProblem: "" }, { por, agora }); feitos = daSecao;
      } else {
        const lista = Array.isArray(doc[secao]) ? doc[secao] : [];
        const nova = lista.map((item) => { const eq = daSecao.find((e) => mesmo(item, e)); if (!eq || !danificado(item.status)) return item; feitos.push(eq); return { ...item, status: "ok", justificativa: "", dataProblem: "" }; });
        const semItem = daSecao.filter((e) => !lista.some((item) => mesmo(item, e)));
        semItem.forEach((eq) => out.falhas.push({ rotulo: rotulo(eq), erro: "não está mais na lista de equipamentos" }));
        const jaOk = daSecao.filter((e) => !feitos.includes(e) && !semItem.includes(e));
        out.baixados.push(...jaOk.map(rotulo));   // alguém já tinha resolvido na aba Equipamentos
        if (!feitos.length) continue;
        depois = reconciliarLista(lista, nova, { por, agora });
      }
      const resposta = await gravar(pid, secao, doc, depois);
      doc = { ...doc, [secao]: resposta && resposta[secao] !== undefined ? resposta[secao] : depois };
      out.baixados.push(...feitos.map(rotulo));
    } catch (e) { daSecao.forEach((eq) => out.falhas.push({ rotulo: rotulo(eq), erro: (e && e.message) || "falha ao gravar" })); }
  }
  out.doc = doc;
  return out;
}
