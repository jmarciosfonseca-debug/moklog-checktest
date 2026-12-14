# MK RD — Relatório Diário do consultor

Decisão do Marcio (14/12/2026): o RD do CheckTest **substitui** o RD que existe hoje no OLAM. Ele é central para todas as áreas e todos os consultores, e tem de ficar exatamente no padrão atual, de acesso fácil para o consultor conferir. A única mudança: a lista de projetos passa a trazer **todos os projetos de todas as áreas**, com opção de o gestor cadastrar projeto novo.

## Código de referência (copiar)
- Regras puras: `03-logica/src/rd/rdCalc.js` (destinos, trechos encadeados, km, pedágios, gastos, totais do dia, tempo dedicado por trecho), `rdCiclo.js` (ciclo de fechamento dia 20 a dia 19, feriados nacionais, nome da pasta mensal), `rdEquipe.js` (puxar o Mapa de Equipe ao ligar "Contato com a equipe"), `rdGeo.js` (localização e link do mapa), `rdFoto.js`, `rdServer.js` (gravação com controle de revisão), `rdStore.js`.
- Tela: `04-telas-e-api/src/rd/RdApp.jsx` + `rd.css`. PDF do dia: `rdPdf.js`; consolidado do ciclo: `rdConsolidado.js`. Servidor: `api/rd.js`.

## Dados
- `rd_dias/{uid}_{AAAA-MM-DD}`: o dia do consultor: `data, trechos[], observacoes, revisao`.
- Trecho: `id, origem, destino (código MK…), saida {em, local}, chegada {em, local}, kmInicial, kmFinal, pedagios[] {descricao, valor}, gastos[] {descricao, valor, comprovante}, visita {contatoAdministracao, contatoEquipe, caixaEquipe (texto), obs}, fotos`.
- `rd_memoria/{uid}`: rotas já feitas (km e pedágios sugeridos por origem→destino) e `destinosExtras` (projetos fora da rotina).
- Destinos fixos: `MK_HOME` (casa) e `MK_OFFICE` (escritório). Projetos: `MK` + código (MK601, MK311A…), agrupados por área/cliente na cascata do seletor.

## Regras (manter exatamente)
1. **Trechos encadeados**: o dia é uma corrente origem→destino. Abrir o primeiro trecho em casa: km do painel, "Salvar e arquivar". Chegar **não** fecha o trajeto; a saída só é cravada quando o consultor abre o próximo trecho ("Saindo de MK604, para onde?"), com o km do painel, que vira o km inicial do seguinte. Sem km, o app avisa e não troca.
2. **Cheguei** é opcional nos projetos (crava a hora real). Na volta para casa é o botão principal, porque fecha o dia.
3. **Tempo do trecho** = da saída até a abertura do próximo trecho ("dedicado 6h37"); não existe "tempo no posto" separado.
4. **Km rodado** = kmFinal − kmInicial; em branco é "não informado", nunca zero. Rota maior por trânsito: km real + justificativa nas observações, sem marca de "editado".
5. **Memória de rotas**: ao escolher origem→destino já feitos, sugere km e pedágios; o consultor confirma ou ajusta.
6. **Contato com a equipe**: ao ligar a chavinha, o app puxa o Mapa de Equipe do plantão em campo naquela hora (05h = noturno do dia anterior; 07h = diurno de hoje) e preenche "Equipe (diurno 14/12): Líder … · CCO … · VSPP … (FT)". Texto fica editável; mapa não enviado → "mapa ainda não enviado — completar à mão". Não puxa em MK Home, MK Office, projeto fora da lista ou lançamento retroativo.
7. **Cascata do seletor**: casa e escritório sempre à vista; projetos dentro da área (Golgi, Mega, Klog, Jatinox) abrem com um toque; só um cartão aberto por vez; projeto fora da lista vai para "Outros".
8. **Salvar e arquivar**: grava e continua na tela, disponível para ver e ajustar. **Concluir e enviar**: mostra "o RD será gerado e ficará salvo na pasta <mês>", gera o RD e guarda na pasta do ciclo.
9. **Ciclo mensal**: abre dia 20, fecha dia 19 do mês seguinte, leva o nome do mês em que fecha (outubro/26 = 20/09 a 19/10). Se o dia de abrir cai em fim de semana, abre na segunda; se o de fechar cai em fim de semana, fecha na sexta anterior. Feriados nacionais (fixos e móveis pela Páscoa) contam como não úteis.
10. **Privacidade**: cada consultor vê só os próprios dias (`uid`). Gestor vê consolidados.

## O que muda no OLAM
- **Lista de projetos**: deixa de ser a constante `DESTINOS_PROJETOS` e passa a vir da tabela `mk_projetos` (todas as divisões: MokLog, MokPat, MokImp, MokVip, MokRes), agrupada por divisão e cliente. Manter o código `MK` + código do projeto.
- **Projeto novo**: o gestor cadastra em `mk_projetos` (código, nome, divisão, cliente) e ele aparece na cascata do RD de todos os consultores. Enquanto não cadastrado, o consultor ainda pode lançar como "Outros" (`destinosExtras`), como hoje.
- **Envio**: hoje "enviar" só gera o RD e guarda na pasta; o OLAM pode acrescentar o envio ao financeiro/RH quando o Marcio definir para quem.
- O RD atual do OLAM é desligado e seus dados, se houver, migram para `rd_dias` no formato acima.

## Saídas
- RD do dia (PDF padrão Moked): trechos com horários, km, pedágios, gastos, visitas e equipe encontrada.
- Consolidado do ciclo: km total, pedágios, gastos, dias trabalhados, por consultor.
