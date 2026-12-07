// Arquivo do teste semanal em andamento, no servidor: é por ele que o líder noturno continua, em outro aparelho,
// o teste que o diurno começou. Um documento por projeto: projects/{pid}/rascunho/teste (fora do doc do histórico).
import { getFirestore, doc, getDoc, getDocFromServer } from "firebase/firestore";
import { setDoc, deleteDoc } from "../fireGuard";
import { isDemo } from "../session";

const ref = (pid) => doc(getFirestore(), "projects", pid, "rascunho", "teste");
const semUndefined = (o) => JSON.parse(JSON.stringify(o));
const comTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

// Grava e CONFIRMA lendo de volta do servidor: só com a confirmação o líder vê "salvo e arquivado".
export async function arquivarNoServidor(pid, rascunho, { timeoutMs = 12000 } = {}) {
  const agora = new Date().toISOString();
  const d = semUndefined({ projectId: pid, state: rascunho.state, meta: rascunho.meta, savedAt: rascunho.savedAt || Date.now(), formInicioReal: rascunho.formInicioReal || null, arquivadoEm: agora });
  await comTimeout(setDoc(ref(pid), d), timeoutMs, "o teste NÃO chegou ao servidor (sem conexão)");
  if (isDemo()) return d;
  const conf = await comTimeout(getDocFromServer(ref(pid)), timeoutMs, "gravou, mas não deu para confirmar no servidor");
  if (!conf.exists() || conf.data().arquivadoEm !== agora) throw new Error("a confirmação no servidor não bateu");
  return d;
}

export async function lerArquivo(pid) {
  try { const s = await getDoc(ref(pid)); return s.exists() ? s.data() : null; } catch (e) { return null; }
}

export async function apagarArquivo(pid) {
  try { await deleteDoc(ref(pid)); return true; } catch (e) { return false; }
}
