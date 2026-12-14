# CCO — Supervisão, Manutenção, Ronda Virtual, Tempo de Gravação, Bodycam, Acesso, Intervalo

Uma tela com abas, usada pela operadora da CCO. Cada aba tem a sua coleção.

## Código de referência
- Tela: `04-telas-e-api/src/AcessoCCO.jsx` (abas e formulários), `RondaVirtual.jsx`, `TempoGravacao.jsx`, `BodycamSection.jsx`.
- Regras puras: `03-logica/src/rondaVirtualGrade.js` (grade de horários da ronda), `gravacaoDias.js` (contador de dias), `visitaTecnica.js`.
- Relatórios: `03-logica/src/relatorios/ccoRelatorio.js`, `rondaVirtualRelatorio.js`, `gravacaoRelatorio.js`.

## Coleções e dados
| Aba | Coleção | Conteúdo |
| --- | --- | --- |
| Acesso | `acesso_cco/{pid}` | `registros[] {data, hora de entrada e saída, nome, empresa/função, motivo, autorizadoPor}` |
| Intervalo | `cco_intervalo/{pid}` | por colaborador e dia: `intervalos {cafe1, almoco, cafe2: {saida, retorno}}` (quase sem uso) |
| Supervisão | `cco_supervisao/{pid}` | `registros[] {data, turno (Diurno/Noturno), hora, supervisor, obs}` |
| Manutenção | `cco_manutencao/{pid}` | ver 06-visita-tecnica.md |
| Ronda Virtual | `cco_ronda/{pid}` | `turnos[] {id, tipo (diurno/noturno), dataInicio, plantonista {id, nome, cargo}, abertoEm, arquivado, rondas {"<minuto do turno>": {inicio, fim, atrasada, naoExec, anomalia, justificativa, obs}}}` |
| Tempo de Gravação | `cftv_gravacao/{pid}` | `cameras[] {id, nome, especificacao, diasGravacao, gravacaoDesde, gravacaoAte, ultimaChecagem}` + teste quinzenal |
| Bodycam | `cco_bodycam/{pid}` | descarregamentos por dia: `{data, hora (capturada no toque), porteiro, status (ok / pós 00:00 / falta)}` |

## Regras
- **Supervisão (contratual 311A/311B)**: duas visitas por semana, uma diurna e uma noturna. O relatório deve mostrar a semana e marcar a que faltou.
- **Ronda Virtual**: a CCO abre o turno (plantonista) e a grade de horários nasce de hora em hora (rondaVirtualGrade.js); em cada horário registra início e fim da passagem câmera a câmera; atrasada, não executada e anomalia com justificativa. O turno é arquivado ao final.
- **Tempo de Gravação**: por câmera, data inicial (gravação mais antiga que o gravador ainda guarda) e data final (dia da checagem, já preenchida com hoje); o contador de dias sai na hora. Faixas: Crítico < 15 dias, Atenção < 30, OK ≥ 30. Na próxima checagem a data inicial anterior vem preenchida. Existe o campo de digitar os dias direto quando a data inicial fica em branco. Teste quinzenal: "Assinar e zerar".
- **Bodycam (P311A)**: ciclo de 24h; descarregar até 00:00 do próprio dia; entre 00:00 e 06:00 vale com tarja "Pós 00:00"; depois das 06:00 sem registro vira FALTA travada. Hora sempre capturada no toque.
- **Acesso**: quem entrou na CCO, quando e por quê; serve para rastreio em ocorrência. PDF do registro e consolidado; WhatsApp.
- **Intervalo**: praticamente sem uso; candidato a não ir para o OLAM.

## Saídas
- Relatório da CCO (supervisão, manutenção, intervalo, bodycam), Relatório de Ronda Virtual (grade com atrasos e não executadas), Relatório de Gravação (dias por câmera, abaixo de 30 em destaque), registro e consolidado de acesso.
- Tempo de gravação e visitas alimentam a Visão 360, a Área do Cliente e o PDF de equipamentos da carteira.
