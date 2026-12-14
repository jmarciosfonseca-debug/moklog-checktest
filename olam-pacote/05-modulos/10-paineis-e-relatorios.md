# Painéis de gestão e relatórios consolidados

Nenhum deles recebe lançamento; todos leem as coleções dos módulos. No OLAM, o painel do consultor deve nascer destes cálculos.

## Padrão Moked de documento (todos os PDFs)
- `03-logica/src/relatorios/padraoMoked.js`: `documentoMoked({project, titulo, subtitulo, numero, corpo, interno, tag, rodape, fecho})` devolve o HTML completo com cabeçalho (logo Moked + logo da empresa do projeto), número do documento, emissão, régua, rodapé com paginação e bloco de assinatura. `cssMoked()` é o CSS. Números de documento: `MK-<sigla>-<pid>-<AAAAMMDD>` (ex.: MK-PE-P311A-20261214, MK-PT-…-D).
- Nome do arquivo: `03-logica/src/nomeArquivo.js` — `tituloPadrao` transforma o título em "P601 Golgi Cajamar - Relatório …", que o navegador usa ao salvar o PDF.
- Logo e tema: `temaMoked.js`, `logoOficial.js` (em 04-telas-e-api).
- Geração: HTML aberto no navegador, a pessoa salva em PDF. `api/gerar-pdf.js` gera no servidor quando necessário.

## Painel do Projeto (nota 0–100)
- `03-logica/src/painelProjeto/regua.js` e `dados.js`: fatores (teste semanal, mapas enviados, faltas/FT, energia, perimetral, ambulância) e pesos. Tela em `04-telas-e-api/src/painelProjeto/`.

## Visão 360 e Relatório Executivo
- `03-logica/src/relatorios/visao360Relatorio.js`, `executivoRelatorio.js` (em 04), `sis/motor.js` (índice SIS⁺), `comparativoGrupo.js`, `metricas.js`, `movimento.js`, `reincidencia.js`. Janelas de 7 e 30 dias por projeto.

## Relatório Geral do Projeto e da Carteira
- Coleta: `04-telas-e-api/src/relatorioGeral/coletar.js` (lê todas as coleções do projeto). Análise: `03-logica/src/relatorioGeral/analisar.js` (todo o período desde maio/2026, mês a mês). Apresentação HTML: `relatorioGeral/apresentacao.js`; carteira com abas e comparativo "tipo pesquisa eleitoral": `relatorioGeral/carteira.js`; PDF resumido: `relatorioGeral/pdf.js`; PDF 100% equipamentos da carteira: `pdfCarteira.js`.
- Carteira = cliente com 2 ou mais projetos com teste semanal (Golgi, Mega, Jatinox). Klog é projeto único.

## Área do Cliente
- `04-telas-e-api/src/cliente/`: PainelCliente, AreaSIS, RelatorioCameras, Localizacao, UniversoCliente; cálculos em `cliente/metricas.js`, `sis.js`. Só leitura, por projeto (administrador) ou por grupo (proprietário).

## Painel de Avisos da home e Registros
- `04-telas-e-api/src/avisos/` (fontes.js, regras.js): mapa não enviado, teste atrasado, energia aberta, por projeto. `Registros`: consulta e exclusão gerencial; conferência de líderes.

## Resumo do Mês
- `03-logica/src/resumoMes/calcular.js`: fechamento mensal por projeto (energia, visitas, mapas, teste semanal).
