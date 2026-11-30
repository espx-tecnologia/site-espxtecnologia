// Turma · app dos pais e das crianças. Sem build: abre direto no navegador.
(function () {
  'use strict';
  const CFG = window.TURMA_CONFIG || {};
  const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'turma-auth' } });
  const C = window.CATALOGO, Q = window.QUESTOES || {}, GM = window.GERADOR_MAT;
  const $app = document.getElementById('app'), $nav = document.getElementById('nav');
  const TOP = Object.fromEntries(C.topicos.map(t => [t.id, t]));
  const MAT = Object.fromEntries(C.materias.map(m => [m.id, m]));
  const DIAS = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const AVATARES = ['🦊', '🐼', '🐯', '🐸', '🦄', '🐙', '🐧', '🦁', '🐨', '🐰', '🐶', '🐱'];
  const MASCOTES = ['☀️', '🦉', '🐢', '🚀', '🌈', '🐝', '🐬', '⭐'];
  const ETAPAS = [['Bronze', .2], ['Prata', .4], ['Ouro', .6], ['Pódio', .8]];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  // ---------------------------------------------------------------- utilidades
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { } } };
  const dataBR = d => { if (!d) return ''; const [a, m, dd] = String(d).slice(0, 10).split('-'); return `${dd}/${m}/${a}` };
  const minutos = s => Math.round((s || 0) / 60);
  const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) };
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) };
  const diasTexto = ds => { const s = [...ds].sort().join(','); if (s === '1,2,3,4,5') return 'de segunda a sexta'; if (s === '1,2,3,4,5,6,7') return 'todos os dias'; return ds.map(d => DIAS[d]).join(', ') };
  let toastT; function toast(msg) { document.querySelectorAll('.toast').forEach(e => e.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3500) }
  const ERROS = {
    nao_autenticado: 'Sua sessão expirou. Entre de novo.', perfil_incompleto: 'Complete seu cadastro primeiro.', crianca_nao_encontrada: 'Criança não encontrada nesta conta.',
    so_dono: 'Só quem criou a Olimpíada pode fazer isso.', convite_invalido: 'Este convite não vale mais. Peça um novo link.', limite_criancas: 'O limite é de 6 crianças por conta.',
    periodo_invalido: 'A Olimpíada precisa durar de 7 a 62 dias e começar a partir de hoje.', materias_demais: 'Escolha no máximo 4 matérias.', sem_topicos: 'Escolha pelo menos um assunto.',
    horario_invalido: 'O horário de fim precisa ser depois do início.', pin_invalido: 'O PIN tem 4 números.', nao_participa: 'Você não participa desta Olimpíada.', dono_nao_sai: 'Quem criou a Olimpíada não pode sair dela; pode excluí-la.',
    consentimento_obrigatorio: 'Para continuar, é preciso aceitar o termo.'
  };
  function msgErro(e) { const m = (e && (e.message || e.error_description || e.msg)) || String(e); for (const k in ERROS) if (m.includes(k)) return ERROS[k];
    if (/rate limit|security purposes|only request this/i.test(m)) return 'Muitos pedidos de código seguidos. Espere um minuto e tente de novo.';
    if (/expired|invalid/i.test(m) && /otp|token/i.test(m)) return 'Código errado ou vencido. Confira o e-mail ou peça um novo.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão. Confira a internet e tente de novo.';
    return 'Algo deu errado: ' + m }
  async function rpc(fn, args) { const { data, error } = await sb.rpc(fn, args || {}); if (error) { if (/nao_autenticado|JWT/.test(error.message)) { await sair(true) } throw error } return data }

  // ---------------------------------------------------------------- estado
  const S = { sessao: null, painel: null };
  const modoCrianca = () => store.get('turma-crianca');
  async function carregarPainel() { S.painel = await rpc('meu_painel'); return S.painel }
  async function sair(silencioso) { store.set('turma-crianca', null); await sb.auth.signOut().catch(() => { }); S.sessao = null; S.painel = null; if (!silencioso) toast('Você saiu.'); location.hash = '#/' }

  // ---------------------------------------------------------------- roteador
  const rotas = [];
  const rota = (padrao, fn, opts) => rotas.push({ re: new RegExp('^' + padrao.replace(/:(\w+)/g, '([^/]+)') + '$'), fn, opts: opts || {} });
  let renderId = 0;
  async function navegar() {
    const id = ++renderId; const [caminho, qs] = (location.hash.slice(1) || '/').split('?'); const params = new URLSearchParams(qs || '');
    const { data } = await sb.auth.getSession(); S.sessao = data.session;
    // modo criança trava o aparelho nas telas da criança
    if (modoCrianca() && S.sessao && !caminho.startsWith('/crianca')) { location.hash = '#/crianca'; return }
    if (modoCrianca() && !S.sessao) store.set('turma-crianca', null);
    for (const r of rotas) { const m = caminho.match(r.re); if (!m) continue;
      if (r.opts.pai && !S.sessao) { location.hash = '#/entrar?next=' + encodeURIComponent(caminho); return }
      if (r.opts.pai) { try { if (!S.painel) await carregarPainel() } catch (e) { return tela(erroCard(e)) } if (!S.painel.perfil || !S.painel.perfil.consentimento_em) { location.hash = '#/cadastro?next=' + encodeURIComponent(caminho); return } }
      desenharNav();
      try { const html = await r.fn(...m.slice(1).map(decodeURIComponent), params); if (id === renderId && html !== undefined) tela(html) } catch (e) { console.error(e); if (id === renderId) tela(erroCard(e)) }
      window.scrollTo(0, 0); return }
    tela(`<div class="card"><h2>Página não encontrada</h2><p><a href="#/">Voltar ao início</a></p></div>`);
  }
  function tela(html) { $app.innerHTML = html; const h = $app.querySelector('h1,h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }) } }
  function desenharNav() {
    if (modoCrianca()) { $nav.innerHTML = ''; return }
    $nav.innerHTML = S.sessao ? `<a href="#/painel">Painel</a><a href="#/catalogo">Catálogo</a><a href="#/conta">Conta</a>` : `<a href="#/catalogo">Catálogo</a><a href="#/entrar">Entrar</a>`;
  }
  const erroCard = e => `<div class="card"><h2>Ops</h2><p class="aviso erro">${esc(msgErro(e))}</p><p><a href="#/">Voltar ao início</a></p></div>`;
  window.addEventListener('hashchange', navegar);

  // ---------------------------------------------------------------- início
  rota('/', async () => {
    if (S.sessao) { location.hash = modoCrianca() ? '#/crianca' : '#/painel'; return }
    return `<section class="card heroi pilha">
      <h1>Estudar junto, vencer o mês em time</h1>
      <p style="margin:0">Os pais montam uma Olimpíada de estudo com os amigos dos filhos. Cada criança cumpre a sua meta e todo mundo soma pontos para o mesmo time. Ninguém compete com a amiga: o time inteiro contra o desafio do mês.</p>
    </section>
    <a class="btn" href="#/entrar">Sou responsável: entrar ou criar conta</a>
    <a class="btn sec" href="#/entrar?modo=crianca">Abrir o modo criança neste aparelho</a>
    <section class="card pilha">
      <h3>Como funciona</h3>
      <div class="linha"><span>1. O responsável cria a conta com o próprio e-mail e cadastra os filhos (só apelido e ano escolar).</span></div>
      <div class="linha"><span>2. Cria uma Olimpíada, escolhe as matérias e os assuntos da BNCC e convida outros pais pelo link.</span></div>
      <div class="linha"><span>3. A criança entra com um código que chega no e-mail do responsável e estuda só nos dias e horários combinados.</span></div>
      <p class="muted" style="margin:0">Sem anúncios, sem chat livre, sem ranking entre crianças. <a href="#/privacidade">Como cuidamos dos dados</a>.</p>
    </section>`;
  });

  // ---------------------------------------------------------------- entrar (código por e-mail)
  rota('/entrar', async (p) => {
    const modo = p.get('modo') === 'crianca' ? 'crianca' : 'pai'; const next = p.get('next') || '';
    if (S.sessao && modo === 'pai') { location.hash = next ? '#' + next : '#/painel'; return }
    if (S.sessao && modo === 'crianca') { location.hash = '#/escolher-crianca'; return }
    const email = store.get('turma-email') || '';
    setTimeout(() => ligarEntrar(modo, next), 0);
    return `<section class="card pilha">
      <h2>${modo === 'crianca' ? 'Modo criança' : 'Entrar ou criar conta'}</h2>
      <p class="muted" style="margin:0">${modo === 'crianca' ? 'O responsável digita o e-mail dele. Um código chega na caixa de entrada dele; só com esse código a criança entra.' : 'Sem senha: mandamos um código para o seu e-mail. Se ainda não tem conta, ela é criada agora.'}</p>
      <form id="f-email" class="pilha">
        <div><label class="r" for="email">E-mail do responsável</label><input type="email" id="email" required autocomplete="email" inputmode="email" value="${esc(email)}" placeholder="voce@exemplo.com"></div>
        <button class="btn azul" type="submit">Enviar código</button>
      </form>
      <form id="f-codigo" class="pilha" hidden>
        <div><label class="r" for="codigo">Código que chegou no e-mail</label><input class="codigo" id="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required></div>
        <p class="muted" style="margin:0" id="enviado"></p>
        <button class="btn" type="submit">Entrar</button>
        <button class="btn sec" type="button" id="outro">Usar outro e-mail</button>
      </form>
      <p class="aviso erro" id="err" hidden></p>
    </section>`;
  });
  function ligarEntrar(modo, next) {
    const fe = document.getElementById('f-email'), fc = document.getElementById('f-codigo'), err = document.getElementById('err'); if (!fe) return;
    const erro = m => { err.textContent = m; err.hidden = !m };
    fe.onsubmit = async ev => { ev.preventDefault(); erro(''); const b = fe.querySelector('button'); b.disabled = true; const email = fe.email.value.trim().toLowerCase();
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }); b.disabled = false;
      if (error) return erro(msgErro(error)); store.set('turma-email', email); fe.hidden = true; fc.hidden = false;
      document.getElementById('enviado').textContent = `Enviamos para ${email}. Pode levar até 1 minuto; olhe também o spam.`; fc.codigo.focus() };
    document.getElementById('outro').onclick = () => { fc.hidden = true; fe.hidden = false; erro('') };
    fc.onsubmit = async ev => { ev.preventDefault(); erro(''); const b = fc.querySelector('button'); b.disabled = true;
      const { error } = await sb.auth.verifyOtp({ email: fe.email.value.trim().toLowerCase(), token: fc.codigo.value.replace(/\D/g, ''), type: 'email' }); b.disabled = false;
      if (error) return erro(msgErro(error)); S.painel = null;
      if (modo === 'crianca') { location.hash = '#/escolher-crianca'; return }
      location.hash = next ? '#' + next : '#/painel' };
  }

  // ---------------------------------------------------------------- cadastro do responsável (consentimento)
  rota('/cadastro', async (p) => {
    if (!S.sessao) { location.hash = '#/entrar'; return }
    const next = p.get('next') || '/painel'; const atual = (S.painel && S.painel.perfil) || {};
    setTimeout(() => { const f = document.getElementById('f-cad'); if (!f) return; f.onsubmit = async ev => { ev.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
      try { S.painel = await rpc('salvar_perfil', { p_nome: f.nome.value.trim(), p_aceito: f.aceito.checked }); location.hash = '#' + next } catch (e) { b.disabled = false; toast(msgErro(e)) } } }, 0);
    return `<section class="card pilha"><h2>Seu cadastro</h2>
      <form id="f-cad" class="pilha">
        <div><label class="r" for="nome">Seu nome (os outros pais da Olimpíada veem)</label><input type="text" id="nome" required maxlength="60" autocomplete="name" value="${esc(atual.nome || '')}"></div>
        <div class="aviso info peq">
          <b>Termo de consentimento do responsável</b><br>
          Declaro que sou pai, mãe ou responsável legal pelas crianças que vou cadastrar e autorizo o Turma, da ESPX Tecnologia, a tratar os dados delas só para fazer o app funcionar (LGPD, art. 14):
          apelido, ano escolar, avatar, respostas às questões, tempo de uso e pontos. Não pedimos foto, sobrenome, escola nem localização; não há anúncios nem venda de dados.
          Os outros pais e crianças da mesma Olimpíada veem apenas o apelido, o avatar e os dias de estudo da semana. Posso baixar ou apagar todos os dados quando quiser, na tela Conta.
          <a href="#/privacidade">Ler a política completa</a>.
        </div>
        <label class="check"><input type="checkbox" id="aceito" required><span>Li e concordo, e confirmo que sou maior de 18 anos.</span></label>
        <button class="btn azul" type="submit">Continuar</button>
      </form></section>`;
  });

  rota('/privacidade', async () => `<section class="card pilha"><h2>Privacidade e segurança</h2>
    <p>O Turma foi desenhado seguindo o ECA Digital (Lei 15.211/2025) e a LGPD (Lei 13.709/2018, art. 14). Em resumo:</p>
    <div class="linha"><span><b>Só adulto tem conta.</b> A criança é um perfil dentro da conta do responsável e entra com um código enviado ao e-mail dele.</span></div>
    <div class="linha"><span><b>Mínimo de dados da criança:</b> apelido, ano escolar e um avatar. Sem foto, sobrenome, escola, localização ou contato.</span></div>
    <div class="linha"><span><b>Grupo fechado:</b> só entra numa Olimpíada a família que quem a criou aprovar. Não existe busca de pessoas nem chat livre.</span></div>
    <div class="linha"><span><b>Sem ranking entre crianças:</b> a criança vê o total do time e os próprios pontos. Os pais veem o placar só dos próprios filhos.</span></div>
    <div class="linha"><span><b>Tempo controlado:</b> o responsável define minutos por dia, dias da semana e horário; fora disso o app não deixa estudar. Supervisão visível para a criança.</span></div>
    <div class="linha"><span><b>Sem pressão:</b> sem notificações, sem contagem regressiva, sem sequência que se perde, sem compras, sem anúncios.</span></div>
    <div class="linha"><span><b>Seus direitos:</b> na tela Conta você baixa todos os dados ou apaga a conta e tudo o que está nela.</span></div>
    <div class="linha"><span><b>Onde ficam os dados:</b> banco de dados do Supabase na região de São Paulo, com acesso apenas por funções que conferem quem está pedindo.</span></div>
    <div class="linha"><span><b>Avisar um adulto:</b> a criança tem um botão para avisar o responsável se algo a incomodar. Denúncias e dúvidas: contato@espxtecnologia.com.br.</span></div>
    <p class="muted">Versão do termo: v1, 30/11/2026. Piloto fechado, ainda em avaliação jurídica antes de abrir ao público.</p></section>`);

  // ---------------------------------------------------------------- painel do responsável
  rota('/painel', async () => {
    const P = await carregarPainel(); const nome = (P.perfil.nome || '').split(' ')[0];
    const ks = P.criancas, os = P.olimpiadas;
    return `<section class="pilha"><h1>Olá, ${esc(nome)}!</h1></section>
    ${P.alertas.length ? `<section class="card pilha"><h3>Avisos dos seus filhos</h3>${P.alertas.map(a => `<div class="linha"><span><b>${esc(a.crianca)}</b>: ${esc(a.motivo)}<br><span class="muted">${new Date(a.criado_em).toLocaleString('pt-BR')}</span></span><button class="btn mini sec" data-acao="alerta-lido" data-id="${a.id}">Visto</button></div>`).join('')}</section>` : ''}
    <section class="card pilha"><div class="lado" style="justify-content:space-between"><h2>Filhos</h2><a class="btn mini azul" href="#/filho/novo">+ Adicionar</a></div>
      ${ks.length ? ks.map(k => `<a class="linha" style="text-decoration:none;color:inherit" href="#/filho/${k.id}">
        <span class="lado"><span class="av">${esc(k.avatar)}</span><span><b>${esc(k.apelido)}</b> · ${k.ano}º ano<br><span class="muted">${k.minutos_dia} min por dia, ${diasTexto(k.dias)}, das ${k.hora_inicio} às ${k.hora_fim}</span></span></span>
        <span class="muted" style="text-align:right">hoje ${minutos(k.segundos_hoje)} min<br>${k.dias_semana} dia(s) na semana</span></a>`).join('') : `<p class="muted" style="margin:0">Cadastre seu filho ou filha para participar de uma Olimpíada.</p>`}
    </section>
    <section class="card pilha"><div class="lado" style="justify-content:space-between"><h2>Olimpíadas</h2><a class="btn mini azul" href="#/olimpiada/nova">+ Criar</a></div>
      ${os.length ? os.map(o => `<a class="linha" style="text-decoration:none;color:inherit" href="#/olimpiada/${o.id}">
        <span class="lado"><span class="av">${esc(o.mascote)}</span><span><b>${esc(o.titulo)}</b><br><span class="muted">Time ${esc(o.nome_time)} · ${dataBR(o.inicio)} a ${dataBR(o.fim)}</span></span></span>
        <span>${o.status === 'pendente' ? '<span class="selo">aguardando aprovação</span>' : o.pendentes ? `<span class="selo coral">${o.pendentes} para aprovar</span>` : o.papel === 'dono' ? '<span class="selo verde">você criou</span>' : ''}</span></a>`).join('') : `<p class="muted" style="margin:0">Crie a primeira Olimpíada e convide os pais dos amigos. Se recebeu um convite, abra o link que mandaram para você.</p>`}
    </section>
    ${ks.length ? `<section class="card pilha"><h3>Modo criança</h3><p class="muted" style="margin:0">Para a criança estudar neste aparelho. Para sair do modo criança, é preciso o seu PIN.</p><a class="btn sec" href="#/escolher-crianca">Abrir o modo criança aqui</a></section>` : ''}`;
  }, { pai: true });

  // ---------------------------------------------------------------- filho: cadastro, limites e resumo
  rota('/filho/:id', async (id, p) => {
    const P = S.painel; const novo = id === 'novo'; const k = novo ? { apelido: '', ano: 5, avatar: AVATARES[0], minutos_dia: 20, dias: [1, 2, 3, 4, 5], hora_inicio: '08:00', hora_fim: '20:00' } : P.criancas.find(x => x.id === id);
    if (!k) return erroCard('crianca_nao_encontrada');
    const next = p.get('next') || '';
    let resumo = ''; if (!novo) { try { const r = await rpc('resumo_crianca', { p_id: id }); resumo = resumoHtml(r) } catch (e) { resumo = '' } }
    setTimeout(() => ligarFilho(id, k, next), 0);
    const horas = Array.from({ length: 33 }, (_, i) => { const h = 6 + Math.floor(i / 2), m = i % 2 ? '30' : '00'; return `${String(h).padStart(2, '0')}:${m}` });
    return `<section class="card pilha"><h2>${novo ? 'Adicionar filho ou filha' : esc(k.apelido)}</h2>
      <form id="f-filho" class="pilha">
        <div><label class="r" for="apelido">Apelido (como a criança aparece para o time)</label><input type="text" id="apelido" maxlength="20" required value="${esc(k.apelido)}" placeholder="Ex.: Sofi">
          <p class="muted peq" style="margin:4px 0 0">Use só o apelido. Não coloque sobrenome.</p></div>
        <div><label class="r" for="ano">Ano escolar</label><select id="ano">${[3, 4, 5, 6].map(a => `<option value="${a}" ${a === k.ano ? 'selected' : ''}>${a}º ano</option>`).join('')}</select></div>
        <div><span class="r" style="display:block;font-weight:800;font-size:14px;margin:12px 0 6px">Avatar</span><div class="chips" id="avatares">${AVATARES.map(a => `<button type="button" class="chip emoji" data-av="${a}" aria-pressed="${a === k.avatar}" aria-label="avatar ${a}">${a}</button>`).join('')}</div></div>
        <div class="card" style="background:var(--fundo)"><h3>Limites de uso</h3>
          <label class="r" for="minutos">Tempo por dia: <span id="min-v">${k.minutos_dia} min</span></label><input type="range" id="minutos" min="10" max="40" step="5" value="${k.minutos_dia}">
          <p class="muted peq" style="margin:0">A Sociedade Brasileira de Pediatria recomenda de 1 a 2 horas de tela por dia, somando tudo, entre 6 e 10 anos. Sessões curtas e frequentes rendem mais que uma longa.</p>
          <span class="r" style="display:block;font-weight:800;font-size:14px;margin:12px 0 6px">Dias liberados</span><div class="chips" id="dias">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" class="chip" data-dia="${d}" aria-pressed="${k.dias.includes(d)}">${DIAS[d]}</button>`).join('')}</div>
          <div class="lado" style="margin-top:6px"><div style="flex:1"><label class="r" for="h1">Das</label><select id="h1">${horas.map(h => `<option ${h === k.hora_inicio ? 'selected' : ''}>${h}</option>`).join('')}</select></div>
          <div style="flex:1"><label class="r" for="h2">Até</label><select id="h2">${horas.map(h => `<option ${h === k.hora_fim ? 'selected' : ''}>${h}</option>`).join('')}</select></div></div>
          <p class="muted peq" style="margin:8px 0 0">Fora desses dias e horários o app não deixa a criança estudar, e ela vê um aviso de que a supervisão está ativa.</p>
        </div>
        <button class="btn azul" type="submit">${novo ? 'Adicionar' : 'Salvar'}</button>
      </form></section>
      ${novo ? '' : `<section class="card"><h3>Esta semana</h3><div class="stats"><div><b>${minutos(k.segundos_hoje)}</b><small>min hoje</small></div><div><b>${minutos(k.segundos_semana)}</b><small>min na semana</small></div><div><b>${k.dias_semana}</b><small>dias de estudo</small></div></div></section>${resumo}
      <section class="card pilha"><button class="btn perigo" data-acao="remover-filho" data-id="${k.id}" data-nome="${esc(k.apelido)}">Remover ${esc(k.apelido)} e todos os dados</button></section>`}`;
  }, { pai: true });
  function ligarFilho(id, k, next) {
    const f = document.getElementById('f-filho'); if (!f) return; let avatar = k.avatar;
    f.minutos.oninput = () => document.getElementById('min-v').textContent = f.minutos.value + ' min';
    document.getElementById('avatares').onclick = e => { const b = e.target.closest('[data-av]'); if (!b) return; avatar = b.dataset.av; f.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    document.getElementById('dias').onclick = e => { const b = e.target.closest('[data-dia]'); if (!b) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true') };
    f.onsubmit = async ev => { ev.preventDefault(); const dias = [...f.querySelectorAll('[data-dia][aria-pressed=true]')].map(b => +b.dataset.dia);
      if (!dias.length) return toast('Escolha pelo menos um dia.');
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try { await rpc('salvar_crianca', { p_id: id === 'novo' ? null : id, p_apelido: f.apelido.value.trim(), p_ano: +f.ano.value, p_avatar: avatar, p_minutos: +f.minutos.value, p_dias: dias, p_hora_inicio: f.h1.value, p_hora_fim: f.h2.value });
        S.painel = null; toast('Salvo.'); location.hash = next ? '#' + next : '#/painel' } catch (e) { b.disabled = false; toast(msgErro(e)) } };
  }
  function resumoHtml(r) {
    if (!r || !r.por_topico.length) return `<section class="card"><h3>O que estudou</h3><p class="muted" style="margin:0">Ainda não há respostas. Assim que a criança estudar, aparece aqui o desempenho por assunto.</p></section>`;
    return `<section class="card"><h3>O que estudou (últimos registros)</h3>${r.por_topico.slice(0, 12).map(t => { const tp = TOP[t.topico]; const pct = Math.round(100 * t.acertos / Math.max(t.tentativas, 1));
      return `<div class="linha"><span>${tp ? `${MAT[tp.materia].icone} ${esc(tp.titulo)}` : esc(t.topico)}<br><span class="muted">${t.tentativas} questões · última em ${dataBR(t.ultima)}</span></span><span class="selo ${pct >= 70 ? 'verde' : pct < 50 ? 'coral' : ''}">${pct}% de acerto</span></div>` }).join('')}
      <p class="muted peq" style="margin:8px 0 0">O que ela erra volta para revisão alguns dias depois. Use o acerto para conversar, não para cobrar.</p></section>`;
  }

  // ---------------------------------------------------------------- catálogo
  function catalogoHtml(sel, opts) {
    opts = opts || {}; const anos = opts.anos; const marcados = new Set(sel || []);
    return C.materias.map(m => { const ts = C.topicos.filter(t => t.materia === m.id && (!anos || t.anos.some(a => anos.includes(a))));
      if (!ts.length) return '';
      return `<section class="card" data-materia="${m.id}"><div class="lado" style="justify-content:space-between"><h3>${m.icone} ${esc(m.nome)}</h3>${opts.escolher ? `<button type="button" class="btn mini sec" data-acao="todos-materia" data-m="${m.id}">Marcar todos</button>` : ''}</div>
        ${ts.map(t => { const nq = t.gerador ? 'questões geradas, sem repetir' : `${(Q[t.id] || []).length} questões`;
          return `<details class="topico"><summary>${opts.escolher ? `<input type="checkbox" data-top="${t.id}" ${marcados.has(t.id) ? 'checked' : ''} aria-label="Incluir ${esc(t.titulo)}" style="width:22px;height:22px;accent-color:var(--azul);flex:none" onclick="event.stopPropagation()">` : ''}
            <span class="t">${esc(t.titulo)}<br><span class="muted" style="font-weight:600">${t.anos.map(a => a + 'º').join(' e ')} ano · ${esc(t.resumo)}</span></span></summary>
            <div style="padding-left:${opts.escolher ? 32 : 0}px">
              ${t.bncc.map(b => `<p class="hab"><b>${b}</b> ${esc(C.habilidades[b] || '')}</p>`).join('')}
              <p class="hab"><span class="selo">${nq}</span> ${exemplo(t)}</p>
            </div></details>` }).join('')}</section>` }).join('');
  }
  function exemplo(t) { const q = pegarQuestao(t.id, 1); return q ? `<br>Exemplo: <i>${esc(q.e)}</i>` : '' }
  rota('/catalogo', async () => `<section class="pilha"><h1>Catálogo de conteúdo</h1>
      <p class="muted" style="margin:0">Matérias e assuntos do 4º e do 5º ano, organizados pela BNCC (Base Nacional Comum Curricular, do MEC). Toque num assunto para ver as habilidades da BNCC e um exemplo de questão. As questões são próprias do Turma; a revisão por pedagogo está em andamento.</p></section>
    ${catalogoHtml()}
    <p class="rodape">Catálogo versão ${C.versao} · ${C.topicos.length} assuntos. Inglês entra na BNCC só a partir do 6º ano.</p>`);

  // ---------------------------------------------------------------- olimpíada: criar e editar
  rota('/olimpiada/nova', async () => formOlimpiada(null), { pai: true });
  rota('/olimpiada/:id/editar', async (id) => { const o = await rpc('painel_olimpiada', { p_id: id }); if (!o.dono) return erroCard('so_dono'); return formOlimpiada(o) }, { pai: true });
  function formOlimpiada(o) {
    const P = S.painel; const hoje = P.hoje || hojeISO(); const ed = !!o;
    const mesNome = MESES[new Date(somaDias(hoje, 14) + 'T12:00:00').getMonth()];
    const v = o || { titulo: `Olimpíada de ${mesNome[0].toUpperCase() + mesNome.slice(1)}`, nome_time: '', mascote: MASCOTES[0], inicio: hoje, fim: somaDias(hoje, 27), premio: '', topicos: [] };
    const anos = [...new Set(P.criancas.map(k => k.ano))];
    setTimeout(() => ligarOlimpiada(o), 0);
    return `<section class="pilha"><h1>${ed ? 'Editar Olimpíada' : 'Nova Olimpíada'}</h1><p class="muted" style="margin:0">O time inteiro contra o desafio do mês: cada criança tem a própria meta e todas somam pontos para o time.</p></section>
    <form id="f-olimp" class="pilha">
      <section class="card pilha">
        <div><label class="r" for="titulo">Nome da Olimpíada</label><input type="text" id="titulo" maxlength="60" required value="${esc(v.titulo)}"></div>
        <div><label class="r" for="time">Nome do time</label><input type="text" id="time" maxlength="30" required value="${esc(v.nome_time)}" placeholder="Ex.: As Estrelas"></div>
        <div><span class="r" style="display:block;font-weight:800;font-size:14px;margin:12px 0 6px">Mascote do time</span><div class="chips" id="mascotes">${MASCOTES.map(m => `<button type="button" class="chip emoji" data-masc="${m}" aria-pressed="${m === v.mascote}">${m}</button>`).join('')}</div></div>
        <div class="lado"><div style="flex:1"><label class="r" for="inicio">Começa</label><input type="date" id="inicio" value="${v.inicio}" ${ed ? 'disabled' : `min="${hoje}"`} required></div>
        <div style="flex:1"><label class="r" for="fim">Termina</label><input type="date" id="fim" value="${v.fim}" required></div></div>
        <p class="muted peq" style="margin:0">De 1 a 2 meses de duração. Recomendamos 4 semanas: ciclos curtos mantêm o time animado.</p>
      </section>
      ${ed ? '' : `<section class="card pilha"><h3>Quem do seu lado participa</h3>${P.criancas.length ? P.criancas.map(k => `<label class="check"><input type="checkbox" data-crianca="${k.id}" checked><span>${esc(k.avatar)} ${esc(k.apelido)} · ${k.ano}º ano</span></label>`).join('') : `<p class="aviso info" style="margin:0">Você ainda não cadastrou filhos. Pode criar a Olimpíada e colocar seus filhos depois, ou <a href="#/filho/novo?next=/olimpiada/nova">adicionar agora</a>.</p>`}</section>`}
      <section class="pilha"><h2>Matérias e assuntos</h2><p class="muted" style="margin:0">Escolha de 2 a 4 matérias e marque os assuntos. ${anos.length ? `Mostrando os assuntos do ${anos.sort().map(a => a + 'º').join(' e do ')} ano.` : ''} <a href="#" data-acao="todos-anos">Ver todos os anos</a>. Cada criança recebe as questões do próprio ano: se o time tiver crianças de anos diferentes, cada uma estuda o assunto equivalente do ano dela.</p>
      <p class="aviso info" id="resumo-sel" style="margin:0"></p></section>
      <div id="cat">${catalogoHtml(v.topicos, { escolher: true, anos: anos.length ? anos : null })}</div>
      <section class="card pilha"><h3>Prêmio do time (opcional)</h3>
        <input type="text" id="premio" maxlength="120" value="${esc(v.premio || '')}" placeholder="Ex.: Festa do pijama do time">
        <p class="muted peq" style="margin:0">Uma experiência para o time inteiro, combinada entre os pais. As crianças só descobrem no pódio: prêmio surpresa motiva mais que prêmio prometido, e o app nunca mostra prêmio material antes.</p></section>
      <button class="btn azul" type="submit">${ed ? 'Salvar alterações' : 'Criar Olimpíada'}</button>
    </form>`;
  }
  function ligarOlimpiada(o) {
    const f = document.getElementById('f-olimp'); if (!f) return; let masc = (o && o.mascote) || MASCOTES[0];
    const atualizar = () => { const sel = [...f.querySelectorAll('[data-top]:checked')].map(x => x.dataset.top); const ms = new Set(sel.map(s => s.split('-')[0]));
      const el = document.getElementById('resumo-sel'); el.textContent = sel.length ? `${sel.length} assunto(s) em ${ms.size} matéria(s): ${[...ms].map(m => MAT[m].nome).join(', ')}.` : 'Nenhum assunto marcado ainda.';
      el.className = 'aviso ' + (ms.size > 4 ? 'erro' : 'info'); if (ms.size > 4) el.textContent += ' O máximo é 4 matérias.' };
    f.addEventListener('change', e => { if (e.target.dataset.top) atualizar() }); atualizar();
    document.getElementById('mascotes').onclick = e => { const b = e.target.closest('[data-masc]'); if (!b) return; masc = b.dataset.masc; f.querySelectorAll('[data-masc]').forEach(x => x.setAttribute('aria-pressed', x === b)) };
    f.addEventListener('click', e => { const t = e.target.closest('[data-acao]'); if (!t) return;
      if (t.dataset.acao === 'todos-materia') { e.preventDefault(); const cs = f.querySelectorAll(`[data-materia=${t.dataset.m}] [data-top]`); const todos = [...cs].every(c => c.checked); cs.forEach(c => c.checked = !todos); atualizar() }
      if (t.dataset.acao === 'todos-anos') { e.preventDefault(); const sel = [...f.querySelectorAll('[data-top]:checked')].map(x => x.dataset.top); document.getElementById('cat').innerHTML = catalogoHtml(sel, { escolher: true }); t.remove(); atualizar() } });
    f.onsubmit = async ev => { ev.preventDefault(); const sel = [...f.querySelectorAll('[data-top]:checked')].map(x => x.dataset.top);
      const ms = new Set(sel.map(s => s.split('-')[0])); if (!sel.length) return toast('Marque pelo menos um assunto.'); if (ms.size > 4) return toast('Escolha no máximo 4 matérias.');
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try {
        if (o) { await rpc('editar_olimpiada', { p_id: o.id, p_titulo: f.titulo.value, p_nome_time: f.time.value, p_mascote: masc, p_fim: f.fim.value, p_premio: f.premio.value, p_topicos: sel }); S.painel = null; toast('Olimpíada atualizada.'); location.hash = '#/olimpiada/' + o.id }
        else { const ks = [...f.querySelectorAll('[data-crianca]:checked')].map(x => x.dataset.crianca);
          const id = await rpc('criar_olimpiada', { p_titulo: f.titulo.value, p_nome_time: f.time.value, p_mascote: masc, p_inicio: f.inicio.value, p_fim: f.fim.value, p_premio: f.premio.value, p_topicos: sel, p_criancas: ks });
          S.painel = null; toast('Olimpíada criada! Agora convide os outros pais.'); location.hash = '#/olimpiada/' + id }
      } catch (e) { b.disabled = false; toast(msgErro(e)) } };
  }

  // ---------------------------------------------------------------- olimpíada: painel
  function etapa(p, meta) { let n = -1; ETAPAS.forEach((e, i) => { if (p >= e[1] * meta) n = i }); return n }
  function trilha(placar, mascote) {
    const pct = Math.min(placar.pontos / placar.meta / .8, 1); const st = etapa(placar.pontos, placar.meta);
    return `<div class="trilha" role="img" aria-label="Time com ${placar.pontos} de ${Math.round(placar.meta * .8)} pontos para o pódio, etapa ${st >= 0 ? ETAPAS[st][0] : 'inicial'}">
      <div class="barra"></div><div class="enche" style="width:${pct * 100}%"></div><div class="masc" style="left:${Math.max(pct * 100, 4)}%">${esc(mascote)}</div>
      ${ETAPAS.map((e, i) => `<div class="marco ${st >= i ? 'on' : ''}" style="left:${(i + 1) * 25 - (i === 3 ? 4 : 0)}%"><i></i>${e[0]}</div>`).join('')}</div>`;
  }
  rota('/olimpiada/:id', async (id) => {
    const o = await rpc('painel_olimpiada', { p_id: id });
    if (o.status === 'pendente') return `<section class="card pilha"><h2>${esc(o.mascote)} ${esc(o.titulo)}</h2><p class="aviso info" style="margin:0">Seu pedido para entrar no time ${esc(o.nome_time)} está aguardando a aprovação de quem criou a Olimpíada.</p><button class="btn sec" data-acao="sair-olimp" data-id="${o.id}">Cancelar pedido</button></section>`;
    const pl = o.placar; const st = etapa(pl.pontos, pl.meta); const eu = o.familias.find(f => f.eu); const P = S.painel;
    const encerrada = o.fim < o.hoje; const meusIds = new Set(eu.criancas.map(k => k.id));
    const pend = o.familias.filter(f => f.status === 'pendente'); const kidsPend = o.dono ? o.familias.filter(f => f.status === 'aprovada' && !f.eu).flatMap(f => f.criancas.filter(k => k.status === 'pendente').map(k => ({ ...k, familia: f.nome }))) : [];
    let convite = ''; if (o.dono && !encerrada) { try { const c = await rpc('gerar_convite', { p_olimpiada: id }); convite = location.origin + location.pathname + '#/convite/' + c } catch (e) { } }
    const minhas = pl.criancas.filter(k => meusIds.has(k.id));
    return `<section class="card heroi pilha"><h2>${esc(o.mascote)} ${esc(o.titulo)}</h2><p class="muted" style="margin:0">Time ${esc(o.nome_time)} · ${dataBR(o.inicio)} a ${dataBR(o.fim)}${encerrada ? ' · encerrada' : ''}</p>
      ${trilha(pl, o.mascote)}
      <p style="margin:0"><b>${pl.pontos}</b> de <b>${pl.meta}</b> pontos da meta do time. ${st >= 0 ? `Etapa ${ETAPAS[st][0]} alcançada!` : 'Rumo ao Bronze.'}</p></section>
    ${pend.length || kidsPend.length ? `<section class="card pilha"><h3>Pedidos para entrar</h3><p class="muted" style="margin:0">Só aprove famílias que você conhece. Ao aprovar, as crianças que elas inscreveram entram no time.</p>
      ${pend.map(f => `<div class="linha"><span><b>${esc(f.nome)}</b><br><span class="muted">${f.criancas.map(k => esc(k.avatar + ' ' + k.apelido + ' (' + k.ano + 'º)')).join(', ') || 'sem crianças inscritas ainda'}</span></span>
        <span class="lado"><button class="btn mini azul" data-acao="familia" data-o="${id}" data-r="${f.id}" data-sim="1">Aprovar</button><button class="btn mini sec" data-acao="familia" data-o="${id}" data-r="${f.id}" data-sim="0">Recusar</button></span></div>`).join('')}
      ${kidsPend.map(k => `<div class="linha"><span>${esc(k.avatar)} <b>${esc(k.apelido)}</b> (${k.ano}º)<br><span class="muted">inscrita por ${esc(k.familia)}</span></span>
        <span class="lado"><button class="btn mini azul" data-acao="crianca-olimp" data-o="${id}" data-k="${k.id}" data-sim="1">Aprovar</button><button class="btn mini sec" data-acao="crianca-olimp" data-o="${id}" data-k="${k.id}" data-sim="0">Recusar</button></span></div>`).join('')}</section>` : ''}
    ${convite ? `<section class="card pilha"><h3>Convidar outros pais</h3><p class="muted" style="margin:0">Mande este link só para pais que você conhece. Vale por 14 dias; quem entrar precisa da sua aprovação.</p>
      <div class="convite" id="link-convite">${esc(convite)}</div>
      <div class="lado"><button class="btn mini azul" data-acao="copiar" data-txt="${esc(convite)}">Copiar link</button>
      <a class="btn mini sec" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Oi! Montei uma Olimpíada de estudo em time para as crianças no Turma: "${o.titulo}", time ${o.nome_time}. Cada uma estuda no próprio ritmo e todas somam pontos para o mesmo time. Para entrar, abra: ${convite}`)}">Enviar no WhatsApp</a>
      ${navigator.share ? `<button class="btn mini sec" data-acao="compartilhar" data-txt="${esc(convite)}" data-t="${esc(o.titulo)}">Compartilhar</button>` : ''}</div></section>` : ''}
    <section class="card pilha"><h3>Seus filhos nesta Olimpíada</h3>
      ${minhas.length ? minhas.map(k => `<div class="linha"><span class="lado"><span class="av">${esc(k.avatar)}</span><span><b>${esc(k.apelido)}</b><br><span class="muted">${k.dias_semana} de ${k.meta_semana} dias nesta semana</span></span></span><span style="text-align:right"><b>${k.pontos}</b> de ${k.meta} pts<br><span class="muted">meta pessoal</span></span></div>`).join('') : '<p class="muted" style="margin:0">Nenhum filho seu está no time ainda.</p>'}
      ${eu.criancas.filter(k => k.status === 'pendente').map(k => `<p class="muted" style="margin:0">${esc(k.avatar + ' ' + k.apelido)} aguarda aprovação.</p>`).join('')}
      ${P.criancas.length && !encerrada ? `<details><summary class="muted" style="cursor:pointer">Escolher quais filhos participam</summary><form id="f-meus" class="pilha" style="margin-top:8px">${P.criancas.map(k => `<label class="check"><input type="checkbox" name="k" value="${k.id}" ${meusIds.has(k.id) ? 'checked' : ''}><span>${esc(k.avatar)} ${esc(k.apelido)} · ${k.ano}º ano</span></label>`).join('')}<button class="btn mini azul" type="submit">Salvar</button></form></details>` : ''}
      ${!P.criancas.length ? `<a class="btn mini azul" href="#/filho/novo?next=/olimpiada/${id}">Adicionar filho</a>` : ''}
      <p class="muted peq" style="margin:0">Cada criança tem uma meta pessoal de 100 pontos por dia liberado, e cada dia conta até 150 pontos para o time: vale mais estudar um pouco em vários dias do que muito num dia só. O pódio do time é 80% da soma das metas.</p></section>
    <section class="card pilha"><h3>O time</h3><div class="time">${pl.criancas.map(k => `<div><div class="av">${esc(k.avatar)}</div><small>${esc(k.apelido)}</small><div class="bol" aria-label="${k.dias_semana} dias de estudo nesta semana">${Array.from({ length: k.meta_semana }, (_, i) => `<i class="${i < k.dias_semana ? 'on' : ''}"></i>`).join('')}</div></div>`).join('') || '<p class="muted">Ainda sem crianças.</p>'}</div>
      <p class="muted peq" style="margin:0">Bolinhas: dias de estudo nesta semana. Para preservar as crianças, os pontos individuais de cada uma só aparecem para os próprios pais.</p>
      ${o.familias.filter(f => f.status === 'aprovada').map(f => `<div class="linha"><span>${esc(f.nome)}${f.papel === 'dono' ? ' <span class="selo">criou</span>' : ''}</span><span class="muted">${f.criancas.filter(k => k.status === 'aprovada').map(k => esc(k.apelido)).join(', ')}</span></div>`).join('')}</section>
    <section class="card pilha"><h3>Assuntos (${o.topicos.length})</h3>${C.materias.map(m => { const ts = o.topicos.filter(t => t.startsWith(m.id + '-')); return ts.length ? `<p style="margin:0"><b>${m.icone} ${esc(m.nome)}:</b> ${ts.map(t => esc(TOP[t] ? TOP[t].titulo + ' (' + TOP[t].anos.join('º/') + 'º)' : t)).join(' · ')}</p>` : '' }).join('')}
      ${o.premio ? `<p class="muted" style="margin:0">Prêmio do time (as crianças só veem no pódio): <b>${esc(o.premio)}</b></p>` : ''}</section>
    <section class="pilha">${o.dono ? `<a class="btn sec" href="#/olimpiada/${id}/editar">Editar Olimpíada</a><button class="btn perigo" data-acao="excluir-olimp" data-id="${id}">Excluir Olimpíada</button>` : `<button class="btn perigo" data-acao="sair-olimp" data-id="${id}">Sair desta Olimpíada</button>`}</section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- convite
  rota('/convite/:codigo', async (codigo) => {
    const v = await rpc('ver_convite', { p_codigo: codigo });
    if (!v.valido) return `<section class="card pilha"><h2>Convite expirado</h2><p>Este link não vale mais. Peça um novo a quem te convidou.</p></section>`;
    const cab = `<section class="card heroi pilha"><h2>${esc(v.mascote)} ${esc(v.titulo)}</h2><p style="margin:0">${esc(v.dono)} convidou sua família para o time <b>${esc(v.nome_time)}</b>, de ${dataBR(v.inicio)} a ${dataBR(v.fim)}. ${v.familias} família(s) no time.</p></section>
      <section class="card"><h3>O que as crianças vão estudar</h3>${C.materias.map(m => { const ts = (v.topicos || []).filter(t => t.startsWith(m.id + '-')); return ts.length ? `<p style="margin:4px 0"><b>${m.icone} ${esc(m.nome)}:</b> ${ts.map(t => esc(TOP[t] ? TOP[t].titulo : t)).join(' · ')}</p>` : '' }).join('')}</section>`;
    if (!S.sessao) return cab + `<a class="btn azul" href="#/entrar?next=${encodeURIComponent('/convite/' + codigo)}">Entrar ou criar conta para participar</a>`;
    if (!S.painel) await carregarPainel();
    if (!S.painel.perfil || !S.painel.perfil.consentimento_em) { location.hash = '#/cadastro?next=' + encodeURIComponent('/convite/' + codigo); return }
    desenharNav();
    if (v.meu_status) return cab + `<p class="aviso ${v.meu_status === 'aprovada' ? 'ok' : 'info'}">${v.meu_status === 'aprovada' ? 'Sua família já está no time.' : 'Seu pedido já foi enviado e aguarda aprovação.'}</p><a class="btn" href="#/olimpiada/${v.olimpiada}">Ver a Olimpíada</a>`;
    const ks = S.painel.criancas;
    setTimeout(() => { const f = document.getElementById('f-aceitar'); if (!f) return; f.onsubmit = async ev => { ev.preventDefault(); const sel = [...f.querySelectorAll('input[name=k]:checked')].map(x => x.value);
      if (!sel.length) return toast('Marque pelo menos uma criança.'); const b = f.querySelector('button'); b.disabled = true;
      try { const oid = await rpc('aceitar_convite', { p_codigo: codigo, p_criancas: sel }); S.painel = null; toast('Pedido enviado!'); location.hash = '#/olimpiada/' + oid } catch (e) { b.disabled = false; toast(msgErro(e)) } } }, 0);
    return cab + `<section class="card pilha"><h3>Quem vai participar</h3>
      ${ks.length ? `<form id="f-aceitar" class="pilha">${ks.map(k => `<label class="check"><input type="checkbox" name="k" value="${k.id}" checked><span>${esc(k.avatar)} ${esc(k.apelido)} · ${k.ano}º ano</span></label>`).join('')}
        <p class="muted peq" style="margin:0">Os outros pais e crianças do time verão só o apelido, o avatar e os dias de estudo na semana.</p>
        <button class="btn azul" type="submit">Pedir para entrar no time</button></form>` : `<p class="muted" style="margin:0">Primeiro cadastre seu filho ou filha.</p>`}
      <a class="btn ${ks.length ? 'sec' : 'azul'}" href="#/filho/novo?next=${encodeURIComponent('/convite/' + codigo)}">Adicionar filho ou filha</a></section>`;
  });

  // ---------------------------------------------------------------- conta
  rota('/conta', async () => {
    const P = S.painel;
    return `<section class="card pilha"><h2>Conta</h2><p style="margin:0"><b>${esc(P.perfil.nome)}</b><br><span class="muted">${esc(S.sessao.user.email)}</span></p>
      <p class="muted peq" style="margin:0">Consentimento registrado em ${new Date(P.perfil.consentimento_em).toLocaleString('pt-BR')}.</p>
      <a class="btn sec" href="#/cadastro?next=/conta">Alterar nome</a></section>
    <section class="card pilha"><h3>PIN do responsável</h3><p class="muted" style="margin:0">4 números para sair do modo criança. ${P.perfil.pin ? 'Já definido.' : 'Ainda não definido.'}</p><a class="btn sec" href="#/pin?next=/conta">${P.perfil.pin ? 'Trocar PIN' : 'Criar PIN'}</a></section>
    <section class="card pilha"><h3>Seus dados</h3><p class="muted" style="margin:0">Você pode baixar tudo o que o Turma guarda sobre você e seus filhos, ou apagar a conta. Apagar remove também as Olimpíadas que você criou.</p>
      <button class="btn sec" data-acao="exportar">Baixar meus dados</button><button class="btn perigo" data-acao="excluir-conta">Apagar minha conta e todos os dados</button>
      <a href="#/privacidade">Política de privacidade</a></section>
    <button class="btn sec" data-acao="sair">Sair</button>`;
  }, { pai: true });

  rota('/pin', async (p) => {
    const next = p.get('next') || '/painel';
    setTimeout(() => { const f = document.getElementById('f-pin'); if (!f) return; f.pin.focus(); f.onsubmit = async ev => { ev.preventDefault(); if (f.pin.value !== f.pin2.value) return toast('Os PINs não são iguais.');
      try { await rpc('definir_pin', { p_pin: f.pin.value }); S.painel = null; toast('PIN salvo.'); location.hash = '#' + next } catch (e) { toast(msgErro(e)) } } }, 0);
    return `<section class="card pilha"><h2>PIN do responsável</h2><p class="muted" style="margin:0">Escolha 4 números que a criança não saiba. Ele é pedido para sair do modo criança.</p>
      <form id="f-pin" class="pilha"><div><label class="r" for="pin">PIN</label><input class="codigo" type="password" id="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="new-password"></div>
      <div><label class="r" for="pin2">Repita o PIN</label><input class="codigo" type="password" id="pin2" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="new-password"></div>
      <button class="btn azul" type="submit">Salvar PIN</button></form></section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- escolher a criança neste aparelho
  rota('/escolher-crianca', async () => {
    const P = S.painel;
    if (!P.perfil.pin) { location.hash = '#/pin?next=/escolher-crianca'; return }
    if (!P.criancas.length) return `<section class="card pilha"><h2>Nenhuma criança cadastrada</h2><a class="btn azul" href="#/filho/novo?next=/escolher-crianca">Adicionar filho ou filha</a></section>`;
    return `<section class="card pilha"><h2>Quem vai estudar neste aparelho?</h2>
      ${P.criancas.map(k => `<button class="btn sec" style="text-align:left" data-acao="virar-crianca" data-id="${k.id}"><span class="lado"><span class="av">${esc(k.avatar)}</span>${esc(k.apelido)}</span></button>`).join('')}
      <p class="muted peq" style="margin:0">O aparelho fica no modo criança até alguém digitar o PIN do responsável.</p></section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- modo criança: casa do time
  const BLOQ = {
    dia: k => `Hoje não é dia de estudo. Seus dias combinados: ${diasTexto(k.dias)}.`,
    horario: k => `Agora está fora do horário combinado. Você pode estudar das ${k.hora_inicio} às ${k.hora_fim}.`,
    tempo: k => `Você já usou os ${k.minutos_dia} minutos de hoje. Muito bem! Amanhã tem mais.`,
    sem_olimpiada: () => 'Você ainda não está numa Olimpíada. Peça ao seu responsável para entrar num time.',
    encerrada: () => 'Esta Olimpíada terminou! Veja como o time foi.'
  };
  rota('/crianca', async () => {
    const id = modoCrianca(); if (!S.sessao || !id) { location.hash = '#/'; return }
    let e; try { e = await rpc('estado_crianca', { p_id: id }) } catch (err) { store.set('turma-crianca', null); throw err }
    const k = e.crianca, o = e.olimpiada; S.estado = e;
    const sup = `<p class="aviso info peq" style="margin:0">👀 Supervisão ativa: seu responsável combinou ${k.minutos_dia} min por dia, ${diasTexto(k.dias)}, das ${k.hora_inicio} às ${k.hora_fim}. Hoje você já usou ${minutos(e.segundos_hoje)} min.</p>`;
    const rod = `<section class="lado" style="justify-content:space-between"><button class="btn mini sec" data-acao="avisar-adulto">🙋 Avisar um adulto</button><button class="btn mini sec" data-acao="sair-crianca">Sair (responsável)</button></section>`;
    if (o && o.encerrada) return podio(e) + sup + rod;
    const st = o ? etapa(o.placar.pontos, o.placar.meta) : -1;
    return `<section class="lado"><span class="av g">${esc(k.avatar)}</span><div><h1>Oi, ${esc(k.apelido)}!</h1>${o ? `<span class="muted">Time ${esc(o.nome_time)}</span>` : ''}</div></section>
    ${o ? `<section class="card heroi pilha"><h2>${esc(o.mascote)} ${st >= 0 ? `Etapa ${ETAPAS[st][0]}!` : 'Rumo ao Bronze'}</h2>
      ${trilha(o.placar, o.mascote)}
      <p style="margin:0">O time tem <b>${o.placar.pontos}</b> pontos. Você já ajudou com <b>${o.meus_pontos}</b>${o.meus_pontos_hoje ? ` (${o.meus_pontos_hoje} hoje)` : ''}.</p></section>
    <section class="card pilha"><h3>Cada um na sua meta</h3><div class="time">${o.placar.criancas.map(c => `<div class="${c.eu ? 'eu' : ''}"><div class="av">${esc(c.avatar)}</div><small>${esc(c.apelido)}</small><div class="bol">${Array.from({ length: c.meta_semana }, (_, i) => `<i class="${i < c.dias_semana ? 'on' : ''}"></i>`).join('')}</div></div>`).join('')}</div>
      <p class="muted peq" style="margin:0">Bolinhas verdes: dias de estudo nesta semana. Toda segunda recomeça, sem perder nada.</p></section>` : ''}
    ${e.bloqueio ? `<p class="aviso info">${esc(BLOQ[e.bloqueio](k))}</p>` : `<a class="btn" href="#/crianca/estudar">Estudar agora</a>`}
    ${sup}${rod}`;
  });

  function podio(e) {
    const o = e.olimpiada, pl = o.placar, st = etapa(pl.pontos, pl.meta); const ds = (o.destaques || []).slice();
    const cats = [['Mais constância', d => d.dias, d => `estudou em ${d.dias} dias`], ['Mais questões encaradas', d => d.questoes, d => `${d.questoes} questões`], ['Revisão campeã', d => d.revisoes, d => `${d.revisoes} revisões acertadas`], ['Mais matérias exploradas', d => d.materias, d => `${d.materias} matérias`]];
    const dado = {}; for (const [nome, f, txt] of cats) { const livres = ds.filter(d => !dado[d.id] && f(d) > 0).sort((a, b) => f(b) - f(a)); if (livres[0]) dado[livres[0].id] = [nome, txt(livres[0])] }
    return `<section class="card heroi pilha" style="text-align:center"><h1>${esc(o.mascote)} ${st >= 3 ? 'O time chegou ao Pódio!' : st >= 0 ? `O time conquistou o ${ETAPAS[st][0]}!` : 'O time completou a Olimpíada!'}</h1>
      <p style="margin:0;font:800 30px 'Baloo 2'">${pl.pontos} pontos</p>${o.premio ? `<p style="margin:0">Prêmio do time: <b>${esc(o.premio)}</b> 🎉</p>` : ''}</section>
    <section class="card"><h3>Destaques do time</h3>${ds.map(d => `<div class="linha"><span class="lado"><span class="av">${esc(d.avatar)}</span><b>${esc(d.apelido)}</b></span><span style="text-align:right">${dado[d.id] ? `<b>${dado[d.id][0]}</b><br><span class="muted">${dado[d.id][1]}</span>` : '<b>Parte do time</b>'}</span></div>`).join('')}
      <p class="muted peq" style="margin:8px 0 0">Todo mundo ganha um destaque. Não existe último lugar.</p></section>`;
  }

  // ---------------------------------------------------------------- modo criança: sessão de estudo
  function pegarQuestao(topico, seed) {
    if (GM.tem(topico)) return GM.gerar(topico, seed);
    const lista = Q[topico]; if (!lista || !lista.length) return null; const i = (seed - 1) % lista.length; const [e, ops, x] = lista[i];
    const ordem = ops.map((_, j) => j); let a = seed * 9301 + 49297; for (let j = ordem.length - 1; j > 0; j--) { a = (a * 9301 + 49297) % 233280; const r = Math.floor(a / 233280 * (j + 1)); [ordem[j], ordem[r]] = [ordem[r], ordem[j]] }
    return { id: `${topico}:${i + 1}`, topico, e, o: ordem.map(j => ops[j]), c: ordem.indexOf(0), x };
  }
  function questaoPorId(qid) { if (qid.startsWith('g:')) { const [, t, s] = qid.split(':'); return TOP[t] && GM.tem(t) ? GM.gerar(t, +s) : null } const [t, n] = qid.split(':'); return TOP[t] ? pegarQuestao(t, +n) : null }
  // Time com anos misturados: a criança recebe os assuntos escolhidos do ano dela; se o assunto foi escolhido para outro ano,
  // usa o equivalente do ano dela (mesmo nome); se uma matéria escolhida não tem nada do ano dela, usa todos os assuntos daquela matéria no ano dela.
  function topicosDaCrianca(sel, ano) {
    const r = new Set(); const slug = t => t.split('-').slice(2).join('-');
    for (const t of sel) { const tp = TOP[t]; if (!tp) continue; if (tp.anos.includes(ano)) { r.add(t); continue }
      const eq = C.topicos.find(x => x.materia === tp.materia && x.anos.includes(ano) && slug(x.id) === slug(t)); if (eq) r.add(eq.id) }
    for (const m of new Set(sel.filter(t => TOP[t]).map(t => TOP[t].materia)))
      if (![...r].some(t => TOP[t].materia === m)) C.topicos.filter(x => x.materia === m && x.anos.includes(ano)).forEach(x => r.add(x.id));
    return [...r];
  }
  function montarRodada(st, ano, n) {
    let tops = topicosDaCrianca(st.topicos || [], ano); if (!tops.length) tops = (st.topicos || []).filter(t => TOP[t]);
    const recentes = new Set(st.recentes || []); const fila = [];
    for (const qid of st.revisoes || []) { const q = questaoPorId(qid); if (q) fila.push({ ...q, revisao: true }) }
    // alterna entre matérias para a rodada ficar variada
    const porMat = {}; tops.forEach(t => (porMat[t.split('-')[0]] = porMat[t.split('-')[0]] || []).push(t)); const mats = Object.keys(porMat).sort(() => Math.random() - .5);
    let tent = 0; while (fila.length < n && tent++ < 400) { const m = mats[fila.length % mats.length]; const t = porMat[m][Math.floor(Math.random() * porMat[m].length)];
      const seed = GM.tem(t) ? 1 + Math.floor(Math.random() * 1e9) : 1 + Math.floor(Math.random() * Q[t].length); const q = pegarQuestao(t, seed);
      if (!q || (recentes.has(q.id) && tent < 300) || fila.some(f => f.id === q.id)) continue; fila.push(q) }
    return fila;
  }
  let R = null; // rodada em andamento
  rota('/crianca/estudar', async () => {
    const id = modoCrianca(); if (!S.sessao || !id) { location.hash = '#/'; return }
    const e = S.estado || await rpc('estado_crianca', { p_id: id }); const st = await rpc('iniciar_sessao', { p_crianca: id });
    if (!st.ok) return `<p class="aviso info">${esc(BLOQ[st.bloqueio](e.crianca))}</p><a class="btn" href="#/crianca">Voltar para o time</a>`;
    const fila = montarRodada(st, e.crianca.ano, 8);
    R = { sessao: st.sessao, fila, i: 0, pontos: 0, tentou: false, erros: 0, fim: Date.now() + st.segundos_restantes * 1000, crianca: e.crianca };
    return questaoHtml();
  });
  function restanteMin() { return Math.max(0, Math.ceil((R.fim - Date.now()) / 60000)) }
  function questaoHtml() {
    if (R.i >= R.fila.length || Date.now() >= R.fim) return fimRodada();
    const q = R.fila[R.i]; const tp = TOP[q.topico]; const m = tp ? MAT[tp.materia] : null;
    return `<section class="lado" style="justify-content:space-between"><span class="selo">${R.i + 1} de ${R.fila.length}</span><span class="selo">⏱ ${restanteMin()} min restantes hoje</span></section>
    <div class="prog" aria-hidden="true"><span style="width:${R.i / R.fila.length * 100}%"></span></div>
    <section class="card"><div class="muted">${m ? m.icone + ' ' + esc(m.nome) : ''}${tp ? ' · ' + esc(tp.titulo) : ''}${q.revisao ? ' · <b>revisão</b>' : ''}</div>
      <p class="q">${esc(q.e)}</p><div class="opcs">${q.o.map((o, i) => `<button class="opc" data-acao="resp" data-i="${i}">${esc(o)}</button>`).join('')}</div>
      <p id="fb" aria-live="polite" style="font-weight:800;min-height:24px;margin:12px 0 0"></p><div id="seguir"></div></section>
    <p class="muted peq" style="margin:0">Cada questão tentada vale 10 pontos para o time; acertar de primeira vale mais 5.${q.revisao ? ' Acertar a revisão vale 5.' : ''}</p>
    <button class="btn mini sec" data-acao="parar">Parar por hoje</button>`;
  }
  async function responder(i, btn) {
    const q = R.fila[R.i]; const certo = i === q.c; const fb = document.getElementById('fb');
    btn.classList.add(certo ? 'certa' : 'errada'); btn.disabled = true;
    if (!R.tentou) { R.tentou = true;
      rpc('registrar_resposta', { p_sessao: R.sessao, p_questao: q.id, p_topico: q.topico, p_acertou: certo, p_revisao: !!q.revisao })
        .then(r => { R.pontos += r.pontos || 0; if (r.segundos_restantes != null) R.fim = Date.now() + r.segundos_restantes * 1000; if (!r.ok) { R.fim = Date.now() } }).catch(e => toast(msgErro(e))) }
    if (certo) { fb.textContent = ['Isso! Mais pontos para o time.', 'Mandou bem!', 'Acertou!', 'Boa! O time agradece.'][Math.floor(Math.random() * 4)]; fb.style.color = 'var(--verde)'; mostrarSeguir(q) }
    else { R.erros++; if (R.erros >= 2) { document.querySelectorAll('.opc')[q.c].classList.add('certa'); fb.textContent = 'Essa era difícil. A certa está em verde, e ela volta para você revisar daqui a alguns dias.'; fb.style.color = 'var(--tinta)'; mostrarSeguir(q) }
      else { fb.textContent = 'Quase! Tente de novo.'; fb.style.color = 'var(--coral)' } }
  }
  function mostrarSeguir(q) { document.querySelectorAll('.opc').forEach(b => b.disabled = true); document.getElementById('seguir').innerHTML = `${q.x ? `<p class="muted" style="margin:8px 0">${esc(q.x)}</p>` : ''}<button class="btn azul" data-acao="proxima">Continuar</button>`; document.querySelector('[data-acao=proxima]').focus() }
  function fimRodada() {
    const acabou = Date.now() >= R.fim - 30000; rpc('encerrar_sessao', { p_sessao: R.sessao }).catch(() => { }); S.estado = null;
    return `<section class="card heroi pilha" style="text-align:center"><h1>${acabou ? 'Tempo de hoje completo!' : 'Rodada completa!'}</h1><p style="margin:0;font:800 40px 'Baloo 2'">+${R.pontos}</p><p style="margin:0">pontos para o time. ${acabou ? 'Até a próxima!' : 'Pode parar aqui ou fazer mais uma rodada.'}</p></section>
      <a class="btn" href="#/crianca">Ver o time</a>${acabou ? '' : `<a class="btn sec" href="#/crianca/estudar">Mais uma rodada (${restanteMin()} min restantes)</a>`}`;
  }

  // ---------------------------------------------------------------- modais
  function modal(html, ligar) { const d = document.createElement('div'); d.className = 'fundo-modal'; d.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(d); const fechar = () => d.remove(); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fechar]')) fechar() }); ligar(d, fechar); const i = d.querySelector('input,button'); if (i) i.focus() }
  function confirmar(msg, ok) { modal(`<h3>Tem certeza?</h3><p style="margin:0">${esc(msg)}</p><div class="lado"><button class="btn mini perigo" data-sim>Sim</button><button class="btn mini sec" data-fechar>Cancelar</button></div>`, (d, fechar) => d.querySelector('[data-sim]').onclick = async () => { fechar(); await ok() }) }

  // ---------------------------------------------------------------- ações (cliques)
  document.addEventListener('submit', async ev => { if (ev.target.id !== 'f-meus') return; ev.preventDefault(); const id = location.hash.split('/')[2];
    try { await rpc('definir_criancas_na_olimpiada', { p_olimpiada: id, p_criancas: [...ev.target.querySelectorAll('input[name=k]:checked')].map(x => x.value) }); S.painel = null; toast('Salvo.'); navegar() } catch (e) { toast(msgErro(e)) } });
  document.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-acao]'); if (!t) return; const a = t.dataset.acao;
    try {
      if (a === 'resp') return responder(+t.dataset.i, t);
      if (a === 'proxima') { R.i++; R.tentou = false; R.erros = 0; return tela(questaoHtml()) }
      if (a === 'parar') { R.i = R.fila.length; return tela(fimRodada()) }
      if (a === 'sair') return sair();
      if (a === 'alerta-lido') { await rpc('marcar_alerta_lido', { p_id: +t.dataset.id }); return navegar() }
      if (a === 'copiar') { try { await navigator.clipboard.writeText(t.dataset.txt); toast('Link copiado.') } catch { toast('Selecione o link e copie.') } return }
      if (a === 'compartilhar') { navigator.share({ title: t.dataset.t, text: 'Entre no nosso time de estudo no Turma:', url: t.dataset.txt }).catch(() => { }); return }
      if (a === 'familia') { await rpc('decidir_familia', { p_olimpiada: t.dataset.o, p_responsavel: t.dataset.r, p_aprovar: t.dataset.sim === '1' }); S.painel = null; toast(t.dataset.sim === '1' ? 'Família aprovada!' : 'Pedido recusado.'); return navegar() }
      if (a === 'crianca-olimp') { await rpc('decidir_crianca', { p_olimpiada: t.dataset.o, p_crianca: t.dataset.k, p_aprovar: t.dataset.sim === '1' }); return navegar() }
      if (a === 'remover-filho') return confirmar(`Remover ${t.dataset.nome} apaga o perfil e todo o histórico de estudo. Não dá para desfazer.`, async () => { await rpc('remover_crianca', { p_id: t.dataset.id }); S.painel = null; toast('Removido.'); location.hash = '#/painel' });
      if (a === 'excluir-olimp') return confirmar('Excluir a Olimpíada apaga o placar de todo o time. Não dá para desfazer.', async () => { await rpc('excluir_olimpiada', { p_id: t.dataset.id }); S.painel = null; location.hash = '#/painel' });
      if (a === 'sair-olimp') return confirmar('Seus filhos saem do time e os pontos deles deixam de contar.', async () => { await rpc('sair_da_olimpiada', { p_olimpiada: t.dataset.id }); S.painel = null; location.hash = '#/painel' });
      if (a === 'exportar') { const d = await rpc('exportar_meus_dados'); const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); const l = document.createElement('a'); l.href = url; l.download = 'turma-meus-dados.json'; l.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); return }
      if (a === 'excluir-conta') return confirmar('Isso apaga sua conta, seus filhos, o histórico e as Olimpíadas que você criou. Não dá para desfazer.', async () => { await rpc('excluir_minha_conta'); await sair(true); toast('Conta apagada.') });
      if (a === 'virar-crianca') { store.set('turma-crianca', t.dataset.id); S.estado = null; location.hash = '#/crianca'; return }
      if (a === 'sair-crianca') return modal(`<h3>Sair do modo criança</h3><p class="muted" style="margin:0">Digite o PIN do responsável.</p><input class="codigo" type="password" inputmode="numeric" maxlength="4" id="pin-sair" autocomplete="off"><p class="aviso erro" id="pin-err" hidden></p><div class="lado"><button class="btn mini azul" data-ok>Sair</button><button class="btn mini sec" data-fechar>Cancelar</button></div>`,
        (d, fechar) => { const ir = async () => { const r = await rpc('verificar_pin', { p_pin: d.querySelector('#pin-sair').value }); if (r.ok) { fechar(); store.set('turma-crianca', null); S.painel = null; location.hash = '#/painel' } else { const e = d.querySelector('#pin-err'); e.hidden = false; e.textContent = r.motivo === 'bloqueado' ? 'Muitas tentativas. Espere 5 minutos.' : 'PIN errado.' } };
          d.querySelector('[data-ok]').onclick = ir; d.querySelector('#pin-sair').onkeydown = e => { if (e.key === 'Enter') ir() } });
      if (a === 'avisar-adulto') return modal(`<h3>Avisar um adulto</h3><p style="margin:0">Algo te deixou chateado ou com medo? Escolha uma opção. Seu responsável vai ver o aviso.</p>
        ${['Alguém me tratou mal', 'Vi algo que me deixou com medo', 'Estou cansado ou chateado', 'Preciso de ajuda com o app'].map(m => `<button class="btn sec" data-motivo="${m}">${m}</button>`).join('')}
        <p class="muted peq" style="margin:0">Se for urgente, chame agora um adulto perto de você.</p><button class="btn mini sec" data-fechar>Fechar</button>`,
        (d, fechar) => d.querySelectorAll('[data-motivo]').forEach(b => b.onclick = async () => { await rpc('criar_alerta', { p_crianca: modoCrianca(), p_motivo: b.dataset.motivo }); fechar(); toast('Pronto! Seu responsável vai ver o aviso.') }));
    } catch (e) { toast(msgErro(e)) }
  });

  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { S.painel = null } });
  if (!CFG.url || !CFG.anonKey) { $app.innerHTML = '<div class="card"><h2>Configuração pendente</h2><p>Falta preencher config.js com o endereço e a chave pública do Supabase.</p></div>' } else navegar();
})();
