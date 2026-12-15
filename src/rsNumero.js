// RS — número de registro, busca e retenção (Marcio, 15/12/2026).
// • Toda RS recebe um número sequencial ÚNICO em toda a Moked (não por projeto): RS-00001, RS-00002…
//   Vem de contadores/rs no Firestore, por transação, para dois aparelhos não repetirem número.
// • A busca no histórico aceita número ("23", "RS-00023"), título/resumo, natureza, subtipo, local, envolvido ou placa.
// • Retenção: RS com mais de 12 meses pedem backup (PDF do pacote) e vão para o arquivo morto (coleção ocorrencias_arquivo).
import { doc, runTransaction } from "firebase/firestore";

export const RS_CONTADOR = ["contadores", "rs"];
export const RS_RETENCAO_MESES = 12;

export const fmtNumeroRS = (n) => (n == null || n === "" ? "" : `RS-${String(n).padStart(5, "0")}`);

// Próximo número global. Falha de rede → lança; quem chama decide o fallback.
export async function proximoNumeroRS(db) {
  const ref = doc(db, ...RS_CONTADOR);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const atual = snap.exists() ? Number(snap.data().valor || 0) : 0;
    const prox = atual + 1;
    tx.set(ref, { valor: prox, atualizadoEm: new Date().toISOString() }, { merge: true });
    return prox;
  });
}

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Filtra registros pelo termo digitado. rotulos: { natureza(key)→label, subtipo(key)→label } opcionais.
export function buscarRS(registros, termo, rotulos = {}) {
  const t = norm(termo);
  if (!t) return registros;
  const soDigitos = t.replace(/\D/g, "");
  const porNumero = /^(rs-?)?\d+$/.test(t) && soDigitos;
  return (registros || []).filter((r) => {
    if (porNumero && r.numero != null && Number(r.numero) === Number(soDigitos)) return true;
    const campos = [
      fmtNumeroRS(r.numero), r.resumo, r.detalhamento, r.local, r.lider, r.transportadora, r.inquilino,
      rotulos.natureza ? rotulos.natureza(r.natureza) : r.natureza,
      rotulos.subtipo ? rotulos.subtipo(r.subtipo) : r.subtipo,
      ...(r.envolvidos || []).flatMap((e) => [e.nome, e.documento]),
      r.nomeEnvolvido, r.documentoEnvolvido,
      ...(r.veiculos || []).flatMap((v) => [v.placa, v.placaCavalo]),
      r.placaCavalo, r.placaCarreta, r.placaVeiculo,
    ];
    return campos.some((c) => c && norm(c).includes(t));
  });
}

// RS vencidas para retenção: data da ocorrência (ou do registro) há mais de `meses`.
export function rsVencidas(registros, hoje = new Date(), meses = RS_RETENCAO_MESES) {
  const limite = new Date(hoje); limite.setMonth(limite.getMonth() - meses);
  return (registros || []).filter((r) => {
    const base = r.dataHora || r.registradoEm;
    if (!base) return false;
    const d = new Date(base);
    return !isNaN(d) && d < limite;
  });
}
