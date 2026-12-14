# Visita Técnica (tempo do técnico no local)

## Código de referência
- Regras puras: `03-logica/src/visitaTecnica.js` (horaParaIso, minutosNoLocal, fmtDur, tecnicoNoLocal, resumoTempo, erroDaVisita, tempoDasVisitas, visitaAberta, mesclarVisita, empresasUsadas, nomesDosTecnicos, erroAoConcluir).
- Tela própria: `04-telas-e-api/src/VisitaTecnica.jsx`; botão da home: `BotaoVisitaTecnica.jsx`; também editável na aba Manutenção da CCO (`AcessoCCO.jsx`).
- Relatórios: `03-logica/src/relatorios/ccoRelatorio.js` (Manutenção, com total e média de horas), `relatorioGeral/pdfCarteira.js` (coluna "Tempo no local").

## Dados
- Mesmo documento da Manutenção da CCO: `cco_manutencao/{pid}` com `registros[]`.
- Registro: `id, data, empresa, tecnicos[] (e tecnico = nomes unidos por vírgula), chegadaEm (ISO), saidaEm (ISO), turno, servico, proximoPasso/pendente, status, origem ("botao-visita" | "cco"), registradoEm, registradoPor`.

## Regras
1. **Chegada**: "Técnico chegou agora" grava `chegadaEm` = agora; ou o líder digita a hora (ex.: 08:00) se não deu o start na hora.
2. **Cronômetro** na tela enquanto `saidaEm` é vazio. Botão da home fica laranja: "Técnico no local · 1h05 · empresa", atualizado a cada minuto.
3. **Saída**: "Parar — técnico saiu" grava `saidaEm`; também pode ser digitada. Saída após a meia-noite vira o dia. Saída antes da chegada é erro.
4. **Empresa** vem preenchida com a última usada no projeto; lista das anteriores como sugestão (ex.: FM Security).
5. **Mais de um técnico**: "+ Mais um técnico".
6. **Entrevista**: "O que o técnico fez?" (obrigatório para concluir) e "Ficou algo pendente?".
7. **Concluir**: só com chegada e saída. Enquanto não concluir, a visita fica "aguardando a entrevista do líder" e aparece assim no botão da home.
8. Tudo se salva sozinho a cada 2 s; a visita aberta aparece em qualquer aparelho do projeto.

## Saídas
- Lista da Manutenção: "08:12–10:40 · 2h28". Relatório da CCO com horário e duração por visita, total e média.
- PDF de equipamentos da carteira: tempo total e médio por projeto.
- Resumo do Fim de Semana: visitas dentro da janela do plantão.
