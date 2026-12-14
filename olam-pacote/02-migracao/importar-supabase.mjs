// importar-supabase.mjs — carrega os JSON exportados do Firestore na tabela ct_documentos do Supabase.
//
// Quem roda: o OLAM.
//   0. A pasta ./export vem do botão "Exportar tudo para o OLAM" do CheckTest (ou do exportar-firestore.mjs).
//   1. Rode 01-supabase/schema.sql no projeto Supabase.
//   2. npm i @supabase/supabase-js
//   3. SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node importar-supabase.mjs ./export
//      ou: node importar-supabase.mjs ./checktest-export-completo-2026-12-14.json.gz (arquivo único gerado pela Moked; .gz ou .json)
//      (service_role ignora o RLS; nunca exponha essa chave no front-end)
//   4. Rode de novo quando quiser: é idempotente (upsert por caminho).
// Ao final imprime a conferência: documentos por coleção no arquivo e no banco. Os números têm de bater.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const pasta = process.argv[2] || "./export";
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const LOTE = 200;

// Aceita a pasta ./export (um JSON por coleção) OU um arquivo único checktest-export-completo.json
// ({ schema, exportadoEm, colecoes: {nome: {documentosRaiz, documentosComSub}}, dados: {nome: [docs]} }).
import { statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const fontes = [];
if (statSync(pasta).isFile()) {
  const bruto = readFileSync(pasta);
  const unico = JSON.parse(pasta.endsWith(".gz") ? gunzipSync(bruto).toString("utf8") : bruto.toString("utf8"));
  for (const [nome, docs] of Object.entries(unico.dados || {})) fontes.push([`${nome}.json`, docs]);
} else {
  for (const f of readdirSync(pasta).filter((f) => f.endsWith(".json") && !f.startsWith("_"))) fontes.push([f, JSON.parse(readFileSync(join(pasta, f), "utf8"))]);
}
const esperado = {};
for (const [f, linhas] of fontes) {
  for (const l of linhas) esperado[l.colecao] = (esperado[l.colecao] || 0) + 1;
  for (let i = 0; i < linhas.length; i += LOTE) {
    const lote = linhas.slice(i, i + LOTE).map((l) => ({ caminho: l.caminho, colecao: l.colecao, projeto: l.projeto, dados: l.dados ?? {} }));
    const { error } = await supabase.from("ct_documentos").upsert(lote, { onConflict: "caminho" });
    if (error) { console.error(`Falha em ${f} (lote ${i / LOTE + 1}):`, error.message); process.exit(1); }
  }
  console.log(`${f}: ${linhas.length} documento(s) importado(s)`);
}

// Conferência
let ok = true;
for (const [colecao, n] of Object.entries(esperado)) {
  const { count, error } = await supabase.from("ct_documentos").select("caminho", { count: "exact", head: true }).eq("colecao", colecao);
  const bate = !error && count >= n;
  if (!bate) ok = false;
  console.log(`${bate ? "✓" : "✗"} ${colecao}: arquivo ${n} · banco ${error ? error.message : count}`);
}
console.log(ok ? "Conferência OK." : "Conferência com diferença: veja as linhas com ✗.");
process.exit(ok ? 0 : 2);
