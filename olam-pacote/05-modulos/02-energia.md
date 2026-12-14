# Ocorrências de Energia

## Código de referência
- Tela: `04-telas-e-api/src/EnergiaOcorrencias.jsx`. Relatório: `03-logica/src/relatorios/energiaRelatorio.js`.
- Usado por: Resumo do Fim de Semana (fimDeSemana/regras.js → `energiaNaJanela`), Visão 360, Painel do Projeto, Relatório Geral (relatorioGeral/analisar.js).

## Dados
- Documento: `energia_ocorrencias/{pid}` com `config` (gerador, concessionária, contatos) e `eventos[]`.
- Evento: `id, inicioQueda (ISO), fimQueda (ISO|null), turno (Diurno|Noturno), concluido, arquivado, criadoEm, lider, protocolo, operador, gerador (acionou|não), obsGerador, manutencista, impactoOperacao, obsImpacto, inquilinoImpactado, inquilinosAfetados, obs, foto`. Há também `tipoRegistro = "diesel_avulso"` com `diesel {acionado, solicitante}` para pedido de diesel sem queda.

## Regras
1. **Abrir queda**: um toque grava `inicioQueda` = agora (ou hora digitada) e o turno. A ocorrência fica "aberta" e aparece em vermelho na home.
2. **Concluir**: informa a hora do retorno (`fimQueda`), protocolo da concessionária, operador, se o gerador acionou, impacto na operação e nos inquilinos, observação e foto.
3. **Duração** = fimQueda − inicioQueda. Totais por período: quantidade de quedas, tempo total sem energia, maior queda.
4. **Edição**: gerencial pode corrigir horários; o relatório não marca "editado".
5. **WhatsApp**: texto pronto da ocorrência (abertura e conclusão) com projeto, horários, gerador e protocolo.

## Saídas
- PDF da ocorrência e do período (padrão Moked), solicitação de diesel.
- Contagem mensal por projeto no Relatório Geral e no Resumo do Mês; indicador na Visão 360 e no Painel do Projeto.
- Resumo do Fim de Semana: queda dentro da janela do plantão já marca "Queda de energia: Sim" com o horário.
