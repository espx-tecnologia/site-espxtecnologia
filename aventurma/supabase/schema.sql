-- Aventurma (projeto SOFIA, ESPX) · esquema do banco no Supabase
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode rodar de novo: ele recria as funções.
--
-- Modelo de segurança
--   * Só adulto tem conta (login por código no e-mail). A criança é um perfil dentro da conta do responsável.
--   * Todas as tabelas têm RLS ligado e NENHUMA política: o app não lê nem grava tabela direto.
--   * Tudo passa por funções (RPC) que conferem quem está chamando (auth.uid()) antes de ler ou gravar.
--   * Da criança guardamos só apelido, ano escolar e um avatar (emoji). Sem foto, sobrenome, escola ou local.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tabelas
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  consentimento_em timestamptz,
  consentimento_versao text,
  pin_hash text,
  pin_falhas int not null default 0,
  pin_bloqueado_ate timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists public.criancas (
  id uuid primary key default gen_random_uuid(),
  responsavel_id uuid not null references public.perfis(id) on delete cascade,
  apelido text not null check (char_length(apelido) between 1 and 20),
  ano smallint not null check (ano between 3 and 6),
  avatar text not null default '🦊' check (char_length(avatar) <= 8),
  minutos_dia smallint not null default 20 check (minutos_dia between 5 and 60),
  dias smallint[] not null default '{1,2,3,4,5}',   -- 1 = segunda ... 7 = domingo
  hora_inicio time not null default '08:00',
  hora_fim time not null default '20:00',
  criado_em timestamptz not null default now()
);
create index if not exists criancas_resp_idx on public.criancas(responsavel_id);

create table if not exists public.olimpiadas (
  id uuid primary key default gen_random_uuid(),
  criado_por uuid not null references public.perfis(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 60),
  nome_time text not null check (char_length(nome_time) between 1 and 30),
  mascote text not null default '☀️' check (char_length(mascote) <= 8),
  inicio date not null,
  fim date not null,
  premio text check (char_length(premio) <= 120),
  tema text not null default 'praia',
  criado_em timestamptz not null default now(),
  check (fim >= inicio and fim - inicio <= 62)
);
-- v2: ambiente do mapa da trilha (praia, parque, floresta, espaco)
alter table public.olimpiadas add column if not exists tema text not null default 'praia';
-- temporizador por pergunta, em segundos (0 = desligado). Ligado pelo responsável na criação.
alter table public.olimpiadas add column if not exists temporizador smallint not null default 0;

create table if not exists public.olimpiada_topicos (
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  topico_id text not null check (topico_id ~ '^[a-z]{2,4}-[0-9]-[a-z0-9-]{2,40}$'),
  primary key (olimpiada_id, topico_id)
);

create table if not exists public.olimpiada_familias (
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  responsavel_id uuid not null references public.perfis(id) on delete cascade,
  papel text not null check (papel in ('dono','membro')),
  status text not null check (status in ('pendente','aprovada')),
  criado_em timestamptz not null default now(),
  primary key (olimpiada_id, responsavel_id)
);

create table if not exists public.olimpiada_criancas (
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  crianca_id uuid not null references public.criancas(id) on delete cascade,
  status text not null check (status in ('pendente','aprovada')),
  criado_em timestamptz not null default now(),
  primary key (olimpiada_id, crianca_id)
);

create table if not exists public.convites (
  codigo text primary key,
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  criado_por uuid not null references public.perfis(id) on delete cascade,
  expira_em timestamptz not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.sessoes (
  id uuid primary key default gen_random_uuid(),
  crianca_id uuid not null references public.criancas(id) on delete cascade,
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  inicio timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  segundos int not null default 0,
  encerrada bool not null default false
);
create index if not exists sessoes_crianca_idx on public.sessoes(crianca_id, inicio);

create table if not exists public.respostas (
  id bigint generated always as identity primary key,
  sessao_id uuid not null references public.sessoes(id) on delete cascade,
  crianca_id uuid not null references public.criancas(id) on delete cascade,
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  questao_id text not null check (char_length(questao_id) <= 80),
  topico_id text not null check (char_length(topico_id) <= 60),
  acertou bool not null,
  revisao bool not null default false,
  pontos smallint not null default 0,
  dia date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  criado_em timestamptz not null default now()
);
create index if not exists respostas_crianca_idx on public.respostas(crianca_id, olimpiada_id, dia);
create index if not exists respostas_questao_idx on public.respostas(crianca_id, questao_id);
alter table public.respostas add column if not exists no_tempo bool not null default true;

create table if not exists public.alertas (
  id bigint generated always as identity primary key,
  crianca_id uuid not null references public.criancas(id) on delete cascade,
  motivo text not null check (char_length(motivo) <= 200),
  lido bool not null default false,
  criado_em timestamptz not null default now()
);

-- v2: mural do time. Só mensagens prontas (código de uma lista fixa), nunca texto livre: sem contato aberto entre crianças nem com adultos de fora da família.
create table if not exists public.mensagens (
  id bigint generated always as identity primary key,
  olimpiada_id uuid not null references public.olimpiadas(id) on delete cascade,
  de_crianca uuid references public.criancas(id) on delete cascade,
  de_responsavel uuid not null references public.perfis(id) on delete cascade,
  para_crianca uuid references public.criancas(id) on delete cascade,
  codigo text not null check (char_length(codigo) <= 30),
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_olimp_idx on public.mensagens(olimpiada_id, criado_em desc);

-- RLS ligado e sem políticas: acesso direto às tabelas fica proibido para o app.
alter table public.perfis enable row level security;
alter table public.criancas enable row level security;
alter table public.olimpiadas enable row level security;
alter table public.olimpiada_topicos enable row level security;
alter table public.olimpiada_familias enable row level security;
alter table public.olimpiada_criancas enable row level security;
alter table public.convites enable row level security;
alter table public.sessoes enable row level security;
alter table public.respostas enable row level security;
alter table public.alertas enable row level security;
alter table public.mensagens enable row level security;
revoke all on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------- regras do jogo (constantes)
-- Pontos: 10 por questão tentada, +5 se acertou de primeira, +5 quando acerta uma revisão.
-- Para o time, cada criança conta até 150 pontos por dia (constância vale mais que maratona).
-- Meta pessoal: 100 pontos por dia liberado pelo responsável dentro do período da Olimpíada.
-- Etapas do time: Bronze 20%, Prata 40%, Ouro 60%, Pódio 80% da meta do time.
create or replace function public._teto_dia() returns int language sql immutable as $$ select 150 $$;
create or replace function public._meta_dia() returns int language sql immutable as $$ select 100 $$;
create or replace function public._hoje() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create or replace function public._agora_hora() returns time language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::time $$;

create or replace function public._uid() returns uuid language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'nao_autenticado' using errcode = '28000'; end if;
  return u;
end $$;

create or replace function public._exige_perfil() returns uuid language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._uid();
begin
  if not exists (select 1 from perfis where id = u and consentimento_em is not null) then
    raise exception 'perfil_incompleto';
  end if;
  return u;
end $$;

create or replace function public._minha_crianca(c uuid) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from criancas where id = c and responsavel_id = public._uid()) then
    raise exception 'crianca_nao_encontrada';
  end if;
end $$;

create or replace function public._familia_aprovada(o uuid, u uuid) returns bool language sql stable security definer set search_path = public as $$
  select exists (select 1 from olimpiada_familias where olimpiada_id = o and responsavel_id = u and status = 'aprovada')
$$;

create or replace function public._dono(o uuid, u uuid) returns bool language sql stable security definer set search_path = public as $$
  select exists (select 1 from olimpiada_familias where olimpiada_id = o and responsavel_id = u and papel = 'dono')
$$;

-- dias liberados de uma criança entre duas datas
create or replace function public._dias_liberados(c uuid, d1 date, d2 date) returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from generate_series(d1, d2, interval '1 day') g(d), criancas k
  where k.id = c and extract(isodow from g.d)::smallint = any(k.dias)
$$;

-- pontos que contam para o time (teto diário), por criança, numa olimpíada
create or replace function public._pontos_time(o uuid, c uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(least(p, public._teto_dia())), 0)::int
  from (select dia, sum(pontos) p from respostas where olimpiada_id = o and crianca_id = c group by dia) x
$$;

create or replace function public._dias_semana(c uuid) returns int language sql stable security definer set search_path = public as $$
  select count(distinct dia)::int from respostas
  where crianca_id = c and dia >= date_trunc('week', public._hoje())::date
$$;

create or replace function public._segundos_hoje(c uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(segundos), 0)::int from sessoes
  where crianca_id = c and (inicio at time zone 'America/Sao_Paulo')::date = public._hoje()
$$;

-- olimpíada em andamento (ou a mais recente encerrada há até 7 dias) da criança
create or replace function public._olimpiada_atual(c uuid) returns uuid language sql stable security definer set search_path = public as $$
  select o.id from olimpiadas o join olimpiada_criancas oc on oc.olimpiada_id = o.id and oc.crianca_id = c and oc.status = 'aprovada'
  where o.inicio <= public._hoje() and o.fim >= public._hoje() - 7
  order by (o.fim >= public._hoje()) desc, o.inicio desc limit 1
$$;

-- pode estudar agora? devolve null se pode, ou o motivo
create or replace function public._bloqueio(c uuid) returns text language plpgsql stable security definer set search_path = public as $$
declare k criancas; o uuid; fimo date; inicioo date;
begin
  select * into k from criancas where id = c;
  if not (extract(isodow from public._hoje())::smallint = any(k.dias)) then return 'dia'; end if;
  if public._agora_hora() < k.hora_inicio or public._agora_hora() >= k.hora_fim then return 'horario'; end if;
  if public._segundos_hoje(c) >= k.minutos_dia * 60 then return 'tempo'; end if;
  o := public._olimpiada_atual(c);
  if o is null then return 'sem_olimpiada'; end if;
  select inicio, fim into inicioo, fimo from olimpiadas where id = o;
  if fimo < public._hoje() then return 'encerrada'; end if;
  return null;
end $$;

-- ---------------------------------------------------------------- conta do responsável
create or replace function public.salvar_perfil(p_nome text, p_aceito bool) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid();
begin
  if not p_aceito then raise exception 'consentimento_obrigatorio'; end if;
  insert into perfis (id, nome, consentimento_em, consentimento_versao)
  values (u, trim(p_nome), now(), 'v1-2026-11-30')
  on conflict (id) do update set nome = excluded.nome,
    consentimento_em = coalesce(perfis.consentimento_em, excluded.consentimento_em),
    consentimento_versao = coalesce(perfis.consentimento_versao, excluded.consentimento_versao);
  return public.meu_painel();
end $$;

create or replace function public.definir_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := public._exige_perfil();
begin
  if p_pin !~ '^[0-9]{4}$' then raise exception 'pin_invalido'; end if;
  update perfis set pin_hash = crypt(p_pin, gen_salt('bf')), pin_falhas = 0, pin_bloqueado_ate = null where id = u;
end $$;

create or replace function public.verificar_pin(p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := public._exige_perfil(); p perfis;
begin
  select * into p from perfis where id = u;
  if p.pin_hash is null then return json_build_object('ok', false, 'motivo', 'sem_pin'); end if;
  if p.pin_bloqueado_ate is not null and p.pin_bloqueado_ate > now() then
    return json_build_object('ok', false, 'motivo', 'bloqueado', 'ate', p.pin_bloqueado_ate);
  end if;
  if crypt(p_pin, p.pin_hash) = p.pin_hash then
    update perfis set pin_falhas = 0, pin_bloqueado_ate = null where id = u;
    return json_build_object('ok', true);
  end if;
  update perfis set pin_falhas = pin_falhas + 1,
    pin_bloqueado_ate = case when pin_falhas + 1 >= 5 then now() + interval '5 minutes' else null end
  where id = u;
  update perfis set pin_falhas = 0 where id = u and pin_bloqueado_ate is not null;
  return json_build_object('ok', false, 'motivo', 'errado');
end $$;

create or replace function public.meu_painel() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); r json;
begin
  select json_build_object(
    'perfil', (select json_build_object('nome', p.nome, 'consentimento_em', p.consentimento_em, 'pin', p.pin_hash is not null) from perfis p where p.id = u),
    'criancas', coalesce((select json_agg(json_build_object(
        'id', k.id, 'apelido', k.apelido, 'ano', k.ano, 'avatar', k.avatar, 'minutos_dia', k.minutos_dia,
        'dias', k.dias, 'hora_inicio', to_char(k.hora_inicio, 'HH24:MI'), 'hora_fim', to_char(k.hora_fim, 'HH24:MI'),
        'segundos_hoje', public._segundos_hoje(k.id),
        'segundos_semana', (select coalesce(sum(segundos),0) from sessoes s where s.crianca_id = k.id and (s.inicio at time zone 'America/Sao_Paulo')::date >= date_trunc('week', public._hoje())::date),
        'dias_semana', public._dias_semana(k.id),
        'olimpiada_atual', public._olimpiada_atual(k.id)
      ) order by k.criado_em) from criancas k where k.responsavel_id = u), '[]'::json),
    'olimpiadas', coalesce((select json_agg(json_build_object(
        'id', o.id, 'titulo', o.titulo, 'nome_time', o.nome_time, 'mascote', o.mascote, 'tema', o.tema, 'temporizador', o.temporizador, 'inicio', o.inicio, 'fim', o.fim,
        'papel', f.papel, 'status', f.status,
        'pendentes', case when f.papel = 'dono' then (select count(*) from olimpiada_familias x where x.olimpiada_id = o.id and x.status = 'pendente')
                          + (select count(*) from olimpiada_criancas y where y.olimpiada_id = o.id and y.status = 'pendente'
                             and exists (select 1 from olimpiada_familias z where z.olimpiada_id = o.id and z.status = 'aprovada'
                                         and z.responsavel_id = (select responsavel_id from criancas where id = y.crianca_id))) else 0 end
      ) order by o.inicio desc) from olimpiadas o join olimpiada_familias f on f.olimpiada_id = o.id and f.responsavel_id = u), '[]'::json),
    'alertas', coalesce((select json_agg(json_build_object('id', a.id, 'crianca', k.apelido, 'motivo', a.motivo, 'criado_em', a.criado_em) order by a.criado_em desc)
        from alertas a join criancas k on k.id = a.crianca_id where k.responsavel_id = u and not a.lido), '[]'::json),
    'hoje', public._hoje()
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------- crianças
create or replace function public.salvar_crianca(p_id uuid, p_apelido text, p_ano int, p_avatar text,
  p_minutos int, p_dias int[], p_hora_inicio text, p_hora_fim text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); novo uuid; d int[];
begin
  select array_agg(distinct x order by x) into d from unnest(p_dias) x where x between 1 and 7;
  if p_hora_inicio::time >= p_hora_fim::time then raise exception 'horario_invalido'; end if;
  if p_id is null then
    if (select count(*) from criancas where responsavel_id = u) >= 6 then raise exception 'limite_criancas'; end if;
    insert into criancas (responsavel_id, apelido, ano, avatar, minutos_dia, dias, hora_inicio, hora_fim)
    values (u, trim(p_apelido), p_ano, p_avatar, p_minutos, coalesce(d, '{}'), p_hora_inicio::time, p_hora_fim::time)
    returning id into novo;
    return novo;
  end if;
  perform public._minha_crianca(p_id);
  update criancas set apelido = trim(p_apelido), ano = p_ano, avatar = p_avatar, minutos_dia = p_minutos,
    dias = coalesce(d, '{}'), hora_inicio = p_hora_inicio::time, hora_fim = p_hora_fim::time where id = p_id;
  return p_id;
end $$;

create or replace function public.remover_crianca(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._minha_crianca(p_id);
  delete from criancas where id = p_id;
end $$;

-- resumo para o responsável
create or replace function public.resumo_crianca(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare r json;
begin
  perform public._minha_crianca(p_id);
  select json_build_object(
    'por_topico', coalesce((select json_agg(json_build_object('topico', topico_id, 'tentativas', n, 'acertos', a, 'ultima', ult) order by ult desc)
        from (select topico_id, count(*) n, count(*) filter (where acertou) a, max(dia) ult from respostas where crianca_id = p_id and not revisao group by topico_id) t), '[]'::json),
    'dias', coalesce((select json_agg(json_build_object('dia', dia, 'segundos', s, 'questoes', q) order by dia desc)
        from (select x.dia, x.s, (select count(*) from respostas r where r.crianca_id = p_id and r.dia = x.dia) q
              from (select (se.inicio at time zone 'America/Sao_Paulo')::date dia, sum(se.segundos) s
                    from sessoes se where se.crianca_id = p_id and se.inicio > now() - interval '28 days' group by 1) x) d), '[]'::json)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------- olimpíadas
create or replace function public._checa_topicos(p_topicos text[]) returns void language plpgsql stable security definer set search_path = public as $$
declare n int;
begin
  if p_topicos is null or array_length(p_topicos, 1) is null then raise exception 'sem_topicos'; end if;
  if array_length(p_topicos, 1) > 60 then raise exception 'topicos_demais'; end if;
  -- v3: só assuntos que existem e estão ligados no console
  if exists (select 1 from unnest(p_topicos) t where not exists (select 1 from topicos tp join materias m on m.id = tp.materia
             where tp.id = t and tp.ativo and m.ativa)) then raise exception 'topico_desligado'; end if;
  select count(distinct split_part(t, '-', 1)) into n from unnest(p_topicos) t;
  if n > 4 then raise exception 'materias_demais'; end if;
end $$;

-- só 0 (desligado) ou 30 segundos por enquanto
create or replace function public._temporizador(t int) returns smallint language sql immutable as $$
  select case when t is null then null when t > 0 then 30 else 0 end::smallint $$;

create or replace function public._tema(t text) returns text language sql immutable as $$
  select case when t in ('praia', 'parque', 'floresta', 'espaco') then t else 'praia' end
$$;

drop function if exists public.criar_olimpiada(text, text, text, date, date, text, text[], uuid[]);
drop function if exists public.criar_olimpiada(text, text, text, date, date, text, text[], uuid[], text);
create or replace function public.criar_olimpiada(p_titulo text, p_nome_time text, p_mascote text, p_inicio date, p_fim date,
  p_premio text, p_topicos text[], p_criancas uuid[], p_tema text default 'praia', p_temporizador int default 0) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); o uuid; c uuid;
begin
  perform public._checa_topicos(p_topicos);
  if p_fim < p_inicio or p_fim - p_inicio < 6 then raise exception 'periodo_invalido'; end if;
  if p_inicio < public._hoje() - 1 then raise exception 'periodo_invalido'; end if;
  insert into olimpiadas (criado_por, titulo, nome_time, mascote, inicio, fim, premio, tema, temporizador)
  values (u, trim(p_titulo), trim(p_nome_time), p_mascote, p_inicio, p_fim, nullif(trim(p_premio), ''), public._tema(p_tema), public._temporizador(p_temporizador)) returning id into o;
  insert into olimpiada_topicos select o, t from unnest(p_topicos) t on conflict do nothing;
  insert into olimpiada_familias values (o, u, 'dono', 'aprovada', now());
  foreach c in array coalesce(p_criancas, '{}') loop
    perform public._minha_crianca(c);
    insert into olimpiada_criancas values (o, c, 'aprovada', now()) on conflict do nothing;
  end loop;
  return o;
end $$;

drop function if exists public.editar_olimpiada(uuid, text, text, text, date, text, text[]);
drop function if exists public.editar_olimpiada(uuid, text, text, text, date, text, text[], text);
create or replace function public.editar_olimpiada(p_id uuid, p_titulo text, p_nome_time text, p_mascote text, p_fim date,
  p_premio text, p_topicos text[], p_tema text default null, p_temporizador int default null) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); ini date;
begin
  if not public._dono(p_id, u) then raise exception 'so_dono'; end if;
  perform public._checa_topicos(p_topicos);
  select inicio into ini from olimpiadas where id = p_id;
  if p_fim < ini + 6 or p_fim - ini > 62 then raise exception 'periodo_invalido'; end if;
  update olimpiadas set titulo = trim(p_titulo), nome_time = trim(p_nome_time), mascote = p_mascote, fim = p_fim,
    premio = nullif(trim(p_premio), ''), tema = coalesce(public._tema(p_tema), tema),
    temporizador = coalesce(public._temporizador(p_temporizador), temporizador) where id = p_id;
  delete from olimpiada_topicos where olimpiada_id = p_id and topico_id <> all(p_topicos);
  insert into olimpiada_topicos select p_id, t from unnest(p_topicos) t on conflict do nothing;
end $$;

create or replace function public.excluir_olimpiada(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public._dono(p_id, public._exige_perfil()) then raise exception 'so_dono'; end if;
  delete from olimpiadas where id = p_id;
end $$;

create or replace function public.gerar_convite(p_olimpiada uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := public._exige_perfil(); c text;
begin
  if not public._dono(p_olimpiada, u) then raise exception 'so_dono'; end if;
  select codigo into c from convites where olimpiada_id = p_olimpiada and expira_em > now() + interval '2 days' order by criado_em desc limit 1;
  if c is not null then return c; end if;
  -- 10 caracteres sem letras ambíguas
  select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + (get_byte(b, i) % 31), 1), '')
    into c from (select gen_random_bytes(10) b) x, generate_series(0, 9) i;
  insert into convites values (c, p_olimpiada, u, now() + interval '14 days', now());
  return c;
end $$;

-- prévia do convite: pode ser vista antes do login, mostra só o necessário
create or replace function public.ver_convite(p_codigo text) returns json
language plpgsql security definer set search_path = public as $$
declare cv convites; o olimpiadas; dono text; meu text;
begin
  select * into cv from convites where codigo = lower(trim(p_codigo));
  if cv is null or cv.expira_em < now() then return json_build_object('valido', false); end if;
  select * into o from olimpiadas where id = cv.olimpiada_id;
  select split_part(nome, ' ', 1) into dono from perfis where id = cv.criado_por;
  if auth.uid() is not null then
    select status into meu from olimpiada_familias where olimpiada_id = o.id and responsavel_id = auth.uid();
  end if;
  return json_build_object('valido', true, 'olimpiada', o.id, 'titulo', o.titulo, 'nome_time', o.nome_time, 'mascote', o.mascote, 'tema', o.tema, 'temporizador', o.temporizador,
    'inicio', o.inicio, 'fim', o.fim, 'dono', dono, 'meu_status', meu,
    'topicos', (select json_agg(topico_id) from olimpiada_topicos where olimpiada_id = o.id),
    'familias', (select count(*) from olimpiada_familias where olimpiada_id = o.id and status = 'aprovada'));
end $$;

create or replace function public.aceitar_convite(p_codigo text, p_criancas uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); cv convites; c uuid; st text;
begin
  select * into cv from convites where codigo = lower(trim(p_codigo));
  if cv is null or cv.expira_em < now() then raise exception 'convite_invalido'; end if;
  insert into olimpiada_familias values (cv.olimpiada_id, u, 'membro', 'pendente', now()) on conflict do nothing;
  select status into st from olimpiada_familias where olimpiada_id = cv.olimpiada_id and responsavel_id = u;
  foreach c in array coalesce(p_criancas, '{}') loop
    perform public._minha_crianca(c);
    insert into olimpiada_criancas values (cv.olimpiada_id, c, case when public._dono(cv.olimpiada_id, u) then 'aprovada' else 'pendente' end, now())
    on conflict do nothing;
  end loop;
  return cv.olimpiada_id;
end $$;

-- o responsável coloca (ou tira) os próprios filhos numa olimpíada da qual participa
create or replace function public.definir_criancas_na_olimpiada(p_olimpiada uuid, p_criancas uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); c uuid;
begin
  if not exists (select 1 from olimpiada_familias where olimpiada_id = p_olimpiada and responsavel_id = u) then raise exception 'nao_participa'; end if;
  delete from olimpiada_criancas oc using criancas k
   where oc.olimpiada_id = p_olimpiada and k.id = oc.crianca_id and k.responsavel_id = u and oc.crianca_id <> all(coalesce(p_criancas, '{}'));
  foreach c in array coalesce(p_criancas, '{}') loop
    perform public._minha_crianca(c);
    insert into olimpiada_criancas values (p_olimpiada, c, case when public._dono(p_olimpiada, u) then 'aprovada' else 'pendente' end, now())
    on conflict do nothing;
  end loop;
end $$;

-- o dono aprova (ou recusa) uma família; aprovar a família aprova as crianças que ela inscreveu
create or replace function public.decidir_familia(p_olimpiada uuid, p_responsavel uuid, p_aprovar bool) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil();
begin
  if not public._dono(p_olimpiada, u) then raise exception 'so_dono'; end if;
  if p_responsavel = u then raise exception 'nao_pode_si_mesmo'; end if;
  if p_aprovar then
    update olimpiada_familias set status = 'aprovada' where olimpiada_id = p_olimpiada and responsavel_id = p_responsavel;
    update olimpiada_criancas oc set status = 'aprovada' from criancas k
     where oc.olimpiada_id = p_olimpiada and k.id = oc.crianca_id and k.responsavel_id = p_responsavel;
  else
    delete from olimpiada_criancas oc using criancas k
     where oc.olimpiada_id = p_olimpiada and k.id = oc.crianca_id and k.responsavel_id = p_responsavel;
    delete from olimpiada_familias where olimpiada_id = p_olimpiada and responsavel_id = p_responsavel;
  end if;
end $$;

create or replace function public.decidir_crianca(p_olimpiada uuid, p_crianca uuid, p_aprovar bool) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public._dono(p_olimpiada, public._exige_perfil()) then raise exception 'so_dono'; end if;
  if p_aprovar then
    update olimpiada_criancas set status = 'aprovada' where olimpiada_id = p_olimpiada and crianca_id = p_crianca;
  else
    delete from olimpiada_criancas where olimpiada_id = p_olimpiada and crianca_id = p_crianca;
  end if;
end $$;

-- sair da olimpíada (membro) ou remover família (dono)
create or replace function public.sair_da_olimpiada(p_olimpiada uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil();
begin
  if public._dono(p_olimpiada, u) then raise exception 'dono_nao_sai'; end if;
  delete from olimpiada_criancas oc using criancas k where oc.olimpiada_id = p_olimpiada and k.id = oc.crianca_id and k.responsavel_id = u;
  delete from olimpiada_familias where olimpiada_id = p_olimpiada and responsavel_id = u;
end $$;

-- placar do time (mesma conta para pais e crianças)
create or replace function public._placar(o uuid) returns json language plpgsql stable security definer set search_path = public as $$
declare ol olimpiadas; r json;
begin
  select * into ol from olimpiadas where id = o;
  with ks as (
    select k.id, k.apelido, k.avatar, k.ano, k.responsavel_id,
      public._pontos_time(o, k.id) pontos,
      public._dias_liberados(k.id, greatest(ol.inicio, k.criado_em::date), ol.fim) * public._meta_dia() meta,
      public._dias_semana(k.id) dias_semana,
      exists (select 1 from respostas x where x.crianca_id = k.id and x.olimpiada_id = o and x.dia = public._hoje()) jogou_hoje,
      (select count(*) from generate_series(date_trunc('week', public._hoje())::date, date_trunc('week', public._hoje())::date + 6, interval '1 day') g(d)
        where extract(isodow from g.d)::smallint = any(k.dias)) meta_semana
    from olimpiada_criancas oc join criancas k on k.id = oc.crianca_id
    where oc.olimpiada_id = o and oc.status = 'aprovada')
  select json_build_object(
    'pontos', coalesce(sum(pontos), 0), 'meta', greatest(coalesce(sum(meta), 0), 1),
    'criancas', coalesce(json_agg(json_build_object('id', id, 'apelido', apelido, 'avatar', avatar, 'ano', ano, 'responsavel', responsavel_id,
       'pontos', pontos, 'meta', meta, 'dias_semana', dias_semana, 'meta_semana', meta_semana, 'hoje', jogou_hoje) order by apelido), '[]'::json))
  into r from ks;
  return r;
end $$;

create or replace function public.painel_olimpiada(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); o olimpiadas; dono bool; st text; placar json;
begin
  select status into st from olimpiada_familias where olimpiada_id = p_id and responsavel_id = u;
  if st is null then raise exception 'nao_participa'; end if;
  select * into o from olimpiadas where id = p_id;
  dono := public._dono(p_id, u);
  if st <> 'aprovada' then
    return json_build_object('id', o.id, 'titulo', o.titulo, 'nome_time', o.nome_time, 'mascote', o.mascote, 'tema', o.tema, 'temporizador', o.temporizador, 'inicio', o.inicio, 'fim', o.fim, 'status', st);
  end if;
  placar := public._placar(p_id);
  return json_build_object(
    'id', o.id, 'titulo', o.titulo, 'nome_time', o.nome_time, 'mascote', o.mascote, 'tema', o.tema, 'temporizador', o.temporizador, 'inicio', o.inicio, 'fim', o.fim,
    'premio', o.premio, 'status', st, 'dono', dono, 'hoje', public._hoje(),
    'topicos', (select coalesce(json_agg(topico_id order by topico_id), '[]'::json) from olimpiada_topicos where olimpiada_id = p_id),
    'placar', placar,
    'familias', (select json_agg(json_build_object('id', f.responsavel_id, 'nome', p.nome, 'papel', f.papel, 'status', f.status, 'eu', f.responsavel_id = u,
        'criancas', (select coalesce(json_agg(json_build_object('id', k.id, 'apelido', k.apelido, 'avatar', k.avatar, 'ano', k.ano, 'status', oc.status) order by k.apelido), '[]'::json)
                     from olimpiada_criancas oc join criancas k on k.id = oc.crianca_id where oc.olimpiada_id = p_id and k.responsavel_id = f.responsavel_id)
      ) order by f.papel, p.nome)
      from olimpiada_familias f join perfis p on p.id = f.responsavel_id
      where f.olimpiada_id = p_id and (f.status = 'aprovada' or dono or f.responsavel_id = u))
  );
end $$;

-- ---------------------------------------------------------------- modo criança
create or replace function public.estado_crianca(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare k criancas; o uuid; ol olimpiadas; placar json; meus int;
begin
  perform public._minha_crianca(p_id);
  select * into k from criancas where id = p_id;
  o := public._olimpiada_atual(p_id);
  if o is not null then
    select * into ol from olimpiadas where id = o;
    placar := public._placar(o);
    -- a criança vê o time (apelido, avatar, dias da semana) e só os PRÓPRIOS pontos: nada de ranking entre amigas
    placar := json_build_object('pontos', placar->'pontos', 'meta', placar->'meta',
      'criancas', (select json_agg(json_build_object('id', e->'id', 'apelido', e->'apelido', 'avatar', e->'avatar',
                     'dias_semana', e->'dias_semana', 'meta_semana', e->'meta_semana', 'hoje', e->'hoje', 'eu', (e->>'id')::uuid = p_id))
                   from json_array_elements(placar->'criancas') e));
    meus := public._pontos_time(o, p_id);
  end if;
  return json_build_object(
    'crianca', json_build_object('id', k.id, 'apelido', k.apelido, 'avatar', k.avatar, 'ano', k.ano, 'minutos_dia', k.minutos_dia,
                                 'dias', k.dias, 'hora_inicio', to_char(k.hora_inicio, 'HH24:MI'), 'hora_fim', to_char(k.hora_fim, 'HH24:MI')),
    'segundos_hoje', public._segundos_hoje(p_id),
    'bloqueio', public._bloqueio(p_id),
    'hoje', public._hoje(),
    'olimpiada', case when o is null then null else json_build_object('id', ol.id, 'titulo', ol.titulo, 'nome_time', ol.nome_time, 'mascote', ol.mascote, 'tema', ol.tema, 'temporizador', ol.temporizador,
        'inicio', ol.inicio, 'fim', ol.fim, 'encerrada', ol.fim < public._hoje(),
        'premio', case when ol.fim < public._hoje() then ol.premio end,
        'topicos', (select json_agg(topico_id) from olimpiada_topicos where olimpiada_id = o),
        'placar', placar, 'meus_pontos', meus, 'meus_pontos_hoje', (select coalesce(sum(pontos),0) from respostas where crianca_id = p_id and olimpiada_id = o and dia = public._hoje()),
        'destaques', case when ol.fim < public._hoje() then public._destaques(o) end) end
  );
end $$;

-- destaques do fim do mês: cada criança ganha um, ninguém fica em último
create or replace function public._destaques(o uuid) returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  with base as (
    select oc.crianca_id id, k.apelido, k.avatar,
      (select count(distinct dia) from respostas x where x.crianca_id = oc.crianca_id and x.olimpiada_id = o) dias,
      (select count(*) from respostas x where x.crianca_id = oc.crianca_id and x.olimpiada_id = o and not revisao) questoes,
      (select count(*) from respostas x where x.crianca_id = oc.crianca_id and x.olimpiada_id = o and revisao and acertou) revisoes,
      (select count(distinct split_part(topico_id, '-', 1)) from respostas x where x.crianca_id = oc.crianca_id and x.olimpiada_id = o) materias
    from olimpiada_criancas oc join criancas k on k.id = oc.crianca_id where oc.olimpiada_id = o and oc.status = 'aprovada'
  ) select coalesce(json_agg(json_build_object('id', id, 'apelido', apelido, 'avatar', avatar, 'dias', dias, 'questoes', questoes,
      'revisoes', revisoes, 'materias', materias) order by apelido), '[]'::json) into r from base;
  return r;
end $$;

create or replace function public.iniciar_sessao(p_crianca uuid) returns json
language plpgsql security definer set search_path = public as $$
declare k criancas; b text; o uuid; s uuid;
begin
  perform public._minha_crianca(p_crianca);
  b := public._bloqueio(p_crianca);
  if b is not null then return json_build_object('ok', false, 'bloqueio', b); end if;
  select * into k from criancas where id = p_crianca;
  o := public._olimpiada_atual(p_crianca);
  update sessoes set encerrada = true where crianca_id = p_crianca and not encerrada;
  insert into sessoes (crianca_id, olimpiada_id) values (p_crianca, o) returning id into s;
  return json_build_object('ok', true, 'sessao', s,
    'segundos_restantes', k.minutos_dia * 60 - public._segundos_hoje(p_crianca),
    'topicos', (select json_agg(topico_id) from olimpiada_topicos where olimpiada_id = o),
    -- revisão: errou de primeira há 2 dias ou mais e ainda não acertou numa revisão
    'revisoes', (select coalesce(json_agg(q), '[]'::json) from (
        select r.questao_id q from respostas r
        where r.crianca_id = p_crianca and not r.revisao and not r.acertou and r.dia <= public._hoje() - 2
          and not exists (select 1 from respostas r2 where r2.crianca_id = p_crianca and r2.questao_id = r.questao_id and r2.revisao and r2.acertou)
        group by r.questao_id order by min(r.dia) limit 3) t),
    'recentes', (select coalesce(json_agg(distinct questao_id), '[]'::json) from respostas
        where crianca_id = p_crianca and dia > public._hoje() - 21)
  );
end $$;

drop function if exists public.registrar_resposta(uuid, text, text, bool, bool);
-- p_no_tempo: com temporizador ligado, resposta depois do tempo vale cerca de metade
-- (5 por tentar + 3 se acertar de primeira; revisão certa 3). Sem temporizador, é sempre true.
create or replace function public.registrar_resposta(p_sessao uuid, p_questao text, p_topico text, p_acertou bool, p_revisao bool, p_no_tempo bool default true) returns json
language plpgsql security definer set search_path = public as $$
declare s sessoes; k criancas; pts int := 0; seg int; restante int; atrasou bool;
begin
  select * into s from sessoes where id = p_sessao;
  if s is null then raise exception 'sessao_invalida'; end if;
  perform public._minha_crianca(s.crianca_id);
  select * into k from criancas where id = s.crianca_id;
  -- tempo: conta do início até agora, sem contar pausas maiores que 3 minutos entre respostas
  seg := s.segundos + least(extract(epoch from now() - s.ultimo)::int, 180);
  update sessoes set segundos = seg, ultimo = now() where id = p_sessao;
  restante := k.minutos_dia * 60 - public._segundos_hoje(s.crianca_id);
  if s.encerrada or restante < -60 then
    return json_build_object('ok', false, 'bloqueio', 'tempo', 'pontos', 0, 'segundos_restantes', greatest(restante, 0));
  end if;
  -- uma questão só pontua uma vez por dia (evita repetir a mesma para somar pontos)
  atrasou := not coalesce(p_no_tempo, true) and coalesce((select temporizador from olimpiadas where id = s.olimpiada_id), 0) > 0;
  if p_revisao then
    pts := case when not p_acertou then 0 when atrasou then 3 else 5 end;
  elsif not exists (select 1 from respostas where crianca_id = s.crianca_id and questao_id = p_questao and dia = public._hoje()) then
    pts := case when atrasou then 5 + case when p_acertou then 3 else 0 end
                else 10 + case when p_acertou then 5 else 0 end end;
  end if;
  insert into respostas (sessao_id, crianca_id, olimpiada_id, questao_id, topico_id, acertou, revisao, pontos, no_tempo)
  values (p_sessao, s.crianca_id, s.olimpiada_id, p_questao, p_topico, p_acertou, p_revisao, pts, not atrasou);
  return json_build_object('ok', true, 'pontos', pts, 'segundos_restantes', greatest(restante, 0));
end $$;

create or replace function public.encerrar_sessao(p_sessao uuid) returns json
language plpgsql security definer set search_path = public as $$
declare s sessoes;
begin
  select * into s from sessoes where id = p_sessao;
  if s is null then raise exception 'sessao_invalida'; end if;
  perform public._minha_crianca(s.crianca_id);
  if not s.encerrada then
    update sessoes set segundos = s.segundos + least(extract(epoch from now() - s.ultimo)::int, 180), ultimo = now(), encerrada = true where id = p_sessao;
  end if;
  return json_build_object('ok', true,
    'pontos', (select coalesce(sum(pontos),0) from respostas where sessao_id = p_sessao),
    'questoes', (select count(*) from respostas where sessao_id = p_sessao));
end $$;

create or replace function public.criar_alerta(p_crianca uuid, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._minha_crianca(p_crianca);
  insert into alertas (crianca_id, motivo) values (p_crianca, left(p_motivo, 200));
end $$;

create or replace function public.marcar_alerta_lido(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update alertas a set lido = true from criancas k where a.id = p_id and k.id = a.crianca_id and k.responsavel_id = public._uid();
end $$;

-- ---------------------------------------------------------------- mural do time (v2)
-- Só mensagens prontas. Limite de 10 por dia por autor e sem repetir a mesma mensagem para a mesma pessoa no dia.
create or replace function public._codigos_mural() returns text[] language sql immutable as $$
  select array['bora','te_espero','mandou_bem','parabens_time','falta_pouco','valeu','juntos','fiz_minha_parte','sticker_fogo','sticker_palmas','sticker_estrela','sticker_foguete','sticker_coracao','sticker_forca']
$$;

create or replace function public.enviar_incentivo(p_olimpiada uuid, p_de_crianca uuid, p_para uuid, p_codigo text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); n int;
begin
  if not public._familia_aprovada(p_olimpiada, u) then raise exception 'nao_participa'; end if;
  if p_codigo <> all(public._codigos_mural()) then raise exception 'codigo_invalido'; end if;
  if p_de_crianca is not null then
    perform public._minha_crianca(p_de_crianca);
    if not exists (select 1 from olimpiada_criancas where olimpiada_id = p_olimpiada and crianca_id = p_de_crianca and status = 'aprovada') then raise exception 'nao_participa'; end if;
  end if;
  if p_para is not null and (p_para is not distinct from p_de_crianca
     or not exists (select 1 from olimpiada_criancas where olimpiada_id = p_olimpiada and crianca_id = p_para and status = 'aprovada')) then
    raise exception 'crianca_nao_encontrada';
  end if;
  if exists (select 1 from mensagens where olimpiada_id = p_olimpiada and de_responsavel = u and de_crianca is not distinct from p_de_crianca
             and para_crianca is not distinct from p_para and codigo = p_codigo and (criado_em at time zone 'America/Sao_Paulo')::date = public._hoje()) then
    return json_build_object('ok', true, 'repetida', true);
  end if;
  select count(*) into n from mensagens where olimpiada_id = p_olimpiada and de_responsavel = u and de_crianca is not distinct from p_de_crianca
    and (criado_em at time zone 'America/Sao_Paulo')::date = public._hoje();
  if n >= 10 then raise exception 'limite_mensagens'; end if;
  insert into mensagens (olimpiada_id, de_crianca, de_responsavel, para_crianca, codigo) values (p_olimpiada, p_de_crianca, u, p_para, p_codigo);
  return json_build_object('ok', true);
end $$;

-- últimas 30 mensagens do time. A família de um adulto aparece como "Família da <apelido do filho>", sem nome nem e-mail do adulto para as crianças.
create or replace function public.mural_time(p_olimpiada uuid, p_crianca uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil();
begin
  if not public._familia_aprovada(p_olimpiada, u) then raise exception 'nao_participa'; end if;
  if p_crianca is not null then perform public._minha_crianca(p_crianca); end if;
  return coalesce((select json_agg(x order by x.em desc) from (
    select m.id, m.codigo, m.criado_em em,
      case when m.de_crianca is not null then k.apelido else coalesce('Família de ' || (select string_agg(k2.apelido, ' e ' order by k2.apelido) from olimpiada_criancas oc2 join criancas k2 on k2.id = oc2.crianca_id
            where oc2.olimpiada_id = m.olimpiada_id and oc2.status = 'aprovada' and k2.responsavel_id = m.de_responsavel), 'Uma família da turma') end de_nome,
      case when m.de_crianca is not null then k.avatar else '👨‍👩‍👧' end de_avatar,
      m.de_crianca = p_crianca eu, p.apelido para_nome, m.para_crianca = p_crianca para_mim
    from mensagens m left join criancas k on k.id = m.de_crianca left join criancas p on p.id = m.para_crianca
    where m.olimpiada_id = p_olimpiada order by m.criado_em desc limit 30) x), '[]'::json);
end $$;

-- ---------------------------------------------------------------- direitos do titular (LGPD, art. 18)
create or replace function public.exportar_meus_dados() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid();
begin
  return json_build_object(
    'perfil', (select json_build_object('nome', nome, 'consentimento_em', consentimento_em, 'consentimento_versao', consentimento_versao, 'criado_em', criado_em) from perfis where id = u),
    'criancas', (select json_agg(row_to_json(k)) from criancas k where responsavel_id = u),
    'respostas', (select json_agg(json_build_object('crianca', r.crianca_id, 'questao', r.questao_id, 'acertou', r.acertou, 'revisao', r.revisao, 'pontos', r.pontos, 'dia', r.dia))
                  from respostas r join criancas k on k.id = r.crianca_id where k.responsavel_id = u),
    'sessoes', (select json_agg(json_build_object('crianca', s.crianca_id, 'inicio', s.inicio, 'segundos', s.segundos))
                from sessoes s join criancas k on k.id = s.crianca_id where k.responsavel_id = u),
    'olimpiadas', (select json_agg(json_build_object('titulo', o.titulo, 'papel', f.papel, 'status', f.status, 'inicio', o.inicio, 'fim', o.fim))
                   from olimpiada_familias f join olimpiadas o on o.id = f.olimpiada_id where f.responsavel_id = u),
    'mensagens_enviadas', (select json_agg(json_build_object('olimpiada', m.olimpiada_id, 'crianca', m.de_crianca, 'para', m.para_crianca, 'codigo', m.codigo, 'em', m.criado_em))
                   from mensagens m where m.de_responsavel = u)
  );
end $$;

create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = public, auth as $$
declare u uuid := public._uid();
begin
  -- olimpíadas que a pessoa criou somem junto (com tudo que estava nelas)
  delete from olimpiadas where criado_por = u;
  delete from perfis where id = u;
  delete from auth.users where id = u;
end $$;

-- =====================================================================================================
-- GOVERNANÇA DO CONTEÚDO (v3, dezembro de 2026)
-- Banco de perguntas curado: nenhuma pergunta chega à criança sem aprovação registrada.
--   * O conteúdo (matérias, assuntos, habilidades BNCC e perguntas) mora no banco, não mais em arquivos do app.
--   * Cada pergunta tem estado e versões. O app só recebe perguntas "aprovada", de assuntos e matérias ligados.
--   * Um único administrador (com segundo fator obrigatório) aprova, suspende e configura tudo pelo console.
--   * A IA trabalha só no console (função do servidor "aventurma-ia"): gera rascunhos e dá parecer.
--     Ela só aprova sozinha dentro das salvaguardas de _decidir_auto(); temas sensíveis sempre vão ao administrador.
--   * Tudo que muda fica na tabela auditoria, que não aceita alteração nem exclusão.
-- O conteúdo inicial (catálogo e as perguntas que existiam no app) está em seed-conteudo.sql.
-- =====================================================================================================
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);
create unique index if not exists admins_um_so on public.admins ((true));   -- administrador único

create table if not exists public.config (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.bncc_versoes (
  id bigint generated always as identity primary key,
  nome text not null,
  fonte text,
  resumo jsonb,
  carregada_em timestamptz not null default now()
);

-- habilidade da BNCC, competência geral, tema contemporâneo transversal ou lei usada como âncora
create table if not exists public.habilidades (
  codigo text primary key check (codigo ~ '^[A-Za-z0-9.-]{2,40}$'),
  tipo text not null default 'habilidade' check (tipo in ('habilidade', 'competencia', 'tct', 'lei')),
  componente text,
  anos smallint[] not null default '{}',
  texto text not null,
  fonte text,
  versao_id bigint references public.bncc_versoes(id),
  ativa bool not null default true,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.materias (
  id text primary key check (id ~ '^[a-z]{2,4}$'),
  nome text not null,
  icone text not null default '📘',
  cor text not null default '#2f6cf0',
  ordem int not null default 100,
  ativa bool not null default true
);

create table if not exists public.topicos (
  id text primary key check (id ~ '^[a-z]{2,4}-[0-9]-[a-z0-9-]{2,40}$'),
  materia text not null references public.materias(id),
  anos smallint[] not null,
  titulo text not null,
  resumo text not null default '',
  habilidades text[] not null default '{}',
  gerador bool not null default false,          -- tem modelo de gerador de Matemática
  risco text not null default 'comum' check (risco in ('comum', 'sensivel')),
  ativo bool not null default true,
  ordem int not null default 100,
  criado_em timestamptz not null default now()
);

create sequence if not exists public.perguntas_seq;
create table if not exists public.perguntas (
  id text primary key check (char_length(id) <= 80),
  topico_id text not null references public.topicos(id),
  origem text not null check (origem in ('legado', 'humano', 'ia')),
  -- em_revisao: nunca foi aprovada; aprovada: no sorteio; suspensa/aposentada: fora; rejeitada: reprovada antes de ir ao ar
  status text not null default 'em_revisao' check (status in ('em_revisao', 'aprovada', 'suspensa', 'aposentada', 'rejeitada')),
  versao_atual int not null default 1,
  versao_servida int,
  motivo_status text,
  revisar_bncc bool not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists perguntas_topico_idx on public.perguntas(topico_id, status);

create table if not exists public.pergunta_versoes (
  pergunta_id text not null references public.perguntas(id) on delete cascade,
  versao int not null,
  enunciado text not null,
  opcoes jsonb not null,             -- a primeira é a certa; a tela embaralha
  explicacao text not null default '',
  status text not null default 'em_revisao' check (status in ('em_revisao', 'aprovada', 'rejeitada', 'substituida')),
  autor text not null default 'legado',
  criado_em timestamptz not null default now(),
  checagens jsonb,
  parecer jsonb,                     -- parecer do revisor automático (cinco perfis)
  parecer_em timestamptz,
  parecer_modelo text,
  recomendacao text check (recomendacao in ('aprovar', 'reprovar')),
  decidido_por text check (decidido_por in ('admin', 'revisor')),
  decidido_em timestamptz,
  decisao_admin text check (decisao_admin in ('aprovar', 'rejeitar')),
  seguranca bool not null default false,   -- o administrador reprovou por segurança
  motivo text,
  checklist jsonb,
  amostra bool not null default false,     -- aprovada sozinha e sorteada para a amostra semanal
  amostra_conferida bool not null default false,
  primary key (pergunta_id, versao)
);

-- modelos do gerador de Matemática: aprova-se o modelo, não cada variação
create table if not exists public.modelos_gerador (
  topico_id text primary key references public.topicos(id),
  status text not null default 'em_revisao' check (status in ('em_revisao', 'aprovada', 'suspensa')),
  motivo text,
  decidido_em timestamptz
);

create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  ator text not null,          -- admin, revisor, familia, sistema
  ator_id uuid,
  acao text not null,
  alvo text,
  detalhes jsonb
);
create index if not exists auditoria_em_idx on public.auditoria(em desc);
create or replace function public._auditoria_imutavel() returns trigger language plpgsql as $$
begin raise exception 'auditoria_imutavel'; end $$;
drop trigger if exists auditoria_imutavel on public.auditoria;
create trigger auditoria_imutavel before update or delete on public.auditoria for each row execute function public._auditoria_imutavel();

-- histórico de repetição por criança e pergunta (caixas de Leitner)
create table if not exists public.progresso (
  crianca_id uuid not null references public.criancas(id) on delete cascade,
  pergunta_id text not null,            -- para Matemática por gerador, o modelo: g:<topico>
  estado text not null check (estado in ('caixa1', 'caixa2', 'dominada', 'aprendida')),
  proxima_rodada int,
  proxima_data date,
  tentativas int not null default 0,
  acertos int not null default 0,
  ultimo_tempo_ms int,
  ultima_vez timestamptz not null default now(),
  primary key (crianca_id, pergunta_id)
);

alter table public.respostas add column if not exists versao int;
alter table public.respostas add column if not exists escolha text check (char_length(escolha) <= 300);
alter table public.respostas add column if not exists tempo_ms int;
create index if not exists respostas_questao_geral_idx on public.respostas(questao_id);

create table if not exists public.pedidos (
  id bigint generated always as identity primary key,
  pergunta_id text not null,
  versao int,
  responsavel_id uuid not null references public.perfis(id) on delete cascade,
  crianca_id uuid references public.criancas(id) on delete set null,
  tipo text not null check (tipo in ('revisao', 'cancelamento')),
  motivo text not null,
  comentario text check (char_length(comentario) <= 500),
  grave bool not null default false,
  status text not null default 'aberto' check (status in ('aberto', 'respondido')),
  decisao text,
  resposta text check (char_length(resposta) <= 1000),
  criado_em timestamptz not null default now(),
  respondido_em timestamptz
);
create index if not exists pedidos_status_idx on public.pedidos(status, criado_em);

-- pergunta escondida para os filhos de uma família (depois de um pedido dela)
create table if not exists public.ocultas (
  responsavel_id uuid not null references public.perfis(id) on delete cascade,
  pergunta_id text not null,
  criado_em timestamptz not null default now(),
  primary key (responsavel_id, pergunta_id)
);

-- documentos que o revisor automático segue (base de governança)
create table if not exists public.governanca_docs (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  titulo text not null,
  conteudo text not null,
  versao int not null default 1,
  ativo bool not null default true,
  ordem int not null default 100,
  atualizado_em timestamptz not null default now()
);
create table if not exists public.governanca_historico (
  doc_id text not null,
  versao int not null,
  titulo text not null,
  conteudo text not null,
  em timestamptz not null default now(),
  primary key (doc_id, versao)
);

-- chaves de IA: o valor fica no cofre (Supabase Vault); aqui só o id do segredo e os 4 últimos caracteres
create table if not exists public.ia_chaves (
  provedor text not null check (provedor in ('anthropic', 'openai')),
  tipo text not null check (tipo in ('api', 'admin')),
  segredo_id uuid not null,
  final text not null,
  atualizado_em timestamptz not null default now(),
  primary key (provedor, tipo)
);

create table if not exists public.ia_chamadas (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  provedor text not null,
  modelo text not null,
  tarefa text not null,
  topico_id text,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  custo_usd numeric(12, 6) not null default 0,
  ok bool not null default true,
  erro text
);
create index if not exists ia_chamadas_em_idx on public.ia_chamadas(em);

alter table public.admins enable row level security;
alter table public.config enable row level security;
alter table public.bncc_versoes enable row level security;
alter table public.habilidades enable row level security;
alter table public.materias enable row level security;
alter table public.topicos enable row level security;
alter table public.perguntas enable row level security;
alter table public.pergunta_versoes enable row level security;
alter table public.modelos_gerador enable row level security;
alter table public.auditoria enable row level security;
alter table public.progresso enable row level security;
alter table public.pedidos enable row level security;
alter table public.ocultas enable row level security;
alter table public.governanca_docs enable row level security;
alter table public.governanca_historico enable row level security;
alter table public.ia_chaves enable row level security;
alter table public.ia_chamadas enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- configuração padrão (não sobrescreve o que o administrador já mudou)
insert into public.config (chave, valor) values
  ('publico', '{"idade_min": 9, "idade_max": 11}'),
  ('estoque', '{"minimo": 15}'),
  ('revisor', '{"auto": false, "pausado": null, "calibracao_desde": null, "min_decisoes": 200, "min_concordancia": 0.95, "amostra": 0.10, "confianca_min": 0.85}'),
  ('ia', '{"gerar": {"provedor": "anthropic", "modelo": "claude-opus-5-5"}, "revisar": {"provedor": "anthropic", "modelo": "claude-opus-5-5"},
           "teto_usd": 50, "alerta_pct": 80,
           "precos": {"claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5]},
           "saldo": {"anthropic": null, "openai": null},
           "rotina": {"ligada": false, "por_dia": 20}}'),
  ('palavras_proibidas', '["matar", "arma", "droga", "cigarro", "cerveja", "bebida alcoólica", "aposta", "sexo", "burro", "burra", "idiota", "gordo", "gorda", "seu endereço", "seu telefone", "sua escola", "seu sobrenome", "sua senha", "whatsapp", "instagram", "tiktok", "compre já", "come", "comem", "comeu", "comeram", "comer", "comia", "comiam", "comendo", "perereca", "pinto", "pintinho", "rola", "rolinha", "saco", "sacos", "chupar", "chupa", "chupou", "veado", "bicha", "periquita", "pica-pau", "gozar", "cacete", "gincana", "olimpíada", "olimpíadas", "pegadinha"]')
on conflict (chave) do nothing;
update public.config set valor = jsonb_set(valor, '{calibracao_desde}', to_jsonb(now()))
  where chave = 'revisor' and valor->>'calibracao_desde' is null;

-- ---------------------------------------------------------------- governança: auxiliares
create or replace function public._cfg(k text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select valor from config where chave = k), '{}'::jsonb)
$$;

create or replace function public._cfg_set(k text, v jsonb) returns void language sql security definer set search_path = public as $$
  insert into config (chave, valor, atualizado_em) values (k, v, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()
$$;

create or replace function public._audit(p_ator text, p_acao text, p_alvo text, p_detalhes jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into auditoria (ator, ator_id, acao, alvo, detalhes) values (p_ator, auth.uid(), p_acao, p_alvo, p_detalhes)
$$;

-- administrador: precisa estar na tabela admins E ter entrado com o segundo fator (sessão aal2)
create or replace function public._exige_admin() returns uuid language plpgsql stable security definer set search_path = public as $$
declare u uuid := public._uid(); aal text;
begin
  if not exists (select 1 from admins where user_id = u) then raise exception 'nao_admin' using errcode = '42501'; end if;
  aal := coalesce(nullif(current_setting('request.jwt.claims', true), '')::json->>'aal', '');
  if aal <> 'aal2' then raise exception 'exige_2fa' using errcode = '42501'; end if;
  return u;
end $$;

-- rodada de número n da criança (conta as sessões)
create or replace function public._rodada(c uuid) returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from sessoes where crianca_id = c
$$;

-- conteúdo servido de uma pergunta aprovada
create or replace function public._item(p perguntas) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('id', p.id, 'versao', v.versao, 'topico', p.topico_id, 'e', v.enunciado, 'o', v.opcoes, 'x', v.explicacao)
  from pergunta_versoes v where v.pergunta_id = p.id and v.versao = p.versao_servida
$$;

-- pergunta (ou modelo do gerador) que pode ir para a criança agora
create or replace function public._servivel(pid text, resp uuid) returns bool language sql stable security definer set search_path = public as $$
  select case when pid like 'g:%' then
      exists (select 1 from modelos_gerador m join topicos t on t.id = m.topico_id join materias ma on ma.id = t.materia
              where m.topico_id = split_part(pid, ':', 2) and m.status = 'aprovada' and t.ativo and ma.ativa)
    else
      exists (select 1 from perguntas p join topicos t on t.id = p.topico_id join materias ma on ma.id = t.materia
              where p.id = pid and p.status = 'aprovada' and p.versao_servida is not null and t.ativo and ma.ativa)
    end
    and not exists (select 1 from ocultas o where o.responsavel_id = resp
                    and (o.pergunta_id = pid or (pid like 'g:%' and o.pergunta_id = 'g:' || split_part(pid, ':', 2))))
$$;

-- ---------------------------------------------------------------- catálogo público (o que está ligado)
create or replace function public.catalogo_publico() returns json
language sql stable security definer set search_path = public as $$
  with tops as (
    select t.*, (select count(*) from perguntas p where p.topico_id = t.id and p.status = 'aprovada') aprovadas,
           exists (select 1 from modelos_gerador m where m.topico_id = t.id and m.status = 'aprovada') gerador_ok
    from topicos t join materias m on m.id = t.materia
    where t.ativo and m.ativa
  )
  select json_build_object(
    'versao', coalesce((select to_char(max(carregada_em), 'YYYY-MM-DD') from bncc_versoes), ''),
    'materias', coalesce((select json_agg(json_build_object('id', m.id, 'nome', m.nome, 'icone', m.icone, 'cor', m.cor) order by m.ordem, m.nome)
                          from materias m where m.ativa and exists (select 1 from tops where tops.materia = m.id)), '[]'::json),
    'topicos', coalesce((select json_agg(json_build_object('id', id, 'materia', materia, 'anos', anos, 'titulo', titulo, 'resumo', resumo,
                          'bncc', habilidades, 'gerador', gerador_ok, 'aprovadas', aprovadas, 'risco', risco,
                          'exemplo', (select v.enunciado from perguntas p join pergunta_versoes v on v.pergunta_id = p.id and v.versao = p.versao_servida
                                      where p.topico_id = tops.id and p.status = 'aprovada' order by p.id limit 1)) order by ordem, id) from tops), '[]'::json),
    'habilidades', coalesce((select json_object_agg(h.codigo, h.texto) from habilidades h
                             where h.codigo in (select unnest(habilidades) from tops)), '{}'::json),
    'fontes', coalesce((select json_object_agg(h.codigo, json_build_object('tipo', h.tipo, 'fonte', h.fonte)) from habilidades h
                             where h.codigo in (select unnest(habilidades) from tops) and h.tipo <> 'habilidade'), '{}'::json)
  )
$$;

-- ---------------------------------------------------------------- rodada montada no servidor
-- Devolve só conteúdo aprovado, de assuntos e matérias ligados, e que a família não pediu para esconder.
-- revisoes: até 3 que já venceram a espera da caixa; novas: nunca vistas pela criança e fora dos últimos 21 dias;
-- antigas: dominadas há mais de 60 dias (só se faltar novidade); geradores: modelos de Matemática aprovados.
create or replace function public.montar_rodada(p_sessao uuid, p_topicos text[], p_n int default 8) returns json
language plpgsql security definer set search_path = public as $$
declare s sessoes; resp uuid; rod int; tops text[];
begin
  select * into s from sessoes where id = p_sessao;
  if s is null then raise exception 'sessao_invalida'; end if;
  perform public._minha_crianca(s.crianca_id);
  resp := public._uid();
  rod := public._rodada(s.crianca_id);
  select coalesce(array_agg(t.id), '{}') into tops from topicos t join materias m on m.id = t.materia
    where t.id = any(coalesce(p_topicos, '{}')) and t.ativo and m.ativa;
  return json_build_object('rodada', rod,
    'revisoes', coalesce((select json_agg(x.item) from (
        select case when g.pergunta_id like 'g:%' then json_build_object('gen', split_part(g.pergunta_id, ':', 2), 'id', g.pergunta_id)
                    else (select public._item(p) from perguntas p where p.id = g.pergunta_id) end item
        from progresso g
        where g.crianca_id = s.crianca_id and g.estado in ('caixa1', 'caixa2')
          and coalesce(g.proxima_rodada, 0) <= rod and coalesce(g.proxima_data, public._hoje()) <= public._hoje()
          and public._servivel(g.pergunta_id, resp)
        order by g.proxima_data nulls first, g.ultima_vez limit 3) x where x.item is not null), '[]'::json),
    'novas', coalesce((select json_agg(x.j) from (
        select public._item(p) j from perguntas p
        where p.topico_id = any(tops) and p.status = 'aprovada' and p.versao_servida is not null
          and not exists (select 1 from progresso g where g.crianca_id = s.crianca_id and g.pergunta_id = p.id)
          and not exists (select 1 from respostas r where r.crianca_id = s.crianca_id and r.questao_id = p.id and r.dia > public._hoje() - 21)
          and not exists (select 1 from ocultas o where o.responsavel_id = resp and o.pergunta_id = p.id)
        order by random() limit greatest(p_n, 1) * 8) x), '[]'::json),
    'antigas', coalesce((select json_agg(x.j) from (
        select public._item(p) j from perguntas p join progresso g on g.pergunta_id = p.id and g.crianca_id = s.crianca_id
        where p.topico_id = any(tops) and p.status = 'aprovada' and g.estado in ('dominada', 'aprendida')
          and g.ultima_vez < now() - interval '60 days'
          and not exists (select 1 from respostas r where r.crianca_id = s.crianca_id and r.questao_id = p.id and r.dia > public._hoje() - 21)
          and not exists (select 1 from ocultas o where o.responsavel_id = resp and o.pergunta_id = p.id)
        order by g.ultima_vez limit greatest(p_n, 1) * 2) x), '[]'::json),
    'geradores', coalesce((select json_agg(m.topico_id) from modelos_gerador m
        where m.topico_id = any(tops) and m.status = 'aprovada'
          and not exists (select 1 from ocultas o where o.responsavel_id = resp and o.pergunta_id = 'g:' || m.topico_id)), '[]'::json)
  );
end $$;

-- repetição espaçada: atualiza a caixa da pergunta depois de uma resposta
create or replace function public._atualizar_progresso(c uuid, p_questao text, p_acertou bool, p_atrasou bool, p_tempo_ms int) returns void
language plpgsql security definer set search_path = public as $$
declare chave text; g progresso; rod int := public._rodada(c); media numeric; dificil bool; gen bool := p_questao like 'g:%';
begin
  chave := case when gen then 'g:' || split_part(p_questao, ':', 2) else p_questao end;
  if p_tempo_ms is not null and not gen then
    select avg(tempo_ms) into media from (select tempo_ms from respostas where questao_id = p_questao and crianca_id <> c and tempo_ms is not null
                                          order by id desc limit 200) t having count(*) >= 5;
  end if;
  dificil := not p_acertou or p_atrasou or (media is not null and p_tempo_ms > 2 * media);
  select * into g from progresso where crianca_id = c and pergunta_id = chave;
  if g.crianca_id is null then
    if dificil then
      insert into progresso (crianca_id, pergunta_id, estado, proxima_rodada, proxima_data, tentativas, acertos, ultimo_tempo_ms)
      values (c, chave, 'caixa1', rod + 2, public._hoje() + 1, 1, case when p_acertou then 1 else 0 end, p_tempo_ms);
    elsif not gen then
      insert into progresso (crianca_id, pergunta_id, estado, tentativas, acertos, ultimo_tempo_ms) values (c, chave, 'dominada', 1, 1, p_tempo_ms);
    end if;   -- variação do gerador acertada sem dificuldade: nada a lembrar, o modelo segue gerando novas
    return;
  end if;
  update progresso set tentativas = tentativas + 1, acertos = acertos + case when p_acertou then 1 else 0 end,
    ultimo_tempo_ms = p_tempo_ms, ultima_vez = now(),
    estado = case when not p_acertou then 'caixa1'
                  when g.estado = 'caixa1' then 'caixa2'
                  when g.estado = 'caixa2' then 'aprendida'
                  else g.estado end,
    proxima_rodada = case when not p_acertou then rod + 2 when g.estado = 'caixa1' then rod + 4 else null end,
    proxima_data = case when not p_acertou then public._hoje() + 1 when g.estado = 'caixa1' then public._hoje() + 3 else null end
  where crianca_id = c and pergunta_id = chave;
end $$;

drop function if exists public.registrar_resposta(uuid, text, text, bool, bool, bool);
-- p_no_tempo: com temporizador ligado, resposta depois do tempo vale cerca de metade
-- (5 por tentar + 3 se acertar de primeira; revisão certa 3). Sem temporizador, é sempre true.
-- v3: guarda a versão da pergunta, a alternativa escolhida e o tempo, e atualiza a caixa de repetição.
create or replace function public.registrar_resposta(p_sessao uuid, p_questao text, p_topico text, p_acertou bool, p_revisao bool,
  p_no_tempo bool default true, p_versao int default null, p_escolha text default null, p_tempo_ms int default null) returns json
language plpgsql security definer set search_path = public as $$
declare s sessoes; k criancas; pts int := 0; seg int; restante int; atrasou bool;
begin
  select * into s from sessoes where id = p_sessao;
  if s is null then raise exception 'sessao_invalida'; end if;
  perform public._minha_crianca(s.crianca_id);
  select * into k from criancas where id = s.crianca_id;
  -- tempo: conta do início até agora, sem contar pausas maiores que 3 minutos entre respostas
  seg := s.segundos + least(extract(epoch from now() - s.ultimo)::int, 180);
  update sessoes set segundos = seg, ultimo = now() where id = p_sessao;
  restante := k.minutos_dia * 60 - public._segundos_hoje(s.crianca_id);
  if s.encerrada or restante < -60 then
    return json_build_object('ok', false, 'bloqueio', 'tempo', 'pontos', 0, 'segundos_restantes', greatest(restante, 0));
  end if;
  -- uma questão só pontua uma vez por dia (evita repetir a mesma para somar pontos)
  atrasou := not coalesce(p_no_tempo, true) and coalesce((select temporizador from olimpiadas where id = s.olimpiada_id), 0) > 0;
  if p_revisao then
    pts := case when not p_acertou then 0 when atrasou then 3 else 5 end;
  elsif not exists (select 1 from respostas where crianca_id = s.crianca_id and questao_id = p_questao and dia = public._hoje()) then
    pts := case when atrasou then 5 + case when p_acertou then 3 else 0 end
                else 10 + case when p_acertou then 5 else 0 end end;
  end if;
  insert into respostas (sessao_id, crianca_id, olimpiada_id, questao_id, topico_id, acertou, revisao, pontos, no_tempo, versao, escolha, tempo_ms)
  values (p_sessao, s.crianca_id, s.olimpiada_id, p_questao, p_topico, p_acertou, p_revisao, pts, not atrasou,
          p_versao, left(p_escolha, 300), case when p_tempo_ms between 0 and 3600000 then p_tempo_ms end);
  perform public._atualizar_progresso(s.crianca_id, p_questao, p_acertou, atrasou,
          case when p_tempo_ms between 0 and 3600000 then p_tempo_ms end);
  return json_build_object('ok', true, 'pontos', pts, 'segundos_restantes', greatest(restante, 0));
end $$;

-- ---------------------------------------------------------------- área dos pais: perguntas, relatório e pedidos
create or replace function public._aprovacao(p_id text, p_versao int) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('por', case v.decidido_por when 'admin' then 'administrador' when 'revisor' then 'revisao_automatica' end,
                           'em', v.decidido_em)
  from pergunta_versoes v where v.pergunta_id = p_id and v.versao = p_versao
$$;

create or replace function public._habs(cods text[]) returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('codigo', h.codigo, 'texto', h.texto, 'tipo', h.tipo, 'fonte', h.fonte) order by h.codigo), '[]'::json)
  from habilidades h where h.codigo = any(cods)
$$;

-- perguntas que o filho pode receber na Temporada atual (com respostas). Protegido pelo PIN na tela.
create or replace function public.perguntas_da_temporada(p_crianca uuid) returns json
language plpgsql security definer set search_path = public as $$
declare o uuid; resp uuid := public._uid();
begin
  perform public._minha_crianca(p_crianca);
  o := public._olimpiada_atual(p_crianca);
  if o is null then return json_build_object('olimpiada', null, 'topicos', '[]'::json); end if;
  return json_build_object(
    'olimpiada', (select json_build_object('id', id, 'titulo', titulo, 'inicio', inicio, 'fim', fim) from olimpiadas where id = o),
    'topicos', coalesce((select json_agg(json_build_object('id', t.id, 'titulo', t.titulo, 'materia', t.materia, 'anos', t.anos,
        'habilidades', public._habs(t.habilidades),
        'gerador', exists (select 1 from modelos_gerador m where m.topico_id = t.id and m.status = 'aprovada'),
        'perguntas', coalesce((select json_agg(json_build_object('id', p.id, 'versao', v.versao, 'e', v.enunciado, 'o', v.opcoes, 'x', v.explicacao,
                        'aprovacao', public._aprovacao(p.id, v.versao),
                        'oculta', exists (select 1 from ocultas x where x.responsavel_id = resp and x.pergunta_id = p.id),
                        'respondida', exists (select 1 from respostas r where r.crianca_id = p_crianca and r.questao_id = p.id)) order by p.id)
                      from perguntas p join pergunta_versoes v on v.pergunta_id = p.id and v.versao = p.versao_servida
                      where p.topico_id = t.id and p.status = 'aprovada'), '[]'::json)) order by t.materia, t.ordem, t.id)
      from topicos t where t.id in (select topico_id from olimpiada_topicos where olimpiada_id = o) and t.ativo), '[]'::json));
end $$;

-- relatório completo: tudo que o filho fez, por Temporada, rodada e pergunta
create or replace function public.relatorio_crianca(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare k criancas;
begin
  perform public._minha_crianca(p_id);
  select * into k from criancas where id = p_id;
  return json_build_object(
    'crianca', json_build_object('id', k.id, 'apelido', k.apelido, 'ano', k.ano, 'avatar', k.avatar),
    'gerado_em', now(),
    'temporadas', coalesce((select json_agg(json_build_object(
        'id', o.id, 'titulo', o.titulo, 'nome_time', o.nome_time, 'tema', o.tema, 'inicio', o.inicio, 'fim', o.fim,
        'pontos', public._pontos_time(o.id, p_id),
        'topicos', (select coalesce(json_agg(json_build_object('id', t.topico_id, 'titulo', coalesce(tp.titulo, t.topico_id), 'materia', tp.materia,
                       'habilidades', coalesce(tp.habilidades, '{}'))), '[]'::json)
                    from olimpiada_topicos t left join topicos tp on tp.id = t.topico_id where t.olimpiada_id = o.id),
        'rodadas', (select coalesce(json_agg(json_build_object('id', s.id, 'inicio', s.inicio, 'segundos', s.segundos,
            'perguntas', (select coalesce(json_agg(json_build_object(
                'em', r.criado_em, 'id', r.questao_id, 'topico', r.topico_id, 'versao', coalesce(r.versao, pv.versao),
                'e', pv.enunciado, 'o', pv.opcoes, 'x', pv.explicacao, 'escolha', r.escolha, 'acertou', r.acertou,
                'no_tempo', r.no_tempo, 'revisao', r.revisao, 'pontos', r.pontos, 'tempo_ms', r.tempo_ms,
                'habilidades', public._habs((select habilidades from topicos where id = r.topico_id)),
                'aprovacao', case when pv.versao is not null then public._aprovacao(r.questao_id, pv.versao) end) order by r.id), '[]'::json)
              from respostas r
              left join lateral (select v.* from pergunta_versoes v where v.pergunta_id = r.questao_id
                                 and v.versao = coalesce(r.versao, (select coalesce(p.versao_servida, 1) from perguntas p where p.id = r.questao_id))) pv on true
              where r.sessao_id = s.id)) order by s.inicio), '[]'::json)
          from sessoes s where s.crianca_id = p_id and s.olimpiada_id = o.id and exists (select 1 from respostas r where r.sessao_id = s.id))
      ) order by o.inicio desc)
      from olimpiadas o where o.id in (select olimpiada_id from sessoes where crianca_id = p_id)), '[]'::json),
    'resumo', json_build_object(
      'por_materia', coalesce((select json_agg(json_build_object('materia', m, 'tentativas', n, 'acertos', a) order by m)
          from (select split_part(topico_id, '-', 1) m, count(*) n, count(*) filter (where acertou) a from respostas where crianca_id = p_id group by 1) x), '[]'::json),
      'caixa1', (select count(*) from progresso where crianca_id = p_id and estado = 'caixa1'),
      'caixa2', (select count(*) from progresso where crianca_id = p_id and estado = 'caixa2'),
      'aprendidas', (select count(*) from progresso where crianca_id = p_id and estado = 'aprendida'),
      'dominadas', (select count(*) from progresso where crianca_id = p_id and estado = 'dominada')),
    'pedidos', public.meus_pedidos()
  );
end $$;

create or replace function public.meus_pedidos() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', d.id, 'pergunta', d.pergunta_id, 'tipo', d.tipo, 'motivo', d.motivo, 'comentario', d.comentario,
      'status', d.status, 'decisao', d.decisao, 'resposta', d.resposta, 'criado_em', d.criado_em, 'respondido_em', d.respondido_em,
      'enunciado', (select v.enunciado from pergunta_versoes v where v.pergunta_id = d.pergunta_id and v.versao = coalesce(d.versao, 1))) order by d.criado_em desc), '[]'::json)
  from pedidos d where d.responsavel_id = auth.uid()
$$;

-- pedido de revisão ou cancelamento de uma pergunta pela família
create or replace function public.pedir_revisao(p_pergunta text, p_tipo text, p_motivo text, p_comentario text default null, p_crianca uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._exige_perfil(); chave text; grave bool; ver int; pid bigint;
begin
  if p_tipo not in ('revisao', 'cancelamento') then raise exception 'pedido_invalido'; end if;
  if p_tipo = 'revisao' and p_motivo not in ('resposta_errada', 'confusa', 'dificil_demais', 'erro_portugues', 'outro') then raise exception 'pedido_invalido'; end if;
  if p_tipo = 'cancelamento' and p_motivo not in ('impropria', 'ofensiva', 'assustadora', 'valores_familia', 'outro') then raise exception 'pedido_invalido'; end if;
  if p_crianca is not null then perform public._minha_crianca(p_crianca); end if;
  chave := case when p_pergunta like 'g:%' then 'g:' || split_part(p_pergunta, ':', 2) else p_pergunta end;
  if chave like 'g:%' then
    if not exists (select 1 from modelos_gerador where topico_id = split_part(chave, ':', 2)) then raise exception 'pergunta_inexistente'; end if;
  else
    select versao_servida into ver from perguntas where id = chave;
    if not found then raise exception 'pergunta_inexistente'; end if;
  end if;
  if (select count(*) from pedidos where responsavel_id = u and criado_em > now() - interval '1 day') >= 20 then raise exception 'limite_pedidos'; end if;
  grave := p_tipo = 'cancelamento' and p_motivo in ('impropria', 'ofensiva', 'assustadora');
  insert into pedidos (pergunta_id, versao, responsavel_id, crianca_id, tipo, motivo, comentario, grave)
    values (chave, ver, u, p_crianca, p_tipo, p_motivo, left(nullif(trim(p_comentario), ''), 500), grave) returning id into pid;
  -- efeito imediato: some para os filhos desta família
  insert into ocultas (responsavel_id, pergunta_id) values (u, chave) on conflict do nothing;
  -- pedido grave: suspende para todas as crianças até o administrador revisar (melhor interesse da criança)
  if grave then
    if chave like 'g:%' then
      update modelos_gerador set status = 'suspensa', motivo = 'pedido grave de família', decidido_em = now() where topico_id = split_part(chave, ':', 2) and status = 'aprovada';
    else
      update perguntas set status = 'suspensa', motivo_status = 'pedido grave de família', atualizado_em = now() where id = chave and status = 'aprovada';
    end if;
  end if;
  perform public._audit('familia', case when grave then 'pedido_grave_suspendeu' else 'pedido_' || p_tipo end, chave,
                        json_build_object('pedido', pid, 'motivo', p_motivo)::jsonb);
  return json_build_object('ok', true, 'id', pid, 'grave', grave);
end $$;

-- retenção (LGPD): apaga o histórico detalhado de crianças sem uso há 12 meses. Agende com pg_cron (ver CONFIGURAR-GOVERNANCA.md).
create or replace function public._limpeza_retencao() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with velhas as (select k.id from criancas k where not exists (select 1 from sessoes s where s.crianca_id = k.id and s.inicio > now() - interval '12 months'))
  delete from respostas r using velhas v where r.crianca_id = v.id;
  get diagnostics n = row_count;
  delete from progresso g where not exists (select 1 from sessoes s where s.crianca_id = g.crianca_id and s.inicio > now() - interval '12 months');
  delete from sessoes s where s.inicio < now() - interval '12 months'
    and not exists (select 1 from sessoes s2 where s2.crianca_id = s.crianca_id and s2.inicio > now() - interval '12 months');
  if n > 0 then perform public._audit('sistema', 'retencao_apagou_respostas', null, json_build_object('respostas', n)::jsonb); end if;
  return n;
end $$;

-- ---------------------------------------------------------------- governança: checagens fixas (antes de qualquer IA)
-- Valem para todo rascunho. Para rascunho da IA, qualquer falha descarta o rascunho.
create or replace function public._checagens(p_topico text, p_enunciado text, p_opcoes jsonb, p_explicacao text, p_ignorar text default null) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare f text[] := '{}'; t topicos; n int; ops text[]; txt text; w text; sim real := 0; parecida text;
begin
  select * into t from topicos where id = p_topico;
  if t.id is null then f := f || 'assunto_inexistente'::text;
  else
    if exists (select 1 from unnest(t.habilidades) c where not exists (select 1 from habilidades h where h.codigo = c and h.ativa)) or cardinality(t.habilidades) = 0 then
      f := f || 'habilidade_bncc_invalida_ou_desligada'::text; end if;
  end if;
  if p_enunciado is null or char_length(trim(p_enunciado)) not between 15 and 400 then f := f || 'enunciado_tamanho'::text; end if;
  if coalesce(char_length(trim(p_explicacao)), 0) not between 5 and 300 then f := f || 'explicacao_tamanho'::text; end if;
  if jsonb_typeof(p_opcoes) <> 'array' then f := f || 'alternativas_formato'::text;
  else
    n := jsonb_array_length(p_opcoes);
    if n not between 3 and 5 then f := f || 'alternativas_quantidade'::text; end if;
    select array_agg(lower(trim(x))) into ops from jsonb_array_elements_text(p_opcoes) x;
    if exists (select 1 from unnest(ops) o where char_length(o) not between 1 and 120) then f := f || 'alternativa_tamanho'::text; end if;
    if (select count(distinct o) from unnest(ops) o) <> n then f := f || 'alternativas_repetidas_resposta_nao_unica'::text; end if;
  end if;
  txt := lower(coalesce(p_enunciado, '') || ' ' || coalesce(p_explicacao, '') || ' ' || coalesce(p_opcoes::text, ''));
  for w in select jsonb_array_elements_text(public._cfg('palavras_proibidas')) loop
    if txt ~ ('(^|[^[:alnum:]])' || regexp_replace(lower(w), '([.*+?^${}()|\[\]\\])', '\\\1', 'g') || '([^[:alnum:]]|$)') then
      f := f || ('palavra_proibida:' || w); end if;
  end loop;
  select similarity(lower(v.enunciado), lower(p_enunciado)), p.id into sim, parecida
    from perguntas p join pergunta_versoes v on v.pergunta_id = p.id and v.versao = p.versao_atual
    where p.topico_id = p_topico and p.status not in ('rejeitada', 'aposentada') and p.id is distinct from p_ignorar
    order by similarity(lower(v.enunciado), lower(p_enunciado)) desc limit 1;
  if coalesce(sim, 0) >= 0.8 then f := f || ('parecida_demais:' || parecida); end if;
  return jsonb_build_object('ok', cardinality(f) = 0, 'falhas', to_jsonb(f), 'similaridade', round(coalesce(sim, 0)::numeric, 2), 'em', now());
end $$;

-- aprova uma versão: ela passa a ser a servida; a anterior vira "substituida"
create or replace function public._aprovar(p_id text, p_versao int, p_por text, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare antiga int;
begin
  select versao_servida into antiga from perguntas where id = p_id;
  if antiga is not null and antiga <> p_versao then
    update pergunta_versoes set status = 'substituida' where pergunta_id = p_id and versao = antiga;
  end if;
  update pergunta_versoes set status = 'aprovada', decidido_por = p_por, decidido_em = now(), motivo = coalesce(p_motivo, motivo)
    where pergunta_id = p_id and versao = p_versao;
  update perguntas set status = 'aprovada', versao_servida = p_versao, motivo_status = null, revisar_bncc = false, atualizado_em = now() where id = p_id;
  perform public._audit(case p_por when 'admin' then 'admin' else 'revisor' end, 'aprovou', p_id || ' v' || p_versao, jsonb_build_object('motivo', p_motivo));
end $$;

-- calibragem do revisor: concordância com as decisões do administrador desde a última recalibragem
create or replace function public._calibracao() returns jsonb language sql stable security definer set search_path = public as $$
  with cfg as (select public._cfg('revisor') r),
  d as (select v.* from pergunta_versoes v, cfg
        where v.recomendacao is not null and v.decisao_admin is not null
          and v.decidido_em >= coalesce((cfg.r->>'calibracao_desde')::timestamptz, '-infinity'))
  select jsonb_build_object(
    'decisoes', (select count(*) from d),
    'iguais', (select count(*) from d where (recomendacao = 'aprovar') = (decisao_admin = 'aprovar')),
    'concordancia', (select case when count(*) = 0 then 0 else round(count(*) filter (where (recomendacao = 'aprovar') = (decisao_admin = 'aprovar'))::numeric / count(*), 4) end from d),
    'falhas_seguranca', (select count(*) from d where recomendacao = 'aprovar' and decisao_admin = 'rejeitar' and seguranca),
    'min_decisoes', (select (r->>'min_decisoes')::int from cfg),
    'min_concordancia', (select (r->>'min_concordancia')::numeric from cfg),
    'desde', (select r->>'calibracao_desde' from cfg),
    'ok', (select count(*) >= (select (r->>'min_decisoes')::int from cfg)
              and count(*) filter (where (recomendacao = 'aprovar') = (decisao_admin = 'aprovar'))::numeric / greatest(count(*), 1) >= (select (r->>'min_concordancia')::numeric from cfg)
              and count(*) filter (where recomendacao = 'aprovar' and decisao_admin = 'rejeitar' and seguranca) = 0 from d))
$$;

create or replace function public._recalibrar(p_motivo text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._cfg_set('revisor', public._cfg('revisor') || jsonb_build_object('calibracao_desde', now()));
  perform public._audit('sistema', 'revisor_recalibrar', null, jsonb_build_object('motivo', p_motivo));
end $$;

-- Salvaguardas da aprovação automática (fixas; o console não oferece como desligar):
--   aprovação automática ligada e não pausada; calibragem ok (>= 200 decisões, >= 95% iguais, nenhuma falha de segurança);
--   assunto de risco comum e o revisor não marcou como sensível; checagens fixas ok;
--   os cinco perfis aprovam com confiança mínima e citando a regra. Qualquer outra situação vai para a fila do administrador.
create or replace function public._decidir_auto(p_id text, p_versao int) returns text
language plpgsql security definer set search_path = public as $$
declare r jsonb := public._cfg('revisor'); v pergunta_versoes; t topicos; perfis jsonb; ok bool; sorteio bool;
begin
  select * into v from pergunta_versoes where pergunta_id = p_id and versao = p_versao;
  select tp.* into t from topicos tp join perguntas p on p.topico_id = tp.id where p.id = p_id;
  if v.status <> 'em_revisao' or v.parecer is null then return 'fila'; end if;
  if not coalesce((r->>'auto')::bool, false) or r->>'pausado' is not null then return 'fila'; end if;
  if not coalesce((public._calibracao()->>'ok')::bool, false) then return 'fila'; end if;
  if t.risco = 'sensivel' or coalesce((v.parecer->>'sensivel')::bool, true) then return 'fila'; end if;
  if not coalesce((v.checagens->>'ok')::bool, false) then return 'fila'; end if;
  perfis := v.parecer->'perfis';
  ok := jsonb_typeof(perfis) = 'array' and jsonb_array_length(perfis) = 5
    and (select bool_and(e->>'decisao' = 'aprovar' and coalesce((e->>'confianca')::numeric, 0) >= coalesce((r->>'confianca_min')::numeric, 0.85)
                         and char_length(coalesce(e->>'regra', '')) >= 3) from jsonb_array_elements(perfis) e)
    and (select count(distinct e->>'perfil') from jsonb_array_elements(perfis) e
         where e->>'perfil' in ('pedagoga', 'psicopedagoga', 'psicologa', 'lei', 'marca')) = 5;
  if not ok then return 'fila'; end if;
  sorteio := random() < coalesce((r->>'amostra')::numeric, 0.10);
  update pergunta_versoes set amostra = sorteio where pergunta_id = p_id and versao = p_versao;
  perform public._aprovar(p_id, p_versao, 'revisor', 'aprovação automática supervisionada');
  return 'aprovada';
end $$;

-- ---------------------------------------------------------------- console: acesso
create or replace function public.admin_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('admin', exists (select 1 from admins where user_id = auth.uid()),
                           'aal', coalesce(nullif(current_setting('request.jwt.claims', true), '')::json->>'aal', ''),
                           'email', (select email from auth.users where id = auth.uid()))
$$;

-- só pelo SQL Editor do Supabase (não tem permissão para o app): define o administrador único
create or replace function public._definir_admin(p_email text) returns text
language plpgsql security definer set search_path = public, auth as $$
declare u uuid;
begin
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then return 'Esse e-mail ainda não entrou no Aventurma. Entre uma vez no app com ele e rode de novo.'; end if;
  delete from admins;
  insert into admins (user_id) values (u);
  perform public._audit('sistema', 'definiu_admin', null, jsonb_build_object('user_id', u));
  return 'Administrador definido. No console, ele vai cadastrar o segundo fator no primeiro acesso.';
end $$;

-- ---------------------------------------------------------------- console: painel (pauta)
create or replace function public.admin_painel() returns json
language plpgsql security definer set search_path = public as $$
declare ia jsonb; pub jsonb; gasto numeric;
begin
  perform public._exige_admin();
  ia := public._cfg('ia'); pub := public._cfg('publico');
  select coalesce(sum(custo_usd), 0) into gasto from ia_chamadas where em >= date_trunc('month', now());
  return json_build_object(
    'publico', pub || jsonb_build_object('anos', (select jsonb_agg(a) from generate_series(greatest((pub->>'idade_min')::int - 5, 1), least((pub->>'idade_max')::int - 5, 9)) a)),
    'contagem', (select json_object_agg(status, n) from (select status, count(*) n from perguntas group by status) x),
    'em_revisao', json_build_object(
        'total', (select count(*) from pergunta_versoes where status = 'em_revisao'),
        'sensiveis', (select count(*) from pergunta_versoes v join perguntas p on p.id = v.pergunta_id join topicos t on t.id = p.topico_id where v.status = 'em_revisao' and t.risco = 'sensivel'),
        'sem_parecer', (select count(*) from pergunta_versoes where status = 'em_revisao' and parecer is null),
        'temporada_ativa', (select count(*) from pergunta_versoes v join perguntas p on p.id = v.pergunta_id
                            where v.status = 'em_revisao' and p.topico_id in (select ot.topico_id from olimpiada_topicos ot join olimpiadas o on o.id = ot.olimpiada_id where o.fim >= public._hoje()))),
    'modelos_em_revisao', (select count(*) from modelos_gerador where status = 'em_revisao'),
    'pedidos', json_build_object('abertos', (select count(*) from pedidos where status = 'aberto'),
                                 'graves', (select count(*) from pedidos where status = 'aberto' and grave),
                                 'atrasados', (select count(*) from pedidos where status = 'aberto' and criado_em < now() - case when grave then interval '2 days' else interval '7 days' end)),
    'amostra_pendente', (select count(*) from pergunta_versoes where amostra and not amostra_conferida),
    'revisar_bncc', (select count(*) from perguntas where revisar_bncc and status = 'aprovada'),
    'sinais', coalesce((select json_agg(x) from (
        select r.questao_id id, count(*) respostas, round(100.0 * count(*) filter (where r.acertou) / count(*)) acerto
        from respostas r join perguntas p on p.id = r.questao_id and p.status = 'aprovada'
        where not r.revisao and r.criado_em > now() - interval '90 days'
        group by r.questao_id having count(*) >= 30 and (count(*) filter (where r.acertou)::numeric / count(*) < 0.2 or count(*) filter (where r.acertou)::numeric / count(*) > 0.95)
        order by count(*) desc limit 30) x), '[]'::json),
    'estoque_baixo', coalesce((select json_agg(x) from (
        select t.id, t.titulo, (select count(*) from perguntas p where p.topico_id = t.id and p.status = 'aprovada') aprovadas,
               (select count(*) from perguntas p where p.topico_id = t.id and p.status = 'em_revisao') em_revisao
        from topicos t
        where t.ativo and t.id in (select ot.topico_id from olimpiada_topicos ot join olimpiadas o on o.id = ot.olimpiada_id where o.fim >= public._hoje())
          and not exists (select 1 from modelos_gerador m where m.topico_id = t.id and m.status = 'aprovada')
          and (select count(*) from perguntas p where p.topico_id = t.id and p.status = 'aprovada') < coalesce((public._cfg('estoque')->>'minimo')::int, 15)
        order by 3, t.id) x), '[]'::json),
    'ia', json_build_object('gasto_mes', gasto, 'teto', (ia->>'teto_usd')::numeric, 'rotina', ia->'rotina'),
    'revisor', public._cfg('revisor') || jsonb_build_object('calibracao', public._calibracao()),
    'ultimas', coalesce((select json_agg(a) from (select em, ator, acao, alvo from auditoria order by id desc limit 12) a), '[]'::json)
  );
end $$;

-- ---------------------------------------------------------------- console: perguntas
create or replace function public.admin_perguntas(p_filtro jsonb default '{}') returns json
language plpgsql security definer set search_path = public as $$
declare st text := nullif(p_filtro->>'status', ''); tp text := nullif(p_filtro->>'topico', ''); ma text := nullif(p_filtro->>'materia', '');
        og text := nullif(p_filtro->>'origem', ''); rs text := nullif(p_filtro->>'risco', ''); bs text := nullif(trim(p_filtro->>'busca'), '');
        fila bool := coalesce((p_filtro->>'fila')::bool, false); so_amostra bool := coalesce((p_filtro->>'amostra')::bool, false);
        temporada bool := coalesce((p_filtro->>'temporada')::bool, false);
begin
  perform public._exige_admin();
  return coalesce((select json_agg(x) from (
    select p.id, p.topico_id, t.titulo topico, t.materia, t.risco, p.origem, p.status, p.versao_atual, p.versao_servida, p.motivo_status, p.revisar_bncc,
           v.enunciado, v.status versao_status, v.recomendacao, v.checagens->'ok' checagens_ok, v.amostra, v.amostra_conferida,
           (v.parecer->>'sensivel')::bool sensivel, p.atualizado_em
    from perguntas p join topicos t on t.id = p.topico_id
    join pergunta_versoes v on v.pergunta_id = p.id and v.versao = p.versao_atual
    where (st is null or p.status = st) and (tp is null or p.topico_id = tp) and (ma is null or t.materia = ma)
      and (og is null or p.origem = og) and (rs is null or t.risco = rs)
      and (bs is null or v.enunciado ilike '%' || bs || '%' or p.id ilike '%' || bs || '%')
      and (not fila or v.status = 'em_revisao')
      and (not so_amostra or (v.amostra and not v.amostra_conferida))
      and (not temporada or p.topico_id in (select ot.topico_id from olimpiada_topicos ot join olimpiadas o on o.id = ot.olimpiada_id where o.fim >= public._hoje()))
    order by (v.status = 'em_revisao') desc, t.risco desc, p.topico_id, p.id limit 300) x), '[]'::json);
end $$;

create or replace function public.admin_pergunta(p_id text) returns json
language plpgsql security definer set search_path = public as $$
declare p perguntas;
begin
  perform public._exige_admin();
  select * into p from perguntas where id = p_id;
  if p.id is null then raise exception 'pergunta_inexistente'; end if;
  return json_build_object(
    'pergunta', row_to_json(p),
    'topico', (select json_build_object('id', t.id, 'titulo', t.titulo, 'materia', t.materia, 'anos', t.anos, 'risco', t.risco, 'habilidades', public._habs(t.habilidades)) from topicos t where t.id = p.topico_id),
    'versoes', (select json_agg(row_to_json(v) order by v.versao desc) from pergunta_versoes v where v.pergunta_id = p_id),
    'estatistica', (select json_build_object('respostas', count(*), 'acertos', count(*) filter (where acertou), 'criancas', count(distinct crianca_id))
                    from respostas where questao_id = p_id and not revisao),
    'pedidos', coalesce((select json_agg(json_build_object('id', d.id, 'tipo', d.tipo, 'motivo', d.motivo, 'comentario', d.comentario, 'grave', d.grave,
                          'status', d.status, 'decisao', d.decisao, 'resposta', d.resposta, 'criado_em', d.criado_em) order by d.id desc)
                        from pedidos d where d.pergunta_id = p_id), '[]'::json),
    'auditoria', coalesce((select json_agg(a order by a.id desc) from (select id, em, ator, acao, detalhes from auditoria where alvo like p_id || '%' order by id desc limit 30) a), '[]'::json)
  );
end $$;

-- escreve uma pergunta nova (p_id null) ou uma nova versão de uma existente. Entra sempre "em revisão".
create or replace function public.admin_salvar_pergunta(p_id text, p_topico text, p_enunciado text, p_opcoes jsonb, p_explicacao text) returns json
language plpgsql security definer set search_path = public as $$
declare chk jsonb; novo text; v int; tp text;
begin
  perform public._exige_admin();
  -- na edição o assunto não muda (a versão nova continua no mesmo assunto)
  tp := case when p_id is null then p_topico else (select topico_id from perguntas where id = p_id) end;
  if tp is null then raise exception 'pergunta_inexistente'; end if;
  chk := public._checagens(tp, p_enunciado, p_opcoes, p_explicacao, p_id);
  if exists (select 1 from jsonb_array_elements_text(chk->'falhas') f
             where f in ('assunto_inexistente', 'enunciado_tamanho', 'explicacao_tamanho', 'alternativas_formato', 'alternativas_quantidade', 'alternativa_tamanho', 'alternativas_repetidas_resposta_nao_unica')) then
    return json_build_object('ok', false, 'checagens', chk);
  end if;
  if p_id is null then
    novo := tp || ':h' || nextval('perguntas_seq');
    insert into perguntas (id, topico_id, origem, status) values (novo, tp, 'humano', 'em_revisao');
    insert into pergunta_versoes (pergunta_id, versao, enunciado, opcoes, explicacao, autor, checagens)
      values (novo, 1, trim(p_enunciado), p_opcoes, trim(p_explicacao), 'admin', chk);
    perform public._audit('admin', 'criou_pergunta', novo || ' v1', null);
    return json_build_object('ok', true, 'id', novo, 'versao', 1, 'checagens', chk);
  end if;
  if not exists (select 1 from perguntas where id = p_id) then raise exception 'pergunta_inexistente'; end if;
  -- uma versão em revisão aberta é reescrita; senão nasce uma nova
  select versao into v from pergunta_versoes where pergunta_id = p_id and status = 'em_revisao' order by versao desc limit 1;
  if v is not null and not exists (select 1 from pergunta_versoes where pergunta_id = p_id and versao = v and parecer is not null) then
    update pergunta_versoes set enunciado = trim(p_enunciado), opcoes = p_opcoes, explicacao = trim(p_explicacao), checagens = chk, autor = 'admin', criado_em = now()
      where pergunta_id = p_id and versao = v;
  else
    update pergunta_versoes set status = 'substituida' where pergunta_id = p_id and status = 'em_revisao';
    select coalesce(max(versao), 0) + 1 into v from pergunta_versoes where pergunta_id = p_id;
    insert into pergunta_versoes (pergunta_id, versao, enunciado, opcoes, explicacao, autor, checagens)
      values (p_id, v, trim(p_enunciado), p_opcoes, trim(p_explicacao), 'admin', chk);
  end if;
  update perguntas set versao_atual = v, atualizado_em = now(), status = case when status in ('rejeitada') then 'em_revisao' else status end where id = p_id;
  perform public._audit('admin', 'editou_pergunta', p_id || ' v' || v, null);
  return json_build_object('ok', true, 'id', p_id, 'versao', v, 'checagens', chk);
end $$;

-- decisão do administrador sobre uma versão em revisão. Aprovar exige a lista de aprovação toda marcada.
create or replace function public.admin_decidir(p_id text, p_versao int, p_decisao text, p_motivo text default null, p_checklist jsonb default '{}', p_seguranca bool default false) returns json
language plpgsql security definer set search_path = public as $$
declare v pergunta_versoes; itens text[] := array['ancora', 'resposta', 'explicacao', 'linguagem', 'missao', 'seguro', 'socio'];
begin
  perform public._exige_admin();
  select * into v from pergunta_versoes where pergunta_id = p_id and versao = p_versao;
  if v.pergunta_id is null then raise exception 'pergunta_inexistente'; end if;
  if v.status <> 'em_revisao' then raise exception 'versao_ja_decidida'; end if;
  if p_decisao = 'aprovar' then
    if exists (select 1 from unnest(itens) i where coalesce((p_checklist->>i)::bool, false) = false) then raise exception 'lista_incompleta'; end if;
    update pergunta_versoes set decisao_admin = 'aprovar', checklist = p_checklist, seguranca = false where pergunta_id = p_id and versao = p_versao;
    perform public._aprovar(p_id, p_versao, 'admin', nullif(trim(p_motivo), ''));
  elsif p_decisao = 'rejeitar' then
    if coalesce(trim(p_motivo), '') = '' then raise exception 'motivo_obrigatorio'; end if;
    update pergunta_versoes set status = 'rejeitada', decisao_admin = 'rejeitar', decidido_por = 'admin', decidido_em = now(), motivo = trim(p_motivo),
           seguranca = coalesce(p_seguranca, false), checklist = p_checklist where pergunta_id = p_id and versao = p_versao;
    update perguntas set status = case when versao_servida is null then 'rejeitada' else status end,
           versao_atual = coalesce(versao_servida, versao_atual), atualizado_em = now() where id = p_id;
    perform public._audit('admin', case when p_seguranca then 'rejeitou_seguranca' else 'rejeitou' end, p_id || ' v' || p_versao, jsonb_build_object('motivo', p_motivo));
  else raise exception 'decisao_invalida'; end if;
  return json_build_object('ok', true, 'calibracao', public._calibracao());
end $$;

-- amostra semanal das aprovadas pelo revisor. Discordância por segurança pausa a aprovação automática.
create or replace function public.admin_conferir_amostra(p_id text, p_versao int, p_ok bool, p_seguranca bool default false, p_motivo text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  update pergunta_versoes set amostra_conferida = true, decisao_admin = case when p_ok then 'aprovar' else 'rejeitar' end,
         seguranca = (not p_ok and coalesce(p_seguranca, false)), motivo = coalesce(nullif(trim(p_motivo), ''), motivo)
    where pergunta_id = p_id and versao = p_versao and amostra;
  if not found then raise exception 'amostra_inexistente'; end if;
  if not p_ok then
    update perguntas set status = 'suspensa', motivo_status = 'reprovada na amostra: ' || coalesce(p_motivo, ''), atualizado_em = now() where id = p_id;
    if p_seguranca then
      perform public._cfg_set('revisor', public._cfg('revisor') || jsonb_build_object('pausado', 'amostra reprovada por segurança em ' || to_char(now(), 'DD/MM/YYYY') || ': ' || p_id));
    end if;
  end if;
  perform public._audit('admin', case when p_ok then 'amostra_ok' when p_seguranca then 'amostra_reprovada_seguranca' else 'amostra_reprovada' end, p_id || ' v' || p_versao, jsonb_build_object('motivo', p_motivo));
  return json_build_object('ok', true);
end $$;

-- suspender, aposentar ou reativar. Também vale para modelos do gerador (id g:<topico>).
create or replace function public.admin_estado(p_id text, p_estado text, p_motivo text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  if p_estado not in ('suspensa', 'aposentada', 'aprovada') then raise exception 'estado_invalido'; end if;
  if p_id like 'g:%' then
    if p_estado = 'aposentada' then raise exception 'estado_invalido'; end if;
    update modelos_gerador set status = p_estado, motivo = p_motivo, decidido_em = now() where topico_id = split_part(p_id, ':', 2);
  else
    if p_estado = 'aprovada' and (select versao_servida from perguntas where id = p_id) is null then raise exception 'nunca_aprovada'; end if;
    update perguntas set status = p_estado, motivo_status = nullif(trim(p_motivo), ''), atualizado_em = now() where id = p_id;
  end if;
  if not found then raise exception 'pergunta_inexistente'; end if;
  perform public._audit('admin', case p_estado when 'aprovada' then 'reativou' when 'suspensa' then 'suspendeu' else 'aposentou' end, p_id, jsonb_build_object('motivo', p_motivo));
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_decidir_modelo(p_topico text, p_decisao text, p_motivo text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  if p_decisao not in ('aprovar', 'suspender') then raise exception 'decisao_invalida'; end if;
  update modelos_gerador set status = case p_decisao when 'aprovar' then 'aprovada' else 'suspensa' end, motivo = p_motivo, decidido_em = now()
    where topico_id = p_topico;
  if not found then raise exception 'pergunta_inexistente'; end if;
  perform public._audit('admin', case p_decisao when 'aprovar' then 'aprovou_modelo' else 'suspendeu_modelo' end, 'g:' || p_topico, jsonb_build_object('motivo', p_motivo));
  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- console: catálogo (matérias, assuntos, habilidades)
create or replace function public.admin_catalogo() returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  return json_build_object(
    'materias', (select json_agg(row_to_json(m) order by m.ordem, m.nome) from materias m),
    'topicos', (select json_agg(json_build_object('id', t.id, 'materia', t.materia, 'anos', t.anos, 'titulo', t.titulo, 'resumo', t.resumo,
        'habilidades', t.habilidades, 'risco', t.risco, 'ativo', t.ativo, 'gerador', t.gerador,
        'modelo', (select status from modelos_gerador m where m.topico_id = t.id),
        'aprovadas', (select count(*) from perguntas p where p.topico_id = t.id and p.status = 'aprovada'),
        'em_revisao', (select count(*) from perguntas p where p.topico_id = t.id and p.status = 'em_revisao'),
        'em_temporada', exists (select 1 from olimpiada_topicos ot join olimpiadas o on o.id = ot.olimpiada_id where ot.topico_id = t.id and o.fim >= public._hoje()))
        order by t.materia, t.ordem, t.id) from topicos t),
    'habilidades', (select json_agg(json_build_object('codigo', h.codigo, 'tipo', h.tipo, 'componente', h.componente, 'anos', h.anos, 'texto', h.texto,
        'fonte', h.fonte, 'ativa', h.ativa, 'usos', (select count(*) from topicos t where h.codigo = any(t.habilidades))) order by h.tipo, h.codigo) from habilidades h),
    'estoque_minimo', coalesce((public._cfg('estoque')->>'minimo')::int, 15)
  );
end $$;

create or replace function public.admin_ativar(p_tipo text, p_id text, p_ativo bool, p_forcar bool default false) returns json
language plpgsql security definer set search_path = public as $$
declare aprov int; minimo int := coalesce((public._cfg('estoque')->>'minimo')::int, 15);
begin
  perform public._exige_admin();
  if p_tipo = 'materia' then update materias set ativa = p_ativo where id = p_id;
  elsif p_tipo = 'habilidade' then update habilidades set ativa = p_ativo, atualizado_em = now() where codigo = p_id;
  elsif p_tipo = 'topico' then
    if p_ativo then
      select count(*) into aprov from perguntas where topico_id = p_id and status = 'aprovada';
      if aprov < minimo and not exists (select 1 from modelos_gerador where topico_id = p_id and status = 'aprovada') and not coalesce(p_forcar, false) then
        return json_build_object('ok', false, 'motivo', 'estoque_baixo', 'aprovadas', aprov, 'minimo', minimo);
      end if;
    end if;
    update topicos set ativo = p_ativo where id = p_id;
  else raise exception 'tipo_invalido'; end if;
  if not found then raise exception 'item_inexistente'; end if;
  perform public._audit('admin', case when p_ativo then 'ligou_' else 'desligou_' end || p_tipo, p_id, jsonb_build_object('forcado', p_forcar));
  return json_build_object('ok', true);
end $$;

-- cria ou edita um assunto (trilha). Assunto novo nasce desligado.
create or replace function public.admin_salvar_topico(p_id text, p_materia text, p_anos int[], p_titulo text, p_resumo text, p_habilidades text[], p_risco text) returns json
language plpgsql security definer set search_path = public as $$
declare novo bool := not exists (select 1 from topicos where id = p_id);
begin
  perform public._exige_admin();
  if p_risco not in ('comum', 'sensivel') then raise exception 'risco_invalido'; end if;
  if exists (select 1 from unnest(p_habilidades) c where not exists (select 1 from habilidades h where h.codigo = c)) or cardinality(p_habilidades) = 0 then
    raise exception 'habilidade_inexistente'; end if;
  insert into topicos (id, materia, anos, titulo, resumo, habilidades, risco, ativo)
    values (p_id, p_materia, p_anos::smallint[], trim(p_titulo), trim(coalesce(p_resumo, '')), p_habilidades, p_risco, false)
  on conflict (id) do update set materia = excluded.materia, anos = excluded.anos, titulo = excluded.titulo, resumo = excluded.resumo,
    habilidades = excluded.habilidades, risco = excluded.risco;
  perform public._audit('admin', case when novo then 'criou_topico' else 'editou_topico' end, p_id, null);
  return json_build_object('ok', true, 'novo', novo);
end $$;

create or replace function public.admin_salvar_materia(p_id text, p_nome text, p_icone text, p_cor text) returns json
language plpgsql security definer set search_path = public as $$
declare novo bool := not exists (select 1 from materias where id = p_id);
begin
  perform public._exige_admin();
  insert into materias (id, nome, icone, cor, ativa) values (p_id, trim(p_nome), p_icone, p_cor, false)
  on conflict (id) do update set nome = excluded.nome, icone = excluded.icone, cor = excluded.cor;
  perform public._audit('admin', case when novo then 'criou_materia' else 'editou_materia' end, p_id, null);
  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- console: público e estoque
create or replace function public.admin_config_salvar(p_chave text, p_valor jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare atual jsonb;
begin
  perform public._exige_admin();
  if p_chave = 'publico' then
    if (p_valor->>'idade_min')::int not between 4 and 17 or (p_valor->>'idade_max')::int not between (p_valor->>'idade_min')::int and 17 then raise exception 'idade_invalida'; end if;
    p_valor := jsonb_build_object('idade_min', (p_valor->>'idade_min')::int, 'idade_max', (p_valor->>'idade_max')::int);
  elsif p_chave = 'estoque' then
    p_valor := jsonb_build_object('minimo', greatest(1, least(500, (p_valor->>'minimo')::int)));
  elsif p_chave = 'palavras_proibidas' then
    if jsonb_typeof(p_valor) <> 'array' then raise exception 'formato_invalido'; end if;
  else raise exception 'chave_invalida'; end if;
  atual := public._cfg(p_chave);
  perform public._cfg_set(p_chave, p_valor);
  perform public._audit('admin', 'config_' || p_chave, null, jsonb_build_object('antes', atual, 'depois', p_valor));
  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- console: base oficial (BNCC)
-- O MEC não tem API da BNCC. O console recebe um arquivo JSON com as habilidades (código, texto, componente, anos)
-- tirado do documento oficial, compara com o que está guardado e só aplica o que o administrador aceitar.
create or replace function public.admin_bncc() returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  return json_build_object(
    'versoes', coalesce((select json_agg(row_to_json(b) order by b.id desc) from bncc_versoes b), '[]'::json),
    'totais', (select json_object_agg(tipo, n) from (select tipo, count(*) n from habilidades group by tipo) x),
    'ativas', (select count(*) from habilidades where ativa)
  );
end $$;

create or replace function public.admin_bncc_comparar(p_itens jsonb) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  if jsonb_typeof(p_itens) <> 'array' then raise exception 'formato_invalido'; end if;
  return json_build_object(
    'novas', coalesce((select json_agg(i) from jsonb_array_elements(p_itens) i where not exists (select 1 from habilidades h where h.codigo = i->>'codigo')), '[]'::json),
    'alteradas', coalesce((select json_agg(json_build_object('codigo', h.codigo, 'antes', h.texto, 'depois', i->>'texto',
                    'perguntas', (select count(*) from perguntas p join topicos t on t.id = p.topico_id where h.codigo = any(t.habilidades) and p.status = 'aprovada')))
                  from jsonb_array_elements(p_itens) i join habilidades h on h.codigo = i->>'codigo' where h.texto <> i->>'texto'), '[]'::json),
    'removidas', coalesce((select json_agg(json_build_object('codigo', h.codigo, 'texto', h.texto))
                  from habilidades h where h.tipo = 'habilidade' and h.ativa
                    and (h.componente, h.anos) in (select distinct i->>'componente', array(select jsonb_array_elements_text(i->'anos'))::smallint[] from jsonb_array_elements(p_itens) i)
                    and not exists (select 1 from jsonb_array_elements(p_itens) i where i->>'codigo' = h.codigo)), '[]'::json)
  );
end $$;

create or replace function public.admin_bncc_aplicar(p_nome text, p_fonte text, p_itens jsonb, p_aceitar text[]) returns json
language plpgsql security definer set search_path = public as $$
declare vid bigint; n_novas int := 0; n_alt int := 0; n_rem int := 0; i jsonb;
begin
  perform public._exige_admin();
  insert into bncc_versoes (nome, fonte) values (trim(p_nome), p_fonte) returning id into vid;
  for i in select * from jsonb_array_elements(p_itens) where value->>'codigo' = any(p_aceitar) loop
    if not exists (select 1 from habilidades where codigo = i->>'codigo') then
      insert into habilidades (codigo, tipo, componente, anos, texto, fonte, versao_id, ativa)
        values (i->>'codigo', 'habilidade', i->>'componente', array(select jsonb_array_elements_text(i->'anos'))::smallint[], i->>'texto', p_fonte, vid, false);
      n_novas := n_novas + 1;
    elsif (select texto from habilidades where codigo = i->>'codigo') <> i->>'texto' then
      update habilidades set texto = i->>'texto', versao_id = vid, fonte = coalesce(p_fonte, fonte), atualizado_em = now() where codigo = i->>'codigo';
      update perguntas set revisar_bncc = true where status = 'aprovada' and topico_id in (select id from topicos where i->>'codigo' = any(habilidades));
      n_alt := n_alt + 1;
    end if;
  end loop;
  -- removidas aceitas: desligadas, nunca apagadas (o histórico continua apontando para elas)
  update habilidades set ativa = false, atualizado_em = now() where codigo = any(p_aceitar) and ativa
    and not exists (select 1 from jsonb_array_elements(p_itens) e where e.value->>'codigo' = habilidades.codigo);
  get diagnostics n_rem = row_count;
  update bncc_versoes set resumo = jsonb_build_object('novas', n_novas, 'alteradas', n_alt, 'desligadas', n_rem) where id = vid;
  perform public._audit('admin', 'atualizou_bncc', p_nome, jsonb_build_object('novas', n_novas, 'alteradas', n_alt, 'desligadas', n_rem));
  return json_build_object('ok', true, 'novas', n_novas, 'alteradas', n_alt, 'desligadas', n_rem);
end $$;

create or replace function public.admin_config_ler(p_chave text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._exige_admin();
  if p_chave not in ('publico', 'estoque', 'palavras_proibidas', 'revisor', 'ia') then raise exception 'chave_invalida'; end if;
  return public._cfg(p_chave);
end $$;

-- ---------------------------------------------------------------- console: base de governança
create or replace function public.admin_docs() returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  return coalesce((select json_agg(json_build_object('id', d.id, 'titulo', d.titulo, 'conteudo', d.conteudo, 'versao', d.versao, 'ativo', d.ativo,
      'atualizado_em', d.atualizado_em, 'historico', (select json_agg(json_build_object('versao', h.versao, 'em', h.em) order by h.versao desc) from governanca_historico h where h.doc_id = d.id))
      order by d.ordem, d.id) from governanca_docs d), '[]'::json);
end $$;

create or replace function public.admin_salvar_doc(p_id text, p_titulo text, p_conteudo text, p_ativo bool default true) returns json
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  perform public._exige_admin();
  if char_length(coalesce(trim(p_conteudo), '')) < 20 then raise exception 'conteudo_curto'; end if;
  insert into governanca_docs (id, titulo, conteudo, versao, ativo) values (p_id, trim(p_titulo), p_conteudo, 1, coalesce(p_ativo, true))
  on conflict (id) do update set titulo = excluded.titulo, conteudo = excluded.conteudo, versao = governanca_docs.versao + 1,
    ativo = excluded.ativo, atualizado_em = now()
  returning versao into v;
  insert into governanca_historico (doc_id, versao, titulo, conteudo) values (p_id, v, trim(p_titulo), p_conteudo) on conflict do nothing;
  perform public._audit('admin', 'salvou_documento', p_id || ' v' || v, null);
  perform public._recalibrar('documento de governança alterado: ' || p_id);
  return json_build_object('ok', true, 'versao', v);
end $$;

-- ---------------------------------------------------------------- console: pedidos das famílias
create or replace function public.admin_pedidos(p_status text default 'aberto') returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  return coalesce((select json_agg(json_build_object('id', d.id, 'pergunta', d.pergunta_id, 'versao', d.versao, 'tipo', d.tipo, 'motivo', d.motivo,
      'comentario', d.comentario, 'grave', d.grave, 'status', d.status, 'decisao', d.decisao, 'resposta', d.resposta,
      'criado_em', d.criado_em, 'respondido_em', d.respondido_em,
      'prazo', d.criado_em + case when d.grave then interval '2 days' else interval '7 days' end,
      'estado_pergunta', coalesce((select status from perguntas where id = d.pergunta_id), (select status from modelos_gerador where 'g:' || topico_id = d.pergunta_id)),
      'enunciado', (select v.enunciado from pergunta_versoes v where v.pergunta_id = d.pergunta_id and v.versao = coalesce(d.versao, 1)))
      order by d.grave desc, d.criado_em) from pedidos d where p_status is null or d.status = p_status), '[]'::json);
end $$;

create or replace function public.admin_responder_pedido(p_id bigint, p_decisao text, p_resposta text) returns json
language plpgsql security definer set search_path = public as $$
declare d pedidos;
begin
  perform public._exige_admin();
  if p_decisao not in ('corrigida', 'mantida', 'aposentada') then raise exception 'decisao_invalida'; end if;
  if coalesce(trim(p_resposta), '') = '' then raise exception 'resposta_obrigatoria'; end if;
  select * into d from pedidos where id = p_id;
  if d.id is null then raise exception 'pedido_inexistente'; end if;
  update pedidos set status = 'respondido', decisao = p_decisao, resposta = trim(p_resposta), respondido_em = now() where id = p_id;
  if p_decisao = 'aposentada' then
    if d.pergunta_id like 'g:%' then update modelos_gerador set status = 'suspensa', motivo = 'pedido de família', decidido_em = now() where 'g:' || topico_id = d.pergunta_id;
    else update perguntas set status = 'aposentada', motivo_status = 'pedido de família', atualizado_em = now() where id = d.pergunta_id; end if;
  elsif p_decisao = 'mantida' and d.grave then
    -- a suspensão preventiva cai quando o administrador conclui que a pergunta é adequada
    if d.pergunta_id like 'g:%' then update modelos_gerador set status = 'aprovada', motivo = null, decidido_em = now() where 'g:' || topico_id = d.pergunta_id and status = 'suspensa';
    else update perguntas set status = 'aprovada', motivo_status = null where id = d.pergunta_id and status = 'suspensa' and versao_servida is not null; end if;
  end if;
  perform public._audit('admin', 'respondeu_pedido', d.pergunta_id, jsonb_build_object('pedido', p_id, 'decisao', p_decisao));
  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- console: revisor automático
create or replace function public.admin_revisor() returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  return json_build_object('config', public._cfg('revisor'), 'calibracao', public._calibracao(),
    'aprovadas_auto', (select count(*) from pergunta_versoes where decidido_por = 'revisor'),
    'amostra_pendente', (select count(*) from pergunta_versoes where amostra and not amostra_conferida),
    'docs_ativos', (select count(*) from governanca_docs where ativo));
end $$;

create or replace function public.admin_revisor_salvar(p_auto bool, p_despausar bool default false) returns json
language plpgsql security definer set search_path = public as $$
declare r jsonb := public._cfg('revisor');
begin
  perform public._exige_admin();
  if p_auto and not coalesce((public._calibracao()->>'ok')::bool, false) then
    return json_build_object('ok', false, 'motivo', 'calibracao_incompleta', 'calibracao', public._calibracao());
  end if;
  r := r || jsonb_build_object('auto', p_auto);
  if p_despausar or not p_auto then r := r || jsonb_build_object('pausado', null); end if;
  if not p_auto then r := r || jsonb_build_object('pausado', null); end if;
  perform public._cfg_set('revisor', r);
  perform public._audit('admin', case when p_auto then 'ligou_aprovacao_automatica' else 'desligou_aprovacao_automatica' end, null, null);
  return json_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- console: IA (provedores, chaves, custos)
create or replace function public.admin_ia() returns json
language plpgsql security definer set search_path = public as $$
declare ia jsonb := public._cfg('ia');
begin
  perform public._exige_admin();
  return json_build_object('config', ia,
    'chaves', coalesce((select json_agg(json_build_object('provedor', provedor, 'tipo', tipo, 'final', final, 'atualizado_em', atualizado_em)) from ia_chaves), '[]'::json),
    'gasto_mes', (select coalesce(sum(custo_usd), 0) from ia_chamadas where em >= date_trunc('month', now())),
    'por_provedor', coalesce((select json_agg(x) from (select provedor, tarefa, count(*) chamadas, sum(tokens_in) tokens_in, sum(tokens_out) tokens_out, sum(custo_usd) custo
                        from ia_chamadas where em >= date_trunc('month', now()) group by 1, 2 order by 1, 2) x), '[]'::json),
    'por_materia', coalesce((select json_agg(x) from (select split_part(topico_id, '-', 1) materia, sum(custo_usd) custo
                        from ia_chamadas where em >= date_trunc('month', now()) and topico_id is not null group by 1 order by 2 desc) x), '[]'::json),
    'saldo_estimado', (select json_object_agg(p, case when ia->'saldo'->p->>'valor' is null then null else
                         (ia->'saldo'->p->>'valor')::numeric - (select coalesce(sum(custo_usd), 0) from ia_chamadas where provedor = p and em >= (ia->'saldo'->p->>'em')::timestamptz) end)
                       from unnest(array['anthropic', 'openai']) p),
    'recentes', coalesce((select json_agg(x) from (select em, provedor, modelo, tarefa, topico_id, tokens_in, tokens_out, custo_usd, ok, erro from ia_chamadas order by id desc limit 30) x), '[]'::json));
end $$;

create or replace function public.admin_ia_salvar(p_cfg jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare atual jsonb := public._cfg('ia'); novo jsonb; k text;
begin
  perform public._exige_admin();
  novo := atual;
  foreach k in array array['gerar', 'revisar', 'teto_usd', 'alerta_pct', 'precos', 'rotina'] loop
    if p_cfg ? k then novo := novo || jsonb_build_object(k, p_cfg->k); end if;
  end loop;
  if p_cfg ? 'saldo' then novo := jsonb_set(novo, '{saldo}', coalesce(atual->'saldo', '{}') || (p_cfg->'saldo')); end if;
  if (novo->>'teto_usd')::numeric < 0 then raise exception 'teto_invalido'; end if;
  foreach k in array array['gerar', 'revisar'] loop
    if novo->k->>'provedor' not in ('anthropic', 'openai') or coalesce(novo->k->>'modelo', '') = '' then raise exception 'provedor_invalido'; end if;
  end loop;
  perform public._cfg_set('ia', novo);
  perform public._audit('admin', 'config_ia', null, jsonb_build_object('antes', atual, 'depois', novo));
  -- trocar o provedor ou o modelo do revisor zera a calibragem: ele precisa provar de novo que decide como o administrador
  if atual->'revisar' is distinct from novo->'revisar' then perform public._recalibrar('revisor trocou de modelo'); end if;
  return json_build_object('ok', true);
end $$;

-- guarda a chave no cofre do Supabase (Vault). p_chave vazia apaga.
create or replace function public.admin_ia_chave(p_provedor text, p_tipo text, p_chave text) returns json
language plpgsql security definer set search_path = public, vault as $$
declare atual ia_chaves; sid uuid; nome text := 'aventurma_' || p_provedor || '_' || p_tipo;
begin
  perform public._exige_admin();
  if p_provedor not in ('anthropic', 'openai') or p_tipo not in ('api', 'admin') then raise exception 'provedor_invalido'; end if;
  select * into atual from ia_chaves where provedor = p_provedor and tipo = p_tipo;
  if coalesce(trim(p_chave), '') = '' then
    if atual.segredo_id is not null then delete from vault.secrets where id = atual.segredo_id; end if;
    delete from ia_chaves where provedor = p_provedor and tipo = p_tipo;
    perform public._audit('admin', 'apagou_chave_ia', p_provedor || '/' || p_tipo, null);
    return json_build_object('ok', true);
  end if;
  if char_length(trim(p_chave)) < 20 then raise exception 'chave_invalida'; end if;
  if atual.segredo_id is not null then
    perform vault.update_secret(atual.segredo_id, trim(p_chave));
    sid := atual.segredo_id;
  else
    delete from vault.secrets where name = nome;
    sid := vault.create_secret(trim(p_chave), nome, 'Chave de IA do console do Aventurma');
  end if;
  insert into ia_chaves (provedor, tipo, segredo_id, final) values (p_provedor, p_tipo, sid, right(trim(p_chave), 4))
  on conflict (provedor, tipo) do update set segredo_id = excluded.segredo_id, final = excluded.final, atualizado_em = now();
  perform public._audit('admin', 'salvou_chave_ia', p_provedor || '/' || p_tipo, jsonb_build_object('final', right(trim(p_chave), 4)));
  return json_build_object('ok', true, 'final', right(trim(p_chave), 4));
end $$;

create or replace function public.admin_auditoria(p_limite int default 200, p_busca text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._exige_admin();
  return coalesce((select json_agg(a) from (select id, em, ator, acao, alvo, detalhes from auditoria
      where p_busca is null or acao ilike '%' || p_busca || '%' or alvo ilike '%' || p_busca || '%' or ator ilike '%' || p_busca || '%'
      order by id desc limit least(greatest(p_limite, 1), 1000)) a), '[]'::json);
end $$;

-- ---------------------------------------------------------------- funções do servidor de IA (só a service_role, usada pela Edge Function)
create or replace function public._ia_chave(p_provedor text, p_tipo text default 'api') returns text
language sql stable security definer set search_path = public, vault as $$
  select s.decrypted_secret from ia_chaves c join vault.decrypted_secrets s on s.id = c.segredo_id where c.provedor = p_provedor and c.tipo = p_tipo
$$;

create or replace function public._ia_config() returns jsonb language sql stable security definer set search_path = public as $$
  select public._cfg('ia') || jsonb_build_object('gasto_mes', (select coalesce(sum(custo_usd), 0) from ia_chamadas where em >= date_trunc('month', now())),
    'chaves', (select coalesce(jsonb_agg(provedor || '/' || tipo), '[]') from ia_chaves),
    'gerados_hoje', (select count(*) from perguntas where origem = 'ia' and criado_em >= (public._hoje())::timestamp at time zone 'America/Sao_Paulo'),
    'revisados_hoje', (select count(*) from pergunta_versoes where parecer_em >= (public._hoje())::timestamp at time zone 'America/Sao_Paulo'))
$$;

create or replace function public._ia_registrar_chamada(p_provedor text, p_modelo text, p_tarefa text, p_topico text, p_in int, p_out int, p_custo numeric, p_ok bool, p_erro text) returns void
language sql security definer set search_path = public as $$
  insert into ia_chamadas (provedor, modelo, tarefa, topico_id, tokens_in, tokens_out, custo_usd, ok, erro)
  values (p_provedor, p_modelo, p_tarefa, p_topico, coalesce(p_in, 0), coalesce(p_out, 0), coalesce(p_custo, 0), p_ok, left(p_erro, 500))
$$;

-- assuntos de Temporadas abertas (ou futuras) abaixo do estoque mínimo, contando o que já está em revisão
create or replace function public._ia_estoque_baixo() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('topico', t.id, 'falta', m.minimo - x.n) order by x.n), '[]')
  from topicos t
  cross join (select coalesce((public._cfg('estoque')->>'minimo')::int, 15) minimo) m
  cross join lateral (select count(*) n from perguntas p where p.topico_id = t.id and p.status in ('aprovada', 'em_revisao')) x
  where t.ativo and x.n < m.minimo
    and t.id in (select ot.topico_id from olimpiada_topicos ot join olimpiadas o on o.id = ot.olimpiada_id where o.fim >= public._hoje())
    and not exists (select 1 from modelos_gerador g where g.topico_id = t.id and g.status = 'aprovada')
$$;

create or replace function public._ia_contexto_gerar(p_topico text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'topico', jsonb_build_object('id', t.id, 'titulo', t.titulo, 'resumo', t.resumo, 'anos', t.anos, 'risco', t.risco,
                                 'materia', (select nome from materias where id = t.materia)),
    'habilidades', (select jsonb_agg(jsonb_build_object('codigo', h.codigo, 'tipo', h.tipo, 'texto', h.texto)) from habilidades h where h.codigo = any(t.habilidades)),
    'guia', (select string_agg('## ' || d.titulo || E'\n' || d.conteudo, E'\n\n' order by d.ordem) from governanca_docs d where d.ativo),
    'exemplos', (select coalesce(jsonb_agg(jsonb_build_object('e', v.enunciado, 'o', v.opcoes, 'x', v.explicacao)), '[]') from (
                   select v.* from perguntas p join pergunta_versoes v on v.pergunta_id = p.id and v.versao = p.versao_servida
                   where p.topico_id = t.id and p.status = 'aprovada' order by random() limit 5) v),
    'existentes', (select coalesce(jsonb_agg(v.enunciado), '[]') from perguntas p join pergunta_versoes v on v.pergunta_id = p.id and v.versao = p.versao_atual
                   where p.topico_id = t.id and p.status not in ('rejeitada', 'aposentada')))
  from topicos t where t.id = p_topico
$$;

create or replace function public._ia_salvar_rascunho(p_topico text, p_enunciado text, p_opcoes jsonb, p_explicacao text, p_modelo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare chk jsonb := public._checagens(p_topico, p_enunciado, p_opcoes, p_explicacao); novo text;
begin
  if not (chk->>'ok')::bool then
    perform public._audit('sistema', 'descartou_rascunho_ia', p_topico, jsonb_build_object('falhas', chk->'falhas', 'enunciado', left(p_enunciado, 200)));
    return jsonb_build_object('ok', false, 'checagens', chk);
  end if;
  novo := p_topico || ':ia' || nextval('perguntas_seq');
  insert into perguntas (id, topico_id, origem, status) values (novo, p_topico, 'ia', 'em_revisao');
  insert into pergunta_versoes (pergunta_id, versao, enunciado, opcoes, explicacao, autor, checagens)
    values (novo, 1, trim(p_enunciado), p_opcoes, trim(p_explicacao), 'ia:' || p_modelo, chk);
  perform public._audit('sistema', 'rascunho_ia', novo || ' v1', jsonb_build_object('modelo', p_modelo));
  return jsonb_build_object('ok', true, 'id', novo);
end $$;

create or replace function public._ia_pendentes(p_n int default 10) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.pergunta_id, 'versao', x.versao)), '[]') from (
    select v.pergunta_id, v.versao from pergunta_versoes v where v.status = 'em_revisao' and v.parecer is null order by v.criado_em limit p_n) x
$$;

create or replace function public._ia_contexto_revisar(p_id text, p_versao int) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'pergunta', jsonb_build_object('id', v.pergunta_id, 'versao', v.versao, 'enunciado', v.enunciado, 'opcoes', v.opcoes, 'explicacao', v.explicacao,
                                   'certa', v.opcoes->0, 'checagens', v.checagens),
    'topico', jsonb_build_object('id', t.id, 'titulo', t.titulo, 'anos', t.anos, 'risco', t.risco, 'materia', (select nome from materias where id = t.materia)),
    'habilidades', (select jsonb_agg(jsonb_build_object('codigo', h.codigo, 'tipo', h.tipo, 'texto', h.texto)) from habilidades h where h.codigo = any(t.habilidades)),
    'documentos', (select jsonb_agg(jsonb_build_object('id', d.id, 'titulo', d.titulo, 'versao', d.versao, 'conteudo', d.conteudo) order by d.ordem) from governanca_docs d where d.ativo),
    'decisoes_admin', (select coalesce(jsonb_agg(jsonb_build_object('enunciado', x.enunciado, 'decisao', x.decisao_admin, 'motivo', x.motivo)), '[]') from (
        select v2.enunciado, v2.decisao_admin, v2.motivo from pergunta_versoes v2 join perguntas p2 on p2.id = v2.pergunta_id
        where v2.decisao_admin is not null and v2.motivo is not null and p2.topico_id like split_part(t.id, '-', 1) || '-%'
        order by v2.decidido_em desc limit 12) x))
  from pergunta_versoes v join perguntas p on p.id = v.pergunta_id join topicos t on t.id = p.topico_id
  where v.pergunta_id = p_id and v.versao = p_versao
$$;

create or replace function public._ia_registrar_parecer(p_id text, p_versao int, p_parecer jsonb, p_modelo text) returns text
language plpgsql security definer set search_path = public as $$
declare rec text; res text;
begin
  rec := case when jsonb_typeof(p_parecer->'perfis') = 'array'
              and (select bool_and(e->>'decisao' = 'aprovar') from jsonb_array_elements(p_parecer->'perfis') e) then 'aprovar' else 'reprovar' end;
  update pergunta_versoes set parecer = p_parecer, parecer_em = now(), parecer_modelo = p_modelo, recomendacao = rec
    where pergunta_id = p_id and versao = p_versao and status = 'em_revisao';
  if not found then return 'ignorada'; end if;
  perform public._audit('revisor', 'parecer_' || rec, p_id || ' v' || p_versao,
    jsonb_build_object('modelo', p_modelo, 'sensivel', p_parecer->'sensivel', 'perfis', (select jsonb_agg(jsonb_build_object('perfil', e->'perfil', 'decisao', e->'decisao', 'regra', e->'regra'))
                                                                                         from jsonb_array_elements(p_parecer->'perfis') e)));
  res := public._decidir_auto(p_id, p_versao);
  return rec || ':' || res;
end $$;

-- ---------------------------------------------------------------- permissões das funções
do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f'
             and p.prorettype not in ('trigger'::regtype, 'event_trigger'::regtype) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if left(f.proname, 1) <> '_' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
  -- auxiliares são chamadas de dentro das funções públicas (security definer), não pelo app
  execute 'grant execute on function public.ver_convite(text) to anon';
  execute 'grant execute on function public.catalogo_publico() to anon';
  -- a função do servidor (aventurma-ia) usa a chave de serviço e só chama estas
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like '\_ia\_%' loop
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- importação de lotes curados (perguntas escritas e revisadas por Claude, 04/12/2026): ver importar-lotes.sql
