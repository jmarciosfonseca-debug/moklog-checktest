// Resumo do mês — leitura dos documentos de UM projeto, só quando o quadro é aberto. Guarda alguns minutos no aparelho.
import { getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";

const VALIDADE_MS = 2 * 60000;
const memoria = new Map();
export function esquecerResumoMes(pid) { if (pid) memoria.delete(pid); else memoria.clear(); }

export async function carregarDocsResumoMes(pid) {
  const m = memoria.get(pid);
  if (m && Date.now() - m.em < VALIDADE_MS) return m.docs;
  const app = getApps()[0];
  if (!app) throw new Error("Firebase não iniciado");
  const db = getFirestore(app);
  // Falha de UMA leitura não derruba o quadro: aquele bloco fica zerado e o aviso aparece na tela.
  const falhas = [];
  const ler = (col, nome) => getDoc(doc(db, col, pid)).then((s) => (s.exists() ? s.data() : null)).catch(() => { falhas.push(nome); return null; });
  const [equipeDoc, supervisaoDoc, acessoDoc, manutencaoDoc, equipamentosDoc] = await Promise.all([
    ler("equipes", "equipe"), ler("cco_supervisao", "supervisão"), ler("acesso_cco", "acessos à CCO"), ler("cco_manutencao", "manutenção"), ler("equipamentos", "equipamentos"),
  ]);
  const docs = { equipeDoc, supervisaoDoc, acessoDoc, manutencaoDoc, equipamentosDoc, falhas };
  if (!falhas.length) memoria.set(pid, { em: Date.now(), docs });
  return docs;
}
