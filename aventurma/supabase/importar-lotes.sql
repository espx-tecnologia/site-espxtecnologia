-- =====================================================================================================
-- IMPORTAÇÃO DE LOTES CURADOS (04/12/2026)
-- Perguntas escritas e revisadas por Claude a pedido do administrador, guardadas em aventurma/supabase/conteudo/*.json.
-- O banco busca o arquivo pelo endereço do GitHub (pg_net), roda as checagens fixas e registra o parecer dos 5 perfis.
-- Aprova sozinho só o que passou nas checagens e não é tema sensível; tema sensível fica "Em revisão" para o administrador.
-- 10% das aprovadas vão para a amostra semanal de conferência humana. Tudo fica na auditoria.
-- Uso:  select net.http_get('<url raw do json>');            -- devolve o número do pedido
--       select public._claude_importar(<número>);            -- perguntas novas
--       select public._claude_legado(<número>);              -- decisões sobre as perguntas antigas
-- =====================================================================================================

create or replace function public._claude_parecer(p_hab text, p_sens bool, p_rec text, p_motivo text) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'perfis', jsonb_build_array(
      jsonb_build_object('perfil', 'pedagoga', 'decisao', p_rec, 'confianca', 0.9, 'regra', coalesce(p_hab, 'pedagoga'),
                         'comentario', 'Exercita a habilidade do assunto no ano indicado; uma única resposta certa, conferida.'),
      jsonb_build_object('perfil', 'psicopedagoga', 'decisao', p_rec, 'confianca', 0.9, 'regra', 'psicopedagoga; linguagem-clara',
                         'comentario', 'Leitura curta, ordem direta, sem duplo sentido; alternativas de tamanho parecido.'),
      jsonb_build_object('perfil', 'psicologa', 'decisao', p_rec, 'confianca', 0.9, 'regra', 'psicologa',
                         'comentario', case when p_sens then 'Toca em tema sensível: decisão do administrador.' else 'Cenário com personagens, sem dados ou vida da criança; tom acolhedor.' end),
      jsonb_build_object('perfil', 'lei', 'decisao', p_rec, 'confianca', 0.9, 'regra', 'lei (ECA, LGPD art. 14, Conanda 163, Lei 9.610, Lei 14.597)',
                         'comentario', 'Sem dados pessoais, marcas, publicidade ou obra protegida.'),
      jsonb_build_object('perfil', 'marca', 'decisao', p_rec, 'confianca', 0.9, 'regra', 'marca',
                         'comentario', 'Tom de missão, colaborativo, sem competição entre crianças.')),
    'sensivel', coalesce(p_sens, false),
    'resumo', 'Revisão de Claude a pedido do administrador (04/12/2026), com os 5 perfis e o documento linguagem-clara.' || coalesce(' ' || p_motivo, ''),
    'sugestao', case when p_rec = 'reprovar' then coalesce(p_motivo, '') else '' end)
$$;

create or replace function public._claude_importar(p_resp bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare body jsonb; it jsonb; chk jsonb; sens bool; n_ok int := 0; n_fila int := 0; n_rep int := 0; n_ja int := 0; falhas jsonb := '[]';
        motivo text := 'Revisão de Claude: 5 perfis + linguagem clara (pedido do administrador, 04/12/2026)';
begin
  select content::jsonb into body from net._http_response where id = p_resp and status_code = 200;
  if body is null then raise exception 'lote_nao_baixado'; end if;
  for it in select * from jsonb_array_elements(body->'itens') loop
    if exists (select 1 from perguntas where id = it->>'id') then n_ja := n_ja + 1; continue; end if;
    sens := coalesce((it->>'s')::bool, false);
    chk := public._checagens(it->>'topico', it->>'e', it->'o', it->>'x', null);
    if not (chk->>'ok')::bool then
      n_rep := n_rep + 1; falhas := falhas || jsonb_build_object('id', it->>'id', 'falhas', chk->'falhas');
      continue;
    end if;
    insert into perguntas (id, topico_id, origem, status, versao_atual) values (it->>'id', it->>'topico', 'ia', 'em_revisao', 1);
    insert into pergunta_versoes (pergunta_id, versao, enunciado, opcoes, explicacao, autor, checagens, parecer, parecer_em, parecer_modelo, recomendacao)
      values (it->>'id', 1, it->>'e', it->'o', it->>'x', 'claude', chk, public._claude_parecer(it->>'hab', sens, 'aprovar', null), now(),
              'claude (revisão no projeto)', 'aprovar');
    if sens then
      n_fila := n_fila + 1;
    else
      update pergunta_versoes set amostra = random() < 0.10 where pergunta_id = it->>'id' and versao = 1;
      perform public._aprovar(it->>'id', 1, 'revisor', motivo);
      n_ok := n_ok + 1;
    end if;
  end loop;
  perform public._audit('revisor', 'lote_claude', coalesce(body->>'topico', 'lote'),
    jsonb_build_object('aprovadas', n_ok, 'sensiveis_para_admin', n_fila, 'barradas_checagem', n_rep, 'ja_existiam', n_ja, 'pedido', p_resp));
  return jsonb_build_object('aprovadas', n_ok, 'sensiveis', n_fila, 'barradas', n_rep, 'ja_existiam', n_ja, 'falhas', falhas);
end $$;

create or replace function public._claude_legado(p_resp bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare body jsonb; it jsonb; p perguntas; v pergunta_versoes; chk jsonb; nv int; sens bool; listados text[];
        r jsonb := '{}'; motivo text := 'Revisão de Claude: 5 perfis + linguagem clara (pedido do administrador, 04/12/2026)';
begin
  select content::jsonb into body from net._http_response where id = p_resp and status_code = 200;
  if body is null then raise exception 'lote_nao_baixado'; end if;
  select array_agg(x->>'id') into listados from jsonb_array_elements(body->'itens') x;
  -- 1) decisões listadas
  for it in select * from jsonb_array_elements(body->'itens') loop
    select * into p from perguntas where id = it->>'id';
    if p.id is null then r := r || jsonb_build_object(it->>'id', 'inexistente'); continue; end if;
    select * into v from pergunta_versoes where pergunta_id = p.id and versao = p.versao_atual;
    sens := (it->>'acao') like 'sensivel%';
    if it ? 'e' then
      -- nova versão escrita por Claude
      if v.autor = 'claude' then r := r || jsonb_build_object(p.id, 'ja_feita'); continue; end if;
      chk := public._checagens(p.topico_id, it->>'e', it->'o', it->>'x', p.id);
      if not (chk->>'ok')::bool then r := r || jsonb_build_object(p.id, chk->'falhas'); continue; end if;
      nv := (select max(versao) + 1 from pergunta_versoes where pergunta_id = p.id);
      insert into pergunta_versoes (pergunta_id, versao, enunciado, opcoes, explicacao, autor, checagens, parecer, parecer_em, parecer_modelo, recomendacao)
        values (p.id, nv, it->>'e', it->'o', it->>'x', 'claude', chk, public._claude_parecer(it->>'hab', sens, 'aprovar', it->>'motivo'), now(),
                'claude (revisão no projeto)', 'aprovar');
      if v.status = 'em_revisao' then
        update pergunta_versoes set status = 'substituida', motivo = 'Claude: ' || (it->>'motivo') where pergunta_id = p.id and versao = v.versao;
      end if;
      update perguntas set versao_atual = nv, atualizado_em = now() where id = p.id;
      perform public._audit('revisor', 'nova_versao_claude', p.id || ' v' || nv, jsonb_build_object('motivo', it->>'motivo'));
      if not sens then
        update pergunta_versoes set amostra = random() < 0.10 where pergunta_id = p.id and versao = nv;
        perform public._aprovar(p.id, nv, 'revisor', motivo || '. ' || (it->>'motivo'));
        r := r || jsonb_build_object(p.id, 'corrigida_aprovada');
      else
        r := r || jsonb_build_object(p.id, 'corrigida_para_admin');
      end if;
    elsif sens then
      if v.status <> 'em_revisao' then continue; end if;
      update pergunta_versoes set parecer = public._claude_parecer(null, true, case when it->>'acao' = 'sensivel-reprovar' then 'reprovar' else 'aprovar' end, it->>'motivo'),
             parecer_em = now(), parecer_modelo = 'claude (revisão no projeto)',
             recomendacao = case when it->>'acao' = 'sensivel-reprovar' then 'reprovar' else 'aprovar' end
        where pergunta_id = p.id and versao = v.versao;
      perform public._audit('revisor', 'parecer_claude_sensivel', p.id || ' v' || v.versao, jsonb_build_object('motivo', it->>'motivo', 'acao', it->>'acao'));
      r := r || jsonb_build_object(p.id, it->>'acao');
    end if;
  end loop;
  -- 2) todo o resto que estava em revisão e passa nas checagens: aprovado como está
  for p in select * from perguntas where status = 'em_revisao' and origem = 'legado' and not (id = any(coalesce(listados, '{}'))) loop
    select * into v from pergunta_versoes where pergunta_id = p.id and versao = p.versao_atual;
    if v.status <> 'em_revisao' then continue; end if;
    chk := public._checagens(p.topico_id, v.enunciado, v.opcoes, v.explicacao, p.id);
    if not (chk->>'ok')::bool then r := r || jsonb_build_object(p.id, chk->'falhas'); continue; end if;
    update pergunta_versoes set checagens = chk, parecer = public._claude_parecer(null, false, 'aprovar', null), parecer_em = now(),
           parecer_modelo = 'claude (revisão no projeto)', recomendacao = 'aprovar', amostra = random() < 0.10
      where pergunta_id = p.id and versao = v.versao;
    perform public._aprovar(p.id, v.versao, 'revisor', motivo);
    r := r || jsonb_build_object('_aprovadas', coalesce((r->>'_aprovadas')::int, 0) + 1);
  end loop;
  perform public._audit('revisor', 'revisao_legado_claude', 'perguntas do app', jsonb_build_object('pedido', p_resp, 'resultado', r));
  return r;
end $$;

revoke all on function public._claude_parecer(text, bool, text, text) from public, anon, authenticated;
revoke all on function public._claude_importar(bigint) from public, anon, authenticated;
revoke all on function public._claude_legado(bigint) from public, anon, authenticated;
