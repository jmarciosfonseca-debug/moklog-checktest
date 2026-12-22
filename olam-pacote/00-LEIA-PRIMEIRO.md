# Pacote de integração — Moked CheckTest → OLAM (área MokLog)

> **Como usar:** cole este texto na IA que constrói o OLAM e anexe a pasta inteira `olam-pacote/` (ou o zip). Ele foi preparado para a stack do OLAM: **React, Supabase (Postgres), Vercel, Docker, GitHub**.
> Quem entrega: Marcio Fonseca, Moked Consulting Security (jose.fonseca@moked.com.br). Data: 14/12/2026.

---

## 1. O que você vai fazer

Levar para dentro do OLAM, na área **MokLog**, tudo o que o aplicativo **Moked CheckTest** faz hoje para os condomínios logísticos: os registros do dia a dia das equipes, as regras, os relatórios e os painéis do consultor. As pessoas vão parar de abrir o CheckTest e passar a registrar no OLAM, e nada do que existe pode se perder.

O pacote traz o código-fonte inteiro, uma ponte que faz esse código rodar em cima do Supabase, o schema do banco, os scripts para migrar os dados e a especificação de cada módulo. A ordem de trabalho está na seção 6.

**Regras para toda a tarefa**

1. Os arquivos do pacote são a fonte da verdade. Não invente módulo, campo, regra, projeto ou texto. Se faltar algo, pergunte.
2. Os números têm de bater: a nota de um teste, a duração de uma queda de energia, o total de RS do fim de semana, calculados no OLAM, devem dar o mesmo que o CheckTest dá. As funções que fazem essas contas estão em `03-logica/` e devem ser copiadas, não reescritas.
3. MokLog é logística. Não reaproveite postos, zonas, itens ou textos para as outras divisões (MokPat, MokImp, MokVip, MokRes); elas terão inventário próprio dentro do OLAM.
4. Mantenha os nomes em português e os rótulos de tela como estão. Os líderes já conhecem esses nomes.
5. Responda em português do Brasil, de forma direta.

## 2. O que está no pacote

| Pasta | O que é | Como usar |
| --- | --- | --- |
| `01-supabase/schema.sql` | Tabela espelho `ct_documentos` (jsonb), `mk_projetos`, numeração de documentos, views por módulo, RLS inicial | Rodar no SQL Editor do Supabase antes de tudo |
| `02-migracao/` | `exportar-firestore.mjs` (a Moked roda) e `importar-supabase.mjs` (você roda) | Migra 100% dos dados, com conferência de contagem |
| `03-logica/src/` | 164 arquivos de lógica pura (sem React, sem Firebase): regras, cálculos, textos de WhatsApp, geradores de relatório em HTML, catálogos | **Copiar como está** para o projeto do OLAM |
| `03-logica/src/bancoSupabase.js` | A ponte: implementa `doc, getDoc, setDoc, getDocs, query, where, onSnapshot…` do Firestore em cima do Supabase | Trocar o import nas telas (seção 4) |
| `04-telas-e-api/src/` | Todas as telas React (.jsx) e os módulos que ainda tocam Firebase; `api/` = funções serverless da Vercel; `firestore.rules`; `package.json` | Reaproveitar a estrutura e os formulários; adaptar ao design system do OLAM |
| `05-modulos/` | Um arquivo por módulo (12 arquivos, índice em `00-indice.md`): dados, regras, saídas, código de referência, prioridade | Ler antes de implementar cada módulo |
| `06-outras-areas/` | Projetos de **todas** as áreas (carga de `mk_projetos`, 46 projetos), cargos por divisão, inventário real do P939, endereços, e o prompt do módulo de inventário que estende o teste semanal para MokPat, MokImp, MokVip e MokRes | Rodar o SQL depois do schema; ler o prompt antes de estender para outra área |

## 3. O que é o Moked CheckTest (resumo)

- React 18 (Create React App), Firebase Firestore, hospedado na Vercel (`moked-checktest.vercel.app`), com funções serverless em `api/`.
- Dados: **uma coleção por assunto, um documento por projeto** (`equipes/P601`), com listas dentro do documento (`registros[]`, `eventos[]`, `testes[]`). Algumas subcoleções: `equipes/{pid}/mapas/{data_turno}`, `projects/{pid}/resumo_fds/{sexta}`, `projects/{pid}/rascunho/teste`.
- Acesso por PIN de projeto (líder) e PIN gerencial. Os PINs não migram: o OLAM usa os usuários dele (`mk_acessos` no schema).
- Projetos MokLog: P601 Golgi Cajamar, P602 Golgi Mauá, P604 Golgi Jundiaí, P605 Golgi Dutra, P606 Golgi Duque de Caxias, P607 Golgi Brasília, P311A Mega Curitiba, P311B Mega Itajaí, P505 Klog Guarulhos, P260A/B/C Jatinox. Carteiras (cliente com 2+ projetos): Golgi, Mega, Jatinox.
- Fluxo: o líder, a operadora da CCO ou o consultor registram pelo celular → banco → painéis e relatórios montados na hora → envio por WhatsApp (texto pronto) ou PDF no padrão Moked. Nada é enviado sozinho.

## 4. Como fazer o código rodar no Supabase (a ponte)

As telas chamam o Firestore assim: `getDoc(doc(db, "equipes", "P601"))`. O arquivo `03-logica/src/bancoSupabase.js` implementa essa mesma interface em cima da tabela `ct_documentos`. Passos:

1. Rode `01-supabase/schema.sql`.
2. No OLAM, crie `src/banco.js`:
   ```js
   import { createClient } from "@supabase/supabase-js";
   import { criarBanco } from "./bancoSupabase";
   export const db = criarBanco(createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY));
   ```
3. Em cada tela copiada de `04-telas-e-api/src/`, troque:
   - `from "firebase/firestore"` → `from "./bancoSupabase"`
   - `from "./fireGuard"` → `from "./bancoSupabase"`
   - remova `initializeApp/getFirestore` e use o `db` de `src/banco.js`.
4. O que não existe na ponte e precisa de decisão sua: `runTransaction` roda em sequência (sem lock); para a numeração de documentos use `select fn_proximo_numero('rs-P601')`. `onSnapshot` usa Supabase Realtime (a publicação já está no schema).
5. Depois que tudo roda, normalize módulo a módulo: as views `v_*` do schema mostram o caminho (mapas, energia, perimetral, ambulância, visitas, gravação, fim de semana).

Essa ponte existe para o OLAM entregar valor no primeiro dia sem reescrever 45 mil linhas. Ela preserva todos os dados e todas as regras.

## 5. Migração dos dados

1. A exportação completa já foi feita em 14/12/2026 e acompanha este pacote: `checktest-export-completo-2026-12-14.json.gz` (45 coleções, 7.476 documentos com todas as subcoleções, ≈ 346 MB descompactado). Formato: `{schema, exportadoEm, colecoes: {nome: {documentosRaiz, documentosComSub}}, dados: {nome: [{caminho, colecao, projeto, dados}]}}`, as colunas de `ct_documentos`. Subcoleções vêm dentro da coleção raiz (ex.: `equipes/P601/mapas/...` está em `dados.equipes`). Ficou de fora só `auth_tentativas` (log de login). Para repetir na data de virada, a Moked usa Registros → "Exportar tudo para o OLAM" no CheckTest.
2. Você roda `02-migracao/importar-supabase.mjs ./checktest-export-completo-2026-12-14.json.gz` com a `service_role key`. Ele é idempotente e termina com a conferência: documentos por coleção no arquivo e no banco têm de bater.
3. O teste semanal está dentro dessa exportação (coleção `projects` e as demais); a exportação específica do teste semanal entregue em novembro continua válida para a conta da nota, que tem de bater teste a teste.
4. Fotos e PDFs gerados não estão no banco; só os dados. Dados pessoais (CPF, telefone, foto da equipe; paciente da ambulância; placas do bolsão; RD do consultor) **vêm na exportação** porque o OLAM substitui o CheckTest; restrinja quem os vê (RLS por perfil).
5. A exportação é uma foto do dia. Combine com a Moked a data de virada: até ela o CheckTest é o oficial; depois a Moked exporta de novo (o importador aceita rodar quantas vezes precisar) e o OLAM passa a ser o oficial.
6. `02-migracao/exportar-firestore.mjs` é a alternativa por linha de comando, caso a Moked prefira rodar fora do app.

## 6. Ordem de implantação (pelo uso real)

**Etapa 1 — todos os projetos, uso diário**
1. Mapa de Equipe diário (no OLAM, o check-in diário). É o que destrava o resto.
2. Ocorrências de Energia.
3. Ronda Perimetral (teste do dia + consolidado).
4. Teste de Iluminação.
5. Acesso de Ambulância.
6. Visita Técnica (cronômetro + entrevista).
7. Resumo do Fim de Semana.
8. Tempo de Gravação da CCO.
9. Acesso à CCO (registro simples).

**Etapa 2 — contratual 311A e 311B**: Supervisão (2 visitas/semana, 1 diurna e 1 noturna), Ronda Virtual, Bodycam, Fiscalização do Bolsão.

**Etapa 3 — painel do consultor**: Painel do Projeto (nota 0–100), Visão 360, Relatório Geral do Projeto e da Carteira, PDF de equipamentos, Área do Cliente, Painel de Avisos. Tudo calculado pelos arquivos de `03-logica/`.

**Etapa 4 — outras áreas**: com a MokLog no ar, estender para MokPat e MokImp pelo módulo de inventário (`06-outras-areas/prompt-inventario-outras-areas.md`); os projetos já estão em `mk_projetos`. MokVip e MokRes recebem a estrutura, sem projetos nem itens inventados.

**Base, em paralelo**: Equipe e Equipamentos (cadastros), Informações da Empresa (logo dos relatórios), padrão Moked de documento, nome de arquivo "P601 Golgi Cajamar - Relatório …", WhatsApp pelo link `wa.me` (ver 11-envio).

**MK RD (Relatório Diário do consultor)**: substitui o RD que o OLAM tem hoje, no padrão exato do CheckTest, com a lista de projetos vinda de `mk_projetos` (todas as divisões) e cadastro de projeto novo pelo gestor. Ver `05-modulos/12-mk-rd.md`.

**Não levar**: Intervalo da CCO, Inquilinos e galpões, Ronda VSPP, Documentos, Diagnóstico Situacional. **RS**: decidido em 15/12 — vai o **módulo inteiro** (ver 09-bolsao-e-cadastros.md e a seção 9 abaixo).

## 7. Infra na stack do OLAM

- **Supabase**: schema do pacote; Realtime na `ct_documentos`; Storage para fotos (bucket por projeto) no lugar do base64 que o CheckTest usa; Edge Functions para e-mail e para o link externo de follow-up (`api/followup-link.js` mostra a regra: link válido 15 dias, sem login, só itens em aberto).
- **Vercel**: as funções em `04-telas-e-api/api/` são Node serverless; `api/gerar-pdf.js` (PDF no servidor), `api/entorno-coletar.js` (coleta de notícias, rotina agendada), `api/equipe-save.js` e `api/equipamentos-save.js` (gravações validadas no servidor). Podem virar Edge Functions do Supabase ou ficar na Vercel.
- **Docker**: nada do CheckTest exige container; se o OLAM roda em container, os scripts de migração rodam dentro dele com as variáveis `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.
- **GitHub**: trabalhe em branches por módulo, com PR; os testes do CheckTest (`*.test.js`, não incluídos no pacote mas disponíveis no repositório `jmarciosfonseca-debug/moklog-checktest`) cobrem as regras de `03-logica/` e podem ser copiados para garantir que os números não mudam.

## 8. O que eu quero de você agora

Responda nesta ordem, **sem escrever código ainda**:

1. **Entendimento**: em até dez linhas, o que você vai construir e em que ordem.
2. **Conferência do pacote**: quantos arquivos encontrou em `03-logica/` e `04-telas-e-api/`, e quais módulos de `05-modulos/` leu.
3. **Modelo de dados**: confirme que vai começar pela tabela espelho + views, ou proponha outro caminho e diga por quê.
4. **Dúvidas**: tudo que faltou (campo, regra, tela, permissão).
5. **Plano em etapas**, com entregáveis: (a) schema + migração conferida; (b) Mapa de Equipe funcionando com a ponte; (c) módulos 2 a 9 da etapa 1; (d) etapa 2; (e) painel do consultor; (f) desligamento do CheckTest.
6. **Riscos**: o que pode fazer os números do OLAM divergirem do CheckTest, e como você vai conferir.


## 9. O que mudou desde a versão de 14/12 (leia antes de cobrar ou ser cobrado)

Esta é a versão 2 do pacote (22/12/2026). O CheckTest continuou em uso e recebeu mudanças depois da versão 1; os arquivos de `03-logica/` e `04-telas-e-api/` abaixo já estão atualizados nesta versão. O que não está aqui continua valendo como em 14/12.

| Data | Mudança | O que fazer no OLAM | Arquivos |
|---|---|---|---|
| 14/12 (noite) | **WhatsApp Business revertido.** O `intent://…w4b` quebrava os emojis dos textos no Android. Todos os botões voltaram ao `https://wa.me/?text=…`; quem tem dois WhatsApps escolhe no seletor do Android. | Usar só `wa.me`. Não implementar intent do Business. | `03-logica/src/whatsLink.js`, 11-envio |
| 15/12 | **RS liberado para o líder, com número único** (`RS-00001`, sequencial em toda a Moked, contador central), busca por número/título/placa/envolvido, retenção de 12 meses com "Backup em PDF e arquivar" (gerencial) para um arquivo morto. Decisão da Moked: RS vai inteiro para o OLAM. | Módulo completo; numeração via `fn_proximo_numero('rs')` (um contador global, não por projeto). | `03-logica/src/rsNumero.js`, `04-telas-e-api/src/Ocorrencias.jsx`, `rsPdf.js`, 09 |
| 15/12 | **Visita Técnica: várias ao mesmo tempo.** Uma visita por empresa, cada uma com o próprio cronômetro; "Salvar rascunho" volta à lista; "Nova visita" abre outra sem parar a atual; botão da home mostra "2 técnicos no local · HNA · 1h05 · FM · 20 min". | `visitasAbertas()`/`rotuloVisita()` no lugar de uma visita única. | `visitaTecnica.js`, `VisitaTecnica.jsx`, `BotaoVisitaTecnica.jsx`, 06 |
| 15/12 | **Teste semanal puxa as visitas técnicas** dos 7 dias que terminam na data do teste (bloco "Visitas técnicas · dd/mm a dd/mm": resumo, tabela, pendências, em andamento; sem registro, diz isso). | Incluir o bloco no laudo semanal. | `03-logica/src/relatorios/laudoVisitas.js`, `laudoSemanal.js`, `generatePDF.js` |
| 15/12 | **Resumo do Fim de Semana: item "Visita da supervisão"** (registro, não ocorrência; azul na grade; linha própria no WhatsApp e no PDF). | Já descrito em 07. | `fimDeSemana/regras.js`, 07 |
| 15/12 | **Teste perimetral de um dia** no padrão Moked do consolidado (mapa com as zonas coloridas). A versão de 1 página sem histórico ainda **não foi publicada** no CheckTest: não é exigência. | Padrão do consolidado; aguardar a Moked para a versão de 1 página. | `relatorios/perimetralConsolidado.js`, 03 |

**Etapas continuam as da seção 6.** A lista de conferência (`Conferencia CheckTest para OLAM - v2`) marca o que é bloqueante para a virada (Etapa 1 + RS + RD) e o que é etapa seguinte.
