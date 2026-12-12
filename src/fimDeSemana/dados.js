// Resumo do fim de semana no servidor: projects/{pid}/resumo_fds/{sexta} — um documento por fim de semana.
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { getApps, initializeApp } from "firebase/app";
import { setDoc } from "../fireGuard";
import { somaDias } from "./regras";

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
export async function resumoDoTeste(pid, dataTeste) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataTeste || ""))) return null;
  const d = new Date(`${dataTeste}T12:00:00`); let back = (d.getDay() + 2) % 7; // dias desde a sexta
  try { return await lerResumo(pid, somaDias(dataTeste, -back)); } catch (e) { return null; }
}
