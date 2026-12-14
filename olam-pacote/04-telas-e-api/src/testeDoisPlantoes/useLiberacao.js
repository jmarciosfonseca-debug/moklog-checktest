// Lê o Mapa de Equipe noturno do domingo do teste e mantém o relógio andando, para o botão "Concluir e enviar"
// abrir sozinho quando o mapa for concluído e der segunda 05:00. Relê o mapa a cada minuto enquanto o formulário está aberto.
import { useEffect, useState } from "react";
import { loadMapa } from "../mapaDiario/dados";
import { chaveMapa } from "../mapaDiario/regras";
import { MAPA_DIARIO_ATIVO } from "../mapaDiario/ativo";
import { aplicaRegra, situacaoConclusao } from "./regras";

export function useLiberacao({ pid, data, meta, ativo, gerencial, ler = loadMapa, intervaloMs = 60000 }) {
  const vale = !!ativo && aplicaRegra(pid, data);
  const [mapa, setMapa] = useState({ chave: "", mapa: null, carregado: false });
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    if (!vale || !MAPA_DIARIO_ATIVO) return undefined;
    let vivo = true;
    const chave = chaveMapa(pid, data, "N");
    const buscar = () => ler(pid, chave).then((m) => { if (vivo) setMapa({ chave, mapa: m || null, carregado: true }); }).catch(() => { if (vivo) setMapa((a) => (a.chave === chave ? { ...a, carregado: true } : { chave, mapa: null, carregado: true })); });
    buscar();
    const t = setInterval(() => { setAgora(new Date()); buscar(); }, intervaloMs);
    return () => { vivo = false; clearInterval(t); };
  }, [vale, pid, data, ler, intervaloMs]);
  const doTeste = vale && mapa.chave === chaveMapa(pid, data, "N");
  return situacaoConclusao({ pid, data, agora, meta, gerencial, mapaAtivo: MAPA_DIARIO_ATIVO, mapaNoturno: doTeste ? mapa.mapa : null, mapaCarregado: doTeste && mapa.carregado });
}
