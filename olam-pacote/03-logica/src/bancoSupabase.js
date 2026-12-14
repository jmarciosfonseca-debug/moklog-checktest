// bancoSupabase.js — PONTE Firestore → Supabase para o OLAM.
//
// As telas do Moked CheckTest chamam o Firestore assim:
//   import { doc, getDoc, setDoc, collection, getDocs, query, where, orderBy, limit, onSnapshot } from "firebase/firestore";
//   const snap = await getDoc(doc(db, "equipes", "P601"));  if (snap.exists()) snap.data()
//
// Este arquivo implementa EXATAMENTE essa interface em cima de UMA tabela do Supabase
// (ct_documentos: caminho, colecao, projeto, dados jsonb). Troque, em cada tela copiada,
//   from "firebase/firestore"  →  from "./bancoSupabase"
//   from "./fireGuard"         →  from "./bancoSupabase"
// e as telas passam a ler e gravar no Supabase sem mais alteração.
//
// É uma ponte, não o modelo final: ela preserva 100% dos dados e das regras enquanto o OLAM
// normaliza módulo a módulo (ver 01-supabase/schema.sql, seção "views").
//
// Uso: const db = criarBanco(createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
//      export { db }; e as funções abaixo recebem db como primeiro argumento, igual ao Firestore.

const TABELA = "ct_documentos";

export function criarBanco(supabase) { return { supabase, _tabela: TABELA }; }

// ── Referências ───────────────────────────────────────────────────────────────
// doc(db, "equipes", "P601") → caminho "equipes/P601"
// doc(db, "equipes", "P601", "mapas", "2026-12-14_D") → "equipes/P601/mapas/2026-12-14_D"
export function doc(dbOuCol, ...segs) {
  const base = dbOuCol._caminho ? dbOuCol : null;
  const db = base ? base.db : dbOuCol;
  const partes = (base ? [base._caminho] : []).concat(segs.map(String));
  const caminho = partes.join("/");
  const ps = caminho.split("/");
  return { db, _tipo: "doc", _caminho: caminho, id: ps[ps.length - 1], colecao: ps.slice(0, -1).join("/"), projeto: ps[1] || null };
}
export function collection(dbOuDoc, ...segs) {
  const base = dbOuDoc._caminho ? dbOuDoc : null;
  const db = base ? base.db : dbOuDoc;
  const caminho = (base ? [base._caminho] : []).concat(segs.map(String)).join("/");
  return { db, _tipo: "col", _caminho: caminho, _filtros: [], _ordem: null, _limite: null };
}

// ── Snapshots no formato do Firestore ────────────────────────────────────────
const snapDe = (ref, linha) => ({
  id: ref ? ref.id : linha.caminho.split("/").pop(),
  ref: ref || doc({ supabase: null }, ...linha.caminho.split("/")),
  exists: () => !!linha,
  data: () => (linha ? linha.dados : undefined),
  get: (k) => (linha ? linha.dados?.[k] : undefined),
});

// ── Leitura ───────────────────────────────────────────────────────────────────
export async function getDoc(ref) {
  const { data, error } = await ref.db.supabase.from(TABELA).select("caminho,dados").eq("caminho", ref._caminho).maybeSingle();
  if (error) throw error;
  return snapDe(ref, data);
}
export const getDocFromServer = getDoc;   // no Supabase toda leitura já é do servidor
export const getDocFromCache = getDoc;

export function query(col, ...clausulas) {
  const q = { ...col, _filtros: [...col._filtros], _ordem: col._ordem, _limite: col._limite };
  for (const c of clausulas) {
    if (!c) continue;
    if (c._w) q._filtros.push(c._w);
    if (c._o) q._ordem = c._o;
    if (c._l) q._limite = c._l;
  }
  return q;
}
export const where = (campo, op, valor) => ({ _w: { campo, op, valor } });
export const orderBy = (campo, dir = "asc") => ({ _o: { campo, dir } });
export const limit = (n) => ({ _l: n });

const OPS = { "==": "eq", "!=": "neq", ">": "gt", ">=": "gte", "<": "lt", "<=": "lte", "in": "in", "array-contains": "cs" };

function montar(col) {
  let q = col.db.supabase.from(TABELA).select("caminho,dados").eq("colecao", col._caminho);
  for (const f of col._filtros) {
    const op = OPS[f.op];
    if (!op) throw new Error(`bancoSupabase: operador não suportado: ${f.op}`);
    const campo = f.campo === "__name__" ? "caminho" : `dados->>${f.campo}`;
    if (f.op === "array-contains") q = q.contains(`dados->${f.campo}`, [f.valor]);
    else if (f.op === "in") q = q.in(campo, f.valor.map(String));
    else q = q[op](campo, typeof f.valor === "number" ? f.valor : String(f.valor));
  }
  if (col._ordem) q = q.order(`dados->>${col._ordem.campo}`, { ascending: col._ordem.dir !== "desc" });
  if (col._limite) q = q.limit(col._limite);
  return q;
}
export async function getDocs(col) {
  const { data, error } = await montar(col);
  if (error) throw error;
  const docs = (data || []).map((l) => snapDe(null, l));
  return { docs, size: docs.length, empty: docs.length === 0, forEach: (fn) => docs.forEach(fn) };
}

// ── Escrita ───────────────────────────────────────────────────────────────────
function linhaDe(ref, dados) {
  return { caminho: ref._caminho, colecao: ref.colecao, projeto: ref.projeto, dados, atualizado_em: new Date().toISOString() };
}
export async function setDoc(ref, dados, opcoes = {}) {
  let final = dados;
  if (opcoes.merge) {
    const atual = await getDoc(ref);
    final = { ...(atual.exists() ? atual.data() : {}), ...dados };
  }
  const { error } = await ref.db.supabase.from(TABELA).upsert(linhaDe(ref, final), { onConflict: "caminho" });
  if (error) throw error;
}
export async function updateDoc(ref, dados) {
  const atual = await getDoc(ref);
  if (!atual.exists()) throw new Error(`bancoSupabase: documento não existe: ${ref._caminho}`);
  return setDoc(ref, { ...atual.data(), ...dados });
}
export async function deleteDoc(ref) {
  const { error } = await ref.db.supabase.from(TABELA).delete().eq("caminho", ref._caminho);
  if (error) throw error;
}
export async function addDoc(col, dados) {
  const id = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ref = doc(col.db, ...col._caminho.split("/"), id);
  await setDoc(ref, dados);
  return ref;
}

// runTransaction: o CheckTest usa para "ler, ajustar, gravar" (contadores de documento, mescla de equipe).
// Aqui roda em sequência; para concorrência real, mover a regra para uma função SQL (ver schema.sql, fn_proximo_numero).
export async function runTransaction(db, fn) {
  const tx = {
    get: (ref) => getDoc(ref),
    set: (ref, dados, o) => setDoc(ref, dados, o),
    update: (ref, dados) => updateDoc(ref, dados),
    delete: (ref) => deleteDoc(ref),
  };
  return fn(tx);
}
export function writeBatch(db) {
  const ops = [];
  return {
    set: (ref, dados, o) => ops.push(() => setDoc(ref, dados, o)),
    update: (ref, dados) => ops.push(() => updateDoc(ref, dados)),
    delete: (ref) => ops.push(() => deleteDoc(ref)),
    commit: async () => { for (const op of ops) await op(); },
  };
}

// onSnapshot: o Firestore empurra mudanças; aqui usamos Supabase Realtime na tabela.
// Exige: alter publication supabase_realtime add table ct_documentos; (está no schema.sql)
export function onSnapshot(refOuCol, cb, erro) {
  const ehDoc = refOuCol._tipo === "doc";
  const ler = () => (ehDoc ? getDoc(refOuCol) : getDocs(refOuCol)).then(cb).catch(erro || (() => {}));
  ler();
  const filtro = ehDoc ? `caminho=eq.${refOuCol._caminho}` : `colecao=eq.${refOuCol._caminho}`;
  const canal = refOuCol.db.supabase.channel(`ct-${refOuCol._caminho}-${Math.random().toString(36).slice(2, 6)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: TABELA, filter: filtro }, ler)
    .subscribe();
  return () => refOuCol.db.supabase.removeChannel(canal);
}

export const serverTimestamp = () => new Date().toISOString();
export const arrayUnion = (...v) => ({ __arrayUnion: v });   // se alguma tela usar, tratar em setDoc (hoje o CheckTest não usa)
export const increment = (n) => ({ __increment: n });
export const Timestamp = { now: () => ({ toDate: () => new Date(), toMillis: () => Date.now() }) };
