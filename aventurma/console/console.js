// Console do administrador do Aventurma.
// Tudo passa pelas funções do banco (admin_*), que conferem: administrador único + segundo fator (sessão aal2).
// A IA é chamada pela função do servidor "aventurma-ia"; as chaves nunca chegam a esta página (só os 4 últimos caracteres).
(function () {
  const CFG = window.TURMA_CONFIG;
  const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'aventurma-console' } });
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const raiz = $('#raiz');
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dt = v => v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const usd = v => 'US$ ' + Number(v || 0).toFixed(2);
  const pct = v => Math.round(Number(v || 0) * 1000) / 10 + '%';
  const MAT = { mat: 'Matemática', por: 'Língua Portuguesa', cie: 'Ciências', geo: 'Geografia', his: 'História', con: 'Convivência e cuidado' };
  const ESTADO = { em_revisao: ['Em revisão', 'sol'], aprovada: ['Aprovada', 'verde'], suspensa: ['Suspensa', 'coral'], aposentada: ['Aposentada', ''], rejeitada: ['Rejeitada', 'coral'], substituida: ['Substituída', ''] };
  const selo = st => { const [t, c] = ESTADO[st] || [st, '']; return `<span class="selo ${c}">${h(t)}</span>` };
  const PERFIL = { pedagoga: 'Pedagoga', psicopedagoga: 'Psicopedagoga', psicologa: 'Psicóloga', lei: 'Lei', marca: 'Marca' };
  const CHECKLIST = [
    ['ancora', 'Exercita a habilidade oficial do assunto (código visível)'],
    ['resposta', 'Só uma alternativa certa, e ela está mesmo certa'],
    ['explicacao', 'A explicação ensina o porquê, em tom acolhedor'],
    ['linguagem', 'Linguagem clara para 9 a 11 anos: sem duplo sentido, sem "comer", sem pegadinha'],
    ['missao', 'Tem cara de missão ou história, não de prova'],
    ['seguro', 'Segura: sem dado pessoal, marca, medo, estereótipo ou consumo'],
    ['socio', 'Se toca em emoções, convivência ou família, é só cenário com personagem (ou não se aplica)']
  ];
  const ERROS = {
    nao_admin: 'Esta conta não é a do administrador.', exige_2fa: 'Confirme o segundo fator para continuar.', lista_incompleta: 'Marque todos os itens da lista para aprovar.',
    motivo_obrigatorio: 'Escreva o motivo.', versao_ja_decidida: 'Essa versão já foi decidida.', teto_atingido: 'O teto mensal de IA foi atingido. Aumente o teto em IA e consumo.',
    sem_chave: 'Cole a chave de API do provedor em IA e consumo.', sem_preco: 'Cadastre o preço do modelo em IA e consumo.', calibracao_incompleta: 'O revisor ainda não terminou a calibragem.',
    conteudo_curto: 'O documento está curto demais.', habilidade_inexistente: 'Algum código de habilidade não existe.', nunca_aprovada: 'Essa pergunta nunca foi aprovada; aprove uma versão primeiro.',
    sem_chave_admin: 'Para confirmar o custo no provedor, cole a chave de administrador dele.', idade_invalida: 'Idades inválidas.', chave_invalida: 'Essa chave parece incompleta.'
  };
  const aviso = m => Object.assign(new Error(m), { amigavel: true });   // mensagem pronta para a pessoa, sem prefixo
  const msgErro = e => { if (e && e.amigavel) return e.message; const m = (e && (e.message || e.erro || e)) + ''; const k = Object.keys(ERROS).find(k => m.includes(k)); return k ? ERROS[k] : 'Algo deu errado: ' + m };
  function toast(t, tipo = 'ok') { const el = $('#toast'); el.innerHTML = `<div class="aviso ${tipo}">${h(t)}</div>`; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 4200) }
  async function rpc(fn, args = {}) { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data }
  async function ia(corpo) {
    const { data, error } = await sb.functions.invoke('aventurma-ia', { body: corpo });
    if (error) { let d = null; try { d = await error.context.json() } catch { } const x = new Error(d?.mensagem || ERROS[d?.erro] || d?.erro || error.message); x.amigavel = !!(d?.mensagem || ERROS[d?.erro]); throw x }
    return data;
  }
  function modal(html, ao) {
    const s = document.createElement('div'); s.className = 'sombra-modal'; s.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.append(s); const fechar = () => s.remove();
    s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-fechar]')) fechar() });
    ao && ao(s.firstChild, fechar); return fechar;
  }
  async function ocupado(btn, fn) { const t = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…'; try { return await fn() } catch (e) { toast(msgErro(e), 'erro') } finally { btn.disabled = false; btn.textContent = t } }

  // ---------------------------------------------------------------- entrada: código por e-mail + segundo fator
  let ST = { painel: null };
  async function entrar() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return telaEmail();
    let st; try { st = await rpc('admin_status') } catch (e) { return telaEmail() }
    $('#quem').textContent = st.email || ''; $('#sair').hidden = false;
    if (!st.admin) return telaFora(st.email);
    const { data: nivel } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel.currentLevel !== 'aal2') return telaFator();
    return rotear();
  }
  function telaEmail() {
    raiz.innerHTML = `<div class="entrada card pilha"><h1>Console do Aventurma</h1><p class="muted">Área do administrador. Entre com o e-mail cadastrado como administrador; depois vem o segundo fator.</p>
      <form id="fe" class="pilha"><label class="r" for="email">E-mail</label><input id="email" type="email" required autocomplete="email"><button class="btn azul grande">Receber código</button></form>
      <form id="fc" class="pilha" hidden><label class="r" for="cod">Código que chegou no e-mail</label><input id="cod" class="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="8"><button class="btn azul grande">Entrar</button></form>
      <div id="msg"></div></div>`;
    $('#fe').onsubmit = async e => { e.preventDefault(); const b = $('#fe button'); await ocupado(b, async () => {
      const { error } = await sb.auth.signInWithOtp({ email: $('#email').value.trim().toLowerCase(), options: { shouldCreateUser: false } });
      if (error) throw error; $('#fe').hidden = true; $('#fc').hidden = false; $('#cod').focus() }) };
    $('#fc').onsubmit = async e => { e.preventDefault(); const b = $('#fc button'); await ocupado(b, async () => {
      const { error } = await sb.auth.verifyOtp({ email: $('#email').value.trim().toLowerCase(), token: $('#cod').value.replace(/\D/g, ''), type: 'email' });
      if (error) throw new Error('Código inválido ou vencido.'); entrar() }) };
  }
  function telaFora(email) {
    raiz.innerHTML = `<div class="entrada card pilha"><h1>Sem acesso</h1><p>A conta <b>${h(email)}</b> não é a do administrador do Aventurma.</p>
      <p class="muted">O administrador é definido uma única vez pelo SQL Editor do Supabase (veja o guia CONFIGURAR-GOVERNANCA.md).</p><button class="btn sec" id="x">Sair</button></div>`;
    $('#x').onclick = sairConta;
  }
  async function telaFator() {
    const { data } = await sb.auth.mfa.listFactors();
    const fator = (data?.totp || []).find(f => f.status === 'verified');
    if (fator) {
      raiz.innerHTML = `<div class="entrada card pilha"><h1>Segundo fator</h1><p class="muted">Digite o código de 6 dígitos do seu aplicativo autenticador.</p>
        <form id="ff" class="pilha"><input id="otp" class="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><button class="btn azul grande">Confirmar</button></form></div>`;
      $('#otp').focus();
      $('#ff').onsubmit = async e => { e.preventDefault(); await ocupado($('#ff button'), async () => {
        const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fator.id, code: $('#otp').value.replace(/\D/g, '') });
        if (error) throw new Error('Código do autenticador inválido.'); entrar() }) };
      return;
    }
    // primeiro acesso: cadastra o autenticador (TOTP). Fatores não verificados antigos são descartados.
    for (const f of (data?.all || []).filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id }).catch(() => { });
    const { data: novo, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Console Aventurma ' + new Date().toISOString().slice(0, 10) });
    if (error) { raiz.innerHTML = `<div class="entrada card"><div class="aviso erro">Não deu para iniciar o segundo fator: ${h(error.message)}. Confira se o MFA (TOTP) está ligado no Supabase.</div></div>`; return }
    raiz.innerHTML = `<div class="entrada card pilha"><h1>Ative o segundo fator</h1>
      <p>O console exige um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password ou similar).</p>
      <ol class="muted"><li>No aplicativo, adicione uma conta lendo o QR code.</li><li>Digite abaixo o código de 6 dígitos que aparecer.</li></ol>
      <div class="qr"><img alt="QR code do autenticador" width="200" height="200" src="${h(novo.totp.qr_code)}"></div>
      <details><summary>Não consigo ler o QR code</summary><p class="peq">Chave para digitar no aplicativo: <code>${h(novo.totp.secret)}</code></p></details>
      <form id="ff" class="pilha"><input id="otp" class="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><button class="btn azul grande">Ativar</button></form></div>`;
    $('#ff').onsubmit = async e => { e.preventDefault(); await ocupado($('#ff button'), async () => {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: novo.id, code: $('#otp').value.replace(/\D/g, '') });
      if (error) throw new Error('Código inválido. Confira o horário do celular e tente de novo.'); toast('Segundo fator ativado.'); entrar() }) };
  }
  async function sairConta() { await sb.auth.signOut().catch(() => { }); location.hash = '#/'; location.reload() }
  $('#sair').onclick = sairConta;

  // ---------------------------------------------------------------- casca e rotas
  const MENU = [['painel', 'Painel'], ['perguntas', 'Perguntas'], ['modelos', 'Modelos de Matemática'], ['catalogo', 'Matérias e assuntos'], ['bncc', 'BNCC'],
    ['pedidos', 'Pedidos das famílias'], ['revisor', 'Revisor automático'], ['ia', 'IA e consumo'], ['governanca', 'Base de governança'], ['config', 'Configurações'], ['auditoria', 'Auditoria']];
  function casca(atual) {
    if (!$('.casca')) {
      raiz.innerHTML = `<div class="casca"><nav class="menu" aria-label="Seções">${MENU.map(([k, t]) => `<a href="#/${k}" data-m="${k}">${t}<span class="n" hidden></span></a>`).join('')}
        <button class="btn perigo parar" id="parar" title="Desliga a aprovação automática e a geração agendada">Parar a IA agora</button></nav><main id="conteudo" tabindex="-1"></main></div>`;
      $('#parar').onclick = pararTudo;
    }
    $$('nav.menu a').forEach(a => a.toggleAttribute('aria-current', a.dataset.m === atual) || a.dataset.m === atual && a.setAttribute('aria-current', 'page'));
    return $('#conteudo');
  }
  function contadores(p) {
    const n = { perguntas: p.em_revisao?.total || 0, modelos: p.modelos_em_revisao || 0, pedidos: p.pedidos?.abertos || 0, revisor: p.amostra_pendente || 0 };
    for (const [k, v] of Object.entries(n)) { const el = $(`nav.menu a[data-m="${k}"] .n`); if (el) { el.hidden = !v; el.textContent = v } }
  }
  async function pararTudo() {
    if (!confirm('Parar a IA agora? A aprovação automática e a geração agendada são desligadas. Nada aprovado é apagado.')) return;
    try { await rpc('admin_revisor_salvar', { p_auto: false }); const c = (await rpc('admin_ia')).config;
      await rpc('admin_ia_salvar', { p_cfg: { rotina: { ...(c.rotina || {}), ligada: false } } }); toast('IA parada. Tudo que for novo vai para a sua fila.'); rotear() }
    catch (e) { toast(msgErro(e), 'erro') }
  }
  const ROTAS = {};
  async function rotear() {
    const [, nome = 'painel', arg] = (location.hash || '#/painel').split('/');
    const el = casca(nome in ROTAS ? nome : 'painel');
    el.innerHTML = '<p class="muted">Carregando…</p>';
    try { await (ROTAS[nome] || ROTAS.painel)(el, arg ? decodeURIComponent(arg) : null) }
    catch (e) { if (msgErro(e) === ERROS.exige_2fa || msgErro(e) === ERROS.nao_admin) return entrar(); el.innerHTML = `<div class="aviso erro">${h(msgErro(e))}</div>` }
    rpc('admin_painel').then(contadores).catch(() => { });
  }
  window.addEventListener('hashchange', () => { $('.modal') || rotear() });

  // ---------------------------------------------------------------- painel
  ROTAS.painel = async el => {
    const p = await rpc('admin_painel'); ST.painel = p; const r = p.revisor || {}, cal = r.calibracao || {};
    const sinais = [];
    if (p.pedidos.graves) sinais.push(`<a class="aviso erro" href="#/pedidos">${p.pedidos.graves} pedido(s) grave(s) de família: a pergunta já saiu do ar e espera sua resposta (prazo de 2 dias).</a>`);
    if (p.pedidos.atrasados) sinais.push(`<a class="aviso erro" href="#/pedidos">${p.pedidos.atrasados} pedido(s) passaram do prazo de resposta.</a>`);
    if (r.pausado) sinais.push(`<a class="aviso erro" href="#/revisor">Aprovação automática pausada: ${h(r.pausado)}</a>`);
    if (p.amostra_pendente) sinais.push(`<a class="aviso alerta" href="#/perguntas/amostra">${p.amostra_pendente} pergunta(s) da amostra semanal para você conferir.</a>`);
    if (p.revisar_bncc) sinais.push(`<a class="aviso alerta" href="#/perguntas/bncc">${p.revisar_bncc} pergunta(s) aprovadas ligadas a habilidades que mudaram na BNCC.</a>`);
    if (p.ia.teto && p.ia.gasto_mes >= p.ia.teto * 0.8) sinais.push(`<a class="aviso alerta" href="#/ia">IA: ${usd(p.ia.gasto_mes)} de ${usd(p.ia.teto)} usados neste mês.</a>`);
    for (const s of p.sinais || []) sinais.push(`<div class="aviso alerta">${h(s.texto || s)}</div>`);
    el.innerHTML = `<h1>Painel</h1>${sinais.join('')}
      <div class="grade">
        <a class="card" href="#/perguntas/fila" style="text-decoration:none;color:inherit"><div class="muted">Na sua fila</div><div class="num">${p.em_revisao.total}</div>
          <div class="peq muted">${p.em_revisao.temporada_ativa} de Temporadas abertas · ${p.em_revisao.sensiveis} sensíveis · ${p.em_revisao.sem_parecer} sem parecer da IA</div></a>
        <div class="card"><div class="muted">No ar (aprovadas)</div><div class="num">${p.contagem.aprovada || 0}</div><div class="peq muted">${p.contagem.suspensa || 0} suspensas · ${p.contagem.aposentada || 0} aposentadas</div></div>
        <a class="card" href="#/pedidos" style="text-decoration:none;color:inherit"><div class="muted">Pedidos das famílias</div><div class="num">${p.pedidos.abertos}</div><div class="peq muted">${p.pedidos.graves} graves</div></a>
        <a class="card" href="#/modelos" style="text-decoration:none;color:inherit"><div class="muted">Modelos de Matemática em revisão</div><div class="num">${p.modelos_em_revisao}</div></a>
        <a class="card" href="#/ia" style="text-decoration:none;color:inherit"><div class="muted">IA neste mês</div><div class="num">${usd(p.ia.gasto_mes)}</div><div class="peq muted">teto ${usd(p.ia.teto)} · geração agendada ${p.ia.rotina?.ligada ? 'ligada' : 'desligada'}</div></a>
        <a class="card" href="#/revisor" style="text-decoration:none;color:inherit"><div class="muted">Revisor automático</div><div class="num" style="font-size:22px">${r.auto ? (r.pausado ? 'Pausado' : 'Aprovando') : 'Só sugere'}</div>
          <div class="peq muted">calibragem: ${cal.decisoes || 0} de ${cal.min_decisoes} decisões · ${pct(cal.concordancia)} iguais às suas</div></a>
      </div>
      <div class="card"><div class="entre"><h2>Começar a revisão</h2><span class="muted peq">Público: ${p.publico.idade_min} a ${p.publico.idade_max} anos (${(p.publico.anos || []).join('º, ')}º ano)</span></div>
        <p class="muted">As perguntas que já existiam no app estão em revisão. Comece pelas das Temporadas abertas: elas são as que as crianças vão receber primeiro. Peça antes o parecer da IA para ganhar tempo; quem decide é você.</p>
        <div class="lado" style="margin-top:10px"><a class="btn azul" href="#/perguntas/temporada">Revisar as das Temporadas abertas</a><button class="btn sec" id="lote">Pedir parecer da IA para 5 da fila</button></div></div>
      <div class="card"><h2>Assuntos com estoque baixo</h2><p class="muted">Assuntos de Temporadas abertas com menos de ${p.estoque_minimo || 15} perguntas aprovadas ou em revisão.</p>
        ${(p.estoque_baixo || []).length ? `<table><tr><th>Assunto</th><th>Aprovadas</th><th>Em revisão</th><th></th></tr>${p.estoque_baixo.map(t => `<tr><td>${h(t.titulo)} <span class="cod">${h(t.id)}</span></td><td>${t.aprovadas}</td><td>${t.em_revisao}</td>
          <td><button class="btn sec" data-gerar="${h(t.id)}">Gerar 5 com IA</button></td></tr>`).join('')}</table>` : '<p class="aviso ok">Nenhum assunto abaixo do mínimo.</p>'}</div>
      <div class="card"><div class="entre"><h2>Últimas ações</h2><a href="#/auditoria">Ver auditoria</a></div>${tabelaAuditoria(p.ultimas || [])}</div>`;
    $('#lote').onclick = e => ocupado(e.target, async () => { const r = await ia({ acao: 'revisar_lote', n: 5 }); toast(`${r.revisadas.length} parecer(es) recebido(s).`); rotear() });
    $$('[data-gerar]', el).forEach(b => b.onclick = () => gerarComIA(b, b.dataset.gerar));
  };
  async function gerarComIA(btn, topico, n = 5) {
    return ocupado(btn, async () => {
      const r = await ia({ acao: 'gerar', topico, n });
      toast(`${r.salvas.length} rascunho(s) criados e enviados para revisão${r.descartadas.length ? `; ${r.descartadas.length} descartado(s) pelas checagens fixas` : ''}.`); rotear();
    });
  }
  const tabelaAuditoria = lista => `<div class="rolar"><table><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Alvo</th></tr>${lista.map(a => `<tr><td class="peq">${dt(a.em)}</td><td>${h(a.ator)}</td><td>${h(a.acao.replace(/_/g, ' '))}</td>
    <td>${a.alvo ? `<a href="#/pergunta/${encodeURIComponent(a.alvo.split(' ')[0])}">${h(a.alvo)}</a>` : ''}${a.detalhes ? `<div class="peq muted">${h(JSON.stringify(a.detalhes).slice(0, 220))}</div>` : ''}</td></tr>`).join('')}</table></div>`;

  // ---------------------------------------------------------------- perguntas: lista com filtros
  let FILTRO = { fila: true };
  ROTAS.perguntas = async (el, atalho) => {
    if (atalho === 'fila') FILTRO = { fila: true }; else if (atalho === 'temporada') FILTRO = { fila: true, temporada: true };
    else if (atalho === 'amostra') FILTRO = { amostra: true }; else if (atalho === 'bncc') FILTRO = { bncc: true };
    const cat = ST.cat || (ST.cat = await rpc('admin_catalogo'));
    const lista = await rpc('admin_perguntas', { p_filtro: FILTRO });
    const visiveis = FILTRO.bncc ? lista.filter(p => p.revisar_bncc) : lista;
    el.innerHTML = `<div class="entre"><h1>Perguntas</h1><div class="lado"><button class="btn sec" id="lote">Pedir parecer da IA para 5 da fila</button><button class="btn azul" id="nova">Nova pergunta</button></div></div>
      <form class="card lado" id="filtros">
        <select name="status" style="width:auto"><option value="">Todos os estados</option>${Object.entries(ESTADO).filter(([k]) => k !== 'substituida').map(([k, [t]]) => `<option value="${k}" ${FILTRO.status === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select name="materia" style="width:auto"><option value="">Todas as matérias</option>${cat.materias.map(m => `<option value="${m.id}" ${FILTRO.materia === m.id ? 'selected' : ''}>${h(m.nome)}</option>`).join('')}</select>
        <select name="origem" style="width:auto"><option value="">Qualquer origem</option>${[['legado', 'Já estava no app'], ['humano', 'Escrita por você'], ['ia', 'Rascunho da IA']].map(([k, t]) => `<option value="${k}" ${FILTRO.origem === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select name="risco" style="width:auto"><option value="">Qualquer risco</option><option value="sensivel" ${FILTRO.risco === 'sensivel' ? 'selected' : ''}>Assunto sensível</option><option value="comum" ${FILTRO.risco === 'comum' ? 'selected' : ''}>Comum</option></select>
        <label class="lado peq"><input type="checkbox" name="fila" ${FILTRO.fila ? 'checked' : ''}> Só a fila</label>
        <label class="lado peq"><input type="checkbox" name="temporada" ${FILTRO.temporada ? 'checked' : ''}> Temporadas abertas</label>
        <label class="lado peq"><input type="checkbox" name="amostra" ${FILTRO.amostra ? 'checked' : ''}> Amostra a conferir</label>
        <input type="text" name="busca" placeholder="Buscar no texto ou código" value="${h(FILTRO.busca || '')}" style="flex:1;min-width:180px">
        <button class="btn sec">Filtrar</button></form>
      <div class="card"><p class="muted peq">${visiveis.length}${visiveis.length === 300 ? '+' : ''} pergunta(s). Clique para abrir.</p><div class="rolar"><table>
        <tr><th>Pergunta</th><th>Assunto</th><th>Estado</th><th>IA</th></tr>
        ${visiveis.map(p => `<tr class="clica" data-id="${h(p.id)}"><td>${h(p.enunciado)}<div class="peq muted">${h(p.id)} · v${p.versao_atual}${p.origem === 'ia' ? ' · rascunho da IA' : p.origem === 'legado' ? ' · já estava no app' : ''}${p.checagens_ok === false ? ' · <b style="color:var(--coral)">checagem fixa falhou</b>' : ''}</div></td>
          <td class="peq">${h(p.topico)}${p.risco === 'sensivel' ? ' <span class="selo coral">sensível</span>' : ''}</td>
          <td>${selo(p.versao_status === 'em_revisao' && p.status !== 'em_revisao' ? 'em_revisao' : p.status)}${p.versao_status === 'em_revisao' && p.status === 'aprovada' ? '<div class="peq muted">versão nova em revisão</div>' : ''}${p.amostra && !p.amostra_conferida ? ' <span class="selo azul">amostra</span>' : ''}</td>
          <td class="peq">${p.recomendacao ? `<span class="selo ${p.recomendacao === 'aprovar' ? 'verde' : 'coral'}">${p.recomendacao === 'aprovar' ? 'sugere aprovar' : 'sugere reprovar'}</span>` : '<span class="muted">sem parecer</span>'}${p.sensivel ? ' <span class="selo coral">sensível</span>' : ''}</td></tr>`).join('')}
      </table></div></div>`;
    $('#filtros').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); FILTRO = {};
      for (const [k, v] of f) if (v) FILTRO[k] = ['fila', 'temporada', 'amostra'].includes(k) ? true : v; ROTAS.perguntas(el) };
    $$('tr[data-id]', el).forEach(tr => tr.onclick = () => location.hash = '#/pergunta/' + encodeURIComponent(tr.dataset.id));
    $('#lote').onclick = e => ocupado(e.target, async () => { const r = await ia({ acao: 'revisar_lote', n: 5 }); toast(`${r.revisadas.length} parecer(es) recebido(s).`); ROTAS.perguntas(el) });
    $('#nova').onclick = () => editor(null, cat);
  };

  // ---------------------------------------------------------------- uma pergunta: versões, parecer, decisão
  ROTAS.pergunta = async (el, id) => {
    const d = await rpc('admin_pergunta', { p_id: id }); const p = d.pergunta, t = d.topico;
    const atual = d.versoes.find(v => v.versao === p.versao_atual) || d.versoes[0];
    const aberta = d.versoes.find(v => v.status === 'em_revisao');
    const v = aberta || atual;
    el.innerHTML = `<div class="entre"><a href="#/perguntas">← Perguntas</a><span class="muted peq">${h(p.id)}</span></div>
      <div class="card pilha"><div class="entre"><h2>${h(t.titulo)} <span class="peq muted">${h(MAT[t.materia] || t.materia)} · ${t.anos.join('º e ')}º ano</span></h2><div class="lado">${selo(p.status)}${t.risco === 'sensivel' ? '<span class="selo coral">assunto sensível: só aprovação humana</span>' : ''}</div></div>
        <div class="lado">${t.habilidades.map(x => `<span class="cod" title="${h(x.texto)}">${h(x.codigo)}</span>`).join('')}</div>
        <details><summary class="peq">Texto oficial das habilidades</summary>${t.habilidades.map(x => `<p class="peq"><b>${h(x.codigo)}</b> (${h(x.fonte || x.tipo)}): ${h(x.texto)}</p>`).join('')}</details>
        ${p.motivo_status ? `<div class="aviso info peq">${h(p.motivo_status)}</div>` : ''}${p.revisar_bncc ? '<div class="aviso alerta peq">A habilidade deste assunto mudou na BNCC. Confira se a pergunta continua certa.</div>' : ''}</div>
      <div class="card pilha" id="versao"></div>
      <div class="card pilha" id="parecer"></div>
      <div class="card pilha" id="decidir"></div>
      <div class="card"><h3>Uso</h3><p class="muted">${d.estatistica.respostas} resposta(s) de ${d.estatistica.criancas} criança(s), ${d.estatistica.respostas ? Math.round(100 * d.estatistica.acertos / d.estatistica.respostas) : 0}% de acerto na primeira tentativa.</p></div>
      ${d.pedidos.length ? `<div class="card"><h3>Pedidos das famílias</h3>${d.pedidos.map(x => `<p class="peq">${dt(x.criado_em)} · ${x.tipo === 'cancelamento' ? 'cancelamento' : 'revisão'} (${h(x.motivo)})${x.grave ? ' <span class="selo coral">grave</span>' : ''} · ${x.status}${x.comentario ? `: “${h(x.comentario)}”` : ''}</p>`).join('')}</div>` : ''}
      <div class="card"><h3>Versões</h3><table><tr><th>Versão</th><th>Estado</th><th>Autor</th><th>Decisão</th></tr>${d.versoes.map(x => `<tr><td>v${x.versao}${x.versao === p.versao_servida ? ' <span class="selo verde">no ar</span>' : ''}</td><td>${selo(x.status)}</td><td class="peq">${h(x.autor)}<br>${dt(x.criado_em)}</td>
        <td class="peq">${x.decidido_por ? `${x.decidido_por === 'admin' ? 'você' : 'revisor automático'} em ${dt(x.decidido_em)}` : ''}${x.motivo ? `<br>${h(x.motivo)}` : ''}</td></tr>`).join('')}</table></div>
      <div class="card"><h3>Histórico</h3>${tabelaAuditoria(d.auditoria)}</div>`;
    $('#versao', el).innerHTML = `<div class="entre"><h3>Versão ${v.versao} ${v === aberta && p.versao_servida && p.versao_servida !== v.versao ? '(nova, em revisão; a v' + p.versao_servida + ' continua no ar)' : ''}</h3><button class="btn sec" id="editar">Editar</button></div>
      <p style="font-size:17px;font-weight:700">${h(v.enunciado)}</p>
      <div class="opcs">${v.opcoes.map((o, i) => `<div class="${i === 0 ? 'certa' : ''}">${i === 0 ? '✓ ' : ''}${h(o)}</div>`).join('')}</div>
      <p class="muted"><b>Explicação:</b> ${h(v.explicacao)}</p>
      ${v.checagens ? `<p class="peq">${v.checagens.ok ? '<span class="selo verde">checagens fixas ok</span>' : `<span class="selo coral">checagens fixas: ${h((v.checagens.falhas || []).join(', '))}</span>`} <span class="muted">semelhança com outra pergunta: ${Math.round((v.checagens.similaridade || 0) * 100)}%</span></p>` : ''}`;
    $('#editar').onclick = () => editor(p.id, null, v);
    const par = v.parecer;
    $('#parecer', el).innerHTML = `<div class="entre"><h3>Parecer do revisor automático</h3>${v.status === 'em_revisao' ? '<button class="btn sec" id="pedir">' + (par ? 'Pedir de novo' : 'Pedir parecer') + '</button>' : ''}</div>
      ${par ? `<p class="peq muted">${h(v.parecer_modelo || '')} · ${dt(v.parecer_em)} · ${par.sensivel ? '<span class="selo coral">marcou como sensível</span>' : 'não sensível'}</p>
        ${par.perfis.map(x => `<div class="perfil"><b>${PERFIL[x.perfil] || h(x.perfil)}</b><span class="selo ${x.decisao === 'aprovar' ? 'verde' : 'coral'}">${x.decisao} ${Math.round(x.confianca * 100)}%</span><span>${h(x.comentario)} <span class="cod">${h(x.regra)}</span></span></div>`).join('')}
        ${par.resumo ? `<p>${h(par.resumo)}</p>` : ''}${par.sugestao ? `<p class="aviso info peq">Sugestão: ${h(par.sugestao)}</p>` : ''}`
      : '<p class="muted">Ainda sem parecer. O parecer é uma sugestão; a decisão é sua (a não ser que a aprovação automática esteja ligada e todas as salvaguardas passem).</p>'}`;
    const pedir = $('#pedir', el); if (pedir) pedir.onclick = () => ocupado(pedir, async () => { const r = await ia({ acao: 'revisar', id: p.id, versao: v.versao }); toast(r.resultado.startsWith('aprovar:aprovada') ? 'O revisor aprovou sozinho (salvaguardas ok).' : 'Parecer recebido.'); ROTAS.pergunta(el, id) });
    const dec = $('#decidir', el);
    if (v.status === 'em_revisao') {
      dec.innerHTML = `<h3>Sua decisão</h3><p class="muted peq">Para aprovar, confira cada item. Para rejeitar, escreva o motivo: ele ensina o revisor automático.</p>
        <div class="pilha">${CHECKLIST.map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}"> ${t}</label>`).join('')}</div>
        <label class="r" for="motivo">Motivo (obrigatório para rejeitar)</label><textarea id="motivo" maxlength="600"></textarea>
        <label class="lado peq"><input type="checkbox" id="seg"> Rejeito por segurança da criança (conta como falha grave na calibragem do revisor)</label>
        <div class="lado"><button class="btn verde" id="aprovar">Aprovar e pôr no ar</button><button class="btn perigo" id="rejeitar">Rejeitar</button></div>`;
      $('#aprovar').onclick = e => ocupado(e.target, async () => {
        const ck = Object.fromEntries(CHECKLIST.map(([k]) => [k, $(`input[name=${k}]`, dec).checked]));
        await rpc('admin_decidir', { p_id: p.id, p_versao: v.versao, p_decisao: 'aprovar', p_motivo: $('#motivo').value, p_checklist: ck });
        toast('Aprovada. Ela já pode aparecer para as crianças.'); proxima(p.id) });
      $('#rejeitar').onclick = e => ocupado(e.target, async () => {
        await rpc('admin_decidir', { p_id: p.id, p_versao: v.versao, p_decisao: 'rejeitar', p_motivo: $('#motivo').value, p_checklist: {}, p_seguranca: $('#seg').checked });
        toast('Rejeitada.'); proxima(p.id) });
    } else if (atual.amostra && !atual.amostra_conferida) {
      dec.innerHTML = `<h3>Amostra semanal</h3><p class="muted">O revisor automático aprovou esta pergunta sozinho. Confira se você concorda.</p>
        <label class="r" for="motivo">Motivo (se discordar)</label><textarea id="motivo"></textarea>
        <label class="lado peq"><input type="checkbox" id="seg"> Discordo por segurança da criança (pausa a aprovação automática)</label>
        <div class="lado"><button class="btn verde" id="ok">Concordo</button><button class="btn perigo" id="nao">Discordo: tirar do ar</button></div>`;
      $('#ok').onclick = e => ocupado(e.target, async () => { await rpc('admin_conferir_amostra', { p_id: p.id, p_versao: atual.versao, p_ok: true }); toast('Conferida.'); ROTAS.pergunta(el, id) });
      $('#nao').onclick = e => ocupado(e.target, async () => { await rpc('admin_conferir_amostra', { p_id: p.id, p_versao: atual.versao, p_ok: false, p_seguranca: $('#seg').checked, p_motivo: $('#motivo').value }); toast('Pergunta suspensa.'); ROTAS.pergunta(el, id) });
    } else {
      const acoes = [];
      if (p.status === 'aprovada') acoes.push(['suspensa', 'Suspender (sai do ar)', 'perigo'], ['aposentada', 'Aposentar', 'sec']);
      if (p.status === 'suspensa' || p.status === 'aposentada') acoes.push(['aprovada', 'Voltar ao ar (versão aprovada)', 'verde']);
      dec.innerHTML = `<h3>Estado</h3><p class="muted">Para mudar o texto, use Editar: nasce uma versão nova, que passa pela revisão.</p>
        ${acoes.length ? `<label class="r" for="motivo">Motivo</label><input type="text" id="motivo"><div class="lado" style="margin-top:8px">${acoes.map(([k, t, c]) => `<button class="btn ${c}" data-est="${k}">${t}</button>`).join('')}</div>` : ''}`;
      $$('[data-est]', dec).forEach(b => b.onclick = () => ocupado(b, async () => { await rpc('admin_estado', { p_id: p.id, p_estado: b.dataset.est, p_motivo: $('#motivo').value }); toast('Feito.'); ROTAS.pergunta(el, id) }));
    }
  };
  // depois de decidir, abre a próxima da fila com o mesmo filtro
  async function proxima(atual) {
    ST.cat = null;
    const lista = await rpc('admin_perguntas', { p_filtro: { ...FILTRO, fila: true } }).catch(() => []);
    const prox = lista.find(x => x.id !== atual);
    location.hash = prox ? '#/pergunta/' + encodeURIComponent(prox.id) : '#/perguntas';
  }
  // criar ou editar (editar cria versão nova, que volta para revisão)
  async function editor(id, cat, v) {
    cat = cat || ST.cat || (ST.cat = await rpc('admin_catalogo'));
    const op = v ? v.opcoes : ['', '', '', ''];
    modal(`<h2>${id ? 'Editar (nasce uma versão nova)' : 'Nova pergunta'}</h2><form id="fed" class="pilha">
      ${id ? '' : `<label class="r" for="ftop">Assunto</label><select id="ftop" required>${cat.materias.map(m => `<optgroup label="${h(m.nome)}">${cat.topicos.filter(t => t.materia === m.id).map(t => `<option value="${t.id}">${h(t.titulo)} (${t.anos.join('º/')}º)</option>`).join('')}</optgroup>`).join('')}</select>`}
      <label class="r" for="fen">Enunciado</label><textarea id="fen" maxlength="400" required>${h(v?.enunciado || '')}</textarea>
      <label class="r">Alternativas (a primeira é a certa; a tela embaralha)</label>
      ${[0, 1, 2, 3, 4].map(i => `<input type="text" data-op="${i}" maxlength="120" value="${h(op[i] || '')}" placeholder="${i === 0 ? 'Resposta certa' : i < 3 ? 'Errada plausível' : 'Opcional'}" ${i < 3 ? 'required' : ''}>`).join('')}
      <label class="r" for="fex">Explicação (ensina o porquê)</label><textarea id="fex" maxlength="300" required>${h(v?.explicacao || '')}</textarea>
      <div id="fmsg"></div><div class="lado"><button class="btn azul">Salvar e mandar para revisão</button><button type="button" class="btn sec" data-fechar>Cancelar</button></div></form>`, (m, fechar) => {
      $('#fed', m).onsubmit = async e => { e.preventDefault(); await ocupado($('#fed button', m), async () => {
        const opcoes = $$('[data-op]', m).map(i => i.value.trim()).filter(Boolean);
        const r = await rpc('admin_salvar_pergunta', { p_id: id, p_topico: id ? null : $('#ftop', m).value, p_enunciado: $('#fen', m).value, p_opcoes: opcoes, p_explicacao: $('#fex', m).value });
        if (!r.ok) { $('#fmsg', m).innerHTML = `<div class="aviso erro">Checagens fixas: ${h(r.checagens.falhas.join(', '))}</div>`; return }
        fechar(); toast('Salva. Ela está na fila de revisão.'); location.hash = '#/pergunta/' + encodeURIComponent(r.id); rotear() }) };
    });
  }

  // ---------------------------------------------------------------- modelos do gerador de Matemática
  ROTAS.modelos = async el => {
    const cat = ST.cat = await rpc('admin_catalogo');
    const tops = cat.topicos.filter(t => t.modelo);
    el.innerHTML = `<h1>Modelos de Matemática</h1><p class="muted">Em Matemática, a pergunta nasce de um modelo que sorteia os números e calcula a resposta. Você aprova o modelo, não cada conta. Veja exemplos sorteados antes de decidir.</p>
      ${tops.map(t => `<div class="card pilha" data-t="${t.id}"><div class="entre"><h3>${h(t.titulo)} <span class="peq muted">${t.anos.join('º/')}º ano</span></h3>${selo(t.modelo)}</div>
        <div class="lado">${t.habilidades.map(c => `<span class="cod">${h(c)}</span>`).join('')}</div><div class="exemplos pilha"></div>
        <div class="lado"><button class="btn sec" data-mais>Sortear outros exemplos</button>${t.modelo !== 'aprovada' ? '<button class="btn verde" data-ap>Aprovar modelo</button>' : '<button class="btn perigo" data-sus>Suspender modelo</button>'}</div></div>`).join('')}`;
    const exemplos = card => { const t = card.dataset.t, box = $('.exemplos', card);
      if (!window.GERADOR_MAT?.tem(t)) { box.innerHTML = '<p class="muted">Gerador não encontrado neste app.</p>'; return }
      box.innerHTML = [1, 2, 3].map(() => { const q = window.GERADOR_MAT.gerar(t, 1 + Math.floor(Math.random() * 1e6));
        return `<div><b>${h(q.e)}</b><div class="opcs">${q.o.map((o, i) => `<div class="${i === q.c ? 'certa' : ''}">${i === q.c ? '✓ ' : ''}${h(o)}</div>`).join('')}</div><p class="peq muted">${h(q.x || '')}</p></div>` }).join('') };
    $$('[data-t]', el).forEach(card => { exemplos(card); $('[data-mais]', card).onclick = () => exemplos(card);
      const ap = $('[data-ap]', card), su = $('[data-sus]', card);
      if (ap) ap.onclick = () => ocupado(ap, async () => { await rpc('admin_decidir_modelo', { p_topico: card.dataset.t, p_decisao: 'aprovar' }); toast('Modelo aprovado.'); ROTAS.modelos(el) });
      if (su) su.onclick = () => ocupado(su, async () => { const m = prompt('Motivo da suspensão:'); if (!m) return; await rpc('admin_decidir_modelo', { p_topico: card.dataset.t, p_decisao: 'suspender', p_motivo: m }); toast('Modelo suspenso.'); ROTAS.modelos(el) }) });
  };

  // ---------------------------------------------------------------- matérias, assuntos e habilidades
  ROTAS.catalogo = async el => {
    const cat = ST.cat = await rpc('admin_catalogo');
    el.innerHTML = `<div class="entre"><h1>Matérias e assuntos</h1><button class="btn azul" id="novo">Novo assunto</button></div>
      <p class="muted">Um assunto só chega às famílias quando está ligado e tem pelo menos ${cat.estoque_minimo} perguntas aprovadas (ou um modelo de Matemática aprovado). Assunto novo nasce desligado.</p>
      ${cat.materias.map(m => `<div class="card pilha"><div class="entre"><h2>${h(m.icone)} ${h(m.nome)}</h2><div class="lado"><button class="btn ${m.ativa ? 'sec' : 'verde'}" data-mat="${m.id}" data-on="${!m.ativa}">${m.ativa ? 'Desligar matéria' : 'Ligar matéria'}</button></div></div>
        <div class="rolar"><table><tr><th>Assunto</th><th>Ano</th><th>Aprovadas</th><th>Em revisão</th><th>Estado</th><th></th></tr>
        ${cat.topicos.filter(t => t.materia === m.id).map(t => `<tr><td><b>${h(t.titulo)}</b>${t.risco === 'sensivel' ? ' <span class="selo coral">sensível</span>' : ''}${t.em_temporada ? ' <span class="selo azul">em Temporada</span>' : ''}<div>${t.habilidades.map(c => `<span class="cod">${h(c)}</span>`).join(' ')}</div></td>
          <td>${t.anos.join('º/')}º</td><td>${t.aprovadas}${t.modelo ? `<div class="peq muted">modelo: ${ESTADO[t.modelo]?.[0] || t.modelo}</div>` : ''}</td><td>${t.em_revisao}</td>
          <td>${t.ativo ? '<span class="selo verde">ligado</span>' : '<span class="selo">desligado</span>'}</td>
          <td class="lado"><button class="btn sec" data-top="${t.id}" data-on="${!t.ativo}">${t.ativo ? 'Desligar' : 'Ligar'}</button><button class="btn sec" data-gerar="${t.id}">Gerar 5</button><button class="btn sec" data-ed="${t.id}">Editar</button></td></tr>`).join('')}</table></div></div>`).join('')}
      <div class="card"><h2>Habilidades e referências</h2><p class="muted">Habilidades da BNCC, competências gerais, temas contemporâneos transversais e leis usadas como âncora. Desligar uma habilidade bloqueia novos rascunhos ligados a ela.</p>
        <input type="text" id="bh" placeholder="Buscar por código ou texto"><div class="rolar" id="th"></div></div>`;
    const TIPO = { habilidade: 'BNCC', competencia: 'Competência geral', tct: 'Tema transversal', lei: 'Lei' };
    const desenha = () => { const q = $('#bh').value.trim().toLowerCase();
      $('#th').innerHTML = `<table><tr><th>Código</th><th>Texto</th><th>Usos</th><th></th></tr>${cat.habilidades.filter(x => !q || (x.codigo + ' ' + x.texto).toLowerCase().includes(q)).slice(0, 200).map(x => `<tr><td><span class="cod">${h(x.codigo)}</span><div class="peq muted">${TIPO[x.tipo]}</div></td>
        <td class="peq">${h(x.texto)}<div class="muted">${h(x.fonte || '')}</div></td><td>${x.usos}</td><td><button class="btn sec" data-hab="${h(x.codigo)}" data-on="${!x.ativa}">${x.ativa ? 'Desligar' : 'Ligar'}</button></td></tr>`).join('')}</table>`;
      $$('[data-hab]', el).forEach(b => b.onclick = () => ativar(b, 'habilidade', b.dataset.hab, b.dataset.on === 'true')) };
    $('#bh').oninput = desenha; desenha();
    async function ativar(b, tipo, id, on, forcar = false) {
      await ocupado(b, async () => {
        const r = await rpc('admin_ativar', { p_tipo: tipo, p_id: id, p_ativo: on, p_forcar: forcar });
        if (!r.ok && r.motivo === 'estoque_baixo') {
          if (confirm(`Esse assunto tem só ${r.aprovadas} pergunta(s) aprovada(s) (mínimo ${r.minimo}). As crianças podem ver as mesmas perguntas várias vezes. Ligar mesmo assim?`)) return ativar(b, tipo, id, on, true);
          return;
        }
        toast(on ? 'Ligado.' : 'Desligado.'); ROTAS.catalogo(el);
      });
    }
    $$('[data-mat]', el).forEach(b => b.onclick = () => ativar(b, 'materia', b.dataset.mat, b.dataset.on === 'true'));
    $$('[data-top]', el).forEach(b => b.onclick = () => ativar(b, 'topico', b.dataset.top, b.dataset.on === 'true'));
    $$('[data-gerar]', el).forEach(b => b.onclick = () => gerarComIA(b, b.dataset.gerar));
    $$('[data-ed]', el).forEach(b => b.onclick = () => editarTopico(cat, cat.topicos.find(t => t.id === b.dataset.ed)));
    $('#novo').onclick = () => editarTopico(cat, null);
  };
  function editarTopico(cat, t) {
    modal(`<h2>${t ? 'Editar assunto' : 'Novo assunto'}</h2><form id="ft" class="pilha">
      <label class="r" for="tm">Matéria</label><select id="tm" ${t ? 'disabled' : ''}>${cat.materias.map(m => `<option value="${m.id}" ${t?.materia === m.id ? 'selected' : ''}>${h(m.nome)}</option>`).join('')}</select>
      <label class="r" for="ta">Ano(s)</label><select id="ta" ${t ? 'disabled' : ''}>${[['4', '4º ano'], ['5', '5º ano'], ['4,5', '4º e 5º ano'], ['3', '3º ano'], ['6', '6º ano']].map(([v, l]) => `<option value="${v}" ${t && t.anos.join(',') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="r" for="tt">Título</label><input type="text" id="tt" required maxlength="80" value="${h(t?.titulo || '')}">
      <label class="r" for="tr">Resumo para as famílias</label><textarea id="tr" maxlength="300">${h(t?.resumo || '')}</textarea>
      <label class="r" for="th2">Códigos oficiais (separados por vírgula)</label><input type="text" id="th2" required value="${h((t?.habilidades || []).join(', '))}" placeholder="EF05MA03, CG09">
      <label class="lado"><input type="checkbox" id="ts" ${t?.risco === 'sensivel' ? 'checked' : ''}> Assunto sensível (emoções, convivência, saúde, família, segurança): nunca aprovado automaticamente</label>
      <div class="lado"><button class="btn azul">Salvar</button><button type="button" class="btn sec" data-fechar>Cancelar</button></div></form>`, (m, fechar) => {
      $('#ft', m).onsubmit = async e => { e.preventDefault(); await ocupado($('#ft button', m), async () => {
        const anos = $('#ta', m).value.split(',').map(Number), mat = $('#tm', m).value;
        const slug = $('#tt', m).value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'assunto';
        const id = t ? t.id : `${mat}-${anos.length > 1 ? 0 : anos[0]}-${slug}`;
        await rpc('admin_salvar_topico', { p_id: id, p_materia: mat, p_anos: t ? t.anos : anos, p_titulo: $('#tt', m).value, p_resumo: $('#tr', m).value,
          p_habilidades: $('#th2', m).value.split(/[\s,;]+/).map(s => s.trim().toUpperCase()).filter(Boolean).map(c => c.startsWith('TCT') || c.startsWith('LEI') ? c : c), p_risco: $('#ts', m).checked ? 'sensivel' : 'comum' });
        fechar(); toast(t ? 'Assunto salvo.' : 'Assunto criado (desligado). Gere e aprove perguntas antes de ligar.'); rotear() }) };
    });
  }

  // ---------------------------------------------------------------- BNCC: versões e atualização com comparação
  ROTAS.bncc = async el => {
    const b = await rpc('admin_bncc');
    el.innerHTML = `<h1>BNCC</h1>
      <div class="card"><h2>Versões carregadas</h2><table><tr><th>Quando</th><th>Nome</th><th>Fonte</th><th>Resumo</th></tr>${b.versoes.map(v => `<tr><td class="peq">${dt(v.carregada_em)}</td><td>${h(v.nome)}</td><td class="peq">${h(v.fonte || '')}</td><td class="peq">${h(Object.entries(v.resumo || {}).map(([k, n]) => `${n} ${k}`).join(', '))}</td></tr>`).join('')}</table>
        <p class="muted peq" style="margin-top:8px">No banco: ${Object.entries(b.totais || {}).map(([k, n]) => `${n} ${k}`).join(', ')}.</p></div>
      <div class="card pilha"><h2>Atualizar</h2>
        <p class="muted">O MEC não publica a BNCC como serviço automático. Para atualizar, cole a lista oficial (por exemplo, extraída de basenacionalcomum.mec.gov.br) no formato JSON abaixo. O console mostra o que mudou; nada entra ligado sem você aceitar, e habilidades novas entram desligadas.</p>
        <details><summary class="peq">Formato</summary><pre class="peq">[{"codigo": "EF05MA01", "componente": "Matemática", "anos": [5], "texto": "Ler, escrever e ordenar..."}]</pre></details>
        <label class="r" for="bn">Nome desta versão</label><input type="text" id="bn" placeholder="BNCC, revisão de ${new Date().toLocaleDateString('pt-BR')}">
        <label class="r" for="bf">Fonte</label><input type="text" id="bf" placeholder="Link ou documento oficial">
        <label class="r" for="bj">Lista (JSON)</label><textarea id="bj" class="doc" style="min-height:160px"></textarea>
        <input type="file" id="barq" accept=".json,application/json">
        <div class="lado"><button class="btn azul" id="comparar">Comparar com o que está no banco</button></div><div id="diff"></div></div>`;
    $('#barq').onchange = async e => { const f = e.target.files[0]; if (f) $('#bj').value = await f.text() };
    $('#comparar').onclick = e => ocupado(e.target, async () => {
      let itens; try { itens = JSON.parse($('#bj').value) } catch { throw new Error('O texto não é um JSON válido.') }
      if (!Array.isArray(itens)) throw new Error('Esperava uma lista.');
      const d = await rpc('admin_bncc_comparar', { p_itens: itens });
      const linha = (k, cod, html) => `<label class="check"><input type="checkbox" data-ac="${h(cod)}" checked> <span><span class="cod">${h(cod)}</span> ${html}</span></label>`;
      $('#diff').innerHTML = `<h3>Novas (${d.novas.length})</h3>${d.novas.map(x => linha('n', x.codigo, h(x.texto))).join('') || '<p class="muted">Nenhuma.</p>'}
        <h3>Texto alterado (${d.alteradas.length})</h3>${d.alteradas.map(x => linha('a', x.codigo, `<s class="muted">${h(x.antes)}</s><br>${h(x.depois)}${x.perguntas ? `<br><b>${x.perguntas} pergunta(s) aprovada(s) serão marcadas para você conferir.</b>` : ''}`)).join('') || '<p class="muted">Nenhuma.</p>'}
        <h3>Não estão mais na lista (${d.removidas.length})</h3><p class="muted peq">Só aparecem se a lista cobre o mesmo componente e ano. Aceitar desliga (nunca apaga).</p>${d.removidas.map(x => linha('r', x.codigo, h(x.texto))).join('') || '<p class="muted">Nenhuma.</p>'}
        <button class="btn verde" id="aplicar">Aplicar o que está marcado</button>`;
      $('#aplicar').onclick = ev => ocupado(ev.target, async () => {
        const r = await rpc('admin_bncc_aplicar', { p_nome: $('#bn').value || 'Atualização ' + new Date().toLocaleDateString('pt-BR'), p_fonte: $('#bf').value || null, p_itens: itens, p_aceitar: $$('[data-ac]:checked').map(i => i.dataset.ac) });
        toast(`${r.novas} nova(s) (desligadas), ${r.alteradas} alterada(s), ${r.desligadas} desligada(s).`); ST.cat = null; ROTAS.bncc(el) });
    });
  };

  // ---------------------------------------------------------------- pedidos das famílias
  ROTAS.pedidos = async (el, st = 'aberto') => {
    const lista = await rpc('admin_pedidos', { p_status: st });
    const MOT = { resposta_errada: 'resposta errada', confusa: 'confusa', dificil_demais: 'difícil demais', erro_portugues: 'erro de português', impropria: 'imprópria', ofensiva: 'ofensiva', assustadora: 'assustadora', valores_familia: 'contra os valores da família', outro: 'outro' };
    el.innerHTML = `<div class="entre"><h1>Pedidos das famílias</h1><div class="lado"><a class="btn ${st === 'aberto' ? 'azul' : 'sec'}" href="#/pedidos/aberto">Abertos</a><a class="btn ${st === 'respondido' ? 'azul' : 'sec'}" href="#/pedidos/respondido">Respondidos</a></div></div>
      <p class="muted">Pedido de revisão: a pergunta some para aquela família na hora; responda em até 7 dias. Cancelamento grave (imprópria, ofensiva, assustadora): a pergunta sai do ar para todos na hora; responda em até 2 dias.</p>
      ${lista.map(d => `<div class="card pilha"><div class="entre"><div class="lado">${d.grave ? '<span class="selo coral">grave</span>' : ''}<b>${d.tipo === 'cancelamento' ? 'Cancelamento' : 'Revisão'}: ${h(MOT[d.motivo] || d.motivo)}</b>${selo(d.estado_pergunta || '')}</div>
        <span class="peq ${d.status === 'aberto' && new Date(d.prazo) < new Date() ? '' : 'muted'}" style="${d.status === 'aberto' && new Date(d.prazo) < new Date() ? 'color:var(--coral);font-weight:800' : ''}">${dt(d.criado_em)}${d.status === 'aberto' ? ' · prazo ' + dt(d.prazo) : ''}</span></div>
        <p><a href="#/pergunta/${encodeURIComponent(d.pergunta)}">${h(d.enunciado || d.pergunta)}</a></p>${d.comentario ? `<p class="aviso info peq">“${h(d.comentario)}”</p>` : ''}
        ${d.status === 'aberto' ? `<form class="pilha" data-ped="${d.id}"><select name="dec" required><option value="">O que foi feito?</option><option value="corrigida">Corrigi a pergunta (nova versão)</option><option value="mantida">Revisei e a pergunta está certa (volta ao ar se foi suspensa)</option><option value="aposentada">Aposentei a pergunta</option></select>
          <textarea name="resp" maxlength="1000" required placeholder="Resposta para a família (aparece na área dela)"></textarea><button class="btn azul">Responder</button></form>`
        : `<p class="peq"><b>${h(d.decisao)}</b> em ${dt(d.respondido_em)}: ${h(d.resposta)}</p>`}</div>`).join('') || '<p class="aviso ok">Nenhum pedido aqui.</p>'}`;
    $$('[data-ped]', el).forEach(f => f.onsubmit = async e => { e.preventDefault(); await ocupado($('button', f), async () => {
      await rpc('admin_responder_pedido', { p_id: +f.dataset.ped, p_decisao: f.dec.value, p_resposta: f.resp.value }); toast('Resposta enviada para a família.'); ROTAS.pedidos(el, st) }) });
  };

  // ---------------------------------------------------------------- revisor automático
  ROTAS.revisor = async el => {
    const r = await rpc('admin_revisor'), c = r.config, cal = r.calibracao;
    const prog = Math.min(1, (cal.decisoes || 0) / (cal.min_decisoes || 200));
    el.innerHTML = `<h1>Revisor automático</h1>
      <div class="card pilha"><p>O revisor lê a <a href="#/governanca">base de governança</a> e dá um parecer com cinco perfis: pedagoga, psicopedagoga, psicóloga, lei e marca. Ele começa só sugerindo. Para aprovar sozinho, precisa antes provar que decide como você.</p>
        <p class="peq muted">Nas telas para as famílias, perguntas aprovadas por ele aparecem como “revisão automática supervisionada”, nunca como revisadas por um profissional.</p></div>
      ${c.pausado ? `<div class="aviso erro">Pausado: ${h(c.pausado)}</div>` : ''}
      <div class="card pilha"><h2>Calibragem</h2><div class="barra"><i style="width:${prog * 100}%"></i></div>
        <p>${cal.decisoes} de ${cal.min_decisoes} decisões suas comparadas · ${pct(cal.concordancia)} iguais (mínimo ${pct(cal.min_concordancia)}) · ${cal.falhas_seguranca} discordância(s) de segurança (precisa ser 0)</p>
        <p class="muted peq">Contando desde ${dt(cal.desde)}. A contagem recomeça quando você troca o modelo do revisor ou muda um documento da base de governança.</p>
        ${cal.ok ? '<p class="aviso ok">Calibragem concluída.</p>' : ''}</div>
      <div class="card pilha"><h2>Aprovação automática</h2>
        <p>Estado: <b>${c.auto ? (c.pausado ? 'pausada' : 'ligada') : 'desligada (o revisor só sugere)'}</b>. Aprovadas sozinhas até agora: ${r.aprovadas_auto}. Amostra a conferir: ${r.amostra_pendente}.</p>
        <p class="muted peq">Salvaguardas fixas: checagens determinísticas antes da IA; quem gera não aprova; os cinco perfis precisam aprovar com confiança de pelo menos ${pct(c.confianca_min)} citando a regra; assuntos e temas sensíveis sempre vêm para você; ${pct(c.amostra)} das aprovações automáticas são sorteadas para você conferir; uma discordância sua por segurança pausa tudo.</p>
        <div class="lado">${c.auto ? `<button class="btn perigo" id="off">Desligar aprovação automática</button>${c.pausado ? '<button class="btn verde" id="desp">Despausar</button>' : ''}` : `<button class="btn verde" id="on" ${cal.ok ? '' : 'disabled title="Termine a calibragem primeiro"'}>Ligar aprovação automática</button>`}
          ${r.amostra_pendente ? '<a class="btn sec" href="#/perguntas/amostra">Conferir amostra</a>' : ''}</div></div>`;
    const on = $('#on', el), off = $('#off', el), desp = $('#desp', el);
    if (on) on.onclick = () => ocupado(on, async () => { const x = await rpc('admin_revisor_salvar', { p_auto: true }); if (!x.ok) throw new Error('calibracao_incompleta'); toast('Aprovação automática ligada.'); ROTAS.revisor(el) });
    if (off) off.onclick = () => ocupado(off, async () => { await rpc('admin_revisor_salvar', { p_auto: false }); toast('Desligada. Tudo vem para você.'); ROTAS.revisor(el) });
    if (desp) desp.onclick = () => ocupado(desp, async () => { await rpc('admin_revisor_salvar', { p_auto: true, p_despausar: true }); toast('Despausada.'); ROTAS.revisor(el) });
  };

  // ---------------------------------------------------------------- IA: provedores, chaves, modelos, teto e consumo
  // Preço de tabela (US$ por milhão de tokens: entrada, saída), conferido em 04/12/2026. Só preenche a tabela de preços
  // quando o modelo é escolhido; quem vale é o que está salvo no console, e o administrador pode ajustar.
  const PRECO_PADRAO = {
    'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5],
    'gpt-6.2-astra': [8, 40], 'gpt-6-astra': [10, 50], 'gpt-6.2-sol': [2, 10], 'gpt-6.1-sol': [2, 10], 'gpt-6-sol': [2, 10],
    'gpt-6.1-terra': [1, 5], 'gpt-6-luna': [0.1, 0.5], 'gpt-5.6-sol': [5, 30], 'gpt-5.6-terra': [2, 12], 'gpt-5.6-luna': [0.2, 1.2],
    'gpt-5.5': [5, 30], 'gpt-5.4': [2.5, 15], 'gpt-5.4-mini': [0.75, 4.5], 'gpt-5.4-nano': [0.2, 1.25], 'gpt-5.2': [1.75, 14],
    'gpt-5.1': [1.25, 10], 'gpt-5': [1.25, 10], 'gpt-5-mini': [0.25, 2], 'gpt-5-nano': [0.05, 0.4],
    'gpt-4.1': [2, 8], 'gpt-4.1-mini': [0.4, 1.6], 'gpt-4o': [2.5, 10], 'gpt-4o-mini': [0.15, 0.6], 'o3': [2, 8],
  };
  // ordem sugerida na lista (o primeiro que a chave puder usar vira o padrão ao trocar de provedor)
  const PREFERIDOS = {
    anthropic: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
    openai: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-sol', 'gpt-6-sol', 'gpt-6-astra', 'gpt-6.1-terra', 'gpt-6-luna', 'gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna', 'gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini', 'gpt-5.4-nano', 'gpt-5.2', 'gpt-5.1', 'gpt-5', 'gpt-5-mini', 'gpt-5-nano'],
  };
  ROTAS.ia = async el => {
    const d = await rpc('admin_ia'), c = d.config;
    const chave = (p, t) => d.chaves.find(k => k.provedor === p && k.tipo === t);
    const PROV = { anthropic: ['Anthropic (Claude)', 'https://console.anthropic.com/settings/billing'], openai: ['OpenAI (ChatGPT)', 'https://platform.openai.com/settings/organization/billing/overview'] };
    const temChave = p => !!chave(p, 'api');
    // um provedor sem chave de API aparece desligado (a não ser que já esteja escolhido, para ficar visível)
    const escolha = (k, t) => `<div><label class="r">${t}</label><div class="lado"><select data-prov="${k}" style="width:auto">${Object.entries(PROV).map(([p, [n]]) => `<option value="${p}" ${c[k]?.provedor === p ? 'selected' : ''} ${!temChave(p) && c[k]?.provedor !== p ? 'disabled' : ''}>${n}${temChave(p) ? '' : ' (sem chave)'}</option>`).join('')}</select>
      <select data-mod="${k}" style="width:260px"><option value="${h(c[k]?.modelo || '')}">${h(c[k]?.modelo || '')}</option></select>
      <input type="text" data-mod-livre="${k}" placeholder="nome exato do modelo" style="width:220px" hidden></div><div class="peq" data-mod-aviso="${k}"></div></div>`;
    el.innerHTML = `<h1>IA e consumo</h1>
      <div class="grade"><div class="card"><div class="muted">Gasto neste mês (calculado pelo console)</div><div class="num">${usd(d.gasto_mes)}</div><div class="barra" style="margin-top:8px"><i style="width:${Math.min(100, 100 * d.gasto_mes / (c.teto_usd || 1))}%;background:${d.gasto_mes >= c.teto_usd * (c.alerta_pct || 80) / 100 ? 'var(--coral)' : 'var(--verde2)'}"></i></div><div class="peq muted">teto ${usd(c.teto_usd)}</div></div>
        ${Object.entries(PROV).map(([p, [n, link]]) => `<div class="card"><div class="muted">${n}</div><div class="num" style="font-size:22px">${d.saldo_estimado?.[p] == null ? '—' : usd(d.saldo_estimado[p])}</div>
          <div class="peq muted">saldo estimado (valor informado menos o gasto desde então) · <a href="${link}" target="_blank" rel="noopener">ver no provedor</a></div><button class="btn sec" data-custo="${p}" style="margin-top:6px">Confirmar custo do mês no provedor</button><div class="peq" data-custo-out="${p}"></div></div>`).join('')}</div>
      <div class="card pilha"><h2>Chaves</h2><p class="muted peq">As chaves ficam no cofre do Supabase. Esta tela só mostra os 4 últimos caracteres. A chave de API faz as chamadas; a chave de administrador (opcional) só lê o custo no provedor.</p>
        <table><tr><th>Provedor</th><th>Chave de API</th><th>Chave de administrador</th></tr>${Object.entries(PROV).map(([p, [n]]) => `<tr><td>${n}</td>${['api', 'admin'].map(t => { const k = chave(p, t);
          return `<td>${k ? `<span class="cod">…${h(k.final)}</span> <span class="peq muted">${dt(k.atualizado_em)}</span> <button class="link btn sec" data-chave="${p}/${t}">Trocar</button> <button class="btn sec" data-apagar="${p}/${t}">Apagar</button>` : `<button class="btn sec" data-chave="${p}/${t}">Colar chave</button>`}</td>` }).join('')}</tr>`).join('')}</table></div>
      <div class="card pilha"><h2>Modelos</h2><p class="muted peq">Escolha o provedor (só aparecem os que têm chave) e o modelo: a lista vem direto do provedor. Você pode usar um provedor para gerar e outro para revisar. Os testes usam o que está na tela, mesmo antes de salvar. Trocar o modelo do revisor recomeça a calibragem.</p>
        ${escolha('gerar', 'Gerar rascunhos')}${escolha('revisar', 'Revisor automático')}
        <div class="lado"><button class="btn sec" data-testar="gerar">Testar geração</button><button class="btn sec" data-testar="revisar">Testar revisor</button></div>
        <h3>Preços (US$ por milhão de tokens: entrada, saída)</h3><p class="muted peq">Um modelo sem preço não é chamado (o preço é o que conta para o teto). Ao escolher um modelo, o console preenche o preço de tabela que conhece; confira na <a href="https://openai.com/api/pricing/" target="_blank" rel="noopener">página da OpenAI</a> ou da <a href="https://claude.com/pricing#api" target="_blank" rel="noopener">Anthropic</a> e ajuste se mudou.</p>
        <table id="precos"><tr><th>Modelo</th><th>Entrada</th><th>Saída</th><th></th></tr>${Object.entries(c.precos || {}).map(([m, [a, b]]) => `<tr><td><input type="text" value="${h(m)}" data-pm></td><td><input type="number" step="0.01" min="0" value="${a}" data-pa></td><td><input type="number" step="0.01" min="0" value="${b}" data-pb></td><td><button class="btn sec" data-rm>×</button></td></tr>`).join('')}</table>
        <button class="btn sec" id="maispreco">Adicionar modelo</button></div>
      <div class="card pilha"><h2>Teto, alerta e geração agendada</h2>
        <div class="grade"><div><label class="r" for="teto">Teto mensal (US$)</label><input type="number" id="teto" min="0" step="1" value="${c.teto_usd}"></div>
          <div><label class="r" for="alerta">Alerta em (% do teto)</label><input type="number" id="alerta" min="10" max="100" value="${c.alerta_pct}"></div>
          <div><label class="r" for="pordia">Rascunhos por dia (rotina)</label><input type="number" id="pordia" min="0" max="200" value="${c.rotina?.por_dia ?? 20}"></div></div>
        <label class="lado"><input type="checkbox" id="rotina" ${c.rotina?.ligada ? 'checked' : ''}> Geração contínua ligada: a rotina completa o estoque dos assuntos de Temporadas abertas e pede parecer do que está na fila</label>
        <h3>Saldo informado</h3><p class="muted peq">Os provedores não informam o saldo pré-pago por API. Digite o saldo que aparece na página de cobrança; o console desconta o gasto a partir daí.</p>
        <div class="grade">${Object.entries(PROV).map(([p, [n]]) => `<div><label class="r">${n}</label><input type="number" step="0.01" min="0" data-saldo="${p}" value="${c.saldo?.[p]?.valor ?? ''}"><div class="peq muted">${c.saldo?.[p]?.em ? 'informado em ' + dt(c.saldo[p].em) : ''}</div></div>`).join('')}</div>
        <button class="btn azul" id="salvar">Salvar configurações de IA</button></div>
      <div class="card"><h2>Consumo do mês</h2><div class="rolar"><table><tr><th>Provedor</th><th>Tarefa</th><th>Chamadas</th><th>Tokens (entrada / saída)</th><th>Custo</th></tr>${d.por_provedor.map(x => `<tr><td>${h(x.provedor)}</td><td>${h(x.tarefa)}</td><td>${x.chamadas}</td><td>${x.tokens_in.toLocaleString('pt-BR')} / ${x.tokens_out.toLocaleString('pt-BR')}</td><td>${usd(x.custo)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nada ainda.</td></tr>'}</table></div>
        <h3 style="margin-top:12px">Por matéria</h3><p>${d.por_materia.map(x => `${h(MAT[x.materia] || x.materia)}: ${usd(x.custo)}`).join(' · ') || '<span class="muted">Nada ainda.</span>'}</p></div>
      <div class="card"><h2>Últimas chamadas</h2><div class="rolar"><table><tr><th>Quando</th><th>Modelo</th><th>Tarefa</th><th>Tokens</th><th>Custo</th><th></th></tr>${d.recentes.map(x => `<tr><td class="peq">${dt(x.em)}</td><td class="peq">${h(x.modelo)}</td><td>${h(x.tarefa)} <span class="peq muted">${h(x.topico_id || '')}</span></td><td class="peq">${x.tokens_in} / ${x.tokens_out}</td><td>${usd(x.custo_usd)}</td><td>${x.ok ? '' : `<span class="selo coral" title="${h(x.erro)}">erro</span>`}</td></tr>`).join('')}</table></div></div>`;
    $$('[data-chave]', el).forEach(b => b.onclick = () => { const [p, t] = b.dataset.chave.split('/');
      modal(`<h2>Chave ${t === 'api' ? 'de API' : 'de administrador'}: ${PROV[p][0]}</h2><p class="muted peq">Cole a chave. Ela vai direto para o cofre do Supabase e não volta para esta tela.</p>
        <form id="fk" class="pilha"><input type="password" id="kv" autocomplete="off" required minlength="20"><div class="lado"><button class="btn azul">Guardar</button><button type="button" class="btn sec" data-fechar>Cancelar</button></div></form>`, (m, fechar) => {
        $('#fk', m).onsubmit = async e => { e.preventDefault(); await ocupado($('#fk button', m), async () => { await rpc('admin_ia_chave', { p_provedor: p, p_tipo: t, p_chave: $('#kv', m).value }); $('#kv', m).value = ''; fechar(); toast('Chave guardada.'); ROTAS.ia(el) }) };
      }) });
    $$('[data-apagar]', el).forEach(b => b.onclick = () => { const [p, t] = b.dataset.apagar.split('/'); if (!confirm('Apagar esta chave do cofre?')) return;
      ocupado(b, async () => { await rpc('admin_ia_chave', { p_provedor: p, p_tipo: t, p_chave: '' }); toast('Chave apagada.'); ROTAS.ia(el) }) });
    // ---- escolha de provedor e modelo: a lista vem do provedor (ação "modelos" da função do servidor)
    const modeloDe = k => { const l = $(`[data-mod-livre=${k}]`, el), sel = $(`[data-mod=${k}]`, el);
      if (l.hidden && sel.disabled) throw aviso('Espere a lista de modelos carregar.');
      return (l.hidden ? sel.value : l.value).trim() };
    const linhaDoPreco = m => $$('#precos tr', el).slice(1).find(tr => $('[data-pm]', tr).value.trim() === m);
    const garantirPreco = (k, m) => {
      const aviso = $(`[data-mod-aviso=${k}]`, el); aviso.textContent = ''; aviso.className = 'peq';
      if (!m || linhaDoPreco(m)) return;
      const tr = linhaPreco(); $('[data-pm]', tr).value = m;
      const pd = PRECO_PADRAO[m];
      if (pd) { $('[data-pa]', tr).value = pd[0]; $('[data-pb]', tr).value = pd[1]; aviso.textContent = `Preço de tabela de ${m} preenchido abaixo (US$ ${pd[0]} / ${pd[1]} por milhão). Confira e salve.`; aviso.className = 'peq muted' }
      else { aviso.textContent = `Não conheço o preço de ${m}. Preencha entrada e saída na tabela de preços abaixo antes de testar ou salvar.`; aviso.className = 'peq erro-txt'; $('[data-pa]', tr).focus() }
    };
    const cacheModelos = {};
    const carregarModelos = async (k, manter) => {
      const p = $(`[data-prov=${k}]`, el).value, sel = $(`[data-mod=${k}]`, el), livre = $(`[data-mod-livre=${k}]`, el), aviso = $(`[data-mod-aviso=${k}]`, el);
      const atual = manter ? (c[k]?.provedor === p ? c[k]?.modelo : '') : '';
      sel.disabled = true; sel.innerHTML = '<option>carregando modelos…</option>'; livre.hidden = true; aviso.textContent = '';
      let lista;
      try { lista = (cacheModelos[p] ||= ia({ acao: 'modelos', provedor: p }).then(r => r.modelos)); lista = await lista }
      catch (e) {
        delete cacheModelos[p];
        sel.hidden = true; livre.hidden = false; livre.value = atual || PREFERIDOS[p][0];
        aviso.className = 'peq erro-txt'; aviso.textContent = `Não consegui carregar a lista: ${msgErro(e)} Digite o nome do modelo.`;
        garantirPreco(k, livre.value.trim()); return;
      }
      // os que têm preço conhecido vêm primeiro, na ordem de preferência; depois o resto, do mais novo ao mais antigo
      const ids = lista.map(m => m.id), nomes = Object.fromEntries(lista.map(m => [m.id, m.nome]));
      const ordem = [...PREFERIDOS[p].filter(m => ids.includes(m)), ...ids.filter(m => !PREFERIDOS[p].includes(m))];

      if (!ordem.length) { sel.hidden = true; livre.hidden = false; aviso.className = 'peq erro-txt'; aviso.textContent = 'O provedor não devolveu nenhum modelo de texto para esta chave. Digite o nome do modelo.'; return }
      sel.hidden = false; sel.disabled = false;
      sel.innerHTML = ordem.map(m => `<option value="${h(m)}">${h(m)}${nomes[m] && nomes[m] !== m ? ' · ' + h(nomes[m]) : ''}${PRECO_PADRAO[m] || linhaDoPreco(m) ? '' : ' (sem preço)'}</option>`).join('');
      sel.value = atual && ordem.includes(atual) ? atual : ordem[0];
      garantirPreco(k, sel.value);
    };
    for (const k of ['gerar', 'revisar']) {
      $(`[data-prov=${k}]`, el).onchange = () => carregarModelos(k, false);   // trocou o provedor: o modelo volta para um modelo desse provedor
      $(`[data-mod=${k}]`, el).onchange = e => garantirPreco(k, e.target.value);
      $(`[data-mod-livre=${k}]`, el).onchange = e => garantirPreco(k, e.target.value.trim());
      if (temChave($(`[data-prov=${k}]`, el).value)) carregarModelos(k, true);
      else { const a = $(`[data-mod-aviso=${k}]`, el); a.className = 'peq erro-txt'; a.textContent = 'Este provedor está sem chave de API. Cole a chave acima ou escolha o outro provedor.' }
    }
    const precoNaTela = m => { const tr = linhaDoPreco(m); if (!tr) return null; const a = $('[data-pa]', tr).value, b = $('[data-pb]', tr).value; return a !== '' && b !== '' ? [+a, +b] : null };
    $$('[data-testar]', el).forEach(b => b.onclick = () => ocupado(b, async () => {
      const k = b.dataset.testar, provedor = $(`[data-prov=${k}]`, el).value, modelo = modeloDe(k);
      if (!temChave(provedor)) throw aviso(`Cole a chave de API de ${PROV[provedor][0]} antes de testar.`);
      const preco = precoNaTela(modelo); if (!preco) throw aviso(`Preencha o preço de ${modelo || '(vazio)'} na tabela antes de testar.`);
      const r = await ia({ acao: 'testar', tarefa: k, provedor, modelo, preco });
      toast(r.ok ? `Conexão ok: ${PROV[r.provedor]?.[0] || r.provedor} / ${r.modelo}. Lembre de salvar.` : 'O modelo respondeu, mas fora do formato.', r.ok ? 'ok' : 'erro') }));
    $$('[data-custo]', el).forEach(b => b.onclick = () => ocupado(b, async () => { const r = await ia({ acao: 'custos', provedor: b.dataset.custo });
      $(`[data-custo-out="${b.dataset.custo}"]`, el).innerHTML = `Custo informado pelo provedor neste mês: <b>${usd(r.custo_usd)}</b> (console calculou ${usd(d.por_provedor.filter(x => x.provedor === r.provedor).reduce((s, x) => s + Number(x.custo), 0))}). ${h(r.observacao || '')}` }));
    const linhaPreco = () => { const tr = document.createElement('tr'); tr.innerHTML = '<td><input type="text" data-pm placeholder="nome-do-modelo"></td><td><input type="number" step="0.01" min="0" data-pa></td><td><input type="number" step="0.01" min="0" data-pb></td><td><button class="btn sec" data-rm>×</button></td>'; $('#precos tbody', el).append(tr); tr.querySelector('[data-rm]').onclick = () => tr.remove(); return tr };
    $('#maispreco').onclick = () => linhaPreco(); $$('[data-rm]', el).forEach(b => b.onclick = () => b.closest('tr').remove());
    $('#salvar').onclick = e => ocupado(e.target, async () => {
      const precos = {}; for (const tr of $$('#precos tr', el).slice(1)) { const m = $('[data-pm]', tr).value.trim(), a = $('[data-pa]', tr).value, b = $('[data-pb]', tr).value; if (m && a !== '' && b !== '') precos[m] = [+a, +b] }
      const saldo = {}; for (const i of $$('[data-saldo]', el)) { const p = i.dataset.saldo, val = i.value === '' ? null : +i.value; if (val !== (c.saldo?.[p]?.valor ?? null)) saldo[p] = val === null ? null : { valor: val, em: new Date().toISOString() } }
      const cfg = { gerar: { provedor: $('[data-prov=gerar]').value, modelo: modeloDe('gerar') }, revisar: { provedor: $('[data-prov=revisar]').value, modelo: modeloDe('revisar') },
        teto_usd: +$('#teto').value, alerta_pct: +$('#alerta').value, precos, rotina: { ligada: $('#rotina').checked, por_dia: +$('#pordia').value } };
      if (Object.keys(saldo).length) cfg.saldo = saldo;
      for (const k of ['gerar', 'revisar']) if (!temChave(cfg[k].provedor)) throw aviso(`Cole a chave de API de ${PROV[cfg[k].provedor][0]} antes de salvar.`);
      for (const k of ['gerar', 'revisar']) if (!precos[cfg[k].modelo]) throw aviso(`Cadastre o preço do modelo ${cfg[k].modelo || '(vazio)'} antes de salvar.`);
      if ((c.revisar?.provedor !== cfg.revisar.provedor || c.revisar?.modelo !== cfg.revisar.modelo) && !confirm('Trocar o modelo do revisor recomeça a calibragem dele (e desliga a aprovação automática até calibrar de novo). Continuar?')) return;
      await rpc('admin_ia_salvar', { p_cfg: cfg }); toast('Configurações de IA salvas.'); ROTAS.ia(el) });
  };

  // ---------------------------------------------------------------- base de governança
  ROTAS.governanca = async (el, abrir) => {
    const docs = await rpc('admin_docs');
    el.innerHTML = `<div class="entre"><h1>Base de governança</h1><button class="btn azul" id="novo">Novo documento</button></div>
      <div class="card"><p>Estes documentos são as regras que o revisor automático e o gerador seguem: leis, critérios pedagógicos, segurança emocional e o jeito Aventurma. Cada mudança vira uma versão nova, fica na auditoria e recomeça a calibragem do revisor.</p></div>
      ${docs.map(d => `<div class="card pilha" data-doc="${h(d.id)}"><div class="entre"><h3>${h(d.titulo)} <span class="peq muted">${h(d.id)} · v${d.versao} · ${dt(d.atualizado_em)}</span></h3><div class="lado">${d.ativo ? '<span class="selo verde">ativo</span>' : '<span class="selo">inativo</span>'}<button class="btn sec" data-ed>Editar</button></div></div>
        <details ${abrir === d.id ? 'open' : ''}><summary class="peq">Ler</summary><div style="white-space:pre-wrap" class="peq">${h(d.conteudo)}</div></details></div>`).join('')}`;
    const editar = d => modal(`<h2>${d ? 'Editar documento' : 'Novo documento'}</h2><form id="fd" class="pilha">
      ${d ? '' : '<label class="r" for="did">Identificador (letras minúsculas e hífen)</label><input type="text" id="did" required pattern="[a-z0-9-]{2,40}">'}
      <label class="r" for="dti">Título</label><input type="text" id="dti" required value="${h(d?.titulo || '')}">
      <label class="r" for="dco">Conteúdo</label><textarea id="dco" class="doc" required>${h(d?.conteudo || '')}</textarea>
      <label class="lado"><input type="checkbox" id="dat" ${!d || d.ativo ? 'checked' : ''}> Ativo (o revisor segue este documento)</label>
      <p class="aviso alerta peq">Salvar recomeça a calibragem do revisor: a aprovação automática só volta depois de ${200} decisões suas concordando.</p>
      <div class="lado"><button class="btn azul">Salvar versão</button><button type="button" class="btn sec" data-fechar>Cancelar</button></div></form>`, (m, fechar) => {
      $('#fd', m).onsubmit = async e => { e.preventDefault(); await ocupado($('#fd button', m), async () => {
        const r = await rpc('admin_salvar_doc', { p_id: d ? d.id : $('#did', m).value, p_titulo: $('#dti', m).value, p_conteudo: $('#dco', m).value, p_ativo: $('#dat', m).checked });
        fechar(); toast(`Salvo como versão ${r.versao}.`); ROTAS.governanca(el, d?.id) }) };
    });
    $$('[data-doc]', el).forEach(c => $('[data-ed]', c).onclick = () => editar(docs.find(d => d.id === c.dataset.doc)));
    $('#novo').onclick = () => editar(null);
  };

  // ---------------------------------------------------------------- configurações gerais
  ROTAS.config = async el => {
    const p = await rpc('admin_painel'), cat = await rpc('admin_catalogo');
    const palavras = await rpc('admin_config_ler', { p_chave: 'palavras_proibidas' }).catch(() => null);
    el.innerHTML = `<h1>Configurações</h1>
      <form class="card pilha" id="fp"><h2>Público</h2><p class="muted">A faixa de idade define os anos escolares atendidos, pela data de corte de 31 de março (Resolução CNE/CEB 2/2018): ano = idade − 5.</p>
        <div class="grade"><div><label class="r" for="imin">Idade inicial</label><input type="number" id="imin" min="4" max="17" value="${p.publico.idade_min}"></div><div><label class="r" for="imax">Idade final</label><input type="number" id="imax" min="4" max="17" value="${p.publico.idade_max}"></div></div>
        <p class="peq muted" id="anos"></p><button class="btn azul">Salvar público</button></form>
      <form class="card pilha" id="fe"><h2>Estoque mínimo</h2><p class="muted">Quantas perguntas aprovadas um assunto precisa ter para ser ligado sem aviso, e o alvo da geração contínua.</p>
        <input type="number" id="emin" min="3" max="200" value="${cat.estoque_minimo}" style="max-width:160px"><button class="btn azul">Salvar estoque</button></form>
      <form class="card pilha" id="fw"><h2>Palavras proibidas</h2><p class="muted">Checagem fixa, antes de qualquer IA: um rascunho com uma destas palavras é descartado. Uma por linha.</p>
        <textarea id="pw" class="doc" style="min-height:200px">${h((palavras || []).join('\n'))}</textarea><button class="btn azul">Salvar lista</button></form>`;
    const anos = () => { const a = +$('#imin').value, b = +$('#imax').value; $('#anos').textContent = a <= b ? `Anos atendidos: do ${Math.max(1, a - 5)}º ao ${b - 5}º ano. Conteúdo de anos novos precisa ser carregado na BNCC e aprovado antes de aparecer.` : 'A idade final precisa ser maior ou igual à inicial.' };
    $('#imin').oninput = $('#imax').oninput = anos; anos();
    $('#fp').onsubmit = async e => { e.preventDefault(); await ocupado($('#fp button'), async () => { await rpc('admin_config_salvar', { p_chave: 'publico', p_valor: { idade_min: +$('#imin').value, idade_max: +$('#imax').value } }); toast('Público salvo.') }) };
    $('#fe').onsubmit = async e => { e.preventDefault(); await ocupado($('#fe button'), async () => { await rpc('admin_config_salvar', { p_chave: 'estoque', p_valor: { minimo: +$('#emin').value } }); toast('Estoque salvo.') }) };
    $('#fw').onsubmit = async e => { e.preventDefault(); await ocupado($('#fw button'), async () => { await rpc('admin_config_salvar', { p_chave: 'palavras_proibidas', p_valor: $('#pw').value.split('\n').map(s => s.trim().toLowerCase()).filter(Boolean) }); toast('Lista salva.') }) };
  };

  // ---------------------------------------------------------------- auditoria
  ROTAS.auditoria = async el => {
    el.innerHTML = `<h1>Auditoria</h1><p class="muted">Tudo o que muda fica registrado aqui: quem, quando, o quê e por quê. Este registro não pode ser alterado nem apagado, nem pelo administrador.</p>
      <form class="card lado" id="fa"><input type="text" id="ab" placeholder="Buscar por ação, alvo ou ator" style="flex:1"><button class="btn sec">Buscar</button></form><div class="card" id="al"></div>`;
    const carregar = async () => { $('#al').innerHTML = tabelaAuditoria(await rpc('admin_auditoria', { p_limite: 300, p_busca: $('#ab').value.trim() || null })) };
    $('#fa').onsubmit = e => { e.preventDefault(); carregar() }; await carregar();
  };

  entrar();
})();
