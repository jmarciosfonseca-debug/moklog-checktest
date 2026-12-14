# Prompt — Inventário e Teste Semanal para as outras áreas da Moked no OLAM

> **Como usar:** cole este texto na IA que está construindo o OLAM. Ele depende do pacote da MokLog (`00-LEIA-PRIMEIRO.md` e o pacote do teste semanal): o motor do teste é o mesmo. Entregue junto.

---

## 1. O que você vai construir

O OLAM já recebe o módulo **Teste semanal — Dispositivos de segurança do projeto** da área **MokLog** (logística).

Agora, construa o mesmo módulo para as outras áreas da Moked: **MokPat**, **MokImp**, **MokVip** e **MokRes**.

A diferença central:

| | MokLog | Outras áreas |
|---|---|---|
| Lista de itens do projeto | Já existe, vem pronta e migrada | **Não existe.** A equipe de cada projeto cria |
| Histórico de testes | Existe e é migrado | **Não existe.** Começa do zero (exceção: P939 já tem inventário, ver `inventario-P939-teste-semanal.json`) |
| Primeira tela do líder | O teste da semana | **Criar o inventário** do projeto |

Por isso, nas outras áreas existe uma etapa nova antes do teste: o **Inventário de dispositivos de segurança**. Depois que o inventário é concluído, tudo funciona igual à MokLog.

Regras para toda a tarefa:

1. O motor é um só. Formulário, status, nota, reincidência, semanas (S1…S5), laudo, consolidado e follow-up são **os mesmos** da MokLog. Não crie uma segunda versão dessas regras.
2. Não leve as listas da MokLog para as outras áreas. Cada área e cada projeto têm itens próprios.
3. Não invente itens para um projeto. Quem cadastra é a equipe do projeto.
4. O que este texto marca como **proposta** ainda não foi decidido pela Moked: apresente, mas pergunte antes de fixar.
5. Se algo não estiver aqui nem no pacote da MokLog, pergunte.

## 2. As áreas e o que muda em cada uma

| Área | O que atende | Tipo de local |
|---|---|---|
| **MokLog** | Condomínios logísticos | Galpões, docas, pátio de caminhões |
| **MokPat** | Patrimonial, em **Residencial** e **Comercial** | Prédios de alto padrão, residenciais e comerciais |
| **MokImp** | Implantação, em **Residencial** e **Comercial** | Mesmo tipo de local do MokPat |
| **MokRes** | Residencial | Residências e casas de alto padrão |
| **MokVip** | Executivos e eventos | A definir pela Moked |

**O que existe na logística e normalmente não existe nas outras áreas:** bollards / pinos, cancelas de alta segurança, garras de eclusa para carreta, pictograma reversivo, totem de motorista, leitores QR de cancela, bolsão de caminhões, docas.

**O que é típico de prédios e residências:** portões de acesso de veículos (externo e interno), portão automático de garagem, eclusa de pedestre e eclusa veicular, porta blindada, fechaduras eletromagnéticas e eletrônicas, catracas, leitor facial e leitor biométrico, interfone / porteiro eletrônico, cerca elétrica, claviculário, cofre.

**O que tende a existir em todas:** câmeras (fixas e speed dome), gravador (NVR / servidor), monitores do CCO e da portaria, mesa e joystick de CFTV, botão de pânico fixo e móvel, central de alarme e sensores, alarme de incêndio, rádios, telefone, link de internet, nobreak, gerador, ar-condicionado da central.

Projetos já definidos pela Moked (código e segmento; nome e cliente ainda não cadastrados — ver `projetos-todas-as-areas.sql`):

- **MokPat Residencial:** P032, P035, P160, P256, P380, P560, P925, P936, P939, P946, P947, P955, P956.
- **MokPat Comercial:** P740, P770, P777, P868.
- **MokImp Residencial:** P931, P932, P942, P944, P950, P951, P952, P953, P954, P957, P958, P959, P961.
- **MokImp Comercial:** P703, P760, P761, P763.

Para MokVip e MokRes ainda não há lista de projetos nem definição de itens. Construa a estrutura pronta para recebê-los, mas **não crie projetos nem itens por conta própria** nessas duas áreas.

## 3. O inventário (parte nova)

### 3.1 O que é

A lista dos dispositivos de segurança que existem no projeto, com a quantidade de cada um. É ela que vira a lista do teste semanal. Quem cria: o **líder** ou o **consultor** do projeto.

### 3.2 Estados do inventário

| Estado | O que significa | O que o líder vê |
|---|---|---|
| **Sem inventário** | Projeto novo | Só "Criar inventário". Teste semanal bloqueado: "Conclua o inventário para liberar o teste semanal" |
| **Em rascunho** | Itens sendo cadastrados | Lista em edição, "Salvar rascunho" e "Concluir inventário" |
| **Concluído** | Inventário arquivado e em vigor | Lista somente leitura e teste semanal liberado |

Ao **concluir**, o inventário fica arquivado como versão 1, com data, hora e autor. Peça confirmação e mostre o resumo (itens e unidades).

### 3.3 Como se cadastra um item

Cadastro **pelo nome**, livre, com sugestões.

| Campo | Regra |
|---|---|
| **Nome** | Obrigatório, texto livre com sugestões (3.5) |
| **Quantidade** | Obrigatório, inteiro ≥ 1 |
| **Tipo de registro** | Definido pelo sistema (3.4); o usuário pode trocar |
| **Nome das unidades** | Opcional: prefixo ("Portão" → Portão 01, Portão 02) ou nome de cada unidade |
| **Grupo** | Opcional, para indicadores (3.7) |
| **Observação** | Opcional |

**Padronização automática do nome:** tirar espaços sobrando; **MAIÚSCULAS** com acentos ("leitor biométrico" → "LEITOR BIOMÉTRICO"); **bloquear duplicado** (comparar sem acento e sem caixa) e oferecer aumentar a quantidade do existente.

**Ordem alfabética automática**, no padrão do português; a numeração 01, 02, 03… é só de exibição e é gerada depois de ordenar. Cada item recebe um **identificador interno fixo** ao ser criado: é por ele que o histórico de testes se liga ao item.

### 3.4 Como o item do inventário vira linha do teste

Mesma regra do CheckTest (`inventarioDivisoes.js`):

| Situação | Vira no teste | Exemplo |
|---|---|---|
| Câmeras (CFTV) | **Contagem**: total e cada câmera inoperante identificada | CÂMERA CFTV FIXA, 38 → total 38 |
| Quantidade **1** | **Item único** | CENTRAL DE ALARME, 1 |
| Quantidade **2+** | **Lista de unidades**, uma linha por unidade | ECLUSA DE PEDESTRE, 2 → Eclusa 01, Eclusa 02 |

- Câmera fixa e speed dome são itens separados, ambos por contagem.
- **Proposta:** acima de 20 unidades, sugerir "contagem".
- Todo projeto recebe no fim, fora da nota: **VISITA DE MANUTENÇÃO** e **INFRAESTRUTURA / OBSERVAÇÕES**.

### 3.5 Lista de sugestões (não é lista fechada)

- **CFTV:** CÂMERA CFTV FIXA · CÂMERA SPEED DOME · NVR / SERVIDOR DE GRAVAÇÃO · MONITOR DE CFTV – CCO · MONITOR DE CFTV – PORTARIA/RECEPÇÃO · JOYSTICK / MESA DE CFTV
- **Acesso de pessoas:** CATRACA · ECLUSA DE PEDESTRE (CLAUSURA) · PORTA BLINDADA · FECHADURA ELETROMAGNÉTICA (ELETROÍMÃ) · FECHADURA ELETRÔNICA / ELÉTRICA · LEITOR FACIAL · LEITOR BIOMÉTRICO · CONTROLADORA DE ACESSO · SOFTWARE / SISTEMA DE CONTROLE DE ACESSO · MONITOR DE CONTROLE DE ACESSO (CDA)
- **Acesso de veículos:** PORTÃO DE ACESSO DE VEÍCULOS · PORTÃO EXTERNO · PORTÃO INTERNO · PORTÃO AUTOMÁTICO DE GARAGEM · MOTOR DE PORTÃO · ECLUSA VEICULAR · SENSOR ANTI-ESMAGAMENTO · SEMÁFORO / SINALIZAÇÃO DE VIA · CONTROLE VEICULAR
- **Alarme e perímetro:** CENTRAL DE ALARME · SENSOR MAGNÉTICO DE PORTA / JANELA · CERCA ELÉTRICA · SIRENE · BOTÃO DE PÂNICO FIXO · BOTÃO DE PÂNICO MÓVEL
- **Incêndio:** CENTRAL / PAINEL SDAI · ACIONADOR MANUAL
- **Comunicação:** INTERFONE / PORTEIRO ELETRÔNICO · TELEFONE / RAMAL · RÁDIO COMUNICADOR (HT) · LINK DE INTERNET
- **Central (CCO) e energia:** COMPUTADOR / ESTAÇÃO DE TRABALHO · MESA CONTROLADORA / BOTOEIRAS · NOBREAK · GERADOR · AR-CONDICIONADO CCO / PORTARIA
- **Guarda de valores e chaves:** CLAVICULÁRIO / GERENCIADOR DE CHAVES · COFRE

Lista administrável pelo gerencial, podendo ser diferente por área. Nome novo criado por um líder fica como sugestão pendente até o gerencial aprovar.

### 3.6 Alterar o inventário depois de concluído (proposta)

1. O inventário tem **versões** (v2, v3…), com data, autor e o que mudou; a anterior continua guardada.
2. **Cada teste guarda a versão do inventário** com que foi feito. Nunca recalcular o passado com a lista nova.
3. A alteração vale a partir do **próximo teste**.
4. Item retirado recebe **data de fim**; não é apagado.
5. Item novo entra como **OK** no primeiro teste.
6. O líder propõe; o **gerencial aprova**.
7. No histórico e no consolidado, avisar quando o total de unidades mudou ("inventário alterado: de 120 para 126 unidades").

### 3.7 Grupos para indicadores (opcional)

CFTV, CCO, Acesso, Comunicação, Pânico, Perímetro, Incêndio, Energia, Infraestrutura. Em `inventarioDivisoes.js` o grupo vem da faixa do número da planilha (`grupoDoItem`).

## 4. Depois do inventário: tudo igual à MokLog

Teste semanal com domingo como referência, nascendo do teste anterior; status OK/Parcial/Inoperante com descrição e data de nascimento obrigatórias no não-OK; cabeçalho, cronômetro, rascunho, validação, assinatura e confirmação iguais; nota (OK 1, Parcial 0,5, Inoperante 0; contagem desconta inoperantes); dias parado, reincidência (2 = reincidente, 3 = crítico), semanas seguidas, crônico > 150 dias; S1–S5 e consolidado de 2 a 6 testes; laudo e consolidado no padrão Moked (cliente e interno); follow-up com link e QR.

**Primeiro teste de projeto novo:** nasce tudo OK. **Sem histórico:** estado vazio com frase clara; conceito A–D com os testes que existirem, indicando a quantidade.

Decididas para as áreas patrimoniais: cargos próprios (`cargos-por-divisao.json`); Residencial e Comercial separados na tela do gestor; KeyAccess não se aplica ao MokPat; visita técnica obrigatória no envio: **perguntar**; situação da Central Moked continua em cada projeto.

## 5. Acesso e perfis

| Perfil | O que faz |
|---|---|
| **Líder do projeto** | Cria o inventário, propõe alterações, faz o teste, vê o histórico do projeto dele |
| **Consultor / gestor da área** | Só os projetos da área dele; aprova inventário; edita e exclui testes; consolidado; follow-up |
| **Gerencial Moked** | Tudo, em todas as áreas; administra a lista de sugestões |
| **Cliente** | Só leitura do(s) projeto(s) dele |
| **Empresa de manutenção / administração** | Só a página externa de follow-up |

## 6. O que guardar

Área e segmento do projeto; inventário por projeto com versões (estado, data, autor, aprovador, o que mudou); item (id fixo, nome padronizado, quantidade, tipo, nomes das unidades, grupo, início e fim); teste com a **versão do inventário** usada; lista de sugestões por área com pendentes; registro de quem fez o quê.

## 7. Telas

1. Lista de projetos da área (Residencial e Comercial), selo "Inventário pendente" no lugar da nota.
2. Inventário criar/editar: nome com sugestões e "Criar item", quantidade, nome das unidades; lista alfabética com editar e excluir; totais; salvar rascunho e concluir.
3. Inventário concluído: somente leitura, versão em vigor, histórico de versões, "Propor alteração".
4. Aprovação de alteração (gestor): o que entra, o que sai, efeito no total.
5. Teste semanal, histórico, laudo, consolidado e follow-up: as mesmas telas da MokLog.

## 8. O que eu quero de você agora

Sem escrever código ainda: (1) entendimento em dez linhas; (2) o que reutiliza da MokLog e o que é novo; (3) modelo de dados; (4) fluxo do inventário tela a tela; (5) posição sobre as propostas 3.4 e 3.6; (6) dúvidas para a Moked, incluindo: itens e projetos do MokVip e MokRes, visita técnica obrigatória ou não, quem aprova alteração de inventário, se o dia do teste é domingo em todas as áreas; (7) plano em etapas.

Critérios de aceite: projeto sem inventário não inicia teste e explica; "leitor  biométrico " salva como "LEITOR BIOMÉTRICO" e duplicado é bloqueado; lista alfabética com numeração automática; 1 unidade = item único, 2+ = linha por unidade, câmeras = contagem; alterar inventário não muda notas antigas; laudo de outra área no mesmo padrão da MokLog.
