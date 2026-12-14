# Resumo do Fim de Semana

## Código de referência
- Regras puras: `03-logica/src/fimDeSemana/regras.js` (PLANTOES, ITENS, OCORRENCIAS, fimDeSemanaAtual, situacaoDoPlantao, energiaNaJanela, visitasNaJanela, faltasDoMapa, erroDoPlantao, conclusao, totalRS, supervisoes, textoWhats). Dados: `fimDeSemana/dados.js`. PDF e faixa do teste semanal: `fimDeSemana/relatorio.js`.
- Telas: `04-telas-e-api/src/fimDeSemana/ResumoFimDeSemana.jsx`, `BotaoFimDeSemana.jsx`.

## Dados
- Documento: `projects/{pid}/resumo_fds/{AAAA-MM-DD da sexta}` com `projetoId, sexta, plantoes {sexN, sabD, sabN, domD, domN}`.
- Plantão: `lider, itens {colisao, energia, eletronica, sistemica, incendio, outros, supervisao: {v: sim|nao, txt, auto}}, rs (número), obs, concluidoEm, concluidoPor, naoPreenchido`.

## Regras
1. **Janela**: sexta 18h até segunda 12h. Cinco plantões em sequência: sexta noite → sábado dia → sábado noite → domingo dia → domingo noite (horários do projeto; P606 7h/19h).
2. **Liberação**: o plantão só abre depois que o Mapa de Equipe daquele turno foi concluído; o líder vem do mapa.
3. **Itens**: Sim/Não em colisão, queda de energia, ocorrência eletrônica, ocorrência sistêmica, alarme de incêndio, pessoal/outros. "Sim" exige uma linha de descrição. **Visita da supervisão** é registro, não alteração: "Sim" (com quem veio e horário) não deixa o plantão vermelho.
4. **RS enviadas**: só a quantidade (− / +).
5. **Preenchido pelo app** para conferir: queda de energia na janela (marca Sim com horário), visitas técnicas e faltas/FT do mapa.
6. **Concluir meu plantão** salva e abre o próximo. Plantão esquecido: depois que o turno acaba (+1h), o próximo líder pode marcar "não preenchido" e seguir.
7. **Segunda**: conclusão por plantão ("plantão sem alteração" quando tudo Não), botão WhatsApp e PDF.

## Saídas
- Grade dos 5 plantões: ✓ verde (sem ocorrência), ● vermelho (houve), azul para supervisão, linha de RS com total.
- WhatsApp enxuto (`textoWhats`): período "Sexta dd/mm (noite) a segunda dd/mm (05h)", "O que aconteceu", "Observações", "Visita da supervisão: …", "RS enviadas: N", "⚠️ Sem preenchimento: …"; sem nada: "✅ Fim de semana sem alteração."
- PDF padrão Moked; faixa horizontal no rodapé do teste semanal de todos os projetos (mesmo quando ninguém preencheu: mostra "não concluído").
