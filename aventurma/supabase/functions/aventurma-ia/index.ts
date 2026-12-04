// Função do servidor "aventurma-ia" (Supabase Edge Function).
// É o único lugar que fala com provedores de IA. Regras fixas:
//   * só o administrador (com segundo fator) ou a rotina agendada chamam esta função;
//   * as chaves ficam no cofre do Supabase e só são lidas aqui, nunca vão para o navegador;
//   * nenhum dado de criança vai para a IA: só assunto, habilidades, documentos de governança e perguntas;
//   * a IA nunca fala com criança; ela gera rascunhos e dá parecer. Quem decide é o banco (_decidir_auto) ou o administrador;
//   * quem gera não aprova: geração e revisão são chamadas separadas, e a revisão não vê o pedido de geração;
//   * teto mensal: nenhuma chamada sai se o gasto do mês já chegou ao teto configurado no console.
import Anthropic from 'npm:@anthropic-ai/sdk@1.9.0';
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

const env = (k: string) => Deno.env.get(k) || '';
const SUPA_URL = env('SUPABASE_URL'), SERVICO = env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'), ANON = env('SUPABASE_PUBLISHABLE_KEY') || env('SUPABASE_ANON_KEY');
const ROTINA = env('ROTINA_SEGREDO');
// só para testes locais: aponta os provedores para um servidor de mentira
const BASE_ANTHROPIC = env('IA_TESTE_ANTHROPIC') || undefined, BASE_OPENAI = env('IA_TESTE_OPENAI') || 'https://api.openai.com';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, x-rotina', 'access-control-allow-methods': 'POST, OPTIONS' };
const PERFIS = ['pedagoga', 'psicopedagoga', 'psicologa', 'lei', 'marca'];
const db = createClient(SUPA_URL, SERVICO, { auth: { persistSession: false } });

class Erro extends Error { constructor(public codigo: string, msg?: string) { super(msg || codigo) } }
const resposta = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'content-type': 'application/json' } });

async function rpc(fn: string, args: Record<string, unknown> = {}) {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Erro('banco', `${fn}: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------- chamada ao provedor, com teto e registro de custo
type Tarefa = 'gerar' | 'revisar';
// mensagens claras quando o provedor recusa (chave errada, permissão faltando, sem crédito, modelo fora do projeto)
function erroProvedor(provedor: string, status: number, j: any, oQue: 'listar' | 'chamar', modelo = ''): Erro {
  const msg = String(j?.error?.message || ''), tipo = String(j?.error?.code || j?.error?.type || '');
  const nome = provedor === 'openai' ? 'OpenAI' : 'Anthropic';
  if (status === 401) return new Erro('chave_recusada', `A ${nome} recusou a chave (inválida, revogada ou de outro projeto). Cole a chave de novo.`);
  if (status === 403 || /scope|permission/i.test(msg)) {
    if (provedor === 'openai') return new Erro('chave_sem_permissao', oQue === 'listar'
      ? 'A chave da OpenAI não tem permissão para listar modelos. Em platform.openai.com > API keys, edite a chave e dê "Read" em "List models" (ou escolha "All").'
      : 'A chave da OpenAI não tem permissão para usar modelos. Em platform.openai.com > API keys, edite a chave e dê "Write" em "Model capabilities" (ou escolha "All").');
    return new Erro('chave_sem_permissao', `A ${nome} negou acesso a esta chave: ${msg}`);
  }
  if (status === 404 || tipo === 'model_not_found') return new Erro('modelo_indisponivel', `O modelo ${modelo} não existe ou não está liberado para esta chave na ${nome}.`);
  if (tipo === 'insufficient_quota' || /credit balance|quota/i.test(msg)) return new Erro('sem_credito', `A conta da ${nome} está sem crédito. Adicione saldo na página de cobrança do provedor.`);
  return new Erro('provedor', `${nome} ${status}: ${msg}`);
}

// lista os modelos de texto que a chave de API pode usar, direto do provedor
async function modelos(provedor: string) {
  if (provedor !== 'anthropic' && provedor !== 'openai') throw new Erro('provedor_invalido');
  const chave = await rpc('_ia_chave', { p_provedor: provedor, p_tipo: 'api' });
  if (!chave) throw new Erro('sem_chave', `Cole a chave de API de ${provedor === 'openai' ? 'OpenAI' : 'Anthropic'} no console.`);
  if (provedor === 'openai') {
    const r = await fetch(`${BASE_OPENAI}/v1/models`, { headers: { authorization: `Bearer ${chave}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw erroProvedor('openai', r.status, j, 'listar');
    // só modelos de conversa que respondem em chat/completions; fora áudio, imagem, embeddings, versões datadas etc.
    const fora = /(audio|realtime|transcribe|tts|whisper|dall-e|image|embedding|moderation|search|instruct|codex|computer-use|deep-research|-pro\b|babbage|davinci|\d{4}-\d{2}-\d{2})/i;
    const lista = (j.data || []).filter((m: any) => /^(gpt-|o\d|chatgpt-)/.test(m.id) && !fora.test(m.id))
      .sort((a: any, b: any) => (b.created || 0) - (a.created || 0)).map((m: any) => ({ id: m.id, nome: m.id }));
    return { provedor, modelos: lista };
  }
  const lista: unknown[] = [];
  let depois: string | null = null;
  for (let i = 0; i < 5; i++) {
    const u = new URL(`${BASE_ANTHROPIC || 'https://api.anthropic.com'}/v1/models`); u.searchParams.set('limit', '100');
    if (depois) u.searchParams.set('after_id', depois);
    const r = await fetch(u, { headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw erroProvedor('anthropic', r.status, j, 'listar');
    for (const m of j.data || []) lista.push({ id: m.id, nome: m.display_name || m.id });
    if (!j.has_more) break; depois = j.last_id;
  }
  return { provedor, modelos: lista };
}

// escolha: permite testar o provedor/modelo que está na tela antes de salvar
type Escolha = { provedor?: string, modelo?: string, preco?: unknown };
async function chamar(tarefa: Tarefa, topico: string | null, sistema: string, usuario: string, schema: Record<string, unknown>, escolha: Escolha = {}) {
  const cfg = await rpc('_ia_config');
  const usar = escolha.provedor && escolha.modelo ? escolha : (cfg[tarefa] || {});
  const provedor = usar.provedor, modelo = usar.modelo;
  if (Number(cfg.gasto_mes) >= Number(cfg.teto_usd)) throw new Erro('teto_atingido', `Gasto do mês (US$ ${Number(cfg.gasto_mes).toFixed(2)}) chegou ao teto de US$ ${cfg.teto_usd}.`);
  const precoTela = Array.isArray(escolha.preco) && escolha.preco.length === 2 && escolha.preco.every(x => Number.isFinite(Number(x)) && Number(x) >= 0) ? escolha.preco.map(Number) : null;
  const preco = precoTela || cfg.precos?.[modelo];
  if (!Array.isArray(preco) || preco.length !== 2) throw new Erro('sem_preco', `Cadastre o preço do modelo ${modelo} no console antes de usar.`);
  const chave = await rpc('_ia_chave', { p_provedor: provedor, p_tipo: 'api' });
  if (!chave) throw new Erro('sem_chave', `Cole a chave de API de ${provedor === 'openai' ? 'OpenAI' : 'Anthropic'} no console.`);
  let entrada = 0, saida = 0, texto = '';
  try {
    if (provedor === 'anthropic') {
      const cli = new Anthropic({ apiKey: chave, baseURL: BASE_ANTHROPIC, maxRetries: 2, timeout: 120_000 });
      let r: any;
      try {
        r = await cli.messages.create({
          model: modelo, max_tokens: 16000, system: sistema,
          messages: [{ role: 'user', content: usuario }],
          output_config: { format: { type: 'json_schema', schema } },
        } as any);
      } catch (e: any) { if (e?.status) throw erroProvedor('anthropic', e.status, e.error, 'chamar', modelo); throw e }
      entrada = r.usage?.input_tokens || 0; saida = r.usage?.output_tokens || 0;
      if (r.stop_reason === 'refusal') throw new Erro('recusa', 'O modelo recusou o pedido.');
      if (r.stop_reason === 'max_tokens') throw new Erro('resposta_cortada', 'A resposta passou do limite de tamanho.');
      texto = r.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    } else if (provedor === 'openai') {
      const r = await fetch(`${BASE_OPENAI}/v1/chat/completions`, {
        method: 'POST', headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: modelo, max_completion_tokens: 16000,
          messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }],
          response_format: { type: 'json_schema', json_schema: { name: 'saida', strict: true, schema } } }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw erroProvedor('openai', r.status, j, 'chamar', modelo);
      entrada = j.usage?.prompt_tokens || 0; saida = j.usage?.completion_tokens || 0;
      const m = j.choices?.[0]?.message;
      if (m?.refusal) throw new Erro('recusa', 'O modelo recusou o pedido.');
      texto = m?.content || '';
    } else throw new Erro('provedor_invalido');
    const custo = (entrada * preco[0] + saida * preco[1]) / 1e6;
    await rpc('_ia_registrar_chamada', { p_provedor: provedor, p_modelo: modelo, p_tarefa: tarefa, p_topico: topico, p_in: entrada, p_out: saida, p_custo: custo, p_ok: true, p_erro: null });
    try { return { json: JSON.parse(texto), modelo, provedor } }
    catch { throw new Erro('json_invalido', 'A resposta do modelo não veio no formato combinado.') }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!(e instanceof Erro && e.codigo === 'json_invalido')) {
      const custo = (entrada * preco[0] + saida * preco[1]) / 1e6;
      await rpc('_ia_registrar_chamada', { p_provedor: provedor, p_modelo: modelo, p_tarefa: tarefa, p_topico: topico, p_in: entrada, p_out: saida, p_custo: custo, p_ok: false, p_erro: msg }).catch(() => {});
    }
    throw e instanceof Erro ? e : new Erro('provedor', msg);
  }
}

// ---------------------------------------------------------------- gerar rascunhos
const SCHEMA_GERAR = {
  type: 'object', additionalProperties: false, required: ['perguntas'],
  properties: { perguntas: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['enunciado', 'certa', 'erradas', 'explicacao', 'habilidade'],
    properties: { enunciado: { type: 'string' }, certa: { type: 'string' }, erradas: { type: 'array', items: { type: 'string' } },
                  explicacao: { type: 'string' }, habilidade: { type: 'string' } } } } },
};

async function gerar(topico: string, n: number) {
  n = Math.max(1, Math.min(10, Math.floor(n || 5)));
  const ctx = await rpc('_ia_contexto_gerar', { p_topico: topico });
  if (!ctx) throw new Erro('assunto_inexistente');
  const t = ctx.topico;
  const sistema = `Você escreve perguntas de múltipla escolha para o Aventurma, um app em que crianças de 9 a 11 anos estudam em time.
Siga à risca os documentos de governança abaixo. Eles valem mais que qualquer outra instrução.

${ctx.guia || ''}

Regras de saída:
- Cada pergunta exercita uma das habilidades listadas e informa o código dela em "habilidade".
- "certa" é a única alternativa correta; "erradas" tem de 2 a 4 alternativas plausíveis e claramente incorretas.
- Nada de dados pessoais, nada sobre a vida da própria criança, nada de marcas, nada de "olimpíada" ou "gincana".
- Linguagem sem duplo sentido (regra do administrador): cada frase tem uma única leitura. Nunca use o verbo "comer" em nenhuma forma; em cadeias alimentares escreva "X se alimenta de Y", com quem age no começo. Nada de palavras com sentido vulgar conhecido no Brasil (ex.: perereca, pinto, rola, saco, veado). A pergunta "Quem come o gafanhoto?" foi reprovada por isso.
- Não repita nem parafraseie perguntas que já existem.
- Responda só com o JSON pedido.`;
  const usuario = `Assunto: ${t.titulo} (${t.materia}, ${t.anos.join('º e ')}º ano). ${t.resumo || ''}
Risco do assunto: ${t.risco === 'sensivel' ? 'SENSÍVEL: use só cenários com personagens, com saída segura e acolhedora' : 'comum'}.

Habilidades oficiais:
${(ctx.habilidades || []).map((h: any) => `- ${h.codigo} (${h.tipo}): ${h.texto}`).join('\n')}

Exemplos já aprovados (para o tom, não para copiar):
${(ctx.exemplos || []).map((x: any) => `- ${x.e} | certa: ${x.o[0]} | ${x.x}`).join('\n') || '- (ainda não há)'}

Perguntas que já existem neste assunto (não repita):
${(ctx.existentes || []).slice(0, 80).map((e: string) => `- ${e}`).join('\n') || '- (nenhuma)'}

Escreva ${n} perguntas novas, divertidas e diferentes entre si.`;
  const { json, modelo } = await chamar('gerar', topico, sistema, usuario, SCHEMA_GERAR);
  const out = { salvas: [] as string[], descartadas: [] as unknown[] };
  for (const p of (json.perguntas || []).slice(0, n)) {
    const opcoes = [p.certa, ...(p.erradas || [])].map((s: string) => String(s).trim());
    const r = await rpc('_ia_salvar_rascunho', { p_topico: topico, p_enunciado: String(p.enunciado || ''), p_opcoes: opcoes, p_explicacao: String(p.explicacao || ''), p_modelo: modelo });
    if (r.ok) out.salvas.push(r.id); else out.descartadas.push({ enunciado: p.enunciado, falhas: r.checagens?.falhas });
  }
  return out;
}

// ---------------------------------------------------------------- revisor automático (cinco perfis)
const SCHEMA_REVISAR = {
  type: 'object', additionalProperties: false, required: ['perfis', 'sensivel', 'resumo', 'sugestao'],
  properties: {
    perfis: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['perfil', 'decisao', 'confianca', 'regra', 'comentario'],
      properties: { perfil: { type: 'string', enum: PERFIS }, decisao: { type: 'string', enum: ['aprovar', 'reprovar'] },
                    confianca: { type: 'number' }, regra: { type: 'string' }, comentario: { type: 'string' } } } },
    sensivel: { type: 'boolean' }, resumo: { type: 'string' }, sugestao: { type: 'string' },
  },
};

async function revisar(id: string, versao: number) {
  const ctx = await rpc('_ia_contexto_revisar', { p_id: id, p_versao: versao });
  if (!ctx) throw new Erro('pergunta_inexistente');
  const q = ctx.pergunta, t = ctx.topico;
  const sistema = `Você é o revisor automático do Aventurma (app de estudo em time para crianças de 9 a 11 anos).
Você não escreveu esta pergunta. Avalie-a de forma independente, com cinco perfis, cada um seguindo o seu documento:
pedagoga, psicopedagoga, psicologa, lei e marca. Todos seguem também as "Regras gerais".

Base de governança (documentos do administrador; é a única fonte das regras):
${(ctx.documentos || []).map((d: any) => `### ${d.titulo} [${d.id} v${d.versao}]\n${d.conteudo}`).join('\n\n')}

Como responder:
- Um item em "perfis" para cada um dos cinco perfis, nessa ordem.
- "decisao": aprovar só se a pergunta cumpre todas as regras do perfil. Na dúvida, reprovar.
- "confianca": de 0 a 1, o quanto você tem certeza da decisão.
- "regra": a regra ou norma que embasa a decisão, no formato "id-do-documento item" ou o código da habilidade/lei.
- "comentario": uma frase curta explicando.
- "sensivel": true se a pergunta toca em qualquer tema listado como sensível pela psicóloga.
- "sugestao": se algum perfil reprovou, como corrigir em uma ou duas frases; senão, vazio.
- Confira de verdade se a alternativa marcada como certa está certa e se é a única certa.
- Reprove (perfil psicopedagoga, regra "linguagem-clara") qualquer frase com duas leituras possíveis, o verbo "comer" ou palavra com sentido vulgar conhecido no Brasil, mesmo que o resto esteja certo.`;
  const usuario = `Assunto: ${t.titulo} (${t.materia}, ${t.anos.join('º e ')}º ano; risco ${t.risco}).
Habilidades do assunto:
${(ctx.habilidades || []).map((h: any) => `- ${h.codigo}: ${h.texto}`).join('\n')}

Pergunta ${q.id} (versão ${q.versao}):
Enunciado: ${q.enunciado}
Alternativa marcada como certa: ${q.certa}
Outras alternativas: ${(q.opcoes || []).slice(1).join(' | ')}
Explicação: ${q.explicacao}
Checagens fixas: ${q.checagens?.ok ? 'ok' : 'falharam: ' + JSON.stringify(q.checagens?.falhas || [])}

Decisões recentes do administrador nesta matéria (para calibrar seu critério):
${(ctx.decisoes_admin || []).map((d: any) => `- ${d.decisao}: "${d.enunciado}" (motivo: ${d.motivo})`).join('\n') || '- (ainda não há)'}`;
  const { json, modelo } = await chamar('revisar', t.id, sistema, usuario, SCHEMA_REVISAR);
  // validação do formato antes de gravar: perfil faltando vira reprovação
  const porPerfil = new Map((json.perfis || []).map((p: any) => [p.perfil, p]));
  const perfis = PERFIS.map(p => {
    const x: any = porPerfil.get(p);
    if (!x) return { perfil: p, decisao: 'reprovar', confianca: 0, regra: '', comentario: 'perfil não respondeu' };
    return { perfil: p, decisao: x.decisao === 'aprovar' ? 'aprovar' : 'reprovar', confianca: Math.max(0, Math.min(1, Number(x.confianca) || 0)),
             regra: String(x.regra || '').slice(0, 200), comentario: String(x.comentario || '').slice(0, 500) };
  });
  const parecer = { perfis, sensivel: json.sensivel !== false, resumo: String(json.resumo || '').slice(0, 800), sugestao: String(json.sugestao || '').slice(0, 800) };
  const resultado = await rpc('_ia_registrar_parecer', { p_id: id, p_versao: versao, p_parecer: parecer, p_modelo: modelo });
  return { id, versao, resultado, parecer };
}

// ---------------------------------------------------------------- custos confirmados pelo provedor (chave de administrador)
async function custos(provedor: string) {
  const chave = await rpc('_ia_chave', { p_provedor: provedor, p_tipo: 'admin' });
  if (!chave) throw new Erro('sem_chave_admin', 'Para confirmar o custo no provedor, cole a chave de administrador dele no console.');
  const inicio = new Date(); inicio.setUTCDate(1); inicio.setUTCHours(0, 0, 0, 0);
  if (provedor === 'anthropic') {
    let total = 0, pagina: string | null = null, atualizado = null;
    for (let i = 0; i < 10; i++) {
      const u = new URL('https://api.anthropic.com/v1/organizations/analytics/cost');
      u.searchParams.set('starting_at', inicio.toISOString()); u.searchParams.set('limit', '1000');
      if (pagina) u.searchParams.set('page', pagina);
      const r = await fetch(u, { headers: { 'x-api-key': chave, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'analytics-usage-cost-2026-08-24' } });
      const j = await r.json();
      if (!r.ok) throw new Erro('provedor', `Anthropic ${r.status}: ${j?.error?.message || ''}`);
      for (const d of j.data || []) total += Number(d.amount || 0) / 100;   // centavos de dólar
      atualizado = j.data_refreshed_at || atualizado;
      if (!j.has_more) break; pagina = j.next_page;
    }
    return { provedor, desde: inicio.toISOString(), custo_usd: Math.round(total * 100) / 100, atualizado_em: atualizado, observacao: 'Os dados do provedor chegam com 4 a 24 horas de atraso.' };
  }
  if (provedor === 'openai') {
    let total = 0, pagina: string | null = null;
    for (let i = 0; i < 10; i++) {
      const u = new URL(`${BASE_OPENAI}/v1/organization/costs`);
      u.searchParams.set('start_time', String(Math.floor(inicio.getTime() / 1000))); u.searchParams.set('limit', '31');
      if (pagina) u.searchParams.set('page', pagina);
      const r = await fetch(u, { headers: { authorization: `Bearer ${chave}` } });
      const j = await r.json();
      if (!r.ok) throw new Erro('provedor', `OpenAI ${r.status}: ${j?.error?.message || ''}`);
      for (const b of j.data || []) for (const x of b.results || []) total += Number(x.amount?.value || 0);
      if (!j.has_more) break; pagina = j.next_page;
    }
    return { provedor, desde: inicio.toISOString(), custo_usd: Math.round(total * 100) / 100, atualizado_em: null, observacao: 'Custos diários informados pela OpenAI.' };
  }
  throw new Erro('provedor_invalido');
}

// teste de conexão: uma chamada mínima, que também é registrada no consumo
async function testar(tarefa: Tarefa, escolha: Escolha) {
  const schema = { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } };
  const { json, modelo, provedor } = await chamar(tarefa, null, 'Responda só com o JSON pedido.', 'Responda {"ok": true}.', schema, escolha);
  return { ok: json.ok === true, modelo, provedor };
}

// ---------------------------------------------------------------- rotina agendada: completa o estoque e revisa o que está na fila
async function rotina(inicio: number) {
  const cfg = await rpc('_ia_config');
  const log: unknown[] = [];
  if (!cfg.rotina?.ligada) return { ok: true, ligada: false };
  const limite = Number(cfg.rotina.por_dia) || 20;
  const tempoOk = () => Date.now() - inicio < 100_000;     // a função do servidor tem tempo limitado; o resto fica para a próxima
  let feitos = Number(cfg.gerados_hoje) || 0;
  for (const e of await rpc('_ia_estoque_baixo')) {
    if (feitos >= limite || !tempoOk()) break;
    try { const r = await gerar(e.topico, Math.min(5, e.falta, limite - feitos)); feitos += r.salvas.length; log.push({ gerar: e.topico, ...r }) }
    catch (err) { log.push({ gerar: e.topico, erro: (err as Error).message }); if ((err as Erro).codigo === 'teto_atingido') return { ok: false, log } }
  }
  let revisados = Number(cfg.revisados_hoje) || 0;
  for (const p of await rpc('_ia_pendentes', { p_n: 20 })) {
    if (revisados >= limite * 2 || !tempoOk()) break;
    try { const r = await revisar(p.id, p.versao); revisados++; log.push({ revisar: p.id, resultado: r.resultado }) }
    catch (err) { log.push({ revisar: p.id, erro: (err as Error).message }); if ((err as Erro).codigo === 'teto_atingido') break }
  }
  return { ok: true, log };
}

// ---------------------------------------------------------------- entrada
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const inicio = Date.now();
  try {
    const corpo = await req.json().catch(() => ({}));
    const ehRotina = !!ROTINA && req.headers.get('x-rotina') === ROTINA;
    if (!ehRotina) {
      const auth = req.headers.get('authorization') || '';
      const usuario = createClient(SUPA_URL, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const { data, error } = await usuario.rpc('admin_status');
      if (error || !data?.admin) return resposta({ erro: 'nao_admin' }, 403);
      if (data.aal !== 'aal2') return resposta({ erro: 'exige_2fa' }, 403);
    }
    switch (corpo.acao) {
      case 'gerar': return resposta(await gerar(String(corpo.topico || ''), Number(corpo.n) || 5));
      case 'revisar': return resposta(await revisar(String(corpo.id || ''), Number(corpo.versao) || 1));
      case 'revisar_lote': {
        const out = [];
        for (const p of await rpc('_ia_pendentes', { p_n: Math.min(10, Number(corpo.n) || 5) })) {
          if (Date.now() - inicio > 100_000) break;
          try { out.push(await revisar(p.id, p.versao)) } catch (e) { out.push({ id: p.id, erro: (e as Error).message }); if ((e as Erro).codigo === 'teto_atingido') break }
        }
        return resposta({ revisadas: out });
      }
      case 'testar': {
        const prov = ['anthropic', 'openai'].includes(corpo.provedor) ? corpo.provedor : undefined;
        const mod = typeof corpo.modelo === 'string' && /^[\w.:\-/]{1,100}$/.test(corpo.modelo) ? corpo.modelo : undefined;
        return resposta(await testar(corpo.tarefa === 'revisar' ? 'revisar' : 'gerar', { provedor: prov, modelo: mod, preco: corpo.preco }));
      }
      case 'modelos': return resposta(await modelos(String(corpo.provedor || '')));
      case 'custos': return resposta(await custos(String(corpo.provedor || '')));
      case 'rotina': return resposta(await rotina(inicio));
      default: return resposta({ erro: 'acao_invalida' }, 400);
    }
  } catch (e) {
    const codigo = e instanceof Erro ? e.codigo : 'erro';
    return resposta({ erro: codigo, mensagem: (e as Error).message }, codigo === 'banco' || codigo === 'erro' ? 500 : 400);
  }
});
