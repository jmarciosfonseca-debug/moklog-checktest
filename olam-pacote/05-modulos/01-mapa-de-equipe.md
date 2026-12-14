# Mapa de Equipe diário

No OLAM corresponde ao **check-in diário**. É o módulo que destrava os outros: Resumo do Fim de Semana, teste de domingo e RD leem dele.

## Código de referência (copiar)
- `03-logica/src/mapaDiario/` — regras.js (datas, turno do dia), horarios.js (turnos por projeto), postos.js (postos por projeto e turno), modelo.js (como nasce um mapa novo), plantao.js (12x36: qual turma está em campo), texto.js (texto do WhatsApp), consolidado.js, painel.js, emAberto.js, encerrados.js, feriasProximas.js, ficha.js, conferencia.js (conferência de líderes dos últimos 7 dias).
- `04-telas-e-api/src/mapaDiario/MapaDiarioTela.jsx` (preenchimento), PlantaoDoMapa.jsx, ConsolidadoMapas.jsx, PainelMapasEquipe.jsx, ConferenciaLideres.jsx.
- Relatório: `03-logica/src/relatorios/consolidadoMapasRelatorio.js`.

## Dados
- Documento: `equipes/{pid}/mapas/{pid}_{AAAA-MM-DD}_{D|N}`.
- Campos: `projetoId, data, turno (D|N), horario {inicio, fim}, status (rascunho|enviado), postos[], enviadoEm, enviadoPor, preenchidoDe {data, turno} (de qual mapa anterior foi copiado), conferirLider (bool), pendenciasEquipamento[]`.
- Cada posto: `rotulo, horario, lider (bool), cargos[], pessoaId, pessoaNome, situacao (presente|falta|ft|cobertura), cobertoPor, obs`.
- Postos encerrados: `equipes/{pid}/mapas/_postos-encerrados` (sem campo `data`).

## Regras
1. **Turnos**: 06h–18h e 18h–06h; P606 é 07h–19h e 19h–07h. P505 posto Ronda e P601 posto Apoio têm horário próprio 08h–20h (horarios.js).
2. **Postos por projeto**: definidos em postos.js (ex.: P601 D = Líder, VSPP Apoio, VSPP Ronda, CCO, CDA; N = Líder, CCO, CDA). P607 não tem posto de líder. Recepção do P604/P605 só de segunda a sexta, 08h–17h.
3. **Mapa novo nasce preenchido**: copia o mapa de 2 dias antes do mesmo turno (12x36). O líder sugerido é o que mais aparece nos últimos 3 plantões da turma; se a sequência não fecha, `conferirLider = true` e a tela avisa para conferir.
4. **Situações**: presente, falta, FT (folga trabalhada: quem cobre vem de outra turma), cobertura. Falta e FT alimentam o Relatório Geral e o Painel do Projeto.
5. **Enviar**: grava `status = enviado`, `enviadoEm`, e monta o texto do WhatsApp (texto.js) no padrão do grupo "Ações".
6. **Pendências de equipamento em texto livre** (equipamentos/pendenciasLivres.js): entram no mapa em "Equipamentos em aberto" com "há N dias" até serem concluídas.
7. **Conferência de líderes**: lista, para os 12x36, os plantões dos últimos 7 dias em que o líder não segue a sequência.

## Saídas
- Texto WhatsApp (texto.js → `textoDoMapa`), com link do app.
- Consolidado de Mapas por período (PDF padrão Moked).
- Painel de Mapas (gestor): quem enviou, quem não enviou, faltas e FT por projeto.

## O que depende dele
- Resumo do Fim de Semana só abre o plantão depois do mapa daquele turno concluído.
- Teste semanal de domingo: "Concluir e enviar" só libera com o mapa noturno de domingo concluído.
- RD: a chavinha "Contato com a equipe" puxa o mapa do plantão em campo (rd/rdEquipe.js).
