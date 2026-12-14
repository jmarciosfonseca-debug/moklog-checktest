# Fiscalização do Bolsão, Equipe, Equipamentos, RS, Inquilinos, Documentos, Informações da Empresa

## Fiscalização do Bolsão (311A e 311B)
- Tela: `04-telas-e-api/src/Bolsao.jsx`; regras e relatório: `03-logica/src/relatorios/bolsaoRegras.js`, `bolsaoRelatorio.js`. Coleções: `bolsao/{pid}` (registros por noite: placa, motorista, transportadora, identificado, orientado, obs), `bolsao_inquilinos/{pid}` (locatários do bolsão e fotos).
- Regras: reincidência de placa; motoristas orientados; relatório por período.

## Equipe (cadastro)
- Tela: `04-telas-e-api/src/Equipe.jsx` e pasta `src/equipe/`; servidor: `api/equipe-save.js`, `api/equipe-foto.js`. Coleção: `equipes/{pid}` (colaboradores: nome, cargo, admissão, treinamentos, férias, CPF, foto; maturidade; FV em `equipes/{pid}/fv/atual`).
- Regras puras: `03-logica/src/equipe/*` (vínculos, campanhas, checagem, solicitações), `relatorios/mapaEquipeRelatorio.js`, `matrizEfetivo.js`.
- Cargos MokLog: VSPP Líder, Vigilante Líder, Vig CCO, Porteiro CCO, VSPP Apoio, Vigilante Apoio, Vigilante, CDA, Recepção.
- Dados pessoais (CPF, telefone, foto): restringir no OLAM; decisão explícita antes de migrar.

## Equipamentos (inventário da equipe)
- Tela: `04-telas-e-api/src/Equipamentos.jsx` e `src/equipamentos/`; servidor: `api/equipamentos-save.js`, `api/ai/lib/equipamentosSave.js` (leitura por IA). Coleção: `equipamentos/{pid}`.
- Categorias: armamento, munição, lanternas, outros equipamentos, com pendência por item; pendências em texto livre (`equipamentos/pendenciasLivres.js`): equipamento + problema + data, "+ Mais um", WhatsApp, entram no Mapa de Equipe até "✓ Concluir".
- Relatório: `03-logica/src/relatorios/equipamentosRelatorio.js`.

## RS (Relatório Situacional)
- Tela: `04-telas-e-api/src/Ocorrencias.jsx`; catálogo de tipos: `03-logica/src/rsCatalogo.js`; PDF: `rsPdf.js`. Coleções: `ocorrencias/{pid}`, `sinistros`.
- Numeração por `contadores` (no Supabase: `fn_proximo_numero`). Envio por WhatsApp e e-mail (EmailJS).
- Para o OLAM: pode ficar só a contagem de RS no Resumo do Fim de Semana, se o RS continuar sendo feito fora.

## Inquilinos e galpões / Documentos / Informações da Empresa
- `Inquilinos.jsx` (coleção `inquilinos`), `documentos/` (arquivos do projeto), `EmpresaInfo.jsx` (coleção `empresa_info`: empresa de vigilância, logo usado nos relatórios, contatos).
- Inquilinos e Documentos: pouco uso, não levar. Informações da Empresa: levar, porque o logo e o nome entram em todos os relatórios (`temaMoked.js`).
