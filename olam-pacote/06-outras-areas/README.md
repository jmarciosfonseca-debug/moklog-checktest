# 06 — Outras áreas (MokPat, MokImp, MokVip, MokRes) e projetos de todas as áreas

O CheckTest já tem as outras divisões estruturadas; o que existe nelas hoje está aqui, pronto para o OLAM estender a área MokLog para as demais.

| Arquivo | O que é | Como usar |
| --- | --- | --- |
| `projetos-todas-as-areas.sql` | Carga de `mk_projetos` com os 46 projetos de todas as áreas (MokLog com nome e cliente; MokPat e MokImp por código e segmento) | Rodar depois do `01-supabase/schema.sql`. É a lista que o **MK RD** e o painel do consultor usam |
| `projetos-todas-as-areas.json` | A mesma lista em JSON | Referência |
| `cargos-por-divisao.json` | Funções de colaborador por área (as do MokPat/MokImp são diferentes da MokLog) | Cadastro de equipe e mapa de equipe das outras áreas |
| `inventario-P939-teste-semanal.json` | O único inventário já feito fora da MokLog (P939, MokPat Residencial, 12/11/2026) e as 39 categorias de teste semanal que ele gera | Exemplo real de inventário → teste; validar o motor de inventário com ele |
| `enderecos-projetos.json` | Latitude, longitude e endereço dos projetos cadastrados no Entorno | Localização no RD, Área do Cliente e Entorno |
| `prompt-inventario-outras-areas.md` | Prompt já entregue em novembro: como o inventário cria a lista do teste semanal nas outras áreas (padronização de nome, ordem alfabética, versões, aprovação) | Entregar junto; é a especificação do módulo de inventário |

Código de referência (já em `03-logica/src/`): `divisoes.js` (listas, segmentos, cargos, `divisaoDoProjeto`), `inventarioDivisoes.js` (inventário → categorias do teste; regra: câmera = contagem, 1 unidade = item único, 2+ = uma linha por unidade; manutenção e infraestrutura no fim, fora da nota).

## Estado real de cada área no CheckTest

| Área | Projetos | O que já funciona | O que falta |
| --- | --- | --- | --- |
| MokLog | 12 (10 com teste semanal) | Tudo deste pacote | — |
| MokPat | 17 (13 Residencial, 4 Comercial), só por código | Lista de projetos, PIN de gestor da divisão, cadastro de equipe com cargos próprios, teste semanal nascido do inventário (P939 pronto) | Nome e cliente dos projetos; inventário dos outros 16; demais módulos (energia, perimetral etc.) ainda não habilitados fora da MokLog |
| MokImp | 17 (13 Residencial, 4 Comercial), só por código | Mesmo molde do MokPat | Mesmo que o MokPat; nenhum inventário ainda |
| MokVip, MokRes, MokTec | 0 | Só a tela de entrada | Tudo |

## Como estender um módulo da MokLog para outra área

Todos os módulos de `05-modulos/` são por projeto (`{pid}`) e não dependem da divisão, exceto onde a lista é específica (postos do mapa de equipe, zonas do perimetral, itens do teste semanal). Para habilitar um módulo em outra área: cadastrar o projeto em `mk_projetos` com a divisão, e, onde o módulo tem lista própria, cadastrar a lista do projeto (postos, zonas, inventário). O código que decide "a que divisão pertence" é `divisaoDoProjeto(pid)`.
