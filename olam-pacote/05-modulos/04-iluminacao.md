# Teste de Iluminação

## Código de referência
- Tela: `04-telas-e-api/src/Iluminacao.jsx`; regra do teste quinzenal: `iluminacaoTeste.js`; relatório: `03-logica/src/relatorios/iluminacaoRelatorio.js`.

## Dados
- Documento: `iluminacao/{pid}`: `quadrantes[] {id, nome, total (pontos), deficientes, obs}`, `mapa` (JPEG com quadrantes desenhados), `testes[] {data, assinatura, quadrantes no momento}`, `proximoTeste`.

## Regras
1. A equipe cadastra os quadrantes do condomínio (nome e quantos pontos de luz tem) e informa quantos estão deficientes/apagados em cada um. É um estado vivo: queimou um ponto, edita e grava.
2. **Percentual geral** = 1 − deficientes ÷ pontos, por quadrante e total.
3. **Teste quinzenal**: o app marca a próxima data-alvo (domingo); "Registrar teste realizado" assina e zera a contagem.
4. Equipe adiciona e edita; excluir quadrante e "Limpar tudo" só gerencial.

## Saídas
- PDF do teste e consolidado por período, padrão Moked; percentual por quadrante.
- Relatório Geral e Área do Cliente mostram o percentual e os quadrantes com deficiência (onde o cliente precisa atuar).
