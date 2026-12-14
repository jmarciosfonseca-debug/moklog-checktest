// Resumo do fim de semana no servidor: projects/{pid}/resumo_fds/{sexta} — um documento por fim de semana.
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { getApps, initializeApp } from "firebase/app";
import { setDoc } from "../fireGuard";
import { somaDias, aplica } from "./regras";

const db = () => getFirestore(getApps()[0] || initializeApp({}));
const ref = (pid, sexta) => doc(db(), "projects", pid, "resumo_fds", sexta);

export async function lerResumo(pid, sexta) {
  const s = await getDoc(ref(pid, sexta));
  return s.exists() ? s.data() : null;
}
// Grava só o plantão mexido, lendo antes: dois aparelhos não apagam o plantão um do outro.
export async function gravarPlantao(pid, sexta, key, plantao, base) {
  const atual = (await lerResumo(pid, sexta)) || base;
  const novo = { ...atual, projetoId: pid, sexta, plantoes: { ...(atual.plantoes || {}), [key]: plantao }, atualizadoEm: new Date().toISOString() };
  await setDoc(ref(pid, sexta), JSON.parse(JSON.stringify(novo)));
  return novo;
}
// Para o rodapé do teste semanal: o fim de semana do teste (teste de domingo → sexta de 2 dias antes).
export const sextaDoTeste = (dataTeste) => { const d = new Date(`${dataTeste}T12:00:00`); return somaDias(dataTeste, -((d.getDay() + 2) % 7)); };
// Sempre devolve algo para o rodapé (14/12/2026): o resumo, ou { sexta, vazio } quando nenhum líder preencheu,
// ou { sexta, erro } quando não deu para ler. Só fica de fora projeto sem Mapa de Equipe (fora da MokLog).
export async function resumoDoTeste(pid, dataTeste) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataTeste || "")) || !aplica(pid)) return null;
  const sexta = sextaDoTeste(dataTeste);
  try { return (await lerResumo(pid, sexta)) || { projetoId: pid, sexta, plantoes: {}, vazio: true }; }
  catch (e) { return { projetoId: pid, sexta, plantoes: {}, erro: true }; }
}
