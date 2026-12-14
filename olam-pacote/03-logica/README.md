# 03-logica — lógica pura (copiar como está)

Arquivos sem React e sem Firebase. Cada um pode ser importado no OLAM sem alteração. Linha 1 de cada arquivo diz o que ele faz.

| Arquivo | Linhas | Primeira linha |
| --- | --- | --- |
| src/BolsaoSeedP311B.js | 1 | export const SEED_P311B_JUN2026 = {"A0P0620": {"placa": "A0P0620", "primeiraVista": "2026-06-01T12:00:00.000Z" |
| src/acessoHorarios.js | 39 | Acesso de veículos: cada marco (estacionou → chamado → entrada → saída) guarda DATA + hora. |
| src/ambulanciaPdf.js | 79 | ambulanciaPdf.js — Registro individual de Acesso de Ambulância no padrão visual Moked. |
| src/analiseRiscoElegiveis.js | 3 | Lista leve de projetos elegíveis à Análise de Risco (Jatinox P260A/B/C fora). Fica fora do AnaliseRisco.jsx |
| src/auditoriaConnectors.js | 246 | ────────────────────────────────────� |
| src/auditoriaModelo.js | 117 | ────────────────────────────────────� |
| src/avisoVersao.js | 15 | Faixa "Nova versão disponível" (DOM puro, independente das telas do app). Nunca troca sozinha: só quando o  |
| src/avisos/config.js | 46 | Painel de Avisos da Home — limites e catálogo. Tudo calibrável aqui; o motor (regras.js) não tem número  |
| src/avisos/contrato.js | 105 | Contrato único do Painel de Avisos 2.0. Puro: sem Firestore, sem relógio, sem tela. |
| src/avisos/noticias.js | 44 | Notícias de FORA para a central de avisos: lê o Entorno (coleta diária no servidor) e entrega no formato do |
| src/avisos/regras.js | 277 | Painel de Avisos — motor puro. Cada aviso é CALCULADO do estado atual das fontes: se o problema deixa de ex |
| src/avisos/testeSemanal.js | 61 | Painel de Avisos — resumo do Teste Semanal por projeto (puro, sem Firestore nem relógio). |
| src/avisos/visto.js | 18 | "Novo desde a última visita": guarda no aparelho quais avisos já estavam na tela na última vez que o usuár |
| src/bancoSupabase.js | 162 | bancoSupabase.js — PONTE Firestore → Supabase para o OLAM. |
| src/campanhasEquipe.js | 70 | export const CAMPANHAS = { |
| src/checagemEquipeRegras.js | 62 | Regras da checagem de equipe do fim de semana — FONTE ÚNICA (Equipe, contador da home e Painel do Líder). |
| src/cliente/metricas.js | 148 | Painel do Cliente — métricas puras (sem banco, sem relógio global). Lê os mesmos dados do app e devolve |
| src/cliente/universoItens.js | 38 | Universo da Área do Cliente (Marcio, 25/11/2026): o que o cliente tem disponível vira um ponto do universo 3 |
| src/compat.js | 26 | Compatibilidade com celulares mais antigos (iPhone anterior ao iOS 15.4, Android com navegador desatualizado). |
| src/conexao.js | 35 | Estado de conexão ÚNICO do app. Quem precisa saber se está online, offline, sincronizando ou com envio pend |
| src/diagnostico/analiseRiscoModelo2.js | 77 | Análise de Risco — MODELO 2 (com Diagnóstico Situacional). Módulo puro (sem Firestore, sem DOM). |
| src/diagnostico/catalogoSchema.js | 123 | ────────────────────────────────────� |
| src/diagnostico/diagnosticoDraft.js | 61 | import { STATUS_ITEM_LISTA } from "./catalogoSchema"; |
| src/diagnostico/diagnosticoRisco.js | 101 | Cruzamento Diagnóstico Situacional × Análise de Risco. Módulo puro (sem Firestore, sem DOM). |
| src/diagnostico/diagnosticoSync.js | 71 | export function mergeRespostasPorAtualizacao(remotas={}, locais={}) { |
| src/diagnostico/padraoMokedItens.js | 46 | Padrão Moked de referência por item do Diagnóstico Situacional (catálogo centro_logistico v1.0.0). |
| src/digital/diagnostico.js | 41 | Diagnóstico da entrada por digital / Face ID (22/11/2026): em vez de o botão simplesmente não aparecer, mos |
| src/digital/digital.js | 130 | Entrada por digital / Face ID (WebAuthn) no aparelho. Só gerencial, gestor e cliente; o PIN continua sempre d |
| src/divisoes.js | 32 | Divisões da plataforma Moked (Marcio, 11/11/2026): MokLog (condomínios logísticos), MokPat (patrimonial — |
| src/documentos/catalogo.js | 20 | Documentos de consulta rápida por projeto (manual de bolso, MNP, POPs…). Cada item aponta para um arquivo e |
| src/enderecoApp.js | 6 | Endereço público oficial do app (Marcio, 16/11/2026): passou de moklog-checktest para moked-checktest. |
| src/entorno/core.js | 227 | Núcleo puro do Entorno: monta as buscas, lê RSS, pré-filtra pelo tema, mescla com o que já está gravado e |
| src/entorno/lerEntorno.js | 19 | Leitura do Entorno pelo servidor (GET /api/entorno), com a sessão atual (gerencial, cliente ou líder). |
| src/entorno/locais.js | 104 | Entorno (Marcio, 27/10 e 02/11/2026): notícias de segurança e de mercado logístico no entorno de cada parqu |
| src/entrada/esferaMotor.js | 80 | Esfera das áreas (Marcio, 22/11/2026): gira com o dedo em qualquer direção, zoom por pinça/rolagem; a áre |
| src/entrada/iconesSIS.js | 75 | ────────────────────────────────────� |
| src/entrada/sisBandeira.js | 5 | Bandeiras da História da Moked: Israel (flag-icons, licença MIT) e Brasil (desenho próprio, simplificado),  |
| src/entrada/sisCss.js | 158 | Abertura SIS⁺ (Marcio, 21/11/2026): estilos isolados dentro do Shadow DOM da abertura (não vazam para o app |
| src/entrada/sisHtml.js | 90 | Abertura SIS⁺ (Marcio, 21/11/2026): estrutura da órbita, da ignição, da História da Moked e do Universo  |
| src/entrada/universo3d.js | 346 | Universo SIS⁺ em 3D (Marcio, 24/11/2026): um espaço 360° de verdade. Gira-se para qualquer lado, aproxima- |
| src/equipData.js | 75 | ────────────────────────────────────� |
| src/equipamentos/pendenciasLivres.js | 57 | import { waUrl } from "../whatsLink"; |
| src/equipamentosBaixaVisita.js | 46 | Visita da supervisão → aba Equipamentos, numa ação só. |
| src/equipamentosOcorrencias.js | 43 | ────────────────────────────────────� |
| src/equipamentosStore.js | 18 | import {authFetchEquipe,isDemo} from './session'; |
| src/equipe/carregarOcupacoes.js | 14 | Monta as ocupações do quadro (postos x ativos x vagas) dos 12 projetos para a Matriz de Dimensionamento de E |
| src/equipe/enderecoColab.js | 122 | Endereço residencial do colaborador (Marcio, 06/11/2026): cadastro completo, geocodificação automática ao  |
| src/equipe/feriasSequencia.js | 39 | Projeção de Férias — a sequência fica clara: quem está de férias agora, quem é o próximo a sair, que |
| src/equipe/maturidade.js | 295 | import { RECICLAGEM_ANOS, RECICLAGEM_ALERTA_DIAS } from '../pendencias'; |
| src/equipe/quadroPrevisto.js | 99 | Matriz de Dimensionamento de Efetivo — gabarito oficial Moked (13/10/2026): postos, regime, escala e quantit |
| src/equipe/vinculos.js | 31 | Vínculo de colaborador a equipes de líder (Equipe → Montagem). Puro. |
| src/equipeAprovacao.js | 153 | ────────────────────────────────────� |
| src/equipeConflito.js | 25 | Conflito de gravação (409) na Equipe: o app precisa SAIR da base antiga, senão cada nova tentativa |
| src/equipeEventos.js | 66 | Eventos da Equipe que aparecem no mapa/lista: afastamento por falta, promoção e desligamento recente. Funç� |
| src/equipeSolicitacoes.js | 98 | import {aplicarAprovacao, podeEnviarAoGrupo, situacaoSolicitacao, solicitacoesPorAprovacao} from './equipeApro |
| src/filaGravacao.js | 17 | Fila de gravação por tela: UMA gravação por vez, na ordem em que a pessoa agiu. |
| src/fimDeSemana/regras.js | 136 | Resumo do Fim de Semana (Marcio, 12/12/2026). Substitui o texto do WhatsApp "RESUMO DE FINAL DE SEMANA". |
| src/fimDeSemana/relatorio.js | 32 | Relatório padrão Moked do fim de semana (para quando precisar mandar como documento) e a faixa do teste sema |
| src/firebaseInicio.js | 3 | Precisa ser importado ANTES do App (ver index.js): define o tipo de cache do Firestore na abertura. Ver cacheL |
| src/followupLink/config.js | 57 | Link de follow-up externo — projetos do teste semanal. Manter a lista igual à de api/ai/lib/followupLink.js |
| src/followupLink/garantirLink.js | 48 | Garante que o laudo semanal saia com um link/QR de follow-up FUNCIONAL do próprio projeto: |
| src/followupLink/gerarTodos.js | 29 | Gera, de uma vez, os links de follow-up que faltam (manutenção e administração) nos projetos liberados. |
| src/fvConfig.js | 26 | ────────────────────────────────────� |
| src/fvLogo.js | 3 | O logo "Moked 30 anos" foi descontinuado em 12/11/2026. Este arquivo só mantém o nome antigo da exportação |
| src/fvPlano.js | 176 | ────────────────────────────────────� |
| src/gerenciaisConfig.js | 53 | ────────────────────────────────────� |
| src/gravacaoDias.js | 27 | CFTV — Tempo de Gravação: contador de dias (Marcio com a operadora da CCO, 09/12/2026). |
| src/gravacaoSemanal.js | 72 | Tempo de gravação no TESTE SEMANAL (Marcio, 06/11/2026). |
| src/historicoLimite.js | 17 | Quantos testes semanais o app guarda por projeto (Marcio, 06/12/2026: "faz o melhor"). |
| src/ia/iaClient.js | 64 | ────────────────────────────────────� |
| src/iluminacaoTeste.js | 30 | Teste quinzenal de iluminação — regra do ciclo (sempre aos domingos às 21h). Puro: usado pela tela de Ilu |
| src/iluminacaoValida.js | 11 | Validação do quadrante de iluminação (pura): nunca corta número em silêncio. |
| src/inventarioDivisoes.js | 74 | Inventário de equipamentos dos projetos das divisões novas → checklist do Teste Semanal. |
| src/keyaccessDuracao.js | 28 | Duração da falha de KeyAccess (12/11/2026). Antes só havia hora de início e de retorno, então falha que d |
| src/kmMoto.js | 21 | Km da Moto no cadastro de Equipamentos: só dígitos, inteiro e nunca menor que o último km informado no mapa |
| src/listaCascata.js | 18 | Listas datadas da tela (regra do Marcio, 20/10): sempre do mais recente para o mais antigo e em CASCATA — |
| src/logoOficial.js | 16 | Logo oficial Moked Security Consulting com os selos ISO 9001:2015 e ISO 37001:2016 (arte enviada pelo Marcio e |
| src/mapaDiario/ativo.js | 4 | Interruptor do Mapa de Equipe diário. |
| src/mapaDiario/conferencia.js | 58 | Conferência do líder nos mapas 12x36 (Marcio, 07/12/2026 — P311A noturno saiu com o líder da outra turma) |
| src/mapaDiario/config.js | 65 | Mapa de Equipe diário — configuração de postos por projeto (puro, sem Firestore). |
| src/mapaDiario/consolidado.js | 196 | Mapa de Equipe diário — consolidado (puro, sem Firestore nem relógio): filtra os mapas concluídos |
| src/mapaDiario/emAberto.js | 64 | ────────────────────────────────────� |
| src/mapaDiario/encerrados.js | 25 | Posto encerrado (Marcio, 02/12/2026): quando o cliente reduz um posto, o gerencial marca "posto encerrado" e e |
| src/mapaDiario/escopo.js | 19 | Dimensionamento operacional por projeto (documento do Marcio, 11/10/2026; P260A corrigido por ele: VSPP 1 e VS |
| src/mapaDiario/feriasProximas.js | 47 | Férias próximas no Mapa de Equipe (Marcio, 03/12/2026): a partir de 15 dias antes de a pessoa sair de féria |
| src/mapaDiario/ficha.js | 122 | Mapa de Equipe diário → ficha do colaborador (puro). |
| src/mapaDiario/horarios.js | 29 | Mapa de Equipe diário — horários dos turnos por projeto (e por posto, quando diferem). |
| src/mapaDiario/materialBase.js | 54 | Base de material por projeto, levantada pelo Codex nos mapas do WhatsApp (09–11/10/2026) |
| src/mapaDiario/modelo.js | 631 | import { plantoesAfastamento, MAX_PLANTOES_AFASTAMENTO } from "../equipeEventos"; |
| src/mapaDiario/painel.js | 66 | Mapa de Equipe diário — painel do gerencial (puro): contador "n de N" e quem não enviou. |
| src/mapaDiario/plantao.js | 46 | Quem está REALMENTE de plantão, segundo o Mapa de Equipe do turno (rascunho ou enviado). |
| src/mapaDiario/postos.js | 135 | Mapa de Equipe diário — postos de cada projeto e "puxar a equipe do líder" (puro). |
| src/mapaDiario/regras.js | 116 | Mapa de Equipe diário — regras puras (sem Firestore, sem React, sem relógio global). |
| src/mapaDiario/texto.js | 125 | Mapa de Equipe diário — texto do WhatsApp (puro). |
| src/motoManutencao.js | 29 | Registro de manutenção da motocicleta (regra do usuário, 19/10): |
| src/nomeArquivo.js | 25 | Nome do arquivo PDF (Marcio, 14/12/2026): sempre "P601 Golgi Cajamar - Relatório Semanal de Operacionalidade" |
| src/nomes.js | 20 | Nomes digitados à mão: padroniza e sugere (primeiro o cadastro da equipe, depois os já usados). |
| src/painelProjeto/dados.js | 88 | Painel do projeto — dos documentos do app para os números da régua. PURO: recebe os documentos já lidos e |
| src/painelProjeto/regua.js | 173 | Painel do projeto — régua da nota (Marcio, 12/11/2026). Motor PURO: sem banco, sem relógio, sem React. |
| src/pendencias.js | 132 | ────────────────────────────────────� |
| src/pendenciasLider.js | 204 | ────────────────────────────────────� |
| src/perimetralFontes.js | 62 | Fontes perimetrais da Análise de Risco — funções PURAS (sem Firestore). |
| src/rd/rdCalc.js | 218 | MK RD — regras puras do dia em trechos encadeados. Sem React, sem rede: tudo testável. |
| src/rd/rdCiclo.js | 94 | import { marcoComLocal, linkMapa } from "./rdGeo"; |
| src/rd/rdEquipe.js | 41 | RD × Mapa de Equipe (Marcio, 14/12/2026): ao virar a chavinha "Contato com a equipe" na visita, o RD puxa o m |
| src/rd/rdFoto.js | 39 | Comprovante de gasto: foto comprimida na hora (não precisa de qualidade alta — é um recibo). |
| src/rd/rdGeo.js | 75 | import { coordsDe } from "../entorno/locais"; |
| src/rd/rdServer.js | 152 | Server only (api/rd.js). Guarda o dia do consultor e a memória de rotas com controle de revisão. |
| src/rd/rdStore.js | 28 | import {isDemo,getSession} from "../session"; |
| src/regionalConfig.js | 542 | ────────────────────────────────────� |
| src/relatorioGeral/analisar.js | 444 | Relatório Geral do Projeto (Marcio, 04/12/2026) — motor PURO: recebe os documentos já lidos e devolve os n |
| src/relatorioGeral/pdf.js | 91 | Relatório Geral — PDF irmão da apresentação (padrão Moked de relatório). Mesmos números, mesma ordem  |
| src/relatorioGeral/pdfCarteira.js | 110 | PDF da carteira — 100% EQUIPAMENTOS (Marcio, 10/12/2026). Para o cliente que não quer a apresentação: que |
| src/relatorioGeral/sisMais.js | 54 | Relatório Geral — SIS⁺ da apresentação (formato do kit Moked: camadas + memória de cálculo da tecla X |
| src/relatorios/ambulanciaRelatorio.js | 94 | Consolidado de Acessos de Ambulância — padrão Moked (aprovado em 04/10/2026). |
| src/relatorios/bolsaoRegras.js | 63 | Regras exclusivas dos relatórios: não modificam registros nem contadores operacionais. |
| src/relatorios/bolsaoRelatorio.js | 60 | import { documentoMoked, escHTML as e, baixarHtml } from './padraoMoked'; |
| src/relatorios/ccoRelatorio.js | 296 | ────────────────────────────────────� |
| src/relatorios/comparativoGrupo.js | 97 | Relatório Comparativo Interparques (painel gerencial) — padrão Moked. |
| src/relatorios/consolidadoMapasRelatorio.js | 119 | Consolidado do Mapa de Equipe diário — padrão Moked (A4). |
| src/relatorios/energiaRelatorio.js | 114 | Relatório de Ocorrências de Energia — padrão Moked (aprovado em 04/10/2026). |
| src/relatorios/equipamentosRelatorio.js | 150 | ────────────────────────────────────� |
| src/relatorios/gravacaoRelatorio.js | 71 | ────────────────────────────────────� |
| src/relatorios/iluminacaoRelatorio.js | 240 | Relatório de Iluminação — padrão Moked (aprovado em 04/10/2026). |
| src/relatorios/laudoEvolucao.js | 117 | Laudo semanal — (1) comparação com o teste anterior e (2) funil do follow-up. Só cálculo, sem HTML. |
| src/relatorios/laudoSemanal.js | 296 | Laudo Técnico Semanal (Relatório Semanal de Operacionalidade) — padrão Moked. |
| src/relatorios/mapaEquipeRelatorio.js | 214 | Mapa de Equipe — padrão Moked (compacto: resumo + fichas em 3 colunas). |
| src/relatorios/mapaQuadrantes.js | 43 | Posição dos quadrantes sobre o mapa de cada projeto (public/mapas/<PID>.jpg), em % da largura e da altura |
| src/relatorios/matrizEfetivo.js | 69 | Matriz de Dimensionamento de Efetivo e Mapeamento de Postos — padrão Moked (cabeçalho oficial, tabela por  |
| src/relatorios/metricas.js | 100 | ────────────────────────────────────� |
| src/relatorios/movimento.js | 85 | Movimento semana a semana (Marcio, 06/12/2026): de um teste para o seguinte, o que ENTROU em falha (▼) e o q |
| src/relatorios/perimetralConsolidado.js | 307 | Consolidado de Testes Perimetrais — padrão Moked (A4 paisagem). |
| src/relatorios/perimetralPlantao.js | 41 | Adaptador: plantões da Ronda Diária (projetos Golgi) → modelo do consolidado perimetral Moked. |
| src/relatorios/reincidencia.js | 50 | Índice de reincidência (Marcio, 06/12/2026): o equipamento que SAI, VOLTA e SAI de novo. |
| src/relatorios/rondaVirtualRelatorio.js | 197 | ────────────────────────────────────� |
| src/relatorios/rondaVsppConsolidado.js | 72 | ────────────────────────────────────� |
| src/relatorios/sis/cssSis.js | 65 | CSS do relatório HTML SIS⁺ (Visão 360). Aprovado na prévia de 20/11/2026. |
| src/relatorios/sis/dadosApp.js | 87 | SIS⁺ — liga o que o app JÁ MEDE aos requisitos. Só vira "medido" o requisito com leitura real; o resto f |
| src/relatorios/sis/motor.js | 106 | SIS⁺ Moked — motor puro (sem banco/relógio/React). Implementa o PROMPT_SIS_MOKED: camadas P/A/I/M/H, |
| src/relatorios/tendenciaForm.js | 73 | Tela do líder (teste semanal) — ▲/▼ contra o teste anterior, na hora em que ele marca. Marcio, 06/12/20 |
| src/relatorios/visao360Relatorio.js | 92 | Visão 360 em PDF — padrão único Moked (A4). Módulo puro (sem DOM): recebe as linhas já calculadas pela  |
| src/resumoMes/calcular.js | 84 | Resumo do mês por projeto (Marcio, 06/12/2026): tudo que foi apontado no mês, num quadro só, com o detalhe  |
| src/retomar.js | 46 | Abertura e retomada (Marcio, 19/11/2026): |
| src/riscoConfig.js | 570 | ────────────────────────────────────� |
| src/riscoImpactoConfig.js | 312 | Tradução consultiva dos vetores já classificados pelo motor. |
| src/riscoMotorV2.js | 318 | ────────────────────────────────────� |
| src/rondaVirtualGrade.js | 121 | ────────────────────────────────────� |
| src/rsCatalogo.js | 749 | ────────────────────────────────────� |
| src/rsPdf.js | 182 | ── Moked CheckTest — rsPdf.js (padrão Moked) |
| src/single/catalogoAtivos.js | 47 | Provisional seed. Never persisted automatically; manager approval is required. |
| src/single/catalogoV2.js | 125 | Catálogo Single v3 — itens SEPARADOS, um a um (decisão do Marcio, 13/10 e 14/10/2026): nada de agrupar can |
| src/single/singleAdaptador.js | 24 | const {calcularInspecao}=require("./singleCalc"); |
| src/single/singleCalc.js | 62 | Shared pure calculation: UI, API, PDF and adapter must use this module. |
| src/single/singleDraft.js | 5 | export const hoje=()=>new Date().toLocaleDateString("sv-SE"); |
| src/single/singleFontes.js | 14 | Leve de propósito: a tela do Single usa isto sem carregar o motor da Análise de Risco (que só entra ao clic |
| src/single/singleRisco.js | 50 | Análise de Risco do Single: cruza a vistoria do Single + o Diagnóstico (se concluído) com o mesmo motor dos |
| src/single/singleServer.js | 179 | Server only. No client imports. Admin transactions enforce revision checks. |
| src/single/singleStore.js | 27 | import {isDemo} from "../session"; |
| src/temaMoked.js | 32 | Base visual compartilhada: superfícies neutras; cor comunica estado ou ação. |
| src/testeDoisPlantoes/regras.js | 119 | Teste semanal a 4 mãos, em 2 plantões (Marcio, 07/12/2026). Só regra, sem tela e sem banco. |
| src/uniformeCatalogo.js | 12 | export const UNIFORME_CATALOGO = [ |
| src/v360Perimetral.js | 28 | Visão 360 — zonas perimetrais com problema, por origem do dado. |
| src/vigenciaCategorias.js | 19 | Categoria retirada do teste semanal a partir de uma data (Marcio, 22/11/2026). |
| src/visitaTecnica.js | 77 | Visita técnica com tempo (Marcio, 10/12/2026): como na queda de energia — um toque quando o técnico chega, |
| src/whatsLink.js | 12 | WhatsApp Business (Marcio, 14/12/2026): o aparelho corporativo tem dois WhatsApps |
