# 04-telas-e-api — telas React, módulos com Firebase, funções serverless

Troque os imports do Firestore por `bancoSupabase.js` (ver 00-LEIA-PRIMEIRO.md, seção 4). `App.jsx` é a casca: lista de projetos (const PROJECTS, linha ~440), home de cada projeto com os botões dos módulos, PINs e navegação.

| Arquivo | Linhas | Primeira linha |
| --- | --- | --- |
| api/_logo.js | 4 | Logo oficial Moked Security Consulting com selos ISO (12/11/2026), JPEG de alta resolução em fundo branco, e |
| api/ai/__tests__/dates.test.js | 67 | const assert = require("assert"); |
| api/ai/__tests__/integration.test.js | 167 | Testes de integração com Firestore MOCKADO (sem rede). |
| api/ai/__tests__/modules.test.js | 130 | Testes do query_module com Firestore MOCKADO (sem rede). |
| api/ai/__tests__/responses.test.js | 187 | Testes do adaptador da Responses API e do encadeamento de histórico |
| api/ai/__tests__/unit.test.js | 151 | Testes unitários (sem OpenAI/Firestore) — rodam com: node __tests__/unit.test.js |
| api/ai/chat.js | 151 | ────────────────────────────────────� |
| api/ai/lib/accessAuth.js | 66 | const crypto=require('crypto'),net=require('net'); |
| api/ai/lib/auth.js | 109 | ────────────────────────────────────� |
| api/ai/lib/cpf.js | 43 | CPF do colaborador (Marcio, 12/11/2026). O cadastro da equipe é lido direto pelo app, então o CPF NUNCA fica |
| api/ai/lib/digitalCore.js | 122 | Núcleo da entrada por digital / Face ID (WebAuthn). Só Node (crypto), sem biblioteca externa, funções pura |
| api/ai/lib/equipamentosSave.js | 80 | const CATS=['smartphones','radiosHT','armamento','municao','placas','lanternas','ztrax','bodycam','outros']; |
| api/ai/lib/equipeFoto.js | 28 | Fotos dos colaboradores: gravação IMUTÁVEL e com id derivado do conteúdo. |
| api/ai/lib/equipeMerge.js | 182 | const {protegerCpfs}=require('./cpf'); |
| api/ai/lib/equipeMover.js | 44 | Transferência de colaborador entre projetos (Marcio, 12/11/2026). Só o consultor (gerencial) move. |
| api/ai/lib/escopoDivisao.js | 4 | Gestor de divisão (MokPat, 11/11/2026) age como admin SÓ nos projetos da divisão dele; fora dela, fica sem  |
| api/ai/lib/firebaseAdmin.js | 37 | ────────────────────────────────────� |
| api/ai/lib/followupLink.js | 262 | Link de follow-up para empresas externas (manutenção) e administração do cliente. |
| api/ai/lib/fvAprovacao.js | 29 | const round=n=>Math.round(n*100)/100; |
| api/ai/lib/openai.js | 141 | ────────────────────────────────────� |
| api/ai/lib/rateLimit.js | 46 | ────────────────────────────────────� |
| api/ai/lib/shape.js | 97 | ────────────────────────────────────� |
| api/ai/lib/systemPrompt.js | 122 | ────────────────────────────────────� |
| api/ai/lib/time.js | 98 | ────────────────────────────────────� |
| api/ai/session.js | 41 | ────────────────────────────────────� |
| api/ai/tools/ctmk.js | 110 | ────────────────────────────────────� |
| api/ai/tools/energy.js | 104 | ────────────────────────────────────� |
| api/ai/tools/index.js | 127 | ────────────────────────────────────� |
| api/ai/tools/keyAccess.js | 108 | ────────────────────────────────────� |
| api/ai/tools/modules.js | 259 | ────────────────────────────────────� |
| api/ai/tools/overview.js | 120 | ────────────────────────────────────� |
| api/ai/tools/perimeterRounds.js | 91 | ────────────────────────────────────� |
| api/ai/tools/staffing.js | 125 | ────────────────────────────────────� |
| api/ai/tools/virtualRounds.js | 168 | ────────────────────────────────────� |
| api/ai/tools/weeklyReports.js | 116 | ────────────────────────────────────� |
| api/auth.js | 11 | const {getDb}=require('./ai/lib/firebaseAdmin'); |
| api/digital.js | 154 | Entrada por digital / Face ID (WebAuthn) — só gerencial, gestor de divisão e cliente. Líder, equipe, CCO  |
| api/entorno-coletar.js | 138 | ────────────────────────────────────� |
| api/entorno.js | 46 | ────────────────────────────────────� |
| api/equipamentos-save.js | 17 | const auth=require('./ai/lib/accessAuth'); |
| api/equipe-foto.js | 19 | const auth=require('./ai/lib/accessAuth'); |
| api/equipe-save.js | 45 | const auth=require('./ai/lib/accessAuth'); |
| api/followup-link.js | 45 | const auth = require("./ai/lib/accessAuth"); |
| api/fv-apply.js | 67 | Backend only: apply the prepared Excel snapshot after managerial confirmation. |
| api/fv-plano.js | 120 | Internal planning only: no writes to fv/ and no changes in the Moked portal. |
| api/fv-read.js | 28 | Manager-only reading of the active FV snapshot. Never writes financial data. |
| api/fv-sync.js | 39 | ────────────────────────────────────� |
| api/gerar-pdf.js | 224 | ────────────────────────────────────� |
| api/local.js | 51 | ────────────────────────────────────� |
| api/rd.js | 34 | const admin=require("firebase-admin"); |
| api/single.js | 23 | const admin=require("firebase-admin"); |
| src/Acesso.jsx | 629 | import CampoData from "./CampoData"; |
| src/AcessoCCO.jsx | 1107 | import CampoData from "./CampoData"; |
| src/Ambulancia.jsx | 687 | import CampoData from "./CampoData"; |
| src/AnaliseRisco.jsx | 2385 | ────────────────────────────────────� |
| src/App.jsx | 5220 | import PainelProjeto from "./painelProjeto/PainelProjeto"; |
| src/AuditoriaOperacional.jsx | 237 | ────────────────────────────────────� |
| src/BodycamSection.jsx | 423 | ────────────────────────────────────� |
| src/Bolsao.jsx | 615 | import { Ico } from "./Icones"; |
| src/BolsaoInquilinos.jsx | 469 | import { Ico, IcoTxt } from "./Icones"; |
| src/BotaoVisitaTecnica.jsx | 46 | Botão "Visita Técnica" na home do projeto (Marcio, 11/12/2026): como Energia e Ambulância, por fora da CCO. |
| src/CampanhaEquipeControle.jsx | 89 | import { useState } from 'react'; |
| src/CampanhaExtras.jsx | 94 | import { useState } from 'react'; |
| src/CampoData.jsx | 13 | Seletor de data de REGISTRO: calendário nativo, sem futuro e com confirmação para retroativo (>7 dias). |
| src/ContadorEquipeLazy.jsx | 14 | Contador do card da Equipe na Home. A regra de quando aparece (janela do fim de semana, projeto sem checagem)  |
| src/EmpresaInfo.jsx | 827 | import CampoData from "./CampoData"; |
| src/EnergiaOcorrencias.jsx | 1203 | import { LOGO_MOKED_OFICIAL } from "./logoOficial"; |
| src/Equipamentos.jsx | 1087 | import CampoData from "./CampoData"; |
| src/Equipe.jsx | 3606 | import { Ico } from "./Icones"; |
| src/EquipeWhats.jsx | 98 | import { Ico } from "./Icones"; |
| src/FVPainel.jsx | 494 | ────────────────────────────────────� |
| src/GestaoFV.jsx | 206 | ────────────────────────────────────� |
| src/GravacaoBloco.jsx | 74 | import { useEffect, useState } from "react"; |
| src/IconeEquip.jsx | 9 | import React from "react"; |
| src/Icones.jsx | 138 | Icones.jsx — conjunto único de ícones da interface (traço 2px, estilo linear). |
| src/Iluminacao.jsx | 586 | import { Ico } from "./Icones"; |
| src/Inquilinos.jsx | 414 | import { Ico, IcoTxt } from "./Icones"; |
| src/KeyAccessFalha.jsx | 979 | import CampoData from "./CampoData"; |
| src/ListaCascata.jsx | 15 | import { useState } from "react"; |
| src/MapaCriticidade.jsx | 28 | import React from "react"; |
| src/MokedSimbolo.jsx | 36 | Símbolo oficial Moked (SVG enviado pelo Marcio em 12/11/2026). Substitui o "alvo" redondo antigo em todo o ap |
| src/Ocorrencias.jsx | 1477 | import { Ico, IcoTxt } from "./Icones"; |
| src/PainelLider.jsx | 417 | ────────────────────────────────────� |
| src/Perimetral.jsx | 950 | import CampoData from "./CampoData"; |
| src/RondaDiaria.jsx | 1265 | import { Ico, IcoTxt } from "./Icones"; |
| src/RondaVSPP.jsx | 488 | import { Ico } from "./Icones"; |
| src/RondaVirtual.jsx | 942 | ════════════════════════════════════� |
| src/Sinistros.jsx | 243 | ────────────────────────────────────� |
| src/TempoGravacao.jsx | 368 | import { diasDeGravacao, checagemDaCamera, dataCurta, faixaDias } from "./gravacaoDias"; |
| src/VisitaTecnica.jsx | 146 | Visita Técnica — tela própria, aberta pelo botão da home (Marcio, 11/12/2026). Onde começa, termina: |
| src/avisoSalvar.js | 26 | avisoSalvar.js — aviso visível quando a gravação no servidor falha. |
| src/avisos/CentralAvisos.jsx | 141 | Central de Avisos (Painel 2.0): o que aparece quando o Painel da Home é aberto. Só LÊ o contrato (contrato. |
| src/avisos/PainelAvisos.jsx | 195 | Painel de Avisos da Home (substitui "Saúde Geral da Operação"). Ao abrir o app mostra o que exige atenção |
| src/avisos/SeloFalta.jsx | 21 | Selo "falta no posto": discreto, vermelho, com um ponto que pulsa devagar. Aparece só enquanto a falta é do  |
| src/avisos/faltasDoDia.js | 70 | Falta no posto, de cara no painel: por projeto, quantas faltas e postos vagos há nos plantões da janela de a |
| src/avisos/fontes.js | 123 | Painel de Avisos — leitura em tempo real das fontes (somente leitura; nada é gravado). |
| src/cacheLeitura.js | 129 | Leitura sem internet (Firestore com cache no aparelho). CAUTELA acima de tudo — em 11/10 o cache persistente |
| src/cliente/AreaSIS.jsx | 274 | Área do Cliente — SIS+ (Marcio, 10/11/2026): réplica do modelo aprovado (Area_do_Cliente_SIS_previa.html). |
| src/cliente/CartaoIdentidade.jsx | 43 | Cartão de identidade do colaborador (Área do Cliente): foto em tela cheia + dados do posto. |
| src/cliente/Cluster.jsx | 90 | Cluster Moked — componentes visuais puros (sem dados, sem banco). |
| src/cliente/Localizacao.jsx | 55 | Localização do projeto (Marcio, 06/11/2026): satélite embutido + "Como chegar" (o Google Maps parte de onde |
| src/cliente/PainelCliente.jsx | 431 | Área do Cliente — cluster automotivo Moked, só leitura. Proprietário (PIN de grupo) vê o macro e entra e |
| src/cliente/RelatorioCameras.jsx | 40 | "Quais câmeras?" — o cliente toca na gravação do CFTV e abre o próprio relatório câmera por câmera (M |
| src/cliente/UniversoCliente.jsx | 48 | Universo da Área do Cliente: tela cheia com o 3D (carregado sob demanda). Quem acessa faz parte dele: um pont |
| src/cliente/sis.js | 247 | SIS+ — Sistema Integrado de Segurança (Marcio, 09–10/11/2026). Motor puro: sem banco, sem relógio global |
| src/datas.js | 26 | Datas de registro: nunca no futuro; retroativo acima de 7 dias pede confirmação e fica marcado. |
| src/diagnostico/DiagnosticoSituacional.jsx | 308 | import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"; |
| src/diagnostico/diagnosticoExport.js | 226 | Diagnóstico Situacional → entregáveis. Módulo puro (sem DOM, sem dependência nova): |
| src/digital/BotaoDigital.jsx | 35 | Botão "Entrar com digital" das portas (MokLog e Área do Cliente). Só aparece se a digital estiver liberada  |
| src/digital/DiagnosticoDigital.jsx | 42 | Painel "Diagnóstico da digital": abre com ?digital=1 ou ?digital=diag no endereço, ou pelo chip "Digital" qu |
| src/digital/OfertaDigital.jsx | 95 | Depois do login por PIN de gerencial ou cliente: oferece ativar a digital neste aparelho e permite gerenciar o |
| src/documentos/Documentos.jsx | 54 | Documentos do projeto: lista curta e abre o documento dentro do app (sem PIN, para a equipe ter na palma da m� |
| src/entorno/Entorno.jsx | 114 | Entorno — painel do gestor (Marcio, 02/11/2026). Notícias de segurança e de mercado logístico no entorno  |
| src/entorno/EntornoLista.jsx | 74 | Entorno — lista de notícias com filtros (tema, tipo, período). Usada na tela do gestor e na Área do Clien |
| src/entrada/AberturaMoked.jsx | 67 | Abertura em 3D (Marcio, 19/11/2026): a frase "o software por trás do hardware" surge em vermelho e recua para |
| src/entrada/AberturaSIS.jsx | 35 | Abertura SIS⁺ (Marcio, 20–21/11/2026), versão aprovada na prévia: |
| src/entrada/AreasEsfera.jsx | 87 | "Escolha a sua área" em esfera (Marcio, 22/11/2026): gira-se a esfera com o dedo; a área que centraliza troc |
| src/entrada/Entrada.jsx | 131 | Porta de entrada da plataforma Moked (decisão do Marcio, 20/10): logo centralizado → "Entrar" → vídeo cu |
| src/entrada/PinMoklog.jsx | 50 | Porta do MokLog (Marcio, 26/10/2026): o PIN vem ANTES da Home. PIN gerencial → Home completa (todos os grupo |
| src/entrada/sisMotor.js | 582 | /* eslint-disable */ |
| src/equipamentos/PendenciasLivres.jsx | 73 | Cartão "Pendências de equipamento · texto livre" da tela Equipamentos. |
| src/equipe/ConfiguracaoMaturidade.jsx | 46 | import React, { useState } from 'react'; |
| src/equipe/EquipesMontadas.jsx | 90 | Visão "equipe montada" (líder → membros, por turno). Compartilhada entre o módulo Equipe (líder/gerencia |
| src/equipe/LedVaga.jsx | 10 | import React from 'react'; |
| src/equipe/MaturidadeResumo.jsx | 75 | import React from 'react'; |
| src/equipe/QuadroEfetivo.jsx | 44 | import React from 'react'; |
| src/exportacaoTesteSemanal.js | 90 | Exportação do Teste Semanal para outra plataforma (OLAM) — Marcio, 30/11/2026. |
| src/fimDeSemana/BotaoFimDeSemana.jsx | 24 | Botão "Resumo do Fim de Semana" na home do projeto: mostra o plantão da vez ou o último fim de semana. |
| src/fimDeSemana/ResumoFimDeSemana.jsx | 147 | Tela do Resumo do Fim de Semana — botão na home do projeto (Marcio, 12/12/2026). |
| src/fimDeSemana/dados.js | 30 | Resumo do fim de semana no servidor: projects/{pid}/resumo_fds/{sexta} — um documento por fim de semana. |
| src/fireGuard.js | 52 | ────────────────────────────────────� |
| src/followupLink/GestaoLinks.jsx | 157 | Painel da Moked para o follow-up externo (todos os projetos do teste semanal): gera/revoga links, mostra com q |
| src/followupLink/PaginaExterna.jsx | 244 | Página pública do link de follow-up (?fu=TOKEN). Sem login: o token é a credencial. |
| src/followupLink/api.js | 27 | import { authFetch } from "../session"; |
| src/followupLink/useResumoFollowup.js | 40 | Carrega os follow-ups dos projetos liberados e resume o que pede atenção da Moked (retornos novos etc.). |
| src/followups.js | 134 | followups.js — Gestão de tratativas (follow-up) das pendências de equipamentos. |
| src/fotoCampanha.js | 24 | Reduz a foto de catálogo (JPEG ≤ ~100 KB) antes de enviar. Devolve data URL ou "" se não for imagem legív |
| src/fotosEquipe.js | 106 | ────────────────────────────────────� |
| src/generatePDF.js | 411 | ── Moked CheckTest — generatePDF.js |
| src/ia/AssistenteIA.jsx | 252 | ────────────────────────────────────� |
| src/ia/IconeIA.jsx | 19 | import React from "react"; |
| src/index.js | 27 | import "./compat"; |
| src/janelaChecagem.js | 16 | import { useState, useEffect } from "react"; |
| src/lazyTela.js | 37 | Carrega uma tela pesada só quando ela é aberta. Se o download falhar (rede fraca, ou o app aberto é de uma  |
| src/lerServidor.js | 9 | lerServidor.js — leitura de coleções "servidor primeiro". |
| src/mapaDiario/ConferenciaLideres.jsx | 44 | Conferência dos líderes nos mapas 12x36 dos últimos 7 dias (gerencial, em Registros › Mapa de Equipe diá |
| src/mapaDiario/ConsolidadoMapas.jsx | 156 | Consolidado do Mapa de Equipe diário (gerencial): busca os mapas concluídos de um período e gera o PDF padr |
| src/mapaDiario/MapaDiarioTela.jsx | 868 | Tela "Mapa de Equipe diário" do projeto: o líder preenche as exceções e conclui; sai o texto do WhatsApp. |
| src/mapaDiario/MapaVisual.jsx | 149 | Mapa de Equipe diário — visão de leitura (gerencial): o mapa já preenchido, direto e visual. |
| src/mapaDiario/PainelMapasEquipe.jsx | 109 | Barra "Mapa de Equipe diário" em Registros (só gerencial). |
| src/mapaDiario/PlantaoDoMapa.jsx | 55 | "De plantão pelo Mapa de Equipe": atalho de um toque para escolher quem está REALMENTE no posto (cobertura,  |
| src/mapaDiario/PostosDoProjeto.jsx | 93 | Postos do projeto no painel gerencial do Mapa de Equipe (Marcio, 02/12/2026): encerrar um posto que o cliente  |
| src/mapaDiario/VerMapasProjeto.jsx | 111 | "Ver" do painel gerencial: plantão atual + os três anteriores de um projeto, em cascata (toca no plantão e  |
| src/mapaDiario/cartaoPessoa.js | 35 | ────────────────────────────────────� |
| src/mapaDiario/dados.js | 375 | Mapa de Equipe diário — leitura e gravação no Firestore. |
| src/mapaDiario/fotos.js | 86 | Mapa de Equipe diário — foto do colaborador cadastrado (somente leitura), para o "Ver" na tela e para o PDF |
| src/painelProjeto/CartaoPainel.jsx | 39 | Cartão de entrada do Painel do projeto, na tela do projeto. Carrega em segundo plano: a tela do projeto abre  |
| src/painelProjeto/PainelProjeto.jsx | 119 | Painel do projeto — tela cheia (Fase 2, 12/11/2026). Nota 0–100 explicada item por item, no visual OLAM (e |
| src/painelProjeto/carregar.js | 38 | Painel do projeto — leitura dos documentos de UM projeto (só quando a tela ou o cartão pede) e cálculo da |
| src/pdfSolicitacoes.js | 414 | ────────────────────────────────────� |
| src/rd/RdApp.jsx | 710 | MK RD — padrão aprovado pelo Marcio (15/10): |
| src/rd/rdConsolidado.js | 192 | MK RD — consolidado do período de fechamento (ex.: 20/08 a 18/09). Regras do Marcio: |
| src/rd/rdPdf.js | 94 | import { LOGO_MOKED_30 } from "../fvLogo"; |
| src/registrarSW.js | 63 | Liga/desliga o modo offline (service worker v2). Tudo aqui é CAUTELA: |
| src/relatorioGeral/BotaoRelatorioGeral.jsx | 86 | Relatório Geral do Projeto (Marcio, 04/12/2026) — o "botão do consultor": escolhe o projeto e, em um cliqu |
| src/relatorioGeral/apresentacao.js | 660 | Relatório Geral — apresentação no PADRÃO DO KIT MOKED (molde P-MG01, v5.0). Função PURA: recebe a aná |
| src/relatorioGeral/carteira.js | 107 | Relatório Geral da CARTEIRA (Marcio, 10/12/2026): um arquivo HTML só para o cliente que tem vários projetos |
| src/relatorioGeral/coletar.js | 140 | Relatório Geral — leitura dos documentos de UM projeto no clique (só leitura) e montagem dos dois arquivos |
| src/relatorioGeral/interacoes.js | 250 | Relatório Geral — camada interativa da apresentação (Marcio, 04/12/2026). Tudo aqui vai DENTRO do arquivo |
| src/relatorioGeral/linkApp.js | 34 | Relatório Geral — link que a tecla R da apresentação abre: https://…/?abrir=<destino>&p=<projeto>. |
| src/relatorios/executivoRelatorio.js | 266 | ────────────────────────────────────� |
| src/relatorios/padraoMoked.js | 103 | ────────────────────────────────────� |
| src/relatorios/sis/htmlSis.js | 182 | HTML Visão 360 com SIS⁺ (grupo → ranking → parque → camada → requisito). Substitui o "HTML Executiv |
| src/resumoMes/ResumoMes.jsx | 70 | Resumo do mês do projeto — quadro de contagens (toque abre o detalhe em cascata) com troca de mês. |
| src/resumoMes/carregar.js | 24 | Resumo do mês — leitura dos documentos de UM projeto, só quando o quadro é aberto. Guarda alguns minutos  |
| src/session.js | 70 | Token emitido pelo servidor. O PIN nunca é guardado; o token fica na memória e, por decisão do Marcio (26/1 |
| src/single/AnaliseRiscoSingle.jsx | 58 | import React, { useEffect, useState } from "react"; |
| src/single/CenarioAtivos.jsx | 112 | import React, { useState } from "react"; |
| src/single/SingleApp.jsx | 128 | import React,{useEffect,useMemo,useState} from "react"; |
| src/single/pdfSingle.js | 38 | import {calcularInspecao,variacao,fmtVariacao,dataBR} from "./singleCalc"; |
| src/temaClaro.js | 84 | import { createElement } from "react"; |
| src/testeDoisPlantoes/PainelConclusao.jsx | 38 | Quadro do teste a 4 mãos no fim do formulário: "Salvar e arquivar" (passa o teste ao próximo plantão, com  |
| src/testeDoisPlantoes/dados.js | 28 | Arquivo do teste semanal em andamento, no servidor: é por ele que o líder noturno continua, em outro aparelh |
| src/testeDoisPlantoes/useLiberacao.js | 24 | Lê o Mapa de Equipe noturno do domingo do teste e mantém o relógio andando, para o botão "Concluir e envia |
| src/ui/MostradorSIS.jsx | 142 | Mostrador SIS em 3D sutil (Marcio, 19/11/2026). Só para as telas de vitrine: abertura e cards do início do M |
