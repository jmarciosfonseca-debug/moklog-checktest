# Migração dos dados

1. **Exportar (Moked):** no CheckTest, Registros → "Exportar tudo para o OLAM". Baixa um JSON por coleção + `_indice.json`. Coloque todos na pasta `export/` ao lado deste arquivo. Alternativa por terminal: `exportar-firestore.mjs` (precisa da chave de serviço do Firebase).
2. **Importar (OLAM):** `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node importar-supabase.mjs ./export`. Idempotente; termina com a conferência por coleção.
3. **Conferir:** as contagens do importador têm de bater com `_indice.json` (`documentosComSub`).
