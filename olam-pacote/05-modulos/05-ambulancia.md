# Acesso de Ambulância

## Código de referência
- Tela: `04-telas-e-api/src/Ambulancia.jsx`; PDF: `ambulanciaPdf.js`; relatório: `03-logica/src/relatorios/ambulanciaRelatorio.js`.

## Dados
- Documento: `ambulancias/{pid}` com `registros[]`.
- Registro: `id, inquilino (galpão/locatário) + inquilinoOutro, data, turno, horaEntrada, horaSaida, tipo (SAMU, particular, bombeiros, outro) + tipoOutro, gravidade, condutor, socorrista1, socorrista2, paciente, vitimaRemovida (Sim|Não), acompanhante (Sim|Não), observacao, fotos[], registradoPor, criadoEm`.

## Regras
1. Botão na home de todos os projetos, com o PIN do projeto.
2. Rascunho local do formulário (sem fotos) para o líder não perder o que digitou.
3. Gerencial exclui; líder só registra.
4. Dados de paciente são pessoais: no OLAM, restringir leitura ao projeto e ao gerencial.

## Saídas
- PDF do registro e consolidado do período (com "Baixar todos").
- Quantidade mensal no Relatório Geral, Painel do Projeto e Executivo da Visão 360; "sem registros de ambulância no app" quando não houver.
