// exportar-firestore.mjs — exporta TODO o Firestore do Moked CheckTest para arquivos JSON.
//
// Quem roda: a Moked (precisa da chave de serviço do projeto Firebase "moklog-checktest").
//   1. Firebase Console → Configurações do projeto → Contas de serviço → Gerar nova chave privada
//      → salve como ./serviceAccount.json (NÃO versionar, NÃO enviar ao desenvolvedor do OLAM).
//   2. npm i firebase-admin
//   3. node exportar-firestore.mjs
// Saída: ./export/<colecao>.json (um arquivo por coleção raiz, com subcoleções dentro) + ./export/_indice.json
//
// Cada arquivo é uma lista de { caminho, colecao, projeto, dados } — exatamente as colunas de ct_documentos.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import admin from "firebase-admin";

const SA = JSON.parse(readFileSync("./serviceAccount.json", "utf8"));
admin.initializeApp({ credential: admin.credential.cert(SA) });
const db = admin.firestore();

// Coleções conhecidas do CheckTest (ver 01-supabase/schema.sql e o inventário). Qualquer outra raiz também é exportada.
const CONHECIDAS = ["projects", "equipes", "equipamentos", "perimetral", "rondas", "rondas_plantoes", "energia_ocorrencias",
  "iluminacao", "ambulancias", "cco_supervisao", "cco_manutencao", "cco_ronda", "cco_bodycam", "cftv_gravacao", "acesso_cco", "cco_intervalo", "acesso",
  "bolsao", "bolsao_inquilinos", "inquilinos", "ocorrencias", "sinistros", "ronda_vspp", "followups", "diagnosticos",
  "catalogos_diagnostico", "keyaccess_falhas", "empresa_info", "ctmk", "config", "contadores", "usuarios"];

// Converte Timestamp/GeoPoint/DocumentReference em JSON simples.
function plano(v) {
  if (v === null || v === undefined) return v;
  if (v instanceof admin.firestore.Timestamp) return v.toDate().toISOString();
  if (v instanceof admin.firestore.GeoPoint) return { lat: v.latitude, lng: v.longitude };
  if (v instanceof admin.firestore.DocumentReference) return { __ref: v.path };
  if (Array.isArray(v)) return v.map(plano);
  if (typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plano(x)]));
  return v;
}

async function exportarDoc(ref, saida) {
  const snap = await ref.get();
  const segs = ref.path.split("/");
  if (snap.exists) saida.push({ caminho: ref.path, colecao: segs.slice(0, -1).join("/"), projeto: segs[1] || null, dados: plano(snap.data()) });
  const subs = await ref.listCollections();
  for (const sub of subs) {
    const docs = await sub.listDocuments();
    for (const d of docs) await exportarDoc(d, saida);
  }
}

mkdirSync("./export", { recursive: true });
const raizes = (await db.listCollections()).map((c) => c.id);
const indice = {};
for (const nome of raizes) {
  const saida = [];
  const docs = await db.collection(nome).listDocuments();
  for (const d of docs) await exportarDoc(d, saida);
  writeFileSync(`./export/${nome}.json`, JSON.stringify(saida, null, 1));
  indice[nome] = { documentos: saida.length, conhecida: CONHECIDAS.includes(nome) };
  console.log(`${nome}: ${saida.length} documento(s)`);
}
writeFileSync("./export/_indice.json", JSON.stringify({ exportadoEm: new Date().toISOString(), colecoes: indice }, null, 2));
console.log("Pronto. Envie a pasta ./export ao OLAM (sem o serviceAccount.json).");
