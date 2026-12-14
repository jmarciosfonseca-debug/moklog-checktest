-- ============================================================================
-- Moked CheckTest → OLAM · Supabase (Postgres)
-- Rode inteiro no SQL Editor do Supabase (ou via supabase db push).
--
-- Estratégia em duas camadas:
--   1. ct_documentos  — espelho 1:1 do Firestore (um registro por documento, dados em jsonb).
--      É o que a ponte bancoSupabase.js usa. Recebe a migração sem perda e faz as telas
--      copiadas funcionarem no primeiro dia.
--   2. views por módulo — leitura tipada em cima do jsonb, para o OLAM consultar e,
--      quando quiser, materializar em tabelas próprias.
-- ============================================================================

create extension if not exists pgcrypto;

-- ─── 1. Espelho ─────────────────────────────────────────────────────────────
create table if not exists ct_documentos (
  caminho        text primary key,                 -- "equipes/P601", "projects/P601/resumo_fds/2026-12-11"
  colecao        text not null,                    -- "equipes", "projects/P601/resumo_fds"
  projeto        text,                             -- "P601" (2º segmento do caminho, quando houver)
  dados          jsonb not null default '{}'::jsonb,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index if not exists ct_documentos_colecao_idx  on ct_documentos (colecao);
create index if not exists ct_documentos_projeto_idx  on ct_documentos (projeto);
create index if not exists ct_documentos_dados_gin    on ct_documentos using gin (dados jsonb_path_ops);
create index if not exists ct_documentos_data_idx     on ct_documentos ((dados->>'data'));

create or replace function ct_touch() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists ct_documentos_touch on ct_documentos;
create trigger ct_documentos_touch before update on ct_documentos for each row execute function ct_touch();

-- Realtime (para onSnapshot da ponte)
alter publication supabase_realtime add table ct_documentos;

-- ─── 2. Projetos e divisões (tabela própria, pequena e estável) ─────────────
create table if not exists mk_projetos (
  id        text primary key,        -- P601
  nome      text not null,           -- Golgi Cajamar
  curto     text,                    -- Cajamar
  divisao   text not null default 'moklog',  -- moklog | mokpat | mokimp
  cliente   text,                    -- Golgi | Mega | Klog | Jatinox
  turno_inicio_diurno time default '06:00',   -- P606 = 07:00
  ativo     boolean not null default true
);
insert into mk_projetos (id, nome, curto, cliente, turno_inicio_diurno) values
 ('P601','Golgi Cajamar','Cajamar','Golgi','06:00'),
 ('P602','Golgi Mauá','Mauá','Golgi','06:00'),
 ('P604','Golgi Jundiaí','Jundiaí','Golgi','06:00'),
 ('P605','Golgi Dutra','Dutra','Golgi','06:00'),
 ('P606','Golgi Duque de Caxias','Duque','Golgi','07:00'),
 ('P607','Golgi Brasília','Brasília','Golgi','06:00'),
 ('P311A','Mega Curitiba','Curitiba','Mega','06:00'),
 ('P311B','Mega Itajaí','Itajaí','Mega','06:00'),
 ('P505','Klog Guarulhos','Guarulhos','Klog','06:00'),
 ('P260A','Jatinox Unidade A','Jatinox A','Jatinox','06:00'),
 ('P260B','Jatinox Unidade B','Jatinox B','Jatinox','06:00'),
 ('P260C','Jatinox Unidade C','Jatinox C','Jatinox','06:00')
on conflict (id) do update set nome = excluded.nome, curto = excluded.curto, cliente = excluded.cliente, turno_inicio_diurno = excluded.turno_inicio_diurno;

-- ─── 3. Numeração de documentos (substitui runTransaction em "contadores") ──
create table if not exists mk_contadores (chave text primary key, valor integer not null default 0);
create or replace function fn_proximo_numero(p_chave text) returns integer language plpgsql as $$
declare v integer;
begin
  insert into mk_contadores (chave, valor) values (p_chave, 1)
  on conflict (chave) do update set valor = mk_contadores.valor + 1
  returning valor into v;
  return v;
end $$;

-- ─── 4. Views por módulo (leitura tipada do espelho) ────────────────────────
-- Mapa de Equipe diário: equipes/{pid}/mapas/{pid}_{AAAA-MM-DD}_{D|N}  (campos: data, turno, status, postos[], enviadoEm)
create or replace view v_mapas_equipe as
select projeto, (dados->>'data')::date as data, dados->>'turno' as turno, dados->>'status' as status,
       (select p->>'pessoaNome' from jsonb_array_elements(coalesce(dados->'postos','[]')) p where (p->>'lider')::boolean limit 1) as lider,
       jsonb_array_length(coalesce(dados->'postos','[]')) as postos,
       (select count(*) from jsonb_array_elements(coalesce(dados->'postos','[]')) p where p->>'situacao'='falta') as faltas,
       (select count(*) from jsonb_array_elements(coalesce(dados->'postos','[]')) p where p->>'situacao'='ft')    as ft,
       dados->>'enviadoEm' as enviado_em, dados
from ct_documentos where colecao like 'equipes/%/mapas' and dados ? 'data';

-- Ocorrências de energia: energia_ocorrencias/{pid} (dados.eventos[] com inicioQueda/fimQueda em ISO)
create or replace view v_energia_ocorrencias as
select d.projeto, o->>'id' as id, (o->>'inicioQueda')::timestamptz as inicio_queda, (o->>'fimQueda')::timestamptz as fim_queda,
       o->>'setor' as setor,
       extract(epoch from ((o->>'fimQueda')::timestamptz - (o->>'inicioQueda')::timestamptz))/60 as duracao_min,
       case when o->>'fimQueda' is null then 'aberta' else 'encerrada' end as status, o as dados
from ct_documentos d, jsonb_array_elements(coalesce(d.dados->'eventos','[]')) o
where d.colecao = 'energia_ocorrencias';

-- Teste perimetral: perimetral/{pid} (dados.testes[])
create or replace view v_perimetral_testes as
select d.projeto, t->>'id' as id, (t->>'data')::date as data, t->>'turno' as turno, t->>'hora' as hora, t->>'quemFez' as quem_fez,
       t->'zonas' as zonas, jsonb_array_length(coalesce(t->'rondas','[]')) as rondas, t as dados
from ct_documentos d, jsonb_array_elements(coalesce(d.dados->'testes','[]')) t
where d.colecao = 'perimetral';

-- Ambulância: ambulancias/{pid} (dados.registros[])
create or replace view v_ambulancias as
select d.projeto, r->>'id' as id, (r->>'data')::date as data, r->>'horaEntrada' as hora_entrada, r->>'horaSaida' as hora_saida,
       r->>'galpao' as galpao, r->>'motivo' as motivo, r as dados
from ct_documentos d, jsonb_array_elements(coalesce(d.dados->'registros','[]')) r
where d.colecao = 'ambulancias';

-- Visitas técnicas / manutenção da CCO: cco_manutencao/{pid} (dados.registros[])
create or replace view v_visitas_tecnicas as
select d.projeto, i->>'id' as id, (i->>'data')::date as data, i->>'empresa' as empresa, coalesce(i->>'tecnico', i->'tecnicos'->>0) as tecnico,
       (i->>'chegadaEm')::timestamptz as chegada, (i->>'saidaEm')::timestamptz as saida,
       extract(epoch from ((i->>'saidaEm')::timestamptz - (i->>'chegadaEm')::timestamptz))/60 as minutos_no_local,
       i->>'servico' as servico, i->>'origem' as origem, i as dados
from ct_documentos d, jsonb_array_elements(coalesce(d.dados->'registros','[]')) i
where d.colecao = 'cco_manutencao';

-- Tempo de gravação: cftv_gravacao/{pid} (dados.cameras[])
create or replace view v_tempo_gravacao as
select d.projeto, c->>'nome' as camera, (c->>'diasGravacao')::int as dias, c->>'gravacaoDesde' as grava_desde, c->>'gravacaoAte' as grava_ate, c->>'ultimaChecagem' as checado_em, c as dados
from ct_documentos d, jsonb_array_elements(coalesce(d.dados->'cameras','[]')) c
where d.colecao = 'cftv_gravacao';

-- Resumo do fim de semana: projects/{pid}/resumo_fds/{sexta}
create or replace view v_resumo_fds as
select projeto, split_part(caminho,'/',4)::date as sexta, dados->'plantoes' as plantoes, dados
from ct_documentos where colecao like 'projects/%/resumo_fds';

-- Teste semanal arquivado (rascunho de domingo): projects/{pid}/rascunho/teste
create or replace view v_teste_rascunho as
select projeto, dados->>'arquivadoPor' as arquivado_por, dados->>'arquivadoEm' as arquivado_em, dados
from ct_documentos where colecao like 'projects/%/rascunho';

-- ─── 5. Segurança (RLS) ─────────────────────────────────────────────────────
-- O CheckTest usa PIN por projeto e login anônimo; o OLAM tem usuários próprios.
-- Ponto de partida: usuário autenticado lê e grava só os projetos a que tem acesso.
create table if not exists mk_acessos (
  user_id uuid not null references auth.users(id) on delete cascade,
  projeto text not null references mk_projetos(id),
  perfil  text not null default 'lider',   -- lider | cco | gerencial | cliente
  primary key (user_id, projeto)
);
alter table ct_documentos enable row level security;
create policy "le projetos a que tem acesso" on ct_documentos for select to authenticated
  using (projeto is null or exists (select 1 from mk_acessos a where a.user_id = auth.uid() and a.projeto = ct_documentos.projeto));
create policy "grava projetos a que tem acesso" on ct_documentos for insert to authenticated
  with check (projeto is null or exists (select 1 from mk_acessos a where a.user_id = auth.uid() and a.projeto = ct_documentos.projeto));
create policy "atualiza projetos a que tem acesso" on ct_documentos for update to authenticated
  using (projeto is null or exists (select 1 from mk_acessos a where a.user_id = auth.uid() and a.projeto = ct_documentos.projeto));
create policy "gerencial exclui" on ct_documentos for delete to authenticated
  using (exists (select 1 from mk_acessos a where a.user_id = auth.uid() and a.projeto = ct_documentos.projeto and a.perfil = 'gerencial'));
-- Para a importação inicial use a service_role key (ignora RLS).
