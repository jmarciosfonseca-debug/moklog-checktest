# Ronda Perimetral (Teste Perimetral)

## Código de referência
- Tela: `04-telas-e-api/src/Perimetral.jsx` (zonas, posições no mapa e imagem do mapa por projeto estão no topo do arquivo: ZONAS_*, ZONA_POS_*, MAPA_B64_*).
- Relatórios (puros): `03-logica/src/relatorios/perimetralConsolidado.js` — `gerarTestePerimetralHTML` (teste do dia, 1 página) e `gerarConsolidadoPerimetralHTML` (período). Regras de cobertura e frequência também estão lá (`calcularConsolidado`, `calcularCobertura`, FAIXA_MEDIA=30, FAIXA_ALTA=60).
- Fontes de dados para a Visão 360: `03-logica/src/perimetralFontes.js`, `v360Perimetral.js`.

## Dados
- Documento: `perimetral/{pid}` com `testes[]` e `updatedAt`.
- Teste: `id, data (AAAA-MM-DD), turno (Diurno|Noturno), hora, quemFez, consultor (bool: teste feito pelo consultor Moked), centralAcompanhou, zonas {"Zona 01": {status: ok|parcial|inop, obs}}, rondas[] {hora, executante, obs}`.
- Projetos com mapa e zonas cadastrados: P311A (8 zonas), P505 (ver arquivo), P602 (4 zonas). Os demais ainda não têm zonas; o OLAM deve permitir cadastrar zonas e mapa por projeto.

## Regras
1. **Turno automático**: 06h–17h59 = Diurno, 18h–05h59 = Noturno (hora de Brasília).
2. **Cobertura**: mínimo 1 teste por turno, 2 por dia. Dia ou turno sem registro aparece em linha âmbar no consolidado.
3. **Status por zona**: OK, parcial, inoperante; zona sem lançamento = "sem registro" (não conta como OK e fica fora do denominador).
4. **Frequência de adversos por zona** (consolidado) = (parciais + inoperantes) ÷ aferidas. Faixas: baixa <30%, média 30–59%, alta ≥60%. Decisão pendente do Marcio (14/12): inverter para "funcionamento por zona" (100% = funcionando).
5. **Teste do dia**: PDF de 1 página com indicadores, equipe, mapa com as zonas coloridas pelo resultado e tabela de status; sem histórico.
6. **Versão cliente** do consolidado: recorte de zonas e opção enxuta sem observações; recebe sufixo -C no número do documento.
7. Rondas adicionais do turno ficam em tabela própria; não entram na matriz perimetral.

## Saídas
- PDF do teste do dia; Consolidado de Testes Perimetrais (A4 paisagem) com KPIs, mapa, gráfico por zona, matriz dia a dia e observações.
- Relatório Geral: evolução mensal do perimetral.
