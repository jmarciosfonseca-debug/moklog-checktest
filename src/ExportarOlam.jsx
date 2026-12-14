// Exportar tudo para o OLAM (Marcio, 14/12/2026): botão gerencial em Registros.
// Lê todas as coleções pelo servidor (api/exportar-olam, paginado), mostra o andamento e baixa:
//  - um JSON por coleção, no formato de ct_documentos (caminho, colecao, projeto, dados);
//  - _indice.json com a contagem por coleção (a conferência do importador do OLAM usa esses números).
// Os arquivos vão na pasta export/ do pacote (02-migracao/importar-supabase.mjs ./export).
import { useState, useRef } from "react";
import { authFetch } from "./session";

export const nomeArquivoExport = (colecao) => `${colecao}.json`;

function baixar(nome, conteudo) {
  const blob = new Blob([conteudo], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportarTudo({ fetchFn = authFetch, aoProgredir = () => {}, baixarFn = baixar } = {}) {
  const r0 = await fetchFn("/api/exportar-olam");
  const j0 = await r0.json();
  if (!r0.ok || !j0.ok) throw new Error(j0.erro || "Falha ao listar as coleções");
  const indice = { schema: "checktest.export.v1", exportadoEm: j0.exportadoEm, colecoes: {} };
  for (let i = 0; i < j0.colecoes.length; i++) {
    const col = j0.colecoes[i];
    const docs = [];
    let cursor = null, total = 0;
    do {
      const u = `/api/exportar-olam?colecao=${encodeURIComponent(col)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const r = await fetchFn(u);
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.erro || `Falha em ${col}`);
      docs.push(...j.documentos); total = j.total; cursor = j.proximoCursor;
      aoProgredir({ colecao: col, lidos: docs.length, i: i + 1, de: j0.colecoes.length });
    } while (cursor);
    indice.colecoes[col] = { documentosRaiz: total, documentosComSub: docs.length };
    baixarFn(nomeArquivoExport(col), JSON.stringify(docs));
    await new Promise((ok) => setTimeout(ok, 350)); // o navegador pede permissão para vários downloads; dá tempo
  }
  baixarFn("_indice.json", JSON.stringify(indice, null, 2));
  return indice;
}

export default function ExportarOlam({ dark }) {
  const [estado, setEstado] = useState("parado"); // parado | rodando | ok | erro
  const [prog, setProg] = useState(null);
  const [msg, setMsg] = useState("");
  const rodando = useRef(false);
  const txt = dark ? "#e2e8f0" : "#0f172a", txt2 = dark ? "#94a3b8" : "#64748b";
  const iniciar = async () => {
    if (rodando.current) return;
    rodando.current = true; setEstado("rodando"); setMsg("");
    try {
      const idx = await exportarTudo({ aoProgredir: setProg });
      const n = Object.values(idx.colecoes).reduce((a, c) => a + c.documentosComSub, 0);
      setEstado("ok"); setMsg(`${Object.keys(idx.colecoes).length} coleções · ${n} documentos. Arquivos baixados na pasta Downloads: junte todos em uma pasta "export" e entregue com o pacote.`);
    } catch (e) { setEstado("erro"); setMsg(e.message || String(e)); }
    rodando.current = false;
  };
  return (
    <div style={{ border: `2px solid ${dark ? "#0e7490" : "#06b6d4"}`, borderRadius: 16, padding: "14px 18px", background: dark ? "linear-gradient(135deg,#061a22,#060c18)" : "#fff", marginTop: 12 }}>
      <div style={{ fontSize: 15, fontWeight: 800, color: txt }}>Exportar tudo para o OLAM</div>
      <div style={{ fontSize: 11, color: txt2, marginTop: 2 }}>Todo o banco, todos os projetos, desde o início. Um arquivo por coleção, no formato que o importador do OLAM lê. O navegador vai pedir permissão para baixar vários arquivos: permita.</div>
      {estado === "rodando" && prog && <div style={{ fontSize: 12, color: txt, marginTop: 8 }}>Lendo {prog.colecao} ({prog.i} de {prog.de}) · {prog.lidos} documento(s)…</div>}
      {msg && <div role={estado === "erro" ? "alert" : undefined} style={{ fontSize: 12, color: estado === "erro" ? "#ef4444" : "#22c55e", marginTop: 8 }}>{msg}</div>}
      <button onClick={iniciar} disabled={estado === "rodando"} style={{ marginTop: 10, width: "100%", border: "none", borderRadius: 10, padding: 12, fontWeight: 800, cursor: estado === "rodando" ? "default" : "pointer", background: estado === "rodando" ? "#475569" : "#06b6d4", color: "#fff" }}>
        {estado === "rodando" ? "Exportando…" : estado === "ok" ? "Exportar de novo" : "Exportar agora"}
      </button>
    </div>
  );
}
