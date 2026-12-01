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
alter table public.respostas add column if not exists no_tempo bool not null default true;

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
        from (select (se.inicio at time zone 'America/Sao_Paulo')::date dia, sum(se.segundos) s,
                     (select count(*) from respostas r where r.crianca_id = p_id and r.dia = (se.inicio at time zone 'America/Sao_Paulo')::date) q
              from sessoes se where se.crianca_id = p_id and se.inicio > now() - interval '28 days'
              group by 1) d), '[]'::json)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------- olimpíadas
create or replace function public._checa_topicos(p_topicos text[]) returns void language plpgsql immutable as $$
declare n int;
begin
  if p_topicos is null or array_length(p_topicos, 1) is null then raise exception 'sem_topicos'; end if;
  if array_length(p_topicos, 1) > 60 then raise exception 'topicos_demais'; end if;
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
end $$;
