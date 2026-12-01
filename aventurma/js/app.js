// Aventurma · app dos pais e das crianças. Sem build: abre direto no navegador.
(function () {
  'use strict';
  const CFG = window.TURMA_CONFIG || {};
  const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'turma-auth' } });
  const GM = window.GERADOR_MAT;
  const $app = document.getElementById('app'), $nav = document.getElementById('nav');
  // v3: o conteúdo vem do banco, só o que o administrador aprovou e ligou (catalogo_publico)
  const C = { versao: '', materias: [], topicos: [], habilidades: {}, fontes: {} };
  const TOP = {}, MAT = {};
  async function carregarCatalogo() {
    const { data, error } = await sb.rpc('catalogo_publico'); if (error) throw error;
    Object.assign(C, data); for (const k in TOP) delete TOP[k]; for (const k in MAT) delete MAT[k];
    C.topicos.forEach(t => TOP[t.id] = t); C.materias.forEach(m => MAT[m.id] = m);
  }
  const DIAS = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const AVATARES = ['🦊', '🐼', '🐯', '🐸', '🦄', '🐙', '🐧', '🦁', '🐨', '🐰', '🐶', '🐱'];
  const MASCOTES = ['☀️', '🦉', '🐢', '🚀', '🌈', '🐝', '🐬', '⭐'];
  const ETAPAS = [['Bronze', .2, '🥉'], ['Prata', .4, '🥈'], ['Ouro', .6, '🥇'], ['Pódio', .8, '🏆']];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const META_DIA = 100; // meta pessoal por dia liberado (igual ao banco: _meta_dia)

  // ---------------------------------------------------------------- utilidades
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { } } };
  const dataBR = d => { if (!d) return ''; const [a, m, dd] = String(d).slice(0, 10).split('-'); return `${dd}/${m}/${a}` };
  const dataCurta = d => { if (!d) return ''; const [, m, dd] = String(d).slice(0, 10).split('-'); return `${+dd} de ${MESES[+m - 1].slice(0, 3)}` };
  const minutos = s => Math.round((s || 0) / 60);
  const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) };
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) };
  const difDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const diasTexto = ds => { const s = [...ds].sort().join(','); if (s === '1,2,3,4,5') return 'de segunda a sexta'; if (s === '1,2,3,4,5,6,7') return 'todos os dias'; return ds.map(d => DIAS[d]).join(', ') };
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const sorteia = l => l[Math.floor(Math.random() * l.length)];
  let toastT; function toast(msg) { document.querySelectorAll('.toast').forEach(e => e.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3500) }
  const ERROS = {
    nao_autenticado: 'Sua sessão expirou. Entre de novo.', perfil_incompleto: 'Complete seu cadastro primeiro.', crianca_nao_encontrada: 'Criança não encontrada nesta conta.',
    so_dono: 'Só quem criou a Temporada pode fazer isso.', convite_invalido: 'Este convite não vale mais. Peça um novo link.', limite_criancas: 'O limite é de 6 crianças por conta.',
    periodo_invalido: 'A Temporada precisa durar de 7 a 62 dias e começar a partir de hoje.', materias_demais: 'Escolha no máximo 4 matérias.', sem_topicos: 'Escolha pelo menos um assunto.',
    horario_invalido: 'O horário de fim precisa ser depois do início.', pin_invalido: 'O PIN tem 4 números.', nao_participa: 'Você não participa desta Temporada.', dono_nao_sai: 'Quem criou a Temporada não pode sair dela; pode excluí-la.',
    consentimento_obrigatorio: 'Para continuar, é preciso aceitar o termo.', limite_pedidos: 'Você já fez 20 pedidos hoje. Amanhã dá para fazer mais.', topico_desligado: 'Algum assunto escolhido não está mais disponível. Escolha de novo.', limite_mensagens: 'Já foram 10 mensagens hoje. Amanhã tem mais!', codigo_invalido: 'Mensagem inválida.'
  };
  function msgErro(e) { const m = (e && (e.message || e.error_description || e.msg)) || String(e); for (const k in ERROS) if (m.includes(k)) return ERROS[k];
    if (/rate limit|security purposes|only request this/i.test(m)) return 'Muitos pedidos de código seguidos. Espere um minuto e tente de novo.';
    if (/expired|invalid/i.test(m) && /otp|token/i.test(m)) return 'Código errado ou vencido. Confira o e-mail ou peça um novo.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão. Confira a internet e tente de novo.';
    return 'Algo deu errado: ' + m }
  async function rpc(fn, args) { let { data, error } = await sb.rpc(fn, args || {});
    // banco ainda sem a v2 (mapa por tema): tenta de novo sem o parâmetro novo
    // banco sem a v2.4 (temporizador): tenta sem os parâmetros novos, um de cada vez
    for (const novo of ['p_temporizador', 'p_no_tempo', 'p_tema', 'p_tempo_ms', 'p_escolha', 'p_versao']) {
      if (!(error && error.code === 'PGRST202' && args && novo in args)) continue;
      const { [novo]: _, ...resto } = args; args = resto; ({ data, error } = await sb.rpc(fn, args)) }
    if (error) { if (/nao_autenticado|JWT/.test(error.message)) { await sair(true) } throw error } return data }

  // ---------------------------------------------------------------- estado
  const S = { sessao: null, painel: null };
  const modoCrianca = () => store.get('turma-crianca');
  async function carregarPainel() { S.painel = await rpc('meu_painel'); return S.painel }
  async function sair(silencioso) { store.set('turma-crianca', null); await sb.auth.signOut().catch(() => { }); S.sessao = null; S.painel = null; if (!silencioso) toast('Você saiu.'); location.hash = '#/' }

  // ---------------------------------------------------------------- tema do mapa nas telas da criança (cenário, cores, festa e sons)
  let TEMA = null;
  function aplicarTema(k) {
    const el = document.getElementById('cenario');
    if (!k) { TEMA = null; delete document.body.dataset.tema; if (el) el.remove(); return }
    k = window.MAPA.tema(k); TEMA = k; document.body.dataset.tema = k;
    if (el && el.dataset.k === k) return;
    const d = el || document.createElement('div'); d.id = 'cenario'; d.dataset.k = k; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = window.MAPA.cenario(k) + '<div class="veu"></div>'; if (!el) document.body.prepend(d); window.MAPA.ligarCamera();
  }
  const festaTema = () => TEMA ? window.MAPA.TEMAS[TEMA].festa : ['🎉', '⭐', '✨', '🎊', '💛', '💙'];
  // estouro de figurinhas do tema num ponto da tela
  function estouro(x, y, n) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const f = festaTema(); for (let i = 0; i < (n || 7); i++) { const s = document.createElement('span'); s.className = 'estouro'; s.textContent = f[i % f.length];
      const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 60; s.style.left = x + 'px'; s.style.top = y + 'px';
      s.style.setProperty('--dx', Math.cos(a) * r + 'px'); s.style.setProperty('--dy', Math.sin(a) * r - 30 + 'px'); document.body.appendChild(s); setTimeout(() => s.remove(), 900) } }
  // tocar no cenário (fora dos cartões e botões) solta figurinhas do tema
  let ultToque = 0;
  document.addEventListener('pointerdown', ev => { if (!TEMA || !document.body.classList.contains('kid')) return;
    if (ev.target.closest('.card,button,a,input,label,.balao,.folha,.modal,.fundo-modal,.mapa,.kid-topo,.q-topo,.mini-trilha,details')) return;
    if (Date.now() - ultToque < 180) return; ultToque = Date.now(); estouro(ev.clientX, ev.clientY, 5); som('toque') }, { passive: true });

  // ---------------------------------------------------------------- roteador
  const rotas = [];
  const rota = (padrao, fn, opts) => rotas.push({ re: new RegExp('^' + padrao.replace(/:(\w+)/g, '([^/]+)') + '$'), fn, opts: opts || {} });
  let renderId = 0;
  async function navegar() {
    const id = ++renderId; const [caminho, qs] = (location.hash.slice(1) || '/').split('?'); const params = new URLSearchParams(qs || '');
    document.querySelectorAll('.folha,.fundo-modal,.confete,.ganho,.contagem,.estouro').forEach(e => e.remove());
    const { data } = await sb.auth.getSession(); S.sessao = data.session;
    // modo criança trava o aparelho nas telas da criança
    if (modoCrianca() && S.sessao && !caminho.startsWith('/crianca')) { location.hash = '#/crianca'; return }
    if (modoCrianca() && !S.sessao) store.set('turma-crianca', null);
    document.body.classList.toggle('kid', !!(modoCrianca() && caminho.startsWith('/crianca')));
    if (!document.body.classList.contains('kid')) aplicarTema(null);
    for (const r of rotas) { const m = caminho.match(r.re); if (!m) continue;
      if (r.opts.pai && !S.sessao) { location.hash = '#/entrar?next=' + encodeURIComponent(caminho); return }
      if (r.opts.pai) { try { if (!S.painel) await carregarPainel() } catch (e) { return tela(erroCard(e)) } if (!S.painel.perfil || !S.painel.perfil.consentimento_em) { location.hash = '#/cadastro?next=' + encodeURIComponent(caminho); return } }
      desenharNav(caminho);
      try { const html = await r.fn(...m.slice(1).map(decodeURIComponent), params); if (id === renderId && html !== undefined) tela(html) } catch (e) { console.error(e); if (id === renderId) tela(erroCard(e)) }
      window.scrollTo(0, 0); return }
    tela(`<div class="card pilha"><h2>Página não encontrada</h2><a href="#/">Voltar ao início</a></div>`);
  }
  function tela(html) { $app.innerHTML = html; window.MAPA.posicionar($app); const h = $app.querySelector('h1,h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }) } }
  function desenharNav(caminho) {
    if (modoCrianca()) { $nav.innerHTML = ''; return }
    const it = (href, txt) => `<a href="#${href}" ${caminho && caminho.startsWith(href) ? 'aria-current="page"' : ''}>${txt}</a>`;
    $nav.innerHTML = S.sessao ? it('/painel', 'Início') + it('/catalogo', 'Conteúdo') + it('/conta', 'Conta') : it('/catalogo', 'Conteúdo') + it('/entrar', 'Entrar');
  }
  const erroCard = e => `<div class="card pilha"><h2>Ops</h2><p class="aviso erro">${esc(msgErro(e))}</p><a href="#/">Voltar ao início</a></div>`;
  window.addEventListener('hashchange', navegar);

  // ---------------------------------------------------------------- início
  rota('/', async () => {
    if (S.sessao) { location.hash = modoCrianca() ? '#/crianca' : '#/painel'; return }
    return `<section class="card heroi pilha">
      <div class="v-hero">${window.VENTURA.svg({ pose: 'acena', tam: 96 })}</div>
      <h1>Aprender é divertido.<br>Em turma, é aventura.</h1>
      <p>Os pais montam uma Temporada de estudo com os amigos dos filhos. Cada criança faz a sua parte e todo mundo soma pontos para a mesma turma.</p>
    </section>
    <section class="ilus">
      <div><span class="e">👨‍👩‍👧</span><b>Pais montam</b><small>escolhem matérias e convidam outras famílias</small></div>
      <div><span class="e">📚</span><b>Crianças jogam</b><small>rodadas curtas de 8 perguntas</small></div>
      <div><span class="e">🏆</span><b>A turma chega junto</b><small>juntos, do Bronze ao Pódio</small></div>
    </section>
    <a class="btn azul" href="#/entrar">Começar: sou pai, mãe ou responsável</a>
    <a class="btn sec" href="#/entrar?modo=crianca">Abrir o modo criança</a>
    <section class="card pilha">
      <h3>Feito para crianças de 9 a 11 anos</h3>
      <div class="passos">
        <div class="passo"><span class="n">✓</span><span class="t">Ninguém compete com o amigo: é a turma inteira contra o desafio.</span></div>
        <div class="passo"><span class="n">✓</span><span class="t">Os pais decidem dias, horário e minutos por dia.</span></div>
        <div class="passo"><span class="n">✓</span><span class="t">Sem anúncios, sem chat, sem compras.</span></div>
        <div class="passo"><span class="n">✓</span><span class="t">Conteúdo do 4º e 5º ano, alinhado à BNCC. <a href="#/catalogo">Ver o conteúdo</a></span></div>
      </div>
      <a class="muted" href="#/privacidade">Como cuidamos dos dados</a>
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
      <div class="barra-passos" aria-hidden="true"><i class="on" id="bp1"></i><i id="bp2"></i></div>
      <h2>${modo === 'crianca' ? '🔒 Modo criança' : 'Entrar ou criar conta'}</h2>
      <p class="muted" id="sub">${modo === 'crianca' ? 'Um adulto digita o e-mail dele. O código chega no e-mail do adulto, e só ele libera a criança.' : 'Sem senha: mandamos um código para o seu e-mail. Se ainda não tem conta, ela é criada agora.'}</p>
      <form id="f-email" class="pilha">
        <div><label class="r" for="email">E-mail do responsável</label><input type="email" id="email" required autocomplete="email" inputmode="email" value="${esc(email)}" placeholder="voce@exemplo.com"></div>
        <button class="btn azul" type="submit">Receber código</button>
      </form>
      <form id="f-codigo" class="pilha" hidden>
        <div><label class="r" for="codigo">Digite o código</label><input class="codigo" type="text" id="codigo" inputmode="numeric" pattern="[0-9]*" size="8" autocomplete="one-time-code" maxlength="8" minlength="6" required placeholder="········"></div>
        <p class="muted" id="enviado"></p>
        <button class="btn" type="submit">Entrar</button>
        <button class="link" type="button" id="outro">Usar outro e-mail ou pedir novo código</button>
      </form>
      <p class="aviso erro" id="err" hidden></p>
    </section>`;
  });
  function ligarEntrar(modo, next) {
    const fe = document.getElementById('f-email'), fc = document.getElementById('f-codigo'), err = document.getElementById('err'); if (!fe) return;
    const erro = m => { err.textContent = m; err.hidden = !m };
    fe.onsubmit = async ev => { ev.preventDefault(); erro(''); const b = fe.querySelector('button'); b.disabled = true; b.textContent = 'Enviando...'; const email = fe.email.value.trim().toLowerCase();
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }); b.disabled = false; b.textContent = 'Receber código';
      if (error) return erro(msgErro(error)); store.set('turma-email', email); fe.hidden = true; fc.hidden = false; document.getElementById('bp2').classList.add('on');
      document.getElementById('sub').hidden = true;
      document.getElementById('enviado').innerHTML = `Mandamos para <b>${esc(email)}</b>. Pode levar até 1 minuto. Não chegou? Olhe o spam ou a aba Promoções.`; fc.codigo.focus() };
    document.getElementById('outro').onclick = () => { fc.hidden = true; fe.hidden = false; document.getElementById('sub').hidden = false; document.getElementById('bp2').classList.remove('on'); erro('') };
    let enviando = false;
    const verificar = async () => { if (enviando) return; enviando = true; erro(''); const b = fc.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Conferindo...';
      const { error } = await sb.auth.verifyOtp({ email: fe.email.value.trim().toLowerCase(), token: fc.codigo.value.replace(/\D/g, ''), type: 'email' }); b.disabled = false; b.textContent = 'Entrar'; enviando = false;
      if (error) return erro(msgErro(error)); S.painel = null;
      if (modo === 'crianca') { location.hash = '#/escolher-crianca'; return }
      location.hash = next ? '#' + next : '#/painel' };
    fc.onsubmit = ev => { ev.preventDefault(); verificar() };
    // Confere sozinho só quando o código está completo (8 números). Com 6, a pessoa ainda pode estar digitando: espera o botão Entrar.
    fc.codigo.oninput = () => { if (fc.codigo.value.replace(/\D/g, '').length === 8) verificar() };
  }

  // ---------------------------------------------------------------- cadastro do responsável (consentimento)
  rota('/cadastro', async (p) => {
    if (!S.sessao) { location.hash = '#/entrar'; return }
    const next = p.get('next') || '/painel'; const atual = (S.painel && S.painel.perfil) || {};
    setTimeout(() => { const f = document.getElementById('f-cad'); if (!f) return; f.onsubmit = async ev => { ev.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
      try { S.painel = await rpc('salvar_perfil', { p_nome: f.nome.value.trim(), p_aceito: f.aceito.checked }); location.hash = '#' + next } catch (e) { b.disabled = false; toast(msgErro(e)) } } }, 0);
    return `<section class="card pilha"><h2>${atual.nome ? 'Seu nome' : 'Bem-vindo ao Aventurma!'}</h2>
      <form id="f-cad" class="pilha">
        <div><label class="r" for="nome">Como os outros pais vão te ver</label><input type="text" id="nome" required maxlength="60" autocomplete="name" value="${esc(atual.nome || '')}" placeholder="Ex.: Ana, mãe da Sofia"></div>
        <div class="aviso info peq" style="font-weight:600">
          <b>Termo de consentimento do responsável</b><br>
          Declaro que sou pai, mãe ou responsável legal pelas crianças que vou cadastrar e autorizo o Aventurma, da ESPX Tecnologia, a tratar os dados delas só para fazer o app funcionar (LGPD, art. 14):
          apelido, ano escolar, avatar, respostas às questões, tempo de uso e pontos. Não pedimos foto, sobrenome, escola nem localização; não há anúncios nem venda de dados.
          Os outros pais e crianças da mesma Temporada veem apenas o apelido, o avatar e os dias de estudo da semana. Posso baixar ou apagar todos os dados quando quiser, na tela Conta.
          <a href="#/privacidade">Ler a política completa</a>.
        </div>
        <label class="check"><input type="checkbox" id="aceito" required><span>Li e concordo, e confirmo que sou maior de 18 anos.</span></label>
        <button class="btn azul" type="submit">Continuar</button>
      </form></section>`;
  });

  rota('/privacidade', async () => `<section class="card pilha"><h2>Privacidade e segurança</h2>
    <p>O Aventurma foi desenhado seguindo o ECA Digital (Lei 15.211/2025) e a LGPD (Lei 13.709/2018, art. 14). Em resumo:</p>
    <div class="linha"><span><b>Só adulto tem conta.</b> A criança é um perfil dentro da conta do responsável e entra com um código enviado ao e-mail dele.</span></div>
    <div class="linha"><span><b>Mínimo de dados da criança:</b> apelido, ano escolar e um avatar. Sem foto, sobrenome, escola, localização ou contato.</span></div>
    <div class="linha"><span><b>Grupo fechado:</b> só entra numa Temporada a família que quem a criou aprovar. Não existe busca de pessoas nem chat livre: o mural da turma só aceita mensagens e figurinhas prontas, sempre positivas.</span></div>
    <div class="linha"><span><b>Sem ranking entre crianças:</b> a criança vê o total da turma e os próprios pontos. Os pais veem o placar só dos próprios filhos.</span></div>
    <div class="linha"><span><b>Tempo controlado:</b> o responsável define minutos por dia, dias da semana e horário; fora disso o app não deixa estudar. Supervisão visível para a criança.</span></div>
    <div class="linha"><span><b>Sem pressão:</b> sem notificações, sem contagem regressiva, sem sequência que se perde, sem compras, sem anúncios.</span></div>
    <div class="linha"><span><b>Perguntas com curadoria:</b> toda pergunta passa por checagens automáticas e é aprovada antes de chegar à criança. Uma inteligência artificial ajuda a escrever rascunhos e a revisar, só no console do administrador: ela nunca conversa com a criança e nenhum dado de criança é enviado a ela.</span></div>
    <div class="linha"><span><b>O que guardamos do estudo:</b> cada resposta (a alternativa escolhida, se acertou e quanto tempo levou), para não repetir o que a criança já sabe, trazer de volta o que ela errou e montar o relatório que só você vê. Sem uso por 12 meses, esse histórico detalhado é apagado.</span></div>
    <div class="linha"><span><b>Seus direitos:</b> na tela Conta você baixa todos os dados ou apaga a conta e tudo o que está nela.</span></div>
    <div class="linha"><span><b>Onde ficam os dados:</b> banco de dados do Supabase na região de São Paulo, com acesso apenas por funções que conferem quem está pedindo.</span></div>
    <div class="linha"><span><b>Avisar um adulto:</b> a criança tem um botão para avisar o responsável se algo a incomodar. Denúncias e dúvidas: contato@espxtecnologia.com.br.</span></div>
    <p class="muted">Versão do termo: v1, 30/11/2026, com atualização de 01/12/2026 (curadoria e relatório). Piloto fechado, ainda em avaliação jurídica antes de abrir ao público.</p></section>`);

  // ---------------------------------------------------------------- painel do responsável
  function primeirosPassos(P) {
    const ks = P.criancas, os = P.olimpiadas.filter(o => o.status === 'aprovada');
    const dono = os.find(o => o.papel === 'dono' && o.fim >= P.hoje);
    const convidou = !dono || store.get('turma-convidou-' + dono.id) || os.some(o => o.papel !== 'dono');
    const passos = [
      [ks.length > 0, 'Cadastre seu filho ou filha', 'Só apelido, ano escolar e os limites de tempo.', `<a class="btn mini azul" href="#/filho/novo">Cadastrar</a>`],
      [P.olimpiadas.length > 0, 'Crie uma Temporada', 'Escolha as matérias e o nome da turma. Se recebeu um convite, é só abrir o link.', `<a class="btn mini azul" href="#/olimpiada/nova">Criar Temporada</a>`],
      [!!(P.olimpiadas.length && convidou), 'Convide os pais dos amigos', 'Mande o link pelo WhatsApp. Você aprova quem entra.', dono ? `<a class="btn mini azul" href="#/olimpiada/${dono.id}">Convidar</a>` : ''],
      [!!P.perfil.pin && !!store.get('turma-usou-modo'), 'Entregue o aparelho para a criança', 'Abra o modo criança. Para sair dele, só com o seu PIN.', `<a class="btn mini azul" href="#/escolher-crianca">Abrir modo criança</a>`]
    ];
    const feitos = passos.filter(x => x[0]).length; if (feitos === passos.length) return '';
    const agora = passos.findIndex(x => !x[0]);
    return `<section class="card pilha"><div class="titulo-sec"><h2>Primeiros passos</h2><span class="selo azul">${feitos} de ${passos.length}</span></div>
      <div class="passos">${passos.map(([ok, t, d, b], i) => `<div class="passo ${ok ? 'feito' : i === agora ? 'agora' : ''}"><span class="n">${ok ? '✓' : i + 1}</span><span class="t"><b>${t}</b>${i === agora ? `<br><span class="muted">${d}</span><div style="margin-top:8px">${b}</div>` : ''}</span></div>`).join('')}</div></section>`;
  }
  rota('/painel', async () => {
    const P = await carregarPainel(); const nome = (P.perfil.nome || '').split(/[ ,]/)[0];
    const ks = P.criancas, os = P.olimpiadas;
    return `<section><h1>Olá, ${esc(nome)}!</h1></section>
    ${P.alertas.length ? `<section class="card pilha" style="border:2px solid var(--coral)"><h3>🙋 Seu filho pediu ajuda</h3>${P.alertas.map(a => `<div class="linha"><span><b>${esc(a.crianca)}</b>: ${esc(a.motivo)}<br><span class="muted">${new Date(a.criado_em).toLocaleString('pt-BR')}</span></span><button class="btn mini sec" data-acao="alerta-lido" data-id="${a.id}">Visto</button></div>`).join('')}</section>` : ''}
    ${primeirosPassos(P)}
    ${os.length ? `<section class="pilha"><div class="titulo-sec"><h2>Temporadas</h2><a class="btn mini sec" href="#/olimpiada/nova">+ Nova</a></div>
      ${os.map(o => { const fim = o.fim < P.hoje; const falta = difDias(P.hoje, o.fim);
        return `<a class="card linha" style="padding:16px;border-top:1px solid var(--linha)" href="#/olimpiada/${o.id}">
        <span class="lado" style="flex-wrap:nowrap"><span class="av">${esc(o.mascote)}</span><span><b style="font:800 18px 'Baloo 2'">${esc(o.titulo)}</b><br><span class="muted">Turma ${esc(o.nome_time)} · ${fim ? 'encerrada' : o.inicio > P.hoje ? 'começa em ' + dataCurta(o.inicio) : falta === 0 ? 'último dia' : 'faltam ' + plural(falta, 'dia', 'dias')}</span></span></span>
        <span>${o.status === 'pendente' ? '<span class="selo">aguardando</span>' : o.pendentes ? `<span class="selo coral">${o.pendentes} pedido(s)</span>` : '<span class="muted" style="font-size:22px">›</span>'}</span></a>` }).join('')}</section>` : ''}
    <section class="pilha"><div class="titulo-sec"><h2>Filhos</h2>${ks.length ? `<a class="btn mini sec" href="#/filho/novo">+ Adicionar</a>` : ''}</div>
      ${ks.length ? ks.map(k => `<div class="card pilha" style="padding:16px">
        <div class="lado" style="flex-wrap:nowrap"><span class="av">${esc(k.avatar)}</span><span style="flex:1"><b style="font:800 19px 'Baloo 2'">${esc(k.apelido)}</b> <span class="muted">· ${k.ano}º ano</span><br><span class="muted">Hoje: ${minutos(k.segundos_hoje)} de ${k.minutos_dia} min · ${plural(k.dias_semana, 'dia', 'dias')} de estudo na semana</span></span></div>
        <div class="lado"><button class="btn mini azul" data-acao="abrir-modo" data-id="${k.id}">▶ Modo criança</button><a class="btn mini sec" href="#/filho/${k.id}">Limites e progresso</a></div></div>`).join('')
        : `<div class="card"><p class="muted">Nenhum filho cadastrado ainda.</p></div>`}
    </section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- filho: cadastro, limites e resumo
  rota('/filho/:id', async (id, p) => {
    const P = S.painel; const novo = id === 'novo'; const k = novo ? { apelido: '', ano: 5, avatar: AVATARES[0], minutos_dia: 20, dias: [1, 2, 3, 4, 5], hora_inicio: '08:00', hora_fim: '20:00' } : P.criancas.find(x => x.id === id);
    if (!k) return erroCard('crianca_nao_encontrada');
    const next = p.get('next') || '';
    let resumo = ''; if (!novo) { try { const r = await rpc('resumo_crianca', { p_id: id }); resumo = resumoHtml(r) } catch (e) { resumo = '' } }
    setTimeout(() => ligarFilho(id, k, next), 0);
    const horas = Array.from({ length: 33 }, (_, i) => { const h = 6 + Math.floor(i / 2), m = i % 2 ? '30' : '00'; return `${String(h).padStart(2, '0')}:${m}` });
    const mins = [10, 15, 20, 30, 40]; if (!mins.includes(k.minutos_dia)) mins.push(k.minutos_dia);
    return `<section><h1>${novo ? 'Novo perfil' : esc(k.apelido)}</h1></section>
      ${novo ? '' : `<section class="card"><div class="stats"><div><b>${minutos(k.segundos_hoje)}</b><small>min hoje</small></div><div><b>${minutos(k.segundos_semana)}</b><small>min na semana</small></div><div><b>${k.dias_semana}</b><small>dias de estudo</small></div></div></section>`}
      <form id="f-filho" class="pilha">
      <section class="card pilha"><h3>Quem é</h3>
        <div><label class="r" for="apelido">Apelido</label><input type="text" id="apelido" maxlength="20" required value="${esc(k.apelido)}" placeholder="Ex.: Sofi">
          <p class="dica">É assim que a turma vai ver. Sem sobrenome.</p></div>
        <div><span class="r">Ano escolar</span><div class="chips" id="anos">${[3, 4, 5, 6].map(a => `<button type="button" class="chip" data-ano="${a}" aria-pressed="${a === k.ano}">${a}º ano</button>`).join('')}</div>
          <p class="dica">O conteúdo do Aventurma é do 4º e do 5º ano.</p></div>
        <div><span class="r">Avatar</span><div class="chips" id="avatares">${AVATARES.map(a => `<button type="button" class="chip emoji" data-av="${a}" aria-pressed="${a === k.avatar}" aria-label="avatar ${a}">${a}</button>`).join('')}</div></div>
      </section>
      <section class="card pilha"><h3>Quando pode estudar</h3>
        <div><span class="r">Minutos por dia</span><div class="chips" id="mins">${mins.sort((a, b) => a - b).map(m => `<button type="button" class="chip" data-min="${m}" aria-pressed="${m === k.minutos_dia}">${m} min</button>`).join('')}</div>
          <p class="dica">Recomendamos 15 a 20 minutos: sessões curtas e frequentes rendem mais. A Sociedade Brasileira de Pediatria recomenda até 1 a 2 horas de tela por dia, somando tudo, entre 6 e 10 anos.</p></div>
        <div><span class="r">Dias da semana</span><div class="chips" id="dias">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" class="chip" data-dia="${d}" aria-pressed="${k.dias.includes(d)}">${DIAS[d]}</button>`).join('')}</div></div>
        <div class="lado" style="flex-wrap:nowrap"><div style="flex:1"><label class="r" for="h1">Das</label><select id="h1">${horas.map(h => `<option ${h === k.hora_inicio ? 'selected' : ''}>${h}</option>`).join('')}</select></div>
          <div style="flex:1"><label class="r" for="h2">Até</label><select id="h2">${horas.map(h => `<option ${h === k.hora_fim ? 'selected' : ''}>${h}</option>`).join('')}</select></div></div>
        <p class="dica" style="margin:0">Fora disso o app não deixa estudar, e a criança vê que a supervisão está ativa.</p>
      </section>
      <button class="btn azul" type="submit">${novo ? 'Salvar perfil' : 'Salvar alterações'}</button>
      </form>
      ${novo ? '' : `<section class="card pilha"><h3>Acompanhar de perto</h3><p class="muted">Veja tudo o que ${esc(k.apelido)} respondeu e as perguntas que pode receber. Se algo não estiver bom, peça revisão: a pergunta some na hora para a sua família.</p>
        <div class="lado"><a class="btn mini azul" href="#/filho/${k.id}/relatorio">Relatório completo</a><a class="btn mini sec" href="#/filho/${k.id}/perguntas">Perguntas da Temporada</a></div></section>
      ${resumo}<button class="btn perigo" data-acao="remover-filho" data-id="${k.id}" data-nome="${esc(k.apelido)}">Remover ${esc(k.apelido)} e todos os dados</button>`}`;
  }, { pai: true });
  function ligarFilho(id, k, next) {
    const f = document.getElementById('f-filho'); if (!f) return; let avatar = k.avatar;
    const unico = (sel, attr) => document.getElementById(sel).onclick = e => { const b = e.target.closest(`[${attr}]`); if (!b) return; b.parentNode.querySelectorAll(`[${attr}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); if (attr === 'data-av') avatar = b.dataset.av };
    unico('avatares', 'data-av'); unico('anos', 'data-ano'); unico('mins', 'data-min');
    document.getElementById('dias').onclick = e => { const b = e.target.closest('[data-dia]'); if (!b) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true') };
    f.onsubmit = async ev => { ev.preventDefault(); const dias = [...f.querySelectorAll('[data-dia][aria-pressed=true]')].map(b => +b.dataset.dia);
      if (!dias.length) return toast('Escolha pelo menos um dia.');
      const ano = +f.querySelector('[data-ano][aria-pressed=true]').dataset.ano, min = +f.querySelector('[data-min][aria-pressed=true]').dataset.min;
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try { await rpc('salvar_crianca', { p_id: id === 'novo' ? null : id, p_apelido: f.apelido.value.trim(), p_ano: ano, p_avatar: avatar, p_minutos: min, p_dias: dias, p_hora_inicio: f.h1.value, p_hora_fim: f.h2.value });
        S.painel = null; toast(id === 'novo' ? `${f.apelido.value.trim()} cadastrado!` : 'Salvo.'); location.hash = next ? '#' + next : '#/painel' } catch (e) { b.disabled = false; toast(msgErro(e)) } };
  }
  function resumoHtml(r) {
    if (!r || !r.por_topico.length) return `<section class="card pilha"><h3>O que estudou</h3><p class="muted">Ainda não há respostas. Assim que a criança jogar, aparece aqui o desempenho por assunto.</p></section>`;
    return `<section class="card"><h3>O que estudou</h3>${r.por_topico.slice(0, 12).map(t => { const tp = TOP[t.topico]; const pct = Math.round(100 * t.acertos / Math.max(t.tentativas, 1));
      return `<div class="linha"><span>${tp ? `${MAT[tp.materia].icone} ${esc(tp.titulo)}` : esc(t.topico)}<br><span class="muted">${t.tentativas} questões · última em ${dataBR(t.ultima)}</span></span><span class="selo ${pct >= 70 ? 'verde' : pct < 50 ? 'coral' : ''}">${pct}% de acerto</span></div>` }).join('')}
      <p class="dica">O que a criança erra volta para revisão alguns dias depois. Use o acerto para conversar, não para cobrar.</p></section>`;
  }

  // ---------------------------------------------------------------- área dos pais: relatório completo, perguntas e pedidos de revisão
  // As respostas certas aparecem aqui, então a tela pede o PIN do responsável (vale por 15 minutos neste aparelho).
  function portaPin(volta) {
    const P = S.painel; if (!P.perfil.pin || (S.pinAte && Date.now() < S.pinAte)) return null;
    setTimeout(() => { const f = document.getElementById('f-portapin'); if (!f) return; f.pin.focus(); f.onsubmit = async ev => { ev.preventDefault();
      try { const r = await rpc('verificar_pin', { p_pin: f.pin.value }); if (r.ok) { S.pinAte = Date.now() + 15 * 60000; navegar() } else toast(r.motivo === 'bloqueado' ? 'Muitas tentativas. Espere 5 minutos.' : 'PIN errado.') } catch (e) { toast(msgErro(e)) } } }, 0);
    return `<section class="card pilha centro"><div style="font-size:40px">🔒</div><h2>Área do responsável</h2><p class="muted">Aqui aparecem as respostas certas. Digite seu PIN.</p>
      <form id="f-portapin" class="pilha"><input class="codigo" type="password" name="pin" inputmode="numeric" maxlength="4" autocomplete="off" required><button class="btn azul">Entrar</button></form><a href="#${volta}">Voltar</a></section>`;
  }
  const APROV = a => !a ? '' : a.por === 'administrador' ? `Aprovada pela curadoria do Aventurma em ${dataBR(a.em)}` : `Aprovada por revisão automática supervisionada em ${dataBR(a.em)}`;
  const habsHtml = hs => (hs || []).map(h => `<span class="cod" title="${esc(h.texto)}">${esc(h.codigo)}</span>`).join(' ');
  // pergunta do gerador de Matemática: o id g:<assunto>:<semente> recria exatamente a mesma conta
  function conteudoResposta(r) {
    if (r.e) return { e: r.e, certa: r.o && r.o[0], x: r.x };
    if (String(r.id).startsWith('g:')) { const [, t, sd] = r.id.split(':'); if (GM.tem(t)) { const q = GM.gerar(t, +sd); return { e: q.e, certa: q.o[q.c], x: q.x } } }
    return { e: '(pergunta não está mais disponível)', certa: '', x: '' };
  }
  rota('/filho/:id/relatorio', async (id) => {
    const P = S.painel; const k = P.criancas.find(x => x.id === id); if (!k) return erroCard('crianca_nao_encontrada');
    const porta = portaPin('/filho/' + id); if (porta) return porta;
    const r = await rpc('relatorio_crianca', { p_id: id }); const res = r.resumo;
    const temps = r.temporadas.map(o => `<section class="card pilha relatorio-temp"><div class="entre"><h2>${esc(o.titulo)}</h2><span class="selo azul">${o.pontos} pts de ${esc(k.apelido)}</span></div>
      <p class="muted">Turma ${esc(o.nome_time)} · ${dataBR(o.inicio)} a ${dataBR(o.fim)}</p>
      <p class="peq">${o.topicos.map(t => `${esc(t.titulo)} ${(t.habilidades || []).map(c => `<span class="cod">${esc(c)}</span>`).join(' ')}`).join(' · ')}</p>
      ${o.rodadas.map((rd, n) => `<details class="rodada" ${n === o.rodadas.length - 1 ? 'open' : ''}><summary><b>Rodada ${n + 1}</b> · ${dataBR(rd.inicio)} · ${rd.perguntas.length} perguntas · ${rd.perguntas.filter(x => x.acertou).length} certas de primeira</summary>
        ${rd.perguntas.map(x => { const c = conteudoResposta(x); return `<div class="resp ${x.acertou ? 'ok' : 'erro'}"><p><b>${x.acertou ? '✓' : '✗'}</b> ${esc(c.e)}${x.revisao ? ' <span class="selo azul">revisão</span>' : ''}</p>
          <p class="peq">Respondeu: <b>${esc(x.escolha || '(não registrado)')}</b>${x.acertou ? '' : ` · Certa: <b>${esc(c.certa)}</b>`}${x.tempo_ms ? ` · ${Math.round(x.tempo_ms / 1000)} s` : ''}${x.no_tempo === false ? ' · depois do tempo' : ''} · ${x.pontos} pts</p>
          ${c.x ? `<p class="peq muted">${esc(c.x)}</p>` : ''}<p class="peq">${habsHtml(x.habilidades)} <span class="muted">${esc(APROV(x.aprovacao))}${String(x.id).startsWith('g:') ? 'Conta gerada por modelo de Matemática aprovado' : ''}</span></p>
          <button class="link peq nao-imprime" data-acao="pedir" data-q="${esc(x.id)}" data-k="${id}">Pedir revisão desta pergunta</button></div>` }).join('')}</details>`).join('') || '<p class="muted">Ainda sem rodadas nesta Temporada.</p>'}</section>`).join('');
    return `<section class="entre nao-imprime"><a href="#/filho/${id}">← ${esc(k.apelido)}</a><button class="btn mini sec" onclick="document.querySelectorAll('details.rodada').forEach(d=>d.open=true);window.print()">Baixar PDF</button></section>
      <section><h1>Relatório de ${esc(k.apelido)}</h1><p class="muted">${k.ano}º ano · gerado em ${new Date(r.gerado_em).toLocaleString('pt-BR')}</p></section>
      <section class="card"><div class="stats"><div><b>${res.dominadas + res.aprendidas}</b><small>aprendidas</small></div><div><b>${res.caixa1 + res.caixa2}</b><small>voltam para revisar</small></div><div><b>${res.por_materia.reduce((a, m) => a + m.tentativas, 0)}</b><small>respostas</small></div></div>
        ${res.por_materia.map(m => `<div class="linha"><span>${MAT[m.materia] ? MAT[m.materia].icone + ' ' + esc(MAT[m.materia].nome) : esc(m.materia)}</span><span class="selo">${m.acertos} de ${m.tentativas} certas de primeira</span></div>`).join('')}
        <p class="dica">O que a criança erra ou demora para responder volta para revisão depois de 2 rodadas e pelo menos 1 dia; se acertar, volta mais uma vez depois de 4 rodadas e 3 dias. O que acertou de primeira não se repete.</p></section>
      ${temps || '<section class="card"><p class="muted">Ainda não há rodadas.</p></section>'}
      ${pedidosHtml(r.pedidos)}
      <p class="rodape">Relatório do Aventurma. As perguntas passam por curadoria antes de chegar às crianças. Os dados ficam guardados enquanto a conta estiver ativa e o histórico detalhado é apagado após 12 meses sem uso.</p>`;
  }, { pai: true });
  rota('/filho/:id/perguntas', async (id) => {
    const P = S.painel; const k = P.criancas.find(x => x.id === id); if (!k) return erroCard('crianca_nao_encontrada');
    const porta = portaPin('/filho/' + id); if (porta) return porta;
    const [r, peds] = await Promise.all([rpc('perguntas_da_temporada', { p_crianca: id }), rpc('meus_pedidos')]);
    if (!r.olimpiada) return `<a href="#/filho/${id}">← ${esc(k.apelido)}</a><section class="card"><h2>Sem Temporada ativa</h2><p class="muted">Quando ${esc(k.apelido)} estiver numa Temporada, as perguntas dela aparecem aqui.</p></section>`;
    return `<a href="#/filho/${id}">← ${esc(k.apelido)}</a><section><h1>Perguntas da Temporada</h1><p class="muted">${esc(r.olimpiada.titulo)} · tudo o que ${esc(k.apelido)} pode receber, com a resposta certa e de onde vem.</p></section>
      ${r.topicos.map(t => `<details class="card mat"><summary><span class="sum"><span class="t"><b>${esc(t.titulo)}</b><small>${t.gerador ? 'contas geradas por modelo aprovado + ' : ''}${t.perguntas.length} perguntas</small></span></span></summary>
        <div class="fonte">${t.habilidades.map(h => `<p class="hab"><b>${esc(h.codigo)}</b> ${esc(h.texto)} <span class="muted">(${esc(h.fonte || '')})</span></p>`).join('')}</div>
        ${t.gerador ? `<p class="peq muted">Em Matemática, parte das perguntas nasce de um modelo que sorteia os números e calcula a resposta. Exemplo: <i>${esc((pegarQuestao(t.id, 7) || {}).e || '')}</i></p>` : ''}
        ${t.perguntas.map(q => `<div class="resp ${q.oculta ? 'oculta' : ''}"><p>${esc(q.e)}</p><p class="peq">Certa: <b>${esc(q.o[0])}</b> · outras: ${q.o.slice(1).map(esc).join(', ')}</p>
          <p class="peq muted">${esc(q.x)}</p><p class="peq muted">${esc(APROV(q.aprovacao))}${q.respondida ? ' · já respondida' : ''}</p>
          ${q.oculta ? '<p class="peq"><span class="selo">escondida para a sua família (pedido enviado)</span></p>' : `<button class="link peq" data-acao="pedir" data-q="${esc(q.id)}" data-k="${id}">Pedir revisão ou cancelamento</button>`}</div>`).join('')}</details>`).join('')}
      ${pedidosHtml(peds)}`;
  }, { pai: true });
  function pedidosHtml(ps) {
    if (!ps || !ps.length) return '';
    const DEC = { corrigida: 'A pergunta foi corrigida', mantida: 'A pergunta foi revisada e mantida', aposentada: 'A pergunta saiu do Aventurma' };
    return `<section class="card pilha"><h3>Seus pedidos</h3>${ps.map(d => `<div class="linha" style="display:block"><p class="peq"><b>${d.tipo === 'cancelamento' ? 'Cancelamento' : 'Revisão'}</b> · ${dataBR(d.criado_em)} · ${d.status === 'aberto' ? '<span class="selo">em análise</span>' : '<span class="selo verde">respondido</span>'}</p>
      <p class="peq muted">${esc(d.enunciado || '')}</p>${d.resposta ? `<p class="peq">${esc(DEC[d.decisao] || '')}: ${esc(d.resposta)}</p>` : ''}</div>`).join('')}
      <p class="dica">Pedidos de revisão são respondidos em até 7 dias. Pedidos sobre pergunta imprópria, ofensiva ou assustadora tiram a pergunta do ar para todas as crianças na hora e são respondidos em até 2 dias.</p></section>`;
  }
  function pedirModal(q, k) {
    const MOT = { revisao: [['resposta_errada', 'A resposta está errada'], ['confusa', 'Está confusa'], ['dificil_demais', 'Difícil demais para a idade'], ['erro_portugues', 'Tem erro de português'], ['outro', 'Outro motivo']],
      cancelamento: [['impropria', 'É imprópria para crianças'], ['ofensiva', 'É ofensiva'], ['assustadora', 'Pode assustar'], ['valores_familia', 'Vai contra os valores da minha família'], ['outro', 'Outro motivo']] };
    modal(`<h3>Pedir revisão</h3><p class="muted">A pergunta some na hora para os seus filhos. A curadoria do Aventurma responde aqui na sua área.</p>
      <div class="chips" id="ptipo"><button type="button" class="chip" data-t="revisao" aria-pressed="true">Revisar</button><button type="button" class="chip" data-t="cancelamento" aria-pressed="false">Cancelar</button></div>
      <select id="pmot"></select><textarea id="pcom" maxlength="500" rows="3" placeholder="Comentário (opcional). Não escreva dados pessoais."></textarea>
      <div class="lado"><button class="btn mini azul" data-ok>Enviar pedido</button><button class="btn mini sec" data-fechar>Cancelar</button></div>`, (d, fechar) => {
      let tipo = 'revisao'; const pinta = () => { d.querySelector('#pmot').innerHTML = MOT[tipo].map(([v, t]) => `<option value="${v}">${t}</option>`).join('') }; pinta();
      d.querySelector('#ptipo').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tipo = b.dataset.t; d.querySelectorAll('#ptipo [data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); pinta() };
      d.querySelector('[data-ok]').onclick = async () => { try { const r = await rpc('pedir_revisao', { p_pergunta: q, p_tipo: tipo, p_motivo: d.querySelector('#pmot').value, p_comentario: d.querySelector('#pcom').value, p_crianca: k });
        fechar(); toast(r.grave ? 'Obrigado. A pergunta saiu do ar para todas as crianças até a curadoria revisar.' : 'Pedido enviado. A pergunta não aparece mais para os seus filhos.'); navegar() } catch (e) { toast(msgErro(e)) } } });
  }

  // ---------------------------------------------------------------- catálogo em acordeão (uma matéria por vez)
  const topicosDe = (m, anos) => C.topicos.filter(t => t.materia === m && (!anos || t.anos.some(a => anos.includes(a))));
  const BNCC_PDF = 'http://basenacionalcomum.mec.gov.br/images/BNCC_EI_EF_110518_versaofinal_site.pdf';
  const anosTxt = t => t.anos.map(a => a + 'º').join(' e ') + ' ano';
  // referência sempre visível: código oficial da habilidade na BNCC + ano escolar
  const refTopico = t => `<span class="ref">${t.bncc.map(b => `<span class="cod">${b}</span>`).join('')}<span class="cod ano">${anosTxt(t)}</span></span>`;
  function detalheTopico(t) {
    const q = t.gerador ? pegarQuestao(t.id, 1) : null; const ex = q ? q.e : t.exemplo;
    const nq = t.gerador ? 'Contas geradas por um modelo de Matemática aprovado pela curadoria: os números mudam a cada vez e a resposta é sempre calculada' : `${t.aprovadas} perguntas próprias do Aventurma, aprovadas pela curadoria antes de chegar à criança`;
    const outras = t.bncc.filter(b => C.fontes[b]);
    return `<div class="fonte"><b>${outras.length === t.bncc.length ? 'Referências oficiais' : 'O que diz a BNCC (texto oficial do MEC)'}</b>
      ${t.bncc.map(b => `<p class="hab"><b>${b}</b> ${esc(C.habilidades[b] || '')}${C.fontes[b] ? ` <span class="muted">(${esc(C.fontes[b].fonte || '')})</span>` : ''}</p>`).join('')}
      <p class="hab"><b>Origem:</b> ${outras.length === t.bncc.length ? 'documentos oficiais citados acima' : `Base Nacional Comum Curricular, Ministério da Educação, versão homologada de 2018, ${esc(MAT[t.materia].nome)}, ${anosTxt(t)}`}. <a href="${BNCC_PDF}" target="_blank" rel="noopener">Abrir a BNCC oficial</a></p>
      <p class="hab"><b>Perguntas:</b> ${nq}.</p></div>
      ${ex ? `<div class="exemplo">Exemplo de pergunta: <i>${esc(ex)}</i></div>` : ''}`;
  }
  function acordeaoLeitura(materias, anos, abrirPrimeira) {
    return materias.map((mid, i) => { const m = MAT[mid]; const ts = topicosDe(mid, anos); if (!ts.length) return '';
      return `<details class="mat" style="--cor:${m.cor}" ${abrirPrimeira && i === 0 ? 'open' : ''}><summary><span class="sum"><span class="e">${m.icone}</span><span class="t"><b>${esc(m.nome)}</b><small>${plural(ts.length, 'assunto', 'assuntos')}</small></span></span></summary>
        <div class="corpo">${ts.map(t => `<details class="topico"><summary><span class="sum"><span class="t">${esc(t.titulo)}<br><span class="muted" style="font-weight:600">${esc(t.resumo)}</span><br>${refTopico(t)}</span><span class="mais">ver</span></span></summary>${detalheTopico(t)}</details>`).join('')}</div></details>` }).join('');
  }
  rota('/catalogo', async (p) => {
    const ano = p.get('ano'); const anos = ano ? [+ano] : null;
    return `<section class="pilha"><h1>O que dá para estudar</h1>
      <p class="muted">Matérias e assuntos do 4º e do 5º ano. Toque numa matéria para abrir e num assunto para ver a habilidade oficial.</p>
      <div class="aviso info peq" style="font-weight:600"><b>De onde vem o conteúdo</b><br>Cada assunto corresponde a uma ou mais habilidades da <b>BNCC</b> (Base Nacional Comum Curricular, do MEC, 2018), identificadas pelo código oficial, como <span class="cod">EF05MA03</span>: EF = Ensino Fundamental, 05 = 5º ano, MA = Matemática, 03 = número da habilidade. As perguntas são escritas a partir dessas habilidades e só chegam às crianças depois de aprovadas pela curadoria do Aventurma. <a href="${BNCC_PDF}" target="_blank" rel="noopener">Abrir a BNCC oficial</a></div>
      <div class="chips">${[['', 'Todos'], ['4', '4º ano'], ['5', '5º ano']].map(([v, t]) => `<a class="chip" style="text-decoration:none;color:inherit" href="#/catalogo${v ? '?ano=' + v : ''}" aria-pressed="${(ano || '') === v}">${t}</a>`).join('')}</div></section>
    ${acordeaoLeitura(C.materias.map(m => m.id), anos)}
    <p class="rodape">Catálogo de ${C.versao ? dataBR(C.versao) : 'hoje'} · ${C.topicos.length} assuntos no ar. As perguntas são próprias do Aventurma e passam por curadoria: checagens automáticas, parecer de um revisor automático e aprovação humana. Inglês entra na BNCC só a partir do 6º ano.</p>`;
  });

  // ---------------------------------------------------------------- temporada: assistente de criação e edição (4 passos)
  rota('/olimpiada/nova', async () => assistente(null), { pai: true });
  rota('/olimpiada/:id/editar', async (id) => { const o = await rpc('painel_olimpiada', { p_id: id }); if (!o.dono) return erroCard('so_dono'); return assistente(o) }, { pai: true });
  const PASSOS = ['Matérias', 'Assuntos', 'Turma', 'Conferir'];
  function assistente(o) {
    const P = S.painel; const hoje = P.hoje || hojeISO(); const ed = !!o;
    const mesNome = MESES[new Date(somaDias(hoje, 14) + 'T12:00:00').getMonth()];
    const v = o || { titulo: `Temporada de ${mesNome[0].toUpperCase() + mesNome.slice(1)}`, nome_time: '', mascote: MASCOTES[0], tema: 'praia', inicio: hoje, fim: somaDias(hoje, 27), premio: '', topicos: [] };
    const anosK = [...new Set(P.criancas.map(k => k.ano))].filter(a => a === 4 || a === 5);
    const anos = anosK.length ? anosK : null; const sel = new Set(v.topicos);
    const matsSel = new Set(v.topicos.map(t => t.split('-')[0]));
    setTimeout(() => ligarAssistente(o, anos), 0);
    const tiles = C.materias.map(m => `<button type="button" class="tile" style="--cor:${m.cor}" data-tile="${m.id}" aria-pressed="${matsSel.has(m.id)}"><span class="e">${m.icone}</span><b>${esc(m.nome)}</b><small>${plural(topicosDe(m.id, anos).length, 'assunto', 'assuntos')}</small></button>`).join('');
    const acc = C.materias.map(m => { const ts = topicosDe(m.id, null);
      return `<details class="mat" style="--cor:${m.cor}" data-mat="${m.id}" ${matsSel.has(m.id) ? '' : 'hidden'}><summary><span class="sum"><span class="e">${m.icone}</span><span class="t"><b>${esc(m.nome)}</b><small data-cont="${m.id}"></small></span></span></summary>
        <div class="corpo"><div class="ferr"><button type="button" class="link" data-acao="todos-materia" data-m="${m.id}">Marcar todos</button>${anos ? `<span class="muted peq">${anos.map(a => a + 'º').join(' e ')} ano</span>` : ''}</div>
        ${ts.map(t => { const fora = anos && !t.anos.some(a => anos.includes(a));
          return `<div class="topico" data-anos="${t.anos.join(',')}" ${fora && !sel.has(t.id) ? 'hidden' : ''} style="border-top:1px solid var(--linha);padding:10px 0">
            <label class="lado" style="flex-wrap:nowrap;align-items:flex-start;cursor:pointer"><input type="checkbox" data-top="${t.id}" ${sel.has(t.id) ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--azul);flex:none;margin:2px 0 0">
            <span><b>${esc(t.titulo)}</b><br><span class="muted">${esc(t.resumo)}</span><br>${refTopico(t)}</span></label>
            <details class="mais-info" style="margin:6px 0 0 34px"><summary class="peq">Ver a habilidade, a origem e um exemplo</summary>${detalheTopico(t)}</details></div>` }).join('')}
        ${anos ? `<button type="button" class="link peq" data-acao="outros-anos" data-m="${m.id}" style="margin-top:8px">Mostrar assuntos de outros anos</button>` : ''}</div></details>` }).join('');
    return `<section class="pilha"><div class="entre"><h1>${ed ? 'Editar Temporada' : 'Nova Temporada'}</h1><span class="selo azul" id="wiz-n">1 de 4</span></div>
      <div class="barra-passos" aria-hidden="true">${PASSOS.map((_, i) => `<i data-bp="${i}"></i>`).join('')}</div></section>
    <form id="f-olimp" class="pilha" novalidate>
      <section class="etapa-wiz" data-passo="0">
        <div><h2>O que a turma vai estudar?</h2><p class="muted">Escolha até 4 matérias. Recomendamos 2 ou 3 para o mês ficar leve.</p></div>
        <div class="tiles">${tiles}</div>
        <a class="muted peq" href="#/catalogo" target="_blank" rel="noopener">Ver todo o conteúdo em outra aba</a>
      </section>
      <section class="etapa-wiz" data-passo="1" hidden>
        <div><h2>Quais assuntos?</h2><p class="muted">Já marcamos todos os assuntos do ano ${anos ? (anos.length > 1 ? 'das crianças' : 'da criança') : 'escolar'}. Abra uma matéria para tirar o que não quiser.${anos && anos.length > 1 ? ' Cada criança recebe as questões do próprio ano.' : ''}</p></div>
        <div class="pilha" id="acc">${acc}</div>
      </section>
      <section class="etapa-wiz" data-passo="2" hidden>
        <div><h2>Monte a turma</h2></div>
        <section class="card pilha">
          <div><label class="r" for="time">Nome da turma</label><input type="text" id="time" maxlength="30" required value="${esc(v.nome_time)}" placeholder="Ex.: As Estrelas"><p class="dica">Dica: deixe as crianças escolherem o nome juntas.</p></div>
          <div><span class="r">Mascote</span><div class="chips" id="mascotes">${MASCOTES.map(m => `<button type="button" class="chip emoji" data-masc="${m}" aria-pressed="${m === v.mascote}">${m}</button>`).join('')}</div></div>
          <div><label class="r" for="titulo">Nome da Temporada</label><input type="text" id="titulo" maxlength="60" required value="${esc(v.titulo)}"></div>
        </section>
        <section class="card pilha"><h3>Onde fica a trilha?</h3><p class="muted">O mapa onde a turma avança até o Pódio.</p>
          <div class="temas" id="temas">${Object.entries(window.MAPA.TEMAS).map(([k, t]) => `<button type="button" class="tile" data-tema="${k}" aria-pressed="${k === window.MAPA.tema(v.tema)}"><span class="e">${t.icone}</span><b>${esc(t.nome)}</b></button>`).join('')}</div>
          <div class="mapa mini" id="prev-mapa" style="border:0;box-shadow:none"></div></section>
        <section class="card pilha"><h3>Quanto tempo dura</h3>
          <div class="chips" id="duracao">${[[2, '2 semanas'], [3, '3 semanas'], [4, '4 semanas'], [6, '6 semanas'], [8, '8 semanas']].map(([w, t]) => `<button type="button" class="chip" data-sem="${w}" aria-pressed="false">${t}</button>`).join('')}</div>
          <div class="lado" style="flex-wrap:nowrap"><div style="flex:1"><label class="r" for="inicio">Começa</label><input type="date" id="inicio" value="${v.inicio}" ${ed ? 'disabled' : `min="${hoje}"`} required></div>
          <div style="flex:1"><label class="r" for="fim">Termina</label><input type="date" id="fim" value="${v.fim}" required></div></div>
          <p class="dica" style="margin:0">Recomendamos 4 semanas: ciclos curtos mantêm a turma animada.</p></section>
        <section class="card pilha"><h3>Desafio do relógio ⏱️</h3>
          <label class="check"><input type="checkbox" id="temporizador" ${v.temporizador > 0 ? 'checked' : ''}><span><b>Ligar o relógio de 30 segundos</b><br><span class="muted">Cada pergunta ganha um relógio. Nos últimos 10 segundos aparece a contagem regressiva. Se o tempo acabar, a criança ainda pode responder, mas a pergunta vale cerca de metade dos pontos.</span></span></label>
          <p class="dica" style="margin:0">Bom para quem já está à vontade com o app. Para começar, recomendamos deixar desligado.</p></section>
        ${ed ? '' : `<section class="card pilha"><h3>Quem da sua família joga</h3>${P.criancas.length ? P.criancas.map(k => `<label class="check"><input type="checkbox" data-crianca="${k.id}" checked><span class="av p">${esc(k.avatar)}</span><span>${esc(k.apelido)} · ${k.ano}º ano</span></label>`).join('') : `<p class="aviso info">Você ainda não cadastrou filhos. Pode criar a Temporada agora e colocar depois, ou <a href="#/filho/novo?next=/olimpiada/nova">cadastrar agora</a>.</p>`}</section>`}
        <details class="card mais-info" ${v.premio ? 'open' : ''}><summary>Prêmio surpresa da turma (opcional)</summary>
          <div class="pilha" style="margin-top:10px"><input type="text" id="premio" maxlength="120" value="${esc(v.premio || '')}" placeholder="Ex.: Festa do pijama da turma">
          <p class="dica" style="margin:0">Uma experiência para a turma inteira, combinada entre os pais. As crianças só descobrem no fim: prêmio surpresa motiva mais que prêmio prometido.</p></div></details>
      </section>
      <section class="etapa-wiz" data-passo="3" hidden>
        <div><h2>Tudo certo?</h2></div>
        <div id="revisao" class="card pilha"></div>
      </section>
      <p class="aviso erro" id="wiz-err" hidden></p>
      <div class="acoes-wiz"><button type="button" class="btn sec" id="wiz-volta">Voltar</button><button type="button" class="btn azul" id="wiz-vai">Continuar</button></div>
    </form>`;
  }
  function ligarAssistente(o, anos) {
    const f = document.getElementById('f-olimp'); if (!f) return; let masc = (o && o.mascote) || MASCOTES[0]; let passo = 0; let tema = window.MAPA.tema(o && o.tema);
    const prev = () => { const el = document.getElementById('prev-mapa'); el.outerHTML = `<div id="prev-mapa">${window.MAPA.mapa({ tema, fracao: .3, mascote: masc }).replace('class="mapa"', 'class="mapa mini"')}</div>`; window.MAPA.posicionar(document.getElementById('prev-mapa')) };
    document.getElementById('temas').onclick = e => { const b = e.target.closest('[data-tema]'); if (!b) return; tema = b.dataset.tema; f.querySelectorAll('[data-tema]').forEach(x => x.setAttribute('aria-pressed', x === b)); prev() };
    const err = document.getElementById('wiz-err'); const erro = m => { err.textContent = m || ''; err.hidden = !m; if (m) err.scrollIntoView({ block: 'center', behavior: 'smooth' }) };
    const mats = () => [...f.querySelectorAll('[data-tile][aria-pressed=true]')].map(b => b.dataset.tile);
    const sel = () => { const ms = new Set(mats()); return [...f.querySelectorAll('[data-top]:checked')].map(x => x.dataset.top).filter(t => ms.has(t.split('-')[0])) };
    const contar = () => C.materias.forEach(m => { const el = f.querySelector(`[data-cont="${m.id}"]`); if (!el) return;
      const vis = [...f.querySelectorAll(`[data-mat="${m.id}"] .topico:not([hidden]) [data-top]`)]; const n = vis.filter(x => x.checked).length;
      el.textContent = n ? `${n} de ${vis.length} assuntos marcados` : 'nenhum assunto marcado';
      const bt = f.querySelector(`[data-acao=todos-materia][data-m="${m.id}"]`); if (bt) bt.textContent = n === vis.length ? 'Desmarcar todos' : 'Marcar todos' });
    const ir = n => {
      passo = n; f.querySelectorAll('[data-passo]').forEach(s => s.hidden = +s.dataset.passo !== n);
      f.querySelectorAll('[data-bp]').forEach(b => b.classList.toggle('on', +b.dataset.bp <= n));
      document.getElementById('wiz-n').textContent = `${n + 1} de ${PASSOS.length}`;
      document.getElementById('wiz-volta').textContent = n === 0 ? 'Cancelar' : 'Voltar';
      document.getElementById('wiz-vai').textContent = n === 3 ? (o ? 'Salvar alterações' : 'Criar Temporada 🎉') : 'Continuar';
      if (n === 1) { // ao entrar, marca tudo do ano das crianças nas matérias novas
        const ms = mats(); f.querySelectorAll('[data-mat]').forEach(d => { d.hidden = !ms.includes(d.dataset.mat) });
        for (const m of ms) { const cs = [...f.querySelectorAll(`[data-mat="${m}"] .topico:not([hidden]) [data-top]`)]; if (!cs.some(c => c.checked)) cs.forEach(c => c.checked = true) }
        const abertos = f.querySelectorAll('[data-mat]:not([hidden])'); if (abertos.length === 1) abertos[0].open = true; contar() }
      if (n === 2) prev();
      if (n === 3) revisar();
      erro(''); window.scrollTo(0, 0) };
    const revisar = () => { const s = sel(); const ini = f.inicio.value, fim = f.fim.value; const dias = difDias(ini, fim) + 1;
      const ks = [...f.querySelectorAll('[data-crianca]:checked')].map(x => S.painel.criancas.find(k => k.id === x.dataset.crianca));
      document.getElementById('revisao').innerHTML = `<div class="lado" style="flex-wrap:nowrap"><span class="av g" style="box-shadow:none;background:var(--azul3)">${esc(masc)}</span><div><h3>${esc(f.titulo.value)}</h3><p class="muted">Turma ${esc(f.time.value)}</p></div></div>
        <div class="linha"><span>📅 ${dataCurta(ini)} a ${dataCurta(fim)}</span><span class="muted">${dias} dias</span></div>
        <div class="linha"><span>${window.MAPA.TEMAS[tema].icone} Trilha: ${esc(window.MAPA.TEMAS[tema].nome)}</span></div>
        <div class="linha"><span>⏱️ Relógio de 30 segundos: ${f.temporizador.checked ? 'ligado' : 'desligado'}</span></div>
        ${mats().map(m => { const ts = s.filter(t => t.startsWith(m + '-')); return `<div class="linha"><span>${MAT[m].icone} <b>${esc(MAT[m].nome)}</b><br><span class="muted">${ts.map(t => esc(TOP[t].titulo)).join(' · ')}</span></span><span class="selo">${ts.length}</span></div>` }).join('')}
        ${o ? '' : `<div class="linha"><span>👧 ${ks.length ? ks.map(k => esc(k.avatar + ' ' + k.apelido)).join(', ') : 'Nenhuma criança sua ainda'}</span></div>`}
        ${f.premio.value.trim() ? `<div class="linha"><span>🎁 Prêmio surpresa: ${esc(f.premio.value)}</span></div>` : ''}
        ${o ? '' : `<p class="aviso info peq">Depois de criar, você recebe um link para chamar os outros pais pelo WhatsApp.</p>`}` };
    const valida = n => {
      if (n === 0) { const m = mats(); if (!m.length) return 'Escolha pelo menos uma matéria.'; if (m.length > 4) return 'Escolha no máximo 4 matérias.' }
      if (n === 1) { if (!sel().length) return 'Marque pelo menos um assunto.'; for (const m of mats()) if (!sel().some(t => t.startsWith(m + '-'))) return `Marque pelo menos um assunto de ${MAT[m].nome}, ou volte e tire a matéria.` }
      if (n === 2) { if (!f.time.value.trim()) return 'Dê um nome à turma.'; if (!f.titulo.value.trim()) return 'Dê um nome à Temporada.'; const d = difDias(f.inicio.value, f.fim.value) + 1; if (!(d >= 7 && d <= 62)) return 'A Temporada precisa durar de 1 semana a 2 meses.' }
      return '' };
    // duração rápida
    const marcarDuracao = () => { const d = difDias(f.inicio.value, f.fim.value) + 1; f.querySelectorAll('[data-sem]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sem * 7 === d)) };
    document.getElementById('duracao').onclick = e => { const b = e.target.closest('[data-sem]'); if (!b) return; f.fim.value = somaDias(f.inicio.value, +b.dataset.sem * 7 - 1); marcarDuracao() };
    f.inicio.onchange = f.fim.onchange = marcarDuracao; marcarDuracao();
    document.getElementById('mascotes').onclick = e => { const b = e.target.closest('[data-masc]'); if (!b) return; masc = b.dataset.masc; f.querySelectorAll('[data-masc]').forEach(x => x.setAttribute('aria-pressed', x === b)); prev() };
    f.addEventListener('change', e => { if (e.target.dataset.top) contar() });
    f.addEventListener('click', e => {
      const tl = e.target.closest('[data-tile]'); if (tl) { const on = tl.getAttribute('aria-pressed') !== 'true'; if (on && mats().length >= 4) return erro('Escolha no máximo 4 matérias.'); tl.setAttribute('aria-pressed', on); erro(''); return }
      const t = e.target.closest('[data-acao]'); if (!t) return;
      if (t.dataset.acao === 'todos-materia') { e.preventDefault(); const cs = [...f.querySelectorAll(`[data-mat="${t.dataset.m}"] .topico:not([hidden]) [data-top]`)]; const todos = cs.every(c => c.checked); cs.forEach(c => c.checked = !todos); contar() }
      if (t.dataset.acao === 'outros-anos') { e.preventDefault(); f.querySelectorAll(`[data-mat="${t.dataset.m}"] .topico`).forEach(x => x.hidden = false); t.remove(); contar() } });
    document.getElementById('wiz-volta').onclick = () => { if (passo === 0) { history.length > 1 ? history.back() : (location.hash = '#/painel'); return } ir(passo - 1) };
    document.getElementById('wiz-vai').onclick = async () => {
      const m = valida(passo); if (m) return erro(m);
      if (passo < 3) return ir(passo + 1);
      const s = sel(); const b = document.getElementById('wiz-vai'); b.disabled = true;
      try {
        if (o) { await rpc('editar_olimpiada', { p_id: o.id, p_titulo: f.titulo.value.trim(), p_nome_time: f.time.value.trim(), p_mascote: masc, p_fim: f.fim.value, p_premio: f.premio.value, p_topicos: s, p_tema: tema, p_temporizador: f.temporizador.checked ? 30 : 0 }); S.painel = null; toast('Temporada atualizada.'); location.hash = '#/olimpiada/' + o.id }
        else { const ks = [...f.querySelectorAll('[data-crianca]:checked')].map(x => x.dataset.crianca);
          const id = await rpc('criar_olimpiada', { p_titulo: f.titulo.value.trim(), p_nome_time: f.time.value.trim(), p_mascote: masc, p_inicio: f.inicio.value, p_fim: f.fim.value, p_premio: f.premio.value, p_topicos: s, p_criancas: ks, p_tema: tema, p_temporizador: f.temporizador.checked ? 30 : 0 });
          S.painel = null; location.hash = '#/olimpiada/' + id + '?nova=1' }
      } catch (e) { b.disabled = false; erro(msgErro(e)) } };
    ir(0);
  }

  // ---------------------------------------------------------------- temporada: painel dos pais
  function etapa(p, meta) { let n = -1; ETAPAS.forEach((e, i) => { if (p >= e[1] * meta) n = i }); return n }
  const fracao = pl => Math.min(pl.pontos / pl.meta / .8, 1);
  function trilha(placar, mascote, tema) { const st = etapa(placar.pontos, placar.meta);
    return window.MAPA.mapa({ tema, fracao: fracao(placar), mascote, rotulo: `Mapa da trilha: turma com ${placar.pontos} de ${Math.round(placar.meta * .8)} pontos para o Pódio, marco ${st >= 0 ? ETAPAS[st][0] : 'inicial'}` }) }
  const proxEtapa = pl => { const st = etapa(pl.pontos, pl.meta); if (st >= 3) return ''; const e = ETAPAS[st + 1]; return `Faltam <b>${Math.max(1, Math.ceil(e[1] * pl.meta - pl.pontos))}</b> pontos para o ${e[0]} ${e[2]}` };
  function materiasLeitura(topicos) {
    return C.materias.map(m => { const ts = topicos.filter(t => t.startsWith(m.id + '-')); if (!ts.length) return '';
      return `<details class="mat" style="--cor:${m.cor}"><summary><span class="sum"><span class="e">${m.icone}</span><span class="t"><b>${esc(m.nome)}</b><small>${plural(ts.length, 'assunto', 'assuntos')}</small></span></span></summary>
        <div class="corpo">${ts.map(t => TOP[t] ? `<details class="topico"><summary><span class="sum"><span class="t">${esc(TOP[t].titulo)}<br><span class="muted" style="font-weight:600">${esc(TOP[t].resumo)}</span><br>${refTopico(TOP[t])}</span><span class="mais">ver</span></span></summary>${detalheTopico(TOP[t])}</details>` : '').join('')}</div></details>` }).join('');
  }
  rota('/olimpiada/:id', async (id, p) => {
    const o = await rpc('painel_olimpiada', { p_id: id });
    const mural = o.status === 'aprovada' ? await rpc('mural_time', { p_olimpiada: id }).catch(() => []) : [];
    if (o.status === 'pendente') return `<section class="card heroi pilha centro"><div style="font-size:56px">${esc(o.mascote)}</div><h2>${esc(o.titulo)}</h2><p>Pedido enviado! Agora é só esperar quem criou a Temporada aprovar sua família na turma <b>${esc(o.nome_time)}</b>.</p></section>
      <p class="muted centro">Quando aprovarem, seus filhos já podem jogar.</p><button class="btn sec" data-acao="sair-olimp" data-id="${o.id}">Cancelar pedido</button>`;
    const pl = o.placar; const st = etapa(pl.pontos, pl.meta); const eu = o.familias.find(f => f.eu); const P = S.painel;
    const encerrada = o.fim < o.hoje; const meusIds = new Set(eu.criancas.map(k => k.id)); const nova = p.get('nova') === '1';
    const pend = o.familias.filter(f => f.status === 'pendente'); const kidsPend = o.dono ? o.familias.filter(f => f.status === 'aprovada' && !f.eu).flatMap(f => f.criancas.filter(k => k.status === 'pendente').map(k => ({ ...k, familia: f.nome }))) : [];
    let convite = ''; if (o.dono && !encerrada) { try { const c = await rpc('gerar_convite', { p_olimpiada: id }); convite = location.origin + location.pathname + '#/convite/' + c } catch (e) { } }
    const minhas = pl.criancas.filter(k => meusIds.has(k.id)); const sozinho = o.familias.filter(f => f.status === 'aprovada').length < 2;
    const falta = difDias(o.hoje, o.fim);
    if (nova) { setTimeout(() => confete(), 200); history.replaceState(null, '', location.pathname + '#/olimpiada/' + id) }
    const zap = convite ? `https://wa.me/?text=${encodeURIComponent(`Oi! Montei uma Temporada de estudo em turma para as crianças no Aventurma: "${o.titulo}", turma ${o.nome_time}. Cada uma estuda no próprio ritmo, uns 15 minutos por dia, e todas somam pontos para a mesma turma. Para entrar, abra: ${convite}`)}` : '';
    const cardConvite = convite ? `<section class="card pilha" ${sozinho || nova ? 'style="border:2px solid var(--verde2)"' : ''}>
      <h3>${sozinho ? 'Agora chame os amigos 👋' : 'Convidar mais famílias'}</h3>
      <p class="muted">Mande o link para os pais que você conhece. Você aprova cada família antes de ela entrar. O link vale por 14 dias.</p>
      <a class="btn verde" target="_blank" rel="noopener" href="${zap}" data-acao="convidou" data-o="${id}">Enviar pelo WhatsApp</a>
      <div class="lado"><button class="btn mini sec" data-acao="copiar" data-o="${id}" data-txt="${esc(convite)}">Copiar link</button>${navigator.share ? `<button class="btn mini sec" data-acao="compartilhar" data-o="${id}" data-txt="${esc(convite)}" data-t="${esc(o.titulo)}">Outros apps</button>` : ''}</div>
      <div class="convite" id="link-convite" hidden>${esc(convite)}</div></section>` : '';
    return `${nova ? `<p class="aviso ok centro">🎉 Temporada criada!</p>` : ''}
    <section class="card heroi pilha"><div class="entre"><h2>${esc(o.titulo)}</h2><span class="selo" style="background:rgba(255,255,255,.18);color:#fff;border:0">${encerrada ? 'encerrada' : o.inicio > o.hoje ? 'começa ' + dataCurta(o.inicio) : falta === 0 ? 'último dia' : 'faltam ' + plural(falta, 'dia', 'dias')}</span></div>
      <p class="muted">Turma ${esc(o.nome_time)} ${esc(o.mascote)} · ${dataCurta(o.inicio)} a ${dataCurta(o.fim)}</p>
      <p><b style="font:800 26px 'Baloo 2'">${pl.pontos}</b> pontos da turma. ${st >= 3 ? 'Pódio alcançado! 🏆' : proxEtapa(pl)}.</p></section>
    ${trilha(pl, o.mascote, o.tema)}
    ${encerrada ? '' : `<section class="card pilha">${hojeTime(pl.criancas.map(c => ({ ...c, eu: meusIds.has(c.id) })), {})}</section>`}
    <section class="card pilha" id="mural">${muralHtml(mural, { o: id, kid: false, encerrada })}</section>
    ${pend.length || kidsPend.length ? `<section class="card pilha" style="border:2px solid var(--sol)"><h3>Pedidos para entrar</h3><p class="muted">Só aprove famílias que você conhece. Ao aprovar, as crianças que elas inscreveram entram na turma.</p>
      ${pend.map(f => `<div class="linha"><span><b>${esc(f.nome)}</b><br><span class="muted">${f.criancas.map(k => esc(k.avatar + ' ' + k.apelido + ' (' + k.ano + 'º)')).join(', ') || 'sem crianças inscritas ainda'}</span></span>
        <span class="lado"><button class="btn mini azul" data-acao="familia" data-o="${id}" data-r="${f.id}" data-sim="1">Aprovar</button><button class="btn mini sec" data-acao="familia" data-o="${id}" data-r="${f.id}" data-sim="0">Recusar</button></span></div>`).join('')}
      ${kidsPend.map(k => `<div class="linha"><span>${esc(k.avatar)} <b>${esc(k.apelido)}</b> (${k.ano}º)<br><span class="muted">inscrita por ${esc(k.familia)}</span></span>
        <span class="lado"><button class="btn mini azul" data-acao="crianca-olimp" data-o="${id}" data-k="${k.id}" data-sim="1">Aprovar</button><button class="btn mini sec" data-acao="crianca-olimp" data-o="${id}" data-k="${k.id}" data-sim="0">Recusar</button></span></div>`).join('')}</section>` : ''}
    ${sozinho || nova ? cardConvite : ''}
    <section class="card pilha"><h3>Seus filhos</h3>
      ${minhas.length ? minhas.map(k => { const pc = Math.min(100, Math.round(100 * k.pontos / Math.max(k.meta, 1)));
        return `<div class="pilha" style="gap:6px"><div class="entre"><span class="lado"><span class="av p">${esc(k.avatar)}</span><b>${esc(k.apelido)}</b></span><span class="muted">${k.pontos} de ${k.meta} pts</span></div>
        <div style="height:10px;border-radius:99px;background:var(--linha);overflow:hidden"><span style="display:block;height:100%;width:${pc}%;background:var(--verde2)"></span></div>
        <span class="muted peq">${k.dias_semana} de ${k.meta_semana} dias nesta semana</span></div>` }).join('') : '<p class="muted">Nenhum filho seu está na turma ainda.</p>'}
      ${eu.criancas.filter(k => k.status === 'pendente').map(k => `<p class="muted">${esc(k.avatar + ' ' + k.apelido)} aguarda aprovação.</p>`).join('')}
      ${P.criancas.length && !encerrada ? `<details class="mais-info"><summary class="peq">Escolher quais filhos participam</summary><form id="f-meus" class="pilha" style="margin-top:8px">${P.criancas.map(k => `<label class="check"><input type="checkbox" name="k" value="${k.id}" ${meusIds.has(k.id) ? 'checked' : ''}><span>${esc(k.avatar)} ${esc(k.apelido)} · ${k.ano}º ano</span></label>`).join('')}<button class="btn mini azul" type="submit">Salvar</button></form></details>` : ''}
      ${!P.criancas.length ? `<a class="btn mini azul" href="#/filho/novo?next=/olimpiada/${id}">Cadastrar filho</a>` : ''}</section>
    <section class="card pilha"><h3>Famílias na turma</h3>
      ${o.familias.filter(f => f.status === 'aprovada').map(f => `<div class="linha"><span>${esc(f.nome)}${f.papel === 'dono' ? ' <span class="selo">criou</span>' : ''}</span><span class="muted">${f.criancas.filter(k => k.status === 'aprovada').map(k => esc(k.avatar + ' ' + k.apelido)).join(', ')}</span></div>`).join('')}
      <p class="dica" style="margin:0">Para proteger as crianças, os pontos de cada uma só aparecem para os próprios pais.</p></section>
    ${sozinho || nova ? '' : cardConvite}
    <section class="pilha"><h3>O que a turma estuda</h3>${materiasLeitura(o.topicos)}</section>
    <details class="card mais-info"><summary>Como os pontos funcionam</summary><div class="pilha" style="margin-top:10px">
      <p>Cada pergunta respondida vale <b>10 pontos</b>; acertar de primeira vale <b>+5</b>. O que a criança erra volta como revisão dias depois e vale +5 se acertar.</p>
      <p>Com o <b>relógio de 30 segundos</b> ligado, a resposta depois do tempo vale cerca de metade: 5 pontos, +3 se acertar de primeira (revisão certa: 3).</p>
      <p>A meta pessoal é de <b>${META_DIA} pontos por dia liberado</b>, e cada dia conta até 150 pontos para a turma: vale mais estudar um pouco em vários dias do que muito num dia só.</p>
      <p>A turma alcança um marco com 20% (Bronze), 40% (Prata), 60% (Ouro) e 80% (Pódio) da soma das metas.</p>
      ${o.premio ? `<p class="muted">Prêmio surpresa (as crianças só veem no fim): <b>${esc(o.premio)}</b></p>` : ''}</div></details>
    <section class="pilha">${o.dono ? `<a class="btn sec" href="#/olimpiada/${id}/editar">Editar matérias, datas ou nome</a><button class="btn perigo" data-acao="excluir-olimp" data-id="${id}">Excluir Temporada</button>` : `<button class="btn perigo" data-acao="sair-olimp" data-id="${id}">Sair desta Temporada</button>`}</section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- convite
  rota('/convite/:codigo', async (codigo) => {
    const v = await rpc('ver_convite', { p_codigo: codigo });
    if (!v.valido) return `<section class="card pilha centro"><div style="font-size:48px">⌛</div><h2>Convite expirado</h2><p>Este link não vale mais. Peça um novo a quem te convidou.</p></section>`;
    const mats = C.materias.filter(m => (v.topicos || []).some(t => t.startsWith(m.id + '-')));
    const cab = `<section class="card heroi pilha centro"><div style="font-size:56px">${esc(v.mascote)}</div><h2>Vocês foram convidados!</h2>
        <p><b>${esc(v.dono)}</b> chamou sua família para a turma <b>${esc(v.nome_time)}</b> na ${esc(v.titulo)}.</p>
        <p class="muted">${dataCurta(v.inicio)} a ${dataCurta(v.fim)} · ${plural(v.familias, 'família', 'famílias')} na turma</p></section>
      <section class="ilus" style="grid-template-columns:repeat(${Math.min(mats.length, 4) || 1},1fr)">${mats.map(m => `<div><span class="e">${m.icone}</span><b>${esc(m.nome.replace('Língua ', ''))}</b><small>${plural((v.topicos || []).filter(t => t.startsWith(m.id + '-')).length, 'assunto', 'assuntos')}</small></div>`).join('')}</section>
      <details class="card mais-info"><summary>Como funciona</summary><div class="passos" style="margin-top:10px">
        <div class="passo"><span class="n">1</span><span class="t">Você cadastra seu filho (só apelido e ano) e define os dias e minutos.</span></div>
        <div class="passo"><span class="n">2</span><span class="t">A criança joga rodadas de 8 perguntas no seu celular ou tablet.</span></div>
        <div class="passo"><span class="n">3</span><span class="t">Cada resposta soma pontos para a turma inteira. Ninguém compete com o amigo.</span></div></div></details>`;
    if (!S.sessao) return cab + `<a class="btn azul" href="#/entrar?next=${encodeURIComponent('/convite/' + codigo)}">Aceitar convite</a><p class="muted centro peq">Você entra com o seu e-mail, sem senha.</p>`;
    if (!S.painel) await carregarPainel();
    if (!S.painel.perfil || !S.painel.perfil.consentimento_em) { location.hash = '#/cadastro?next=' + encodeURIComponent('/convite/' + codigo); return }
    desenharNav();
    if (v.meu_status) return cab + `<p class="aviso ${v.meu_status === 'aprovada' ? 'ok' : 'info'}">${v.meu_status === 'aprovada' ? 'Sua família já está na turma.' : 'Seu pedido já foi enviado e aguarda aprovação.'}</p><a class="btn" href="#/olimpiada/${v.olimpiada}">Ver a Temporada</a>`;
    const ks = S.painel.criancas;
    setTimeout(() => { const f = document.getElementById('f-aceitar'); if (!f) return; f.onsubmit = async ev => { ev.preventDefault(); const sel = [...f.querySelectorAll('input[name=k]:checked')].map(x => x.value);
      if (!sel.length) return toast('Marque pelo menos uma criança.'); const b = f.querySelector('button'); b.disabled = true;
      try { const oid = await rpc('aceitar_convite', { p_codigo: codigo, p_criancas: sel }); S.painel = null; location.hash = '#/olimpiada/' + oid } catch (e) { b.disabled = false; toast(msgErro(e)) } } }, 0);
    return cab + `<section class="card pilha"><h3>Quem vai jogar</h3>
      ${ks.length ? `<form id="f-aceitar" class="pilha">${ks.map(k => `<label class="check"><input type="checkbox" name="k" value="${k.id}" checked><span class="av p">${esc(k.avatar)}</span><span>${esc(k.apelido)} · ${k.ano}º ano</span></label>`).join('')}
        <p class="dica" style="margin:0">A turma vê só o apelido, o avatar e os dias de estudo na semana.</p>
        <button class="btn azul" type="submit">Pedir para entrar na turma</button></form>
        <a class="link" href="#/filho/novo?next=${encodeURIComponent('/convite/' + codigo)}">+ Cadastrar outro filho</a>`
      : `<p class="muted">Primeiro, cadastre seu filho ou filha. Leva 1 minuto.</p><a class="btn azul" href="#/filho/novo?next=${encodeURIComponent('/convite/' + codigo)}">Cadastrar filho ou filha</a>`}</section>`;
  });

  // ---------------------------------------------------------------- conta
  rota('/conta', async () => {
    const P = S.painel;
    return `<section><h1>Conta</h1></section>
    <section class="card pilha"><p><b>${esc(P.perfil.nome)}</b><br><span class="muted">${esc(S.sessao.user.email)}</span></p>
      <p class="dica" style="margin:0">Consentimento registrado em ${new Date(P.perfil.consentimento_em).toLocaleString('pt-BR')}.</p>
      <a class="btn mini sec" href="#/cadastro?next=/conta" style="justify-self:start">Alterar nome</a></section>
    <section class="card pilha"><h3>🔒 PIN do responsável</h3><p class="muted">4 números para sair do modo criança. ${P.perfil.pin ? 'Já definido.' : 'Ainda não definido.'}</p><a class="btn mini sec" href="#/pin?next=/conta" style="justify-self:start">${P.perfil.pin ? 'Trocar PIN' : 'Criar PIN'}</a></section>
    <section class="card pilha"><h3>Seus dados</h3><p class="muted">Você pode baixar tudo o que o Aventurma guarda sobre você e seus filhos, ou apagar a conta. Apagar remove também as Temporadas que você criou.</p>
      <button class="btn sec" data-acao="exportar">Baixar meus dados</button><button class="btn perigo" data-acao="excluir-conta">Apagar minha conta e todos os dados</button>
      <a href="#/privacidade">Política de privacidade</a></section>
    <button class="btn sec" data-acao="sair">Sair</button><p class="rodape">Aventurma versão 2.7</p>`;
  }, { pai: true });

  rota('/pin', async (p) => {
    const next = p.get('next') || '/painel';
    setTimeout(() => { const f = document.getElementById('f-pin'); if (!f) return; f.pin.focus(); f.onsubmit = async ev => { ev.preventDefault(); if (!/^\d{4}$/.test(f.pin.value)) return toast('O PIN tem 4 números.'); if (f.pin.value !== f.pin2.value) return toast('Os PINs não são iguais.');
      try { await rpc('definir_pin', { p_pin: f.pin.value }); S.painel = null; toast('PIN salvo.'); location.hash = '#' + next } catch (e) { toast(msgErro(e)) } } }, 0);
    return `<section class="card pilha"><div style="font-size:44px">🔒</div><h2>Crie seu PIN</h2><p class="muted">No modo criança, o aparelho fica só com as telas da criança. Para sair, é preciso este PIN. Escolha 4 números que a criança não saiba.</p>
      <form id="f-pin" class="pilha"><div><label class="r" for="pin">PIN</label><input class="codigo" type="password" size="4" id="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="new-password"></div>
      <div><label class="r" for="pin2">Repita o PIN</label><input class="codigo" type="password" size="4" id="pin2" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="new-password"></div>
      <button class="btn azul" type="submit">Salvar PIN</button></form></section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- escolher a criança neste aparelho
  rota('/escolher-crianca', async (p) => {
    const P = S.painel;
    if (!P.perfil.pin) { location.hash = '#/pin?next=/escolher-crianca'; return }
    if (!P.criancas.length) return `<section class="card pilha"><h2>Nenhuma criança cadastrada</h2><a class="btn azul" href="#/filho/novo?next=/escolher-crianca">Cadastrar filho ou filha</a></section>`;
    return `<section class="pilha centro"><h1>Quem vai jogar?</h1><p class="muted">Depois de tocar, entregue o aparelho. Para sair do modo criança, só com o seu PIN.</p></section>
      <section class="tiles">${P.criancas.map(k => `<button class="tile centro" style="justify-items:center;padding:18px 10px" data-acao="virar-crianca" data-id="${k.id}"><span class="av g" style="box-shadow:none;background:var(--azul3)">${esc(k.avatar)}</span><b style="font-size:22px">${esc(k.apelido)}</b></button>`).join('')}</section>`;
  }, { pai: true });

  // ---------------------------------------------------------------- modo criança: casa da turma
  const BLOQ = {
    dia: k => ['😴', 'Hoje é dia de descanso', `Seus dias de jogar são ${diasTexto(k.dias)}. Aproveite o dia!`],
    horario: k => ['🌙', 'Fora do horário', `Você pode jogar das ${k.hora_inicio} às ${k.hora_fim}.`],
    tempo: k => ['⭐', 'Missão de hoje cumprida!', `Você usou os ${k.minutos_dia} minutos de hoje. Amanhã tem mais.`],
    sem_olimpiada: () => ['🧭', 'Ainda sem turma', 'Peça para seu responsável entrar numa Temporada.'],
    encerrada: () => ['🏁', 'A Temporada terminou', 'Veja como a turma foi!']
  };
  const bloqHtml = (b, k) => { const [e, t, d] = BLOQ[b](k); return `<section class="card descanso"><span class="e">${e}</span><h2>${t}</h2><p class="muted" style="font-size:16px">${d}</p></section>` };
  const FALAS = ['Bora ajudar a turma hoje?', 'Cada pergunta conta pontos para todo mundo!', 'Errar faz parte. A gente revisa depois!', 'Uma rodada tem só 8 perguntas. Vamos?'];
  rota('/crianca', async () => {
    const id = modoCrianca(); if (!S.sessao || !id) { location.hash = '#/'; return }
    let e; try { e = await rpc('estado_crianca', { p_id: id }) } catch (err) { store.set('turma-crianca', null); throw err }
    const k = e.crianca, o = e.olimpiada; S.estado = e; aplicarTema(o && o.tema);
    const mural = o && !o.encerrada ? await rpc('mural_time', { p_olimpiada: o.id, p_crianca: id }).catch(() => []) : [];
    if (!store.get('turma-intro-' + k.id) && o && !o.encerrada) setTimeout(() => intro(k, o), 300);
    const topo = `<section class="kid-topo"><span class="av g">${esc(k.avatar)}</span><div><h1>Oi, ${esc(k.apelido)}!</h1>${o ? `<span class="muted" style="font-weight:800">Turma ${esc(o.nome_time)} ${esc(o.mascote)}</span>` : ''}</div>
      <div class="acoes"><button class="ico" data-acao="ajuda-crianca" aria-label="Como funciona" title="Como funciona">?</button><button class="ico" data-acao="sair-crianca" aria-label="Sair (só o responsável)" title="Sair (só o responsável)">🔒</button></div></section>`;
    const sup = `<p class="muted peq centro">👀 Supervisão ativa: ${k.minutos_dia} min por dia, ${diasTexto(k.dias)}, das ${k.hora_inicio} às ${k.hora_fim}.</p>`;
    const rod = `<button class="btn sec" data-acao="avisar-adulto">🙋 Avisar um adulto</button>`;
    if (o && o.encerrada) return topo + podio(e) + rod + sup;
    const st = o ? etapa(o.placar.pontos, o.placar.meta) : -1;
    const hojePts = o ? o.meus_pontos_hoje : 0; const pc = Math.min(100, Math.round(100 * hojePts / META_DIA));
    const restam = Math.max(0, k.minutos_dia - minutos(e.segundos_hoje));
    return `${topo}
    ${o ? `<section class="balao"><span class="m v">${window.VENTURA.svg({ pose: 'acena', tam: 64 })}</span><p>${hojePts >= META_DIA ? 'Você bateu sua meta de hoje! A turma agradece!' : hojePts > 0 ? 'Boa! Mais uma rodada e você chega na meta.' : sorteia(FALAS)}</p></section>` : ''}
    ${e.bloqueio ? bloqHtml(e.bloqueio, k) : `<section class="card pilha"><div class="meta-hoje"><div class="anel" style="--p:${pc}"><span>${hojePts}<small>de ${META_DIA}</small></span></div>
        <div><h3>Sua parte hoje</h3><p class="muted">${hojePts >= META_DIA ? 'Meta batida! Pode jogar mais se quiser.' : `Faltam ${META_DIA - hojePts} pontos para a sua meta.`}</p><p class="muted peq">⏱ ${restam} min liberados hoje</p></div></div>
      <a class="btn gigante" href="#/crianca/estudar">▶ Jogar rodada</a></section>`}
    ${o ? `<section class="pilha"><div class="entre"><h2>${st >= 0 ? `${ETAPAS[st][2]} Turma no ${ETAPAS[st][0]}!` : 'Rumo ao Bronze 🥉'}</h2><span class="selo azul">${o.placar.pontos} pts</span></div>
      ${trilha(o.placar, o.mascote, o.tema)}
      <p class="centro">${st >= 3 ? 'Vocês chegaram ao Pódio! 🏆' : proxEtapa(o.placar)}. Você já ajudou com <b>${o.meus_pontos}</b>.</p></section>
    <section class="card pilha">${hojeTime(o.placar.criancas, { kid: true, o: o.id })}</section>
    <section class="card pilha" id="mural">${muralHtml(mural, { o: o.id, kid: true })}</section>` : ''}
    ${rod}${sup}`;
  });
  // ---------------------------------------------------------------- hoje na turma + mural (só mensagens prontas)
  const MURAL = { bora: ['💪', 'Bora jogar hoje?'], te_espero: ['🙌', 'Te espero na turma!'], mandou_bem: ['⭐', 'Mandou bem!'], valeu: ['💛', 'Valeu pela ajuda!'],
    fiz_minha_parte: ['✅', 'Fiz minha parte hoje!'], juntos: ['🤝', 'Juntos a gente chega lá!'], falta_pouco: ['🚀', 'Falta pouco para a próximo marco!'], parabens_time: ['🎉', 'Parabéns, turma!'],
    sticker_fogo: ['🔥', ''], sticker_palmas: ['👏', ''], sticker_estrela: ['🌟', ''], sticker_foguete: ['🚀', ''], sticker_coracao: ['💖', ''], sticker_forca: ['💪', ''] };
  const STICKERS = Object.keys(MURAL).filter(c => c.startsWith('sticker_'));
  const PRESETS = { kidPara: ['bora', 'te_espero', 'mandou_bem', 'valeu'], kidTime: ['fiz_minha_parte', 'juntos', 'falta_pouco', 'parabens_time'], pai: ['parabens_time', 'juntos', 'falta_pouco', 'mandou_bem'] };
  const atras = ts => { const m = Math.round((Date.now() - new Date(ts)) / 60000); if (m < 1) return 'agora'; if (m < 60) return `há ${m} min`; if (m < 1440) return `há ${Math.round(m / 60)} h`; return dataCurta(new Date(ts).toISOString()) };
  function hojeTime(cs, opts) {
    const fez = cs.filter(c => c.hoje).length;
    return `<div class="entre"><h3>Hoje na turma</h3><span class="selo ${fez ? 'verde' : ''}">${fez} de ${cs.length} já jogaram</span></div>
      <div class="hoje-time">${cs.map(c => { const quem = c.eu && opts.kid ? 'Você' : esc(c.apelido); const ativo = opts.kid && !c.eu;
        return `<${ativo ? 'button' : 'div'} class="${c.hoje ? 'fez' : ''}" ${ativo ? `data-acao="incentivar" data-o="${opts.o}" data-para="${c.id}" data-nome="${esc(c.apelido)}" aria-label="Mandar incentivo para ${esc(c.apelido)}${c.hoje ? ', já jogou hoje' : ''}"` : ''} style="display:grid;justify-items:center;gap:2px">
          <span class="av ${c.eu ? '' : ''}" ${c.eu ? 'style="background:#fff3c4"' : ''}>${esc(c.avatar)}</span><small>${quem}</small>
          <span class="bol" aria-hidden="true">${Array.from({ length: c.meta_semana }, (_, i) => `<i class="${i < c.dias_semana ? 'on' : ''}"></i>`).join('')}</span></${ativo ? 'button' : 'div'}>` }).join('')}</div>
      <p class="dica" style="margin:0">${opts.kid ? 'Quem já jogou hoje tem ✓. Toque num amigo para mandar um incentivo.' : 'Quem já jogou hoje tem ✓. Bolinhas: dias de estudo na semana; toda segunda recomeça.'}</p>`;
  }
  function muralHtml(ms, opts) {
    const linha = m => { const [ic, tx] = MURAL[m.codigo] || ['💬', ''];
      const para = m.para_nome ? ` para <b>${m.para_mim ? 'você' : esc(m.para_nome)}</b>` : ' para a turma';
      return `<div class="msg ${m.para_mim ? 'pra-mim' : ''}"><span class="av p">${esc(m.de_avatar)}</span><span class="t"><b>${m.eu ? 'Você' : esc(m.de_nome)}</b>${para}${tx ? `: ${esc(tx)}` : ''}<br><span class="muted peq">${atras(m.em)}</span></span><span class="big">${ic}</span></div>` };
    return `<div class="entre"><h3>Mural da turma</h3>${opts.encerrada ? '' : `<button class="btn mini azul" data-acao="mural-enviar" data-o="${opts.o}">💌 Mandar</button>`}</div>
      ${ms.length ? `<div>${ms.slice(0, 5).map(linha).join('')}</div>${ms.length > 5 ? `<details class="mais-info"><summary class="peq">Ver mensagens anteriores</summary>${ms.slice(5).map(linha).join('')}</details>` : ''}`
        : `<p class="muted">Ainda sem mensagens. ${opts.kid ? 'Que tal animar a turma?' : 'Que tal mandar a primeira?'}</p>`}
      <p class="dica" style="margin:0">${opts.kid ? 'Aqui só dá para mandar mensagens e figurinhas prontas, sempre do bem.' : 'Só mensagens e figurinhas prontas, para as crianças conversarem com segurança. Seus filhos aparecem com o apelido; você aparece como "Família de" seu filho.'}</p>`;
  }
  function enviarModal(o, para, nome, kid) {
    const lista = kid ? (para ? PRESETS.kidPara : PRESETS.kidTime) : PRESETS.pai;
    modal(`<h3>${para ? `Mandar para ${esc(nome)}` : 'Mandar para a turma'}</h3>
      <div class="presets">${lista.map(c => `<button class="preset" data-cod="${c}"><span class="big">${MURAL[c][0]}</span>${esc(MURAL[c][1])}</button>`).join('')}</div>
      <p class="muted centro peq">ou uma figurinha</p><div class="stickers">${STICKERS.map(c => `<button data-cod="${c}" aria-label="figurinha ${MURAL[c][0]}">${MURAL[c][0]}</button>`).join('')}</div>
      <button class="link" data-fechar>Fechar</button>`, (d, fechar) => d.querySelectorAll('[data-cod]').forEach(b => b.onclick = async () => {
        try { await rpc('enviar_incentivo', { p_olimpiada: o, p_de_crianca: kid ? modoCrianca() : null, p_para: para || null, p_codigo: b.dataset.cod }); fechar(); som('ok'); toast('Enviado! 💌'); navegar() } catch (e) { toast(msgErro(e)) } }));
  }

  function intro(k, o) {
    const sl = [['@ventura', 'Oi! Eu sou a Ventura.', `Já viajei o mundo com muitas turmas, e cada uma me deu um emblema para a mochila. Agora vou junto com a turma ${o.nome_time}!`],
      [o.mascote, `Bem-vindo à turma ${o.nome_time}!`, 'Aqui ninguém compete com o amigo. É todo mundo junto contra o desafio.'],
      ['❓', 'Responda perguntas', 'Cada rodada tem 8 perguntas. Toda resposta dá pontos para a turma, e acertar de primeira dá mais.'],
      ['🏆', 'Alcancem os marcos', 'Juntos vocês passam pelo Bronze, Prata e Ouro até o Pódio. No fim tem surpresa!'],
      ['🙋', 'Precisa de ajuda?', 'Se algo te incomodar, toque em "Avisar um adulto". Seu responsável vai ver.']];
    let i = 0;
    modal(`<div class="slides" id="sl"></div><div class="lado" style="justify-content:space-between;flex-wrap:nowrap"><button class="link" data-fechar>Pular</button><button class="btn azul" id="sl-ok" style="flex:0 0 auto;padding:12px 22px">Próximo</button></div>`, (d, fechar) => {
      const pinta = () => { const [e, t, x] = sl[i]; d.querySelector('#sl').innerHTML = `${e === '@ventura' ? `<span class="v-centro">${window.VENTURA.svg({ pose: 'acena', tam: 100 })}</span>` : `<span class="e pula">${esc(e)}</span>`}<h2>${esc(t)}</h2><p style="font-size:17px">${esc(x)}</p><div class="pontinhos">${sl.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>`; d.querySelector('#sl-ok').textContent = i === sl.length - 1 ? 'Vamos lá!' : 'Próximo' };
      d.querySelector('#sl-ok').onclick = () => { if (i < sl.length - 1) { i++; pinta() } else fechar() }; pinta();
      store.set('turma-intro-' + k.id, '1') });
  }

  function podio(e) {
    const o = e.olimpiada, pl = o.placar, st = etapa(pl.pontos, pl.meta); const ds = (o.destaques || []).slice();
    const cats = [['Mais constância', d => d.dias, d => `jogou em ${d.dias} dias`], ['Mais perguntas encaradas', d => d.questoes, d => `${d.questoes} perguntas`], ['Revisão campeã', d => d.revisoes, d => `${d.revisoes} revisões acertadas`], ['Mais matérias exploradas', d => d.materias, d => `${d.materias} matérias`]];
    const dado = {}; for (const [nome, f, txt] of cats) { const livres = ds.filter(d => !dado[d.id] && f(d) > 0).sort((a, b) => f(b) - f(a)); if (livres[0]) dado[livres[0].id] = [nome, txt(livres[0])] }
    setTimeout(() => confete(), 300);
    return `<section class="card heroi pilha centro"><div class="v-centro">${window.VENTURA.svg({ pose: 'emblema', tam: 120 })}</div><p class="balao-fala">O emblema da turma ${esc(o.nome_time)} acabou de entrar na minha mochila! ${st >= 0 ? ETAPAS[st][2] : '🎉'}</p><h1>${st >= 3 ? 'A turma chegou ao Pódio!' : st >= 0 ? `A turma conquistou o ${ETAPAS[st][0]}!` : 'A turma completou a Temporada!'}</h1>
      <p class="grande-num">${pl.pontos} pontos</p>${o.premio ? `<p style="font-size:18px">Surpresa da turma: <b>${esc(o.premio)}</b> 🎉</p>` : ''}</section>
    <section class="card"><h3>Destaques da turma</h3>${ds.map(d => `<div class="linha"><span class="lado"><span class="av">${esc(d.avatar)}</span><b>${esc(d.apelido)}</b></span><span style="text-align:right">${dado[d.id] ? `<b>${dado[d.id][0]}</b><br><span class="muted">${dado[d.id][1]}</span>` : '<b>Parte da turma</b>'}</span></div>`).join('')}
      <p class="dica">Todo mundo ganha um destaque. Não existe último lugar.</p></section>`;
  }

  // ---------------------------------------------------------------- modo criança: rodada
  // Matemática por gerador: a pergunta nasce da semente; o modelo do assunto precisa estar aprovado no console
  function pegarQuestao(topico, seed) { return GM.tem(topico) ? GM.gerar(topico, seed) : null }
  // pergunta aprovada vinda do servidor: a primeira alternativa é a certa; aqui embaralha
  function itemServidor(it) {
    const ordem = it.o.map((_, j) => j).sort(() => Math.random() - .5);
    return { id: it.id, versao: it.versao, topico: it.topico, e: it.e, o: ordem.map(j => it.o[j]), c: ordem.indexOf(0), x: it.x };
  }
  const semente = () => 1 + Math.floor(Math.random() * 1e9);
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
  // v3: o servidor escolhe o que pode entrar (só aprovadas, de assuntos ligados, sem as escondidas pela família) e as revisões vencidas;
  // aqui só se monta a ordem: até 3 revisões, depois novidades alternando matérias, e as antigas só se faltar novidade.
  async function montarRodada(st, ano, n) {
    let tops = topicosDaCrianca(st.topicos || [], ano); if (!tops.length) tops = (st.topicos || []).filter(t => TOP[t]);
    const r = await rpc('montar_rodada', { p_sessao: st.sessao, p_topicos: tops, p_n: n });
    const fila = [];
    for (const it of r.revisoes || []) { const q = it.gen ? (GM.tem(it.gen) ? GM.gerar(it.gen, semente()) : null) : itemServidor(it); if (q) fila.push({ ...q, revisao: true }) }
    const mat = t => t.split('-')[0]; const porMat = {};
    for (const it of r.novas || []) (porMat[mat(it.topico)] = porMat[mat(it.topico)] || []).push(() => itemServidor(it));
    for (const t of r.geradores || []) if (GM.tem(t)) for (let i = 0; i < 4; i++) (porMat[mat(t)] = porMat[mat(t)] || []).push(() => GM.gerar(t, semente()));
    for (const l of Object.values(porMat)) l.sort(() => Math.random() - .5);
    const mats = Object.keys(porMat).sort(() => Math.random() - .5);
    let i = 0, vazias = 0;
    while (fila.length < n && mats.length && vazias < mats.length) { const l = porMat[mats[i++ % mats.length]]; const f = l.shift(); if (!f) { vazias++; continue } vazias = 0; const q = f(); if (q && !fila.some(x => x.id === q.id)) fila.push(q) }
    for (const it of r.antigas || []) { if (fila.length >= n) break; if (!fila.some(x => x.id === it.id)) fila.push(itemServidor(it)) }
    return fila;
  }
  let R = null; // rodada em andamento
  rota('/crianca/estudar', async () => {
    const id = modoCrianca(); if (!S.sessao || !id) { location.hash = '#/'; return }
    const e = S.estado || await rpc('estado_crianca', { p_id: id }); const st = await rpc('iniciar_sessao', { p_crianca: id });
    if (!st.ok) return bloqHtml(st.bloqueio, e.crianca) + `<a class="btn" href="#/crianca">Voltar para a turma</a>`;
    const fila = await montarRodada(st, e.crianca.ano, 8); aplicarTema(e.olimpiada && e.olimpiada.tema);
    if (!fila.length) { rpc('encerrar_sessao', { p_sessao: st.sessao }).catch(() => { }); return `<section class="card heroi pilha centro"><div class="v-centro">${window.VENTURA.svg({ pose: 'acena', tam: 100 })}</div>
      <h2>A Ventura está preparando novas missões!</h2><p>As perguntas desta Temporada estão passando pela curadoria. Volte daqui a pouco.</p></section><a class="btn sec" href="#/crianca">Voltar para a turma</a>` }
    R = { sessao: st.sessao, fila, i: 0, pontos: 0, primeira: 0, seq: 0, res: [], tentou: false, erros: 0, fim: Date.now() + st.segundos_restantes * 1000, crianca: e.crianca,
      mascote: e.olimpiada ? e.olimpiada.mascote : '🦉', relogio: (e.olimpiada && +e.olimpiada.temporizador) || 0, tema: window.MAPA.tema(e.olimpiada && e.olimpiada.tema), meta: window.MAPA.TEMAS[window.MAPA.tema(e.olimpiada && e.olimpiada.tema)].meta };
    return questaoHtml();
  });
  function restanteMin() { return Math.max(0, Math.ceil((R.fim - Date.now()) / 60000)) }
  const LETRAS = 'ABCDEF';
  function questaoHtml() {
    if (R.i >= R.fila.length || Date.now() >= R.fim) return fimRodada();
    const q = R.fila[R.i]; const tp = TOP[q.topico]; const m = tp ? MAT[tp.materia] : null;
    if (R.relogio) setTimeout(iniciarRelogio, 0);
    R.t0 = Date.now();
    return `<section class="q-topo"><button class="ico" data-acao="parar" aria-label="Parar a rodada" title="Parar">✕</button>
      ${miniTrilha()}
      <button class="ico" data-acao="som" aria-label="${store.get('turma-som') === '0' ? 'Som desligado' : 'Som ligado'}">${store.get('turma-som') === '0' ? '🔇' : '🔊'}</button></section>
    <p class="muted peq centro" style="margin-top:-8px">Pergunta ${R.i + 1} de ${R.fila.length} · ⏱ ${restanteMin()} min</p>
    ${(() => { const md = window.MISSOES.moldura(R.tema, tp ? tp.materia : 'mat', q.id, R.i, R.fila.length);
      return `<section class="balao missao"><span class="m v">${window.VENTURA.svg({ pose: 'parada', tam: 58 })}</span><p><span class="selo azul" style="margin-bottom:4px">${esc(md.tipo)}</span><br><b>${esc(md.quem)}${md.quem.includes(',') && !md.quem.endsWith(',') ? ',' : ''}</b> ${esc(md.fala)}</p></section>` })()}
    <section class="card" id="cartao"><div class="entre"><span class="materia-tag" style="--cor:${m ? m.cor : 'var(--azul)'}">${m ? m.icone + ' ' + esc(m.nome) : ''}</span>${q.revisao ? '<span class="selo azul">🔁 revisão</span>' : ''}${R.relogio ? relogioHtml(R.relogio) : ''}</div>
      ${R.relogio ? '<p class="esgotou" id="esgotou" hidden>⏰ O tempo acabou! Ainda dá para responder, mas agora vale menos pontos.</p>' : ''}
      <p class="q" id="enunciado">${esc(q.e)}</p>
      ${'speechSynthesis' in window ? `<button class="link peq" data-acao="ler" style="margin:-8px 0 14px">🔊 Ouvir a pergunta</button>` : ''}
      <div class="opcs">${q.o.map((o, i) => `<button class="opc" data-acao="resp" data-i="${i}"><span class="l">${LETRAS[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>
      <p id="fb" aria-live="polite" style="font-weight:800;min-height:24px;margin:14px 0 0;color:#b35c00"></p></section>
    <p class="muted peq centro">${esc(tp ? tp.titulo : '')}</p>`;
  }
  // ---- relógio da pergunta (opcional, ligado pelo responsável na Temporada)
  const VOLTA = 2 * Math.PI * 21;
  function relogioHtml(total) { return `<div class="relogio" id="relogio" role="timer" aria-label="${total} segundos para responder"><svg viewBox="0 0 50 50" aria-hidden="true"><circle class="fundo" cx="25" cy="25" r="21"/><circle class="arco" id="rel-arco" cx="25" cy="25" r="21" stroke-dasharray="${VOLTA}" stroke-dashoffset="0"/></svg><b id="rel-n">${total}</b></div>` }
  let relTimer = null;
  function iniciarRelogio() {
    clearInterval(relTimer); const el = document.getElementById('relogio'); if (!el || !R) return;
    const total = R.relogio * 1000, ini = Date.now(); let ultimo = null; R.atrasou = false;
    const arco = document.getElementById('rel-arco'), num = document.getElementById('rel-n');
    const tick = () => {
      if (!document.body.contains(el) || R.tentou) { clearInterval(relTimer); document.querySelectorAll('.contagem').forEach(x => x.remove()); return }
      const rest = Math.max(0, total - (Date.now() - ini)); const seg = Math.ceil(rest / 1000);
      arco.style.strokeDashoffset = VOLTA * (1 - rest / total); num.textContent = seg;
      el.classList.toggle('alerta', seg <= 10 && seg > 0);
      if (seg !== ultimo && seg <= 10 && seg > 0) { som('tic'); contagem(seg) }
      ultimo = seg;
      if (rest <= 0) { clearInterval(relTimer); R.atrasou = true; el.classList.remove('alerta'); el.classList.add('fim'); num.textContent = '0';
        const e = document.getElementById('esgotou'); if (e) e.hidden = false; som('quase') } };
    tick(); relTimer = setInterval(tick, 100);
  }
  // número grande caindo nos últimos 10 segundos
  function contagem(n) { document.querySelectorAll('.contagem').forEach(x => x.remove());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const d = document.createElement('div'); d.className = 'contagem' + (n <= 3 ? ' forte' : ''); d.setAttribute('aria-hidden', 'true'); d.textContent = n;
    document.body.appendChild(d); setTimeout(() => d.remove(), 950) }
  function miniTrilha() { const n = R.fila.length; const pos = i => 4 + i * (82 / Math.max(n - 1, 1));
    return `<div class="mini-trilha" role="img" aria-label="Pergunta ${R.i + 1} de ${n}"><div class="via"><span style="width:${R.i / Math.max(n - 1, 1) * 100}%"></span></div>
      ${R.fila.map((_, i) => `<i class="pt ${R.res[i] === true ? 'ok' : R.res[i] === false ? 'x' : ''}" style="left:${pos(i)}%"></i>`).join('')}
      <span class="eu" id="mini-eu" style="left:${pos(R.i)}%">${esc(R.mascote)}</span><span class="fim">${R.meta}</span></div>` }
  let ctx; function som(tipo) { if (store.get('turma-som') === '0') return; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    // cada tema tem seu timbre: praia suave, parque de quermesse, mata de marimba grave, espaço de sintetizador que sobe
    const TIMBRE = { praia: ['sine', 1, 0], parque: ['square', 1, 0], floresta: ['triangle', .5, 0], espaco: ['sawtooth', 1, 1.5] }[TEMA] || ['triangle', 1, 0];
    const notas = { ok: [660, 880], quase: [330, 262], fim: [523, 659, 784, 1047], tic: [988], toque: [784 + Math.random() * 400] }[tipo] || [660];
    notas.forEach((f0, i) => { const f = f0 * TIMBRE[1]; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo === 'quase' || tipo === 'tic' ? 'sine' : TIMBRE[0]; const t0 = ctx.currentTime + i * .11;
      o.frequency.setValueAtTime(f, t0); if (TIMBRE[2] && tipo !== 'tic') o.frequency.exponentialRampToValueAtTime(f * TIMBRE[2], t0 + .22);
      const vol = (TIMBRE[0] === 'square' || TIMBRE[0] === 'sawtooth' ? .07 : .18) * (tipo === 'toque' ? .6 : 1);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + .25); o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + .3) }) } catch { } }
  const BOAS = ['Mandou bem!', 'Isso aí!', 'Acertou!', 'Boa! A turma agradece.', 'Show!', 'Arrasou!'];
  function ganho(n) { if (!n) return; const g = document.createElement('div'); g.className = 'ganho'; g.textContent = '+' + n; document.body.appendChild(g); setTimeout(() => g.remove(), 1100) }
  async function responder(i, btn) {
    const q = R.fila[R.i]; const certo = i === q.c; const fb = document.getElementById('fb');
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    btn.classList.add(certo ? 'certa' : 'errada'); btn.disabled = true;
    if (!R.tentou) { R.tentou = true; R.res[R.i] = certo; if (certo) { R.primeira++; R.seq++ } else R.seq = 0;
      rpc('registrar_resposta', { p_sessao: R.sessao, p_questao: q.id, p_topico: q.topico, p_acertou: certo, p_revisao: !!q.revisao, ...(R.relogio ? { p_no_tempo: !R.atrasou } : {}),
        p_versao: q.versao || null, p_escolha: q.o[i], p_tempo_ms: Math.max(0, Date.now() - (R.t0 || Date.now())) })
        .then(r => { R.pontos += r.pontos || 0; ganho(r.pontos); if (r.segundos_restantes != null) R.fim = Date.now() + r.segundos_restantes * 1000; if (!r.ok) { R.fim = Date.now() } }).catch(e => toast(msgErro(e))) }
    if (certo) { window.VENTURA.animar(document.querySelector('.balao.missao'), 'comemora'); som('ok'); const rb = btn.getBoundingClientRect(); estouro(rb.left + rb.width / 2, rb.top + rb.height / 2, 8); folha(q, true, R.seq >= 3 && R.erros === 0 ? `🔥 ${R.seq} seguidas!` : sorteia(BOAS)); }
    else { R.erros++; btn.classList.add('treme'); som('quase'); window.VENTURA.animar(document.querySelector('.balao.missao'), 'encoraja');
      if (R.erros >= 2) { document.querySelectorAll('.opc')[q.c].classList.add('certa'); folha(q, false, 'Essa era difícil!') }
      else { fb.textContent = 'Quase! Tente outra.' } }
  }
  function folha(q, boa, titulo) {
    document.querySelectorAll('.opc').forEach(b => b.disabled = true); document.getElementById('fb').textContent = '';
    const d = document.createElement('div'); d.className = 'folha ' + (boa ? 'boa' : 'quase'); d.setAttribute('role', 'status');
    d.innerHTML = `<div class="in"><h3><span class="v-folha">${window.VENTURA.svg({ pose: boa ? 'comemora' : 'encoraja', tam: 54 })}</span>${esc(titulo)}</h3>
      ${!boa ? `<p>A resposta certa está em verde. Ela volta para você revisar daqui a alguns dias.</p>` : ''}
      ${q.x ? `<p style="font-weight:600">${esc(q.x)}</p>` : ''}
      <button class="btn ${boa ? 'verde' : 'azul'}" data-acao="proxima">${R.i + 1 >= R.fila.length ? 'Ver resultado' : 'Continuar'}</button></div>`;
    document.body.appendChild(d); document.getElementById('cartao').style.marginBottom = '220px'; d.querySelector('[data-acao=proxima]').focus();
  }
  function confete() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('div'); c.className = 'confete'; const e = festaTema();
    c.innerHTML = Array.from({ length: 36 }, () => `<i style="left:${Math.random() * 100}%;animation-duration:${1.8 + Math.random() * 1.6}s;animation-delay:${Math.random() * .6}s">${sorteia(e)}</i>`).join('');
    document.body.appendChild(c); setTimeout(() => c.remove(), 4200);
  }
  function fimRodada() {
    const acabou = Date.now() >= R.fim - 30000; rpc('encerrar_sessao', { p_sessao: R.sessao }).catch(() => { }); S.estado = null;
    document.querySelectorAll('.folha').forEach(x => x.remove());
    const resp = Math.min(R.i, R.fila.length);
    setTimeout(() => { confete(); som('fim'); const n = document.getElementById('pts-rodada'); if (n) n.textContent = '+' + R.pontos }, 250);
    return `<section class="card heroi pilha centro"><div class="v-centro">${window.VENTURA.svg({ pose: 'aplaude', tam: 110 })}</div><h1>${acabou ? 'Tempo de hoje completo!' : 'Rodada completa!'}</h1>
      <p class="grande-num" id="pts-rodada">+${R.pontos}</p><p style="font-size:18px">pontos para a turma</p>
      ${resp ? `<p class="muted">Você acertou ${R.primeira} de ${resp} de primeira${R.primeira === resp ? '. Perfeito!' : '.'}</p>` : ''}</section>
      ${acabou ? `<p class="centro muted">Até a próxima! Descansar também faz parte.</p>` : `<a class="btn gigante" href="#/crianca/estudar">▶ Mais uma rodada</a>`}
      <a class="btn sec" href="#/crianca">Ver a turma</a>`;
  }

  // ---------------------------------------------------------------- modais
  function modal(html, ligar) { const d = document.createElement('div'); d.className = 'fundo-modal'; d.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(d); const fechar = () => d.remove(); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fechar]')) fechar() }); ligar(d, fechar); const i = d.querySelector('input,button.btn'); if (i) i.focus() }
  function confirmar(msg, ok) { modal(`<h3>Tem certeza?</h3><p>${esc(msg)}</p><div class="lado"><button class="btn mini perigo" data-sim>Sim</button><button class="btn mini sec" data-fechar>Cancelar</button></div>`, (d, fechar) => d.querySelector('[data-sim]').onclick = async () => { fechar(); await ok() }) }
  function virarCrianca(id) { store.set('turma-crianca', id); store.set('turma-usou-modo', '1'); S.estado = null; location.hash = '#/crianca' }

  // ---------------------------------------------------------------- ações (cliques)
  document.addEventListener('submit', async ev => { if (ev.target.id !== 'f-meus') return; ev.preventDefault(); const id = location.hash.split('/')[2].split('?')[0];
    try { await rpc('definir_criancas_na_olimpiada', { p_olimpiada: id, p_criancas: [...ev.target.querySelectorAll('input[name=k]:checked')].map(x => x.value) }); S.painel = null; toast('Salvo.'); navegar() } catch (e) { toast(msgErro(e)) } });
  // abre e fecha os acordeões pelo próprio código (o comportamento nativo de <summary> varia entre navegadores, em especial no iPhone)
  document.addEventListener('click', ev => { const sm = ev.target.closest('summary'); if (!sm || ev.target.closest('a,input,button:not(summary)')) return; const d = sm.parentElement; if (!d || d.tagName !== 'DETAILS') return; ev.preventDefault(); d.open = !d.open });
  document.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-acao]'); if (!t) return; const a = t.dataset.acao;
    try {
      if (a === 'resp') return responder(+t.dataset.i, t);
      if (a === 'pedir') return pedirModal(t.dataset.q, t.dataset.k);
      if (a === 'proxima') { document.querySelectorAll('.folha').forEach(x => x.remove()); R.i++; R.tentou = false; R.erros = 0; tela(questaoHtml()); window.scrollTo(0, 0); return }
      if (a === 'parar') return confirmarParar();
      if (a === 'ler') { const semEmoji = x => String(x).replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u200D\uFE0F]/gu, '').trim(); const u = new SpeechSynthesisUtterance(semEmoji(R.fila[R.i].e) + '. ' + R.fila[R.i].o.map((o, i) => LETRAS[i] + ': ' + semEmoji(o)).join('. ')); u.lang = 'pt-BR'; u.rate = .95; speechSynthesis.cancel(); speechSynthesis.speak(u); return }
      if (a === 'sair') return sair();
      if (a === 'alerta-lido') { await rpc('marcar_alerta_lido', { p_id: +t.dataset.id }); return navegar() }
      if (a === 'convidou') { store.set('turma-convidou-' + t.dataset.o, '1'); return }
      if (a === 'copiar') { store.set('turma-convidou-' + t.dataset.o, '1'); try { await navigator.clipboard.writeText(t.dataset.txt); toast('Link copiado. Cole no grupo dos pais.') } catch { const l = document.getElementById('link-convite'); l.hidden = false; toast('Selecione o link e copie.') } return }
      if (a === 'compartilhar') { store.set('turma-convidou-' + t.dataset.o, '1'); navigator.share({ title: t.dataset.t, text: 'Entre na nossa turma de estudo no Aventurma:', url: t.dataset.txt }).catch(() => { }); return }
      if (a === 'familia') { await rpc('decidir_familia', { p_olimpiada: t.dataset.o, p_responsavel: t.dataset.r, p_aprovar: t.dataset.sim === '1' }); S.painel = null; toast(t.dataset.sim === '1' ? 'Família aprovada!' : 'Pedido recusado.'); return navegar() }
      if (a === 'crianca-olimp') { await rpc('decidir_crianca', { p_olimpiada: t.dataset.o, p_crianca: t.dataset.k, p_aprovar: t.dataset.sim === '1' }); return navegar() }
      if (a === 'remover-filho') return confirmar(`Remover ${t.dataset.nome} apaga o perfil e todo o histórico de estudo. Não dá para desfazer.`, async () => { await rpc('remover_crianca', { p_id: t.dataset.id }); S.painel = null; toast('Removido.'); location.hash = '#/painel' });
      if (a === 'excluir-olimp') return confirmar('Excluir a Temporada apaga o placar de toda a turma. Não dá para desfazer.', async () => { await rpc('excluir_olimpiada', { p_id: t.dataset.id }); S.painel = null; location.hash = '#/painel' });
      if (a === 'sair-olimp') return confirmar('Seus filhos saem da turma e os pontos deles deixam de contar.', async () => { await rpc('sair_da_olimpiada', { p_olimpiada: t.dataset.id }); S.painel = null; location.hash = '#/painel' });
      if (a === 'exportar') { const d = await rpc('exportar_meus_dados'); const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); const l = document.createElement('a'); l.href = url; l.download = 'turma-meus-dados.json'; l.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); return }
      if (a === 'excluir-conta') return confirmar('Isso apaga sua conta, seus filhos, o histórico e as Temporadas que você criou. Não dá para desfazer.', async () => { await rpc('excluir_minha_conta'); await sair(true); toast('Conta apagada.') });
      if (a === 'abrir-modo') { if (!S.painel.perfil.pin) { store.set('turma-proximo', t.dataset.id); location.hash = '#/pin?next=/escolher-crianca'; return } return virarCrianca(t.dataset.id) }
      if (a === 'virar-crianca') return virarCrianca(t.dataset.id);
      if (a === 'incentivar') return enviarModal(t.dataset.o, t.dataset.para, t.dataset.nome, true);
      if (a === 'mural-enviar') return enviarModal(t.dataset.o, null, null, !!modoCrianca());
      if (a === 'som') { const on = store.get('turma-som') === '0'; store.set('turma-som', on ? '1' : '0'); t.textContent = on ? '🔊' : '🔇'; t.setAttribute('aria-label', on ? 'Som ligado' : 'Som desligado'); return }
      if (a === 'ajuda-crianca') { const e = S.estado; if (e && e.olimpiada) intro(e.crianca, e.olimpiada); return }
      if (a === 'sair-crianca') return modal(`<div style="font-size:40px">🔒</div><h3>Sair do modo criança</h3><p class="muted">Só o responsável. Digite o PIN.</p><input class="codigo" type="password" size="4" inputmode="numeric" maxlength="4" id="pin-sair" autocomplete="off"><p class="aviso erro" id="pin-err" hidden></p><div class="lado"><button class="btn mini azul" data-ok>Sair</button><button class="btn mini sec" data-fechar>Cancelar</button></div>`,
        (d, fechar) => { const ir = async () => { const r = await rpc('verificar_pin', { p_pin: d.querySelector('#pin-sair').value }); if (r.ok) { fechar(); store.set('turma-crianca', null); S.painel = null; location.hash = '#/painel' } else { const e = d.querySelector('#pin-err'); e.hidden = false; e.textContent = r.motivo === 'bloqueado' ? 'Muitas tentativas. Espere 5 minutos.' : 'PIN errado.' } };
          d.querySelector('[data-ok]').onclick = ir; d.querySelector('#pin-sair').onkeydown = e => { if (e.key === 'Enter') ir() }; d.querySelector('#pin-sair').focus() });
      if (a === 'avisar-adulto') return modal(`<div style="font-size:40px">🙋</div><h3>Avisar um adulto</h3><p>Algo te deixou chateado ou com medo? Escolha uma opção. Seu responsável vai ver o aviso.</p>
        ${['Alguém me tratou mal', 'Vi algo que me deixou com medo', 'Estou cansado ou chateado', 'Preciso de ajuda com o app'].map(m => `<button class="btn sec" data-motivo="${m}">${m}</button>`).join('')}
        <p class="dica" style="margin:0">Se for urgente, chame agora um adulto perto de você.</p><button class="link" data-fechar>Fechar</button>`,
        (d, fechar) => d.querySelectorAll('[data-motivo]').forEach(b => b.onclick = async () => { await rpc('criar_alerta', { p_crianca: modoCrianca(), p_motivo: b.dataset.motivo }); fechar(); toast('Pronto! Seu responsável vai ver o aviso.') }));
    } catch (e) { toast(msgErro(e)) }
  });
  function confirmarParar() {
    modal(`<div style="font-size:40px">${esc(R.mascote)}</div><h3>Parar a rodada?</h3><p>Os pontos que você já fez continuam valendo para a turma.</p><div class="lado"><button class="btn mini azul" data-fechar>Continuar jogando</button><button class="btn mini sec" data-sim>Parar</button></div>`,
      (d, fechar) => d.querySelector('[data-sim]').onclick = () => { fechar(); document.querySelectorAll('.folha').forEach(x => x.remove()); R.i = R.tentou ? R.i + 1 : R.i; R.fila = R.fila.slice(0, R.i); tela(fimRodada()) });
  }

  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { S.painel = null } });
  if (!CFG.url || !CFG.anonKey) { $app.innerHTML = '<div class="card"><h2>Configuração pendente</h2><p>Falta preencher config.js com o endereço e a chave pública do Supabase.</p></div>' }
  else carregarCatalogo().catch(e => { console.error(e); toast('Não deu para carregar o conteúdo. Confira a internet.') }).then(navegar);
})();
