// Exportação completa para o OLAM (Marcio, 14/12/2026). Só gerencial.
// GET /api/exportar-olam                      → lista das coleções raiz (índice)
// GET /api/exportar-olam?colecao=X&cursor=ID  → até LOTE documentos de X (com subcoleções), no formato de ct_documentos
// Cada resposta fica pequena (paginada) para caber no limite da Vercel; o navegador junta tudo e baixa um JSON por coleção.
const { getDb } = require('./ai/lib/firebaseAdmin');
const auth = require('./ai/lib/accessAuth');

const LOTE = 150;
const Timestamp = require('firebase-admin').firestore.Timestamp;

function plano(v) {
  if (v === null || v === undefined) return v;
  if (v instanceof Timestamp || (v && typeof v.toDate === 'function' && typeof v.seconds === 'number')) return v.toDate().toISOString();
  if (v && typeof v === 'object' && typeof v.latitude === 'number' && typeof v.longitude === 'number') return { lat: v.latitude, lng: v.longitude };
  if (v && typeof v === 'object' && typeof v.path === 'string' && v.firestore) return { __ref: v.path };
  if (Buffer.isBuffer(v)) return { __bytes: v.toString('base64') };
  if (Array.isArray(v)) return v.map(plano);
  if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plano(x)]));
  return v;
}

async function lerDoc(ref, saida) {
  const snap = await ref.get();
  const segs = ref.path.split('/');
  if (snap.exists) saida.push({ caminho: ref.path, colecao: segs.slice(0, -1).join('/'), projeto: segs[1] || null, dados: plano(snap.data()) });
  const subs = await ref.listCollections();
  for (const sub of subs) {
    const docs = await sub.listDocuments();
    for (const d of docs) await lerDoc(d, saida);
  }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, erro: 'Método não permitido' });
  if (!auth.requireAdmin(req, res)) return;
  try {
    const db = getDb();
    const colecao = typeof req.query.colecao === 'string' ? req.query.colecao.trim() : '';
    if (!colecao) {
      const raizes = (await db.listCollections()).map((c) => c.id).sort();
      return res.status(200).json({ ok: true, exportadoEm: new Date().toISOString(), colecoes: raizes });
    }
    // Aceita caminho de subcoleção (equipes/P601/mapas) para paginar coleções grandes por dentro.
    if (!/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_-]+)*$/.test(colecao)) return res.status(400).json({ ok: false, erro: 'Coleção inválida' });
    const cursor = typeof req.query.cursor === 'string' && req.query.cursor ? req.query.cursor : null;
    const lote = Math.max(1, Math.min(LOTE, parseInt(req.query.lote, 10) || LOTE));
    const semSub = req.query.semSub === '1';       // só os documentos desta coleção, sem descer nas subcoleções
    const todos = (await db.collection(colecao).listDocuments()).sort((a, b) => a.id.localeCompare(b.id));
    const inicio = cursor ? todos.findIndex((d) => d.id === cursor) + 1 : 0;
    const pagina = todos.slice(inicio, inicio + lote);
    const saida = [];
    const subcolecoes = new Set();
    for (const d of pagina) {
      if (semSub) {
        const snap = await d.get(); const segs = d.path.split('/');
        if (snap.exists) saida.push({ caminho: d.path, colecao: segs.slice(0, -1).join('/'), projeto: segs[1] || null, dados: plano(snap.data()) });
        for (const sub of await d.listCollections()) subcolecoes.add(sub.path);
      } else await lerDoc(d, saida);
    }
    const ultimo = pagina.length ? pagina[pagina.length - 1].id : null;
    return res.status(200).json({ ok: true, colecao, total: todos.length, documentos: saida, subcolecoes: [...subcolecoes], proximoCursor: inicio + lote < todos.length ? ultimo : null });
  } catch (e) {
    console.error('exportar-olam', e);
    return res.status(500).json({ ok: false, erro: 'Falha ao exportar: ' + (e.message || e.code || 'erro') });
  }
};
