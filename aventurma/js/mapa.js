// Mapas da trilha da Temporada, com perspectiva e profundidade (2,5D): céu, horizonte, camadas de fundo,
// trilha que afina ao longe, sombras, neblina e um leve movimento de câmera ao inclinar o celular.
// Tudo em SVG desenhado no código, sem imagens externas, para ficar leve no celular.
(function () {
  'use strict';
  const W = 360, H = 480, HOR = 150; // horizonte
  const prof = y => Math.max(0, Math.min(1, (y - HOR) / (H - HOR))); // 0 longe, 1 perto
  const esc = y => .32 + .68 * prof(y);
  const f1 = n => n.toFixed(1);

  // ---- caminho: Catmull-Rom pelos pontos (de perto para longe), amostrado
  const PONTOS = [[172, 474], [272, 430], [104, 352], [258, 286], [128, 228], [214, 186], [176, 160]];
  function amostrar() {
    const P = [PONTOS[0], ...PONTOS, PONTOS[PONTOS.length - 1]]; const out = [];
    for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t;
      const c = j => .5 * ((2 * P[i][j]) + (-P[i - 1][j] + P[i + 1][j]) * t + (2 * P[i - 1][j] - 5 * P[i][j] + 4 * P[i + 1][j] - P[i + 2][j]) * t2 + (-P[i - 1][j] + 3 * P[i][j] - 3 * P[i + 1][j] + P[i + 2][j]) * t3);
      out.push([c(0), c(1)]) }
    out.push(PONTOS[PONTOS.length - 1]);
    // distância "no mundo": trechos longe valem mais (estão comprimidos pela perspectiva)
    let acc = 0; const d = [0]; for (let i = 1; i < out.length; i++) { const [x0, y0] = out[i - 1], [x1, y1] = out[i]; acc += Math.hypot(x1 - x0, y1 - y0) / esc((y0 + y1) / 2); d.push(acc) }
    return out.map((p, i) => ({ x: p[0], y: p[1], f: d[i] / acc }));
  }
  const AM = amostrar();
  const ponto = f => { for (let i = 1; i < AM.length; i++) if (AM[i].f >= f) { const a = AM[i - 1], b = AM[i], t = (f - a.f) / ((b.f - a.f) || 1); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } } return AM[AM.length - 1] };
  // faixa da trilha como polígono (largura cresce perto da câmera)
  function faixa(ate, larg) {
    const pts = AM.filter(p => p.f <= ate + 1e-9); if (ate < 1 && ate > 0) pts.push({ ...ponto(ate), f: ate }); if (pts.length < 2) return '';
    const L = [], R = [];
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let nx = -(b.y - a.y), ny = b.x - a.x; const m = Math.hypot(nx, ny) || 1; nx /= m; ny /= m;
      const w = larg(p.y) / 2; L.push(f1(p.x + nx * w) + ' ' + f1(p.y + ny * w)); R.push(f1(p.x - nx * w) + ' ' + f1(p.y - ny * w)) });
    return 'M' + L.join(' L') + ' L' + R.reverse().join(' L') + ' Z';
  }
  const LARG = y => 5 + 40 * Math.pow(prof(y), 1.25);

  // ---- peças de cenário (desenhadas, com luz vinda do alto à direita)
  const sombra = (x, y, s, w) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1((w || 22) * s)}" ry="${f1((w || 22) * s * .28)}" fill="#000" opacity=".22"/>`;
  function palmeira(x, y, s, vira) { const k = vira ? -1 : 1;
    const folha = (a, c) => { const r = 62 * s, ax = x + k * 14 * s, ay = y - 118 * s, ex = ax + Math.cos(a) * r * k, ey = ay + Math.sin(a) * r;
      return `<path d="M${f1(ax)} ${f1(ay)} Q ${f1((ax + ex) / 2 + 6 * s)} ${f1(Math.min(ay, ey) - 22 * s)} ${f1(ex)} ${f1(ey)} Q ${f1((ax + ex) / 2)} ${f1(Math.min(ay, ey) - 6 * s)} ${f1(ax)} ${f1(ay)}" fill="${c}"/>` };
    return sombra(x + 20 * s, y, s, 40) +
      `<path d="M${f1(x - 5 * s)} ${f1(y)} Q ${f1(x + k * 2 * s)} ${f1(y - 70 * s)} ${f1(x + k * 12 * s)} ${f1(y - 118 * s)} L ${f1(x + k * 18 * s)} ${f1(y - 116 * s)} Q ${f1(x + k * 10 * s)} ${f1(y - 68 * s)} ${f1(x + 6 * s)} ${f1(y)} Z" fill="url(#g-tronco)"/>` +
      [[-2.7, '#2f7a3a'], [-2.2, '#3c9a46'], [-1.5, '#2f8a3c'], [-.8, '#46a84f'], [-.25, '#2f7a3a'], [.35, '#3c9a46'], [2.9, '#2a6e34']].map(([a, c]) => folha(a, c)).join('') +
      `<circle cx="${f1(x + k * 13 * s)}" cy="${f1(y - 112 * s)}" r="${f1(5 * s)}" fill="#6b4a22"/>` }
  function guardaSol(x, y, s, c1, c2) { return sombra(x + 14 * s, y, s, 34) +
    `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x)}" y2="${f1(y - 62 * s)}" stroke="#eee" stroke-width="${f1(3 * s)}"/>
    <path d="M${f1(x - 40 * s)} ${f1(y - 52 * s)} Q ${f1(x)} ${f1(y - 96 * s)} ${f1(x + 40 * s)} ${f1(y - 52 * s)} Z" fill="${c1}"/>
    <path d="M${f1(x - 13 * s)} ${f1(y - 58 * s)} Q ${f1(x)} ${f1(y - 96 * s)} ${f1(x + 13 * s)} ${f1(y - 58 * s)} Z" fill="${c2}"/>` }
  function pinheiro(x, y, s, c) { c = c || '#2d6b3a'; return sombra(x + 8 * s, y, s, 18) +
    `<rect x="${f1(x - 3 * s)}" y="${f1(y - 14 * s)}" width="${f1(6 * s)}" height="${f1(14 * s)}" fill="#5a3b1e"/>` +
    [0, 1, 2].map(i => `<path d="M${f1(x)} ${f1(y - (70 - i * 18) * s)} L ${f1(x + (16 + i * 6) * s)} ${f1(y - (30 - i * 12) * s)} L ${f1(x - (16 + i * 6) * s)} ${f1(y - (30 - i * 12) * s)} Z" fill="${c}"/>`).join('') }
  function arvore(x, y, s, c) { c = c || '#3f8f4a'; return sombra(x + 10 * s, y, s, 26) +
    `<rect x="${f1(x - 4 * s)}" y="${f1(y - 30 * s)}" width="${f1(8 * s)}" height="${f1(30 * s)}" fill="#6b4a22"/>
    <circle cx="${f1(x)}" cy="${f1(y - 44 * s)}" r="${f1(26 * s)}" fill="${c}"/><circle cx="${f1(x + 9 * s)}" cy="${f1(y - 52 * s)}" r="${f1(15 * s)}" fill="#fff" opacity=".12"/>` }
  function samambaia(x, y, s) { return [-1.2, -.7, -.25, .25, .7, 1.2].map((a, i) => { const ex = x + Math.sin(a) * 46 * s, ey = y - Math.cos(a) * 46 * s;
    return `<path d="M${f1(x)} ${f1(y)} Q ${f1(x + Math.sin(a) * 30 * s)} ${f1(y - 40 * s)} ${f1(ex)} ${f1(ey)}" stroke="${i % 2 ? '#2f7d3a' : '#3d9447'}" stroke-width="${f1(7 * s)}" stroke-linecap="round" fill="none" stroke-dasharray="${f1(3 * s)} ${f1(1.2 * s)}"/>` }).join('') }
  function pedra(x, y, s, c) { return sombra(x + 4 * s, y, s, 16) + `<path d="M${f1(x - 16 * s)} ${f1(y)} Q ${f1(x - 14 * s)} ${f1(y - 16 * s)} ${f1(x)} ${f1(y - 18 * s)} Q ${f1(x + 16 * s)} ${f1(y - 14 * s)} ${f1(x + 16 * s)} ${f1(y)} Z" fill="${c || '#8a8f99'}"/><path d="M${f1(x - 6 * s)} ${f1(y - 15 * s)} Q ${f1(x + 6 * s)} ${f1(y - 18 * s)} ${f1(x + 12 * s)} ${f1(y - 10 * s)}" stroke="#fff" stroke-opacity=".3" stroke-width="${f1(2 * s)}" fill="none"/>` }
  // dinossauros em silhueta (como vistos pela neblina)
  function pescocudo(x, y, s, c) { return `<path d="M${f1(x - 60 * s)} ${f1(y - 8 * s)} Q ${f1(x - 30 * s)} ${f1(y - 44 * s)} ${f1(x + 10 * s)} ${f1(y - 40 * s)} Q ${f1(x + 34 * s)} ${f1(y - 40 * s)} ${f1(x + 44 * s)} ${f1(y - 70 * s)} Q ${f1(x + 54 * s)} ${f1(y - 112 * s)} ${f1(x + 70 * s)} ${f1(y - 116 * s)} Q ${f1(x + 82 * s)} ${f1(y - 116 * s)} ${f1(x + 80 * s)} ${f1(y - 108 * s)} Q ${f1(x + 64 * s)} ${f1(y - 104 * s)} ${f1(x + 58 * s)} ${f1(y - 66 * s)} Q ${f1(x + 54 * s)} ${f1(y - 22 * s)} ${f1(x + 30 * s)} ${f1(y - 14 * s)} L ${f1(x + 26 * s)} ${f1(y)} L ${f1(x + 16 * s)} ${f1(y)} L ${f1(x + 14 * s)} ${f1(y - 12 * s)} L ${f1(x - 18 * s)} ${f1(y - 12 * s)} L ${f1(x - 20 * s)} ${f1(y)} L ${f1(x - 30 * s)} ${f1(y)} L ${f1(x - 30 * s)} ${f1(y - 14 * s)} Q ${f1(x - 70 * s)} ${f1(y - 6 * s)} ${f1(x - 96 * s)} ${f1(y - 2 * s)} Z" fill="${c}"/>` }
  function rex(x, y, s, c) { return sombra(x, y, s, 30) + `<path d="M${f1(x - 44 * s)} ${f1(y - 40 * s)} Q ${f1(x - 10 * s)} ${f1(y - 52 * s)} ${f1(x + 8 * s)} ${f1(y - 58 * s)} L ${f1(x + 14 * s)} ${f1(y - 78 * s)} Q ${f1(x + 30 * s)} ${f1(y - 86 * s)} ${f1(x + 44 * s)} ${f1(y - 76 * s)} L ${f1(x + 42 * s)} ${f1(y - 66 * s)} L ${f1(x + 26 * s)} ${f1(y - 64 * s)} Q ${f1(x + 24 * s)} ${f1(y - 50 * s)} ${f1(x + 16 * s)} ${f1(y - 42 * s)} L ${f1(x + 22 * s)} ${f1(y - 38 * s)} L ${f1(x + 14 * s)} ${f1(y - 36 * s)} Q ${f1(x + 8 * s)} ${f1(y - 24 * s)} ${f1(x + 6 * s)} ${f1(y - 18 * s)} L ${f1(x + 12 * s)} ${f1(y)} L ${f1(x)} ${f1(y)} L ${f1(x - 4 * s)} ${f1(y - 18 * s)} L ${f1(x - 12 * s)} ${f1(y - 20 * s)} L ${f1(x - 10 * s)} ${f1(y)} L ${f1(x - 22 * s)} ${f1(y)} L ${f1(x - 22 * s)} ${f1(y - 26 * s)} Q ${f1(x - 50 * s)} ${f1(y - 30 * s)} ${f1(x - 80 * s)} ${f1(y - 22 * s)} Z" fill="${c}"/><circle cx="${f1(x + 30 * s)}" cy="${f1(y - 76 * s)}" r="${f1(1.8 * s)}" fill="#ffd34d"/>` }
  const voador = (x, y, s, c) => `<path d="M${f1(x - 22 * s)} ${f1(y)} Q ${f1(x - 10 * s)} ${f1(y - 10 * s)} ${f1(x)} ${f1(y)} Q ${f1(x + 10 * s)} ${f1(y - 10 * s)} ${f1(x + 22 * s)} ${f1(y)} Q ${f1(x + 10 * s)} ${f1(y - 4 * s)} ${f1(x)} ${f1(y + 3 * s)} Q ${f1(x - 10 * s)} ${f1(y - 4 * s)} ${f1(x - 22 * s)} ${f1(y)} Z" fill="${c}"/>`;
  function roda(x, y, r, s) { const cab = ['#e8553f', '#ffc93c', '#2f6cf0', '#20b56a', '#8a4fd8', '#f08a24', '#e8553f', '#2f6cf0'];
    return `<g class="gira-roda" style="transform-origin:${f1(x)}px ${f1(y)}px"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="none" stroke="#f4f4f8" stroke-width="${f1(3 * s)}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * .82)}" fill="none" stroke="#dfe3ee" stroke-width="${f1(1.5 * s)}"/>
    ${Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x + Math.cos(a) * r)}" y2="${f1(y + Math.sin(a) * r)}" stroke="#e9ecf5" stroke-width="${f1(1 * s)}"/>` }).join('')}
    ${cab.map((c, i) => { const a = i * Math.PI / 4; return `<rect x="${f1(x + Math.cos(a) * r - 6 * s)}" y="${f1(y + Math.sin(a) * r - 2 * s)}" width="${f1(12 * s)}" height="${f1(10 * s)}" rx="${f1(3 * s)}" fill="${c}"/>` }).join('')}</g>
    <path d="M${f1(x - r * .55)} ${f1(y + r + 16 * s)} L ${f1(x)} ${f1(y)} L ${f1(x + r * .55)} ${f1(y + r + 16 * s)}" stroke="#cfd5e3" stroke-width="${f1(4 * s)}" fill="none"/>` }
  function tenda(x, y, s) { return sombra(x + 10 * s, y, s, 52) + `<path d="M${f1(x - 46 * s)} ${f1(y)} L ${f1(x - 46 * s)} ${f1(y - 34 * s)} L ${f1(x + 46 * s)} ${f1(y - 34 * s)} L ${f1(x + 46 * s)} ${f1(y)} Z" fill="#fff"/>
    ${[-46, -23, 0, 23].map(d => `<rect x="${f1(x + d * s)}" y="${f1(y - 34 * s)}" width="${f1(11.5 * s)}" height="${f1(34 * s)}" fill="#e8553f"/>`).join('')}
    <path d="M${f1(x - 52 * s)} ${f1(y - 34 * s)} L ${f1(x)} ${f1(y - 82 * s)} L ${f1(x + 52 * s)} ${f1(y - 34 * s)} Z" fill="#e8553f"/><path d="M${f1(x)} ${f1(y - 82 * s)} L ${f1(x + 52 * s)} ${f1(y - 34 * s)} L ${f1(x + 18 * s)} ${f1(y - 34 * s)} Z" fill="#000" opacity=".15"/>
    <path d="M${f1(x - 10 * s)} ${f1(y)} L ${f1(x - 10 * s)} ${f1(y - 20 * s)} Q ${f1(x)} ${f1(y - 28 * s)} ${f1(x + 10 * s)} ${f1(y - 20 * s)} L ${f1(x + 10 * s)} ${f1(y)} Z" fill="#2a1c3d"/>
    <line x1="${f1(x)}" y1="${f1(y - 82 * s)}" x2="${f1(x)}" y2="${f1(y - 98 * s)}" stroke="#555" stroke-width="${f1(1.5 * s)}"/><path d="M${f1(x)} ${f1(y - 98 * s)} l ${f1(12 * s)} ${f1(4 * s)} l ${f1(-12 * s)} ${f1(4 * s)} Z" fill="#ffc93c"/>` }
  function montanhaRussa(y, cor) { let d = `M-10 ${y}`; for (let x = -10; x <= 200; x += 5) d += ` L ${x} ${f1(y - 34 - Math.sin(x / 22) * 22 - Math.max(0, Math.sin(x / 60)) * 26)}`;
    let sup = ''; for (let x = 0; x <= 200; x += 14) sup += `<line x1="${x}" y1="${y}" x2="${x}" y2="${f1(y - 34 - Math.sin(x / 22) * 22 - Math.max(0, Math.sin(x / 60)) * 26)}" stroke="${cor}" stroke-width="1.2" opacity=".7"/>`;
    return sup + `<path d="${d}" fill="none" stroke="${cor}" stroke-width="3"/>` }
  const luzes = (x1, x2, y, q) => { let s = `<path d="M${x1} ${y} Q ${(x1 + x2) / 2} ${y + q} ${x2} ${y}" stroke="#3a3a48" stroke-width=".8" fill="none"/>`;
    for (let i = 1; i < 12; i++) { const t = i / 12, x = x1 + (x2 - x1) * t, yy = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + q) + t * t * y; s += `<circle class="pisca" style="animation-delay:${(i % 4) * .3}s" cx="${f1(x)}" cy="${f1(yy + 1.5)}" r="2" fill="${['#ffd34d', '#ff7a63', '#7fd0ef'][i % 3]}"/>` } return s };
  const cratera = (x, y, s) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(24 * s)}" ry="${f1(7 * s)}" fill="#5b5f6e"/><ellipse cx="${f1(x + 2 * s)}" cy="${f1(y + 1.5 * s)}" rx="${f1(19 * s)}" ry="${f1(4.8 * s)}" fill="#3f4250"/>`;
  const estrelas = (n, ymax) => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97) % W}" cy="${(i * 53) % ymax}" r="${i % 4 ? .9 : 1.7}" fill="#fff" opacity="${.35 + (i % 5) / 8}"/>`).join('');
  const DEFS_COMUNS = `<linearGradient id="g-tronco" x1="0" x2="1"><stop offset="0" stop-color="#8a6136"/><stop offset="1" stop-color="#5a3b1e"/></linearGradient>
    <linearGradient id="g-nevoa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="g-vinheta" cx=".5" cy=".55" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient>`;

  // camadas: [profundidade de câmera, svg] — 0 = céu (mexe pouco), 1 = primeiro plano (mexe mais)
  const TEMAS = {
    praia: { nome: 'Praia', icone: '🏖️', meta: '🏝️', cor: '#1590b8', cor3: '#dff4fb', fundo: '#eef8fb', festa: ['🐚', '🌊', '⭐', '🐠', '🌴', '🦀'], trilha: ['#c89662', '#8f6236', '#e9c48f'], ouro: '#ffd34d', nevoa: '#fff',
      cena: () => [[0, `<defs><linearGradient id="g-ceu-p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb4f0"/><stop offset="1" stop-color="#dff3ff"/></linearGradient>
        <linearGradient id="g-mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6fae"/><stop offset=".55" stop-color="#1aa3c8"/><stop offset="1" stop-color="#5fd6d6"/></linearGradient>
        <linearGradient id="g-areia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3b4"/><stop offset="1" stop-color="#e0bb7c"/></linearGradient>
        <radialGradient id="g-sol" cx=".82" cy=".1" r=".45"><stop offset="0" stop-color="#fff8d6"/><stop offset=".12" stop-color="#fff2b0" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
        <rect width="${W}" height="${HOR + 2}" fill="url(#g-ceu-p)"/><rect width="${W}" height="${H}" fill="url(#g-sol)"/>
        <path d="M30 60 q 20 -14 44 -4 q 18 -12 34 2 q 16 2 12 10 l -96 0 z M210 92 q 16 -10 34 -2 q 14 -8 26 4 l -64 0 z" fill="#fff" opacity=".85"/>`],
        [.15, `<path d="M220 ${HOR} q 30 -16 60 -12 q 26 -4 44 12 z" fill="#4f7f74" opacity=".75"/>${palmeira(262, HOR - 6, .16)}${palmeira(290, HOR - 8, .13, true)}
        <rect y="${HOR}" width="${W}" height="70" fill="url(#g-mar)"/>
        ${[0, 1, 2, 3, 4].map(i => { const y = HOR + 6 + i * i * 2.6; return `<path d="M0 ${f1(y)} ${Array.from({ length: 10 }, (_, k) => `q ${18} ${f1(-1.5 - i)} 36 0`).join(' ')}" stroke="#fff" stroke-opacity="${.25 + i * .1}" stroke-width="${f1(.6 + i * .5)}" fill="none"/>` }).join('')}
        <path d="M70 ${HOR + 14} l 10 0 l -4 5 l -9 0 z M75 ${HOR + 14} l 0 -16 l 9 13 z" fill="#fff"/><path d="M75 ${HOR - 2} l -7 13 l 7 0 z" fill="#e8553f"/>`],
        [.5, `<path d="M0 ${HOR + 66} Q 90 ${HOR + 58} 180 ${HOR + 68} T ${W} ${HOR + 62} L ${W} ${H} L 0 ${H} Z" fill="url(#g-areia)"/>
        <path d="M0 ${HOR + 66} Q 90 ${HOR + 58} 180 ${HOR + 68} T ${W} ${HOR + 62}" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>
        <path d="M0 ${HOR + 70} Q 90 ${HOR + 62} 180 ${HOR + 72} T ${W} ${HOR + 66} L ${W} ${HOR + 78} Q 180 ${HOR + 84} 0 ${HOR + 80} Z" fill="#d9b679" opacity=".55"/>
        ${guardaSol(312, 262, esc(262), '#e8553f', '#fff')}${guardaSol(52, 236, esc(236), '#2f6cf0', '#ffc93c')}${pedra(196, 330, esc(330), '#b49b7a')}`],
        [1, `${palmeira(334, 470, 1.05, true)}${palmeira(26, 410, .82)}${guardaSol(70, 466, .95, '#20b56a', '#fff')}
        <path d="M40 470 l 6 -8 l 6 8 z M206 452 q 6 -8 12 0 z" fill="#f2c6b4"/>`]] },
    parque: { nome: 'Parque de diversões', icone: '🎡', meta: '🎪', cor: '#7a3fc4', cor3: '#efe6fb', fundo: '#fff4ea', festa: ['🎈', '🍿', '🎟️', '✨', '🍭', '🎉'], trilha: ['#d98a6a', '#a85a3f', '#f3c2a8'], ouro: '#ffd34d', nevoa: '#ffe6cf',
      cena: () => [[0, `<defs><linearGradient id="g-ceu-q" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b6fd6"/><stop offset=".55" stop-color="#f6a37a"/><stop offset="1" stop-color="#ffe0b8"/></linearGradient>
        <linearGradient id="g-grama" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ccf74"/><stop offset="1" stop-color="#4f9a46"/></linearGradient>
        <radialGradient id="g-sol-q" cx=".2" cy=".3" r=".4"><stop offset="0" stop-color="#fff1c9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
        <rect width="${W}" height="${HOR + 2}" fill="url(#g-ceu-q)"/><rect width="${W}" height="${HOR}" fill="url(#g-sol-q)"/>`],
        [.12, `<path d="M0 ${HOR} L 0 ${HOR - 18} l 14 0 l 0 -10 l 16 0 l 0 16 l 20 0 l 0 -24 l 18 0 l 0 22 l 26 0 l 0 -12 l 14 0 l 0 18 L 140 ${HOR} Z" fill="#7a6fa8" opacity=".55"/>
        ${montanhaRussa(HOR + 4, '#5c4f86')}${roda(268, 92, 56, .9)}`],
        [.45, `<rect y="${HOR}" width="${W}" height="${H - HOR}" fill="url(#g-grama)"/>
        ${luzes(20, 150, 168, 18)}${luzes(200, 345, 176, 16)}
        ${arvore(338, 214, esc(214), '#3f8a46')}${arvore(18, 250, esc(250), '#4a9a4f')}${tenda(66, 222, esc(222) * .95)}`],
        [1, `${arvore(342, 452, 1.15, '#3b8442')}${tenda(300, 330, esc(330) * .95)}
        <g>${sombra(42, 470, 1, 18)}<line x1="42" y1="470" x2="42" y2="404" stroke="#ccc" stroke-width="2"/>${['#e8553f', '#ffc93c', '#2f6cf0'].map((c, i) => `<ellipse cx="${30 + i * 12}" cy="${392 - (i % 2) * 10}" rx="10" ry="13" fill="${c}"/><line x1="${30 + i * 12}" y1="${405 - (i % 2) * 10}" x2="42" y2="440" stroke="#bbb"/>`).join('')}</g>`]] },
    floresta: { nome: 'Mata dos dinossauros', icone: '🦕', meta: '🌋', cor: '#2f7a3a', cor3: '#e3f0dc', fundo: '#f1f6ea', festa: ['🦕', '🍃', '🌿', '🥚', '🦖', '🌋'], trilha: ['#a57a4f', '#6d4a2a', '#cfa676'], ouro: '#ffd34d', nevoa: '#e6f2dc',
      cena: () => [[0, `<defs><linearGradient id="g-ceu-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb9b0"/><stop offset="1" stop-color="#e8efd8"/></linearGradient>
        <linearGradient id="g-chao-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fa65a"/><stop offset="1" stop-color="#3d6e33"/></linearGradient>
        <linearGradient id="g-lava" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf5c"/><stop offset="1" stop-color="#e8553f"/></linearGradient></defs>
        <rect width="${W}" height="${HOR + 2}" fill="url(#g-ceu-d)"/>
        <g class="fumaca"><circle cx="270" cy="40" r="16" fill="#9aa39a" opacity=".55"/><circle cx="284" cy="24" r="20" fill="#a9b1a8" opacity=".45"/><circle cx="300" cy="8" r="24" fill="#b8beb6" opacity=".35"/></g>
        ${voador(90, 50, .8, '#4d5d57')}${voador(130, 70, .55, '#5d6d67')}`],
        [.12, `<path d="M190 ${HOR} L 250 66 L 270 60 L 290 66 L 350 ${HOR} Z" fill="#6c7a72"/><path d="M250 66 L 270 60 L 290 66 L 282 80 L 262 82 Z" fill="url(#g-lava)"/><path d="M262 82 L 256 110 L 266 96 L 270 120 L 276 92" stroke="#e8553f" stroke-width="2.5" fill="none" opacity=".8"/>
        <path d="M0 ${HOR} Q 30 ${HOR - 30} 60 ${HOR - 14} Q 90 ${HOR - 36} 130 ${HOR - 12} Q 160 ${HOR - 28} 200 ${HOR} Z" fill="#5f7d62" opacity=".8"/>
        ${pescocudo(96, HOR + 2, .62, '#56705c')}`],
        [.45, `<rect y="${HOR}" width="${W}" height="${H - HOR}" fill="url(#g-chao-d)"/>
        <path d="M${W} ${HOR + 20} C 300 ${HOR + 60}, 350 ${HOR + 120}, 310 ${HOR + 190} S 340 ${H - 40}, 300 ${H} L ${W} ${H} Z" fill="#4f9bb8" opacity=".85"/>
        ${pinheiro(20, 214, esc(214), '#2f5f37')}${pinheiro(48, 200, esc(200), '#386c3f')}${pescocudo(300, 232, esc(232) * .9, '#4a6a50')}${pedra(200, 318, esc(318), '#7a7f73')}`],
        [1, `${rex(64, 444, 1.05, '#3e5a40')}${samambaia(330, 470, 1.2)}${samambaia(14, 330, .8)}${pinheiro(348, 360, esc(360), '#2a5a33')}`]] },
    espaco: { nome: 'Espaço', icone: '🚀', meta: '🌍', cor: '#7d8bff', cor3: '#252d5c', fundo: '#0f1433', escuro: true, festa: ['⭐', '🌟', '🪐', '☄️', '✨', '👽'], trilha: ['#4c5bd8', '#2b318f', '#9fb0ff'], ouro: '#ffe066', nevoa: '#3a2c7a', brilho: true,
      cena: () => [[0, `<defs><linearGradient id="g-esp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f2e"/><stop offset="1" stop-color="#3a2878"/></linearGradient>
        <radialGradient id="g-planeta" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".6" stop-color="#e08a4a"/><stop offset="1" stop-color="#6b2f22"/></radialGradient>
        <radialGradient id="g-terra" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#9fe0ff"/><stop offset=".6" stop-color="#2f6cf0"/><stop offset="1" stop-color="#132a6b"/></radialGradient>
        <linearGradient id="g-lua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ea3b3"/><stop offset="1" stop-color="#5d6172"/></linearGradient></defs>
        <rect width="${W}" height="${H}" fill="url(#g-esp)"/>${estrelas(70, HOR)}
        <path d="M0 40 Q 120 90 360 20" stroke="#8a7cff" stroke-width="40" opacity=".08" fill="none"/>`],
        [.1, `<ellipse cx="280" cy="76" rx="74" ry="14" fill="none" stroke="#f3c99a" stroke-width="5" opacity=".7" transform="rotate(-14 280 76)"/><circle cx="280" cy="76" r="44" fill="url(#g-planeta)"/>
        <path d="M206 92 A 74 14 -14 0 0 354 58" fill="none" stroke="#f3c99a" stroke-width="5" opacity=".9"/>
        <circle cx="62" cy="58" r="18" fill="url(#g-terra)"/><path d="M52 52 q 6 -6 12 0 q -2 8 -10 6 z" fill="#3fb26a" opacity=".85"/>`],
        [.45, `<path d="M0 ${HOR + 6} Q 90 ${HOR - 8} 180 ${HOR + 4} T ${W} ${HOR} L ${W} ${H} L 0 ${H} Z" fill="url(#g-lua)"/>
        ${cratera(60, 210, esc(210))}${cratera(300, 240, esc(240))}${cratera(170, 330, esc(330))}
        <g transform="translate(318 214) scale(${f1(esc(214))})">${sombra(0, 0, 1, 16)}<path d="M-8 0 L -8 -40 Q 0 -62 8 -40 L 8 0 Z" fill="#eef1f8"/><circle cy="-30" r="4" fill="#2f6cf0"/><path d="M-8 0 l -8 6 l 8 -14 z M8 0 l 8 6 l -8 -14 z" fill="#e8553f"/></g>`],
        [1, `${pedra(30, 452, 1.1, '#7a7e8e')}${pedra(332, 410, .9, '#6d7181')}${cratera(300, 470, 1.1)}
        <g transform="translate(38 360)">${sombra(0, 0, .8, 16)}<line x1="0" y1="0" x2="0" y2="-46" stroke="#ccd" stroke-width="2"/><rect x="0" y="-46" width="26" height="16" fill="#ffc93c"/><path d="M4 -42 l 6 4 l -6 4 z" fill="#2f6cf0"/></g>`]] }
  };
  // arte realista opcional: quando existir img/mapas/<tema>.webp, ela entra por cima do cenário desenhado
  // (se a imagem não carregar, o desenho continua aparecendo por baixo)
  const FOTOS = (window.TURMA_MAPAS_FOTO || []);
  FOTOS.forEach(k => { if (TEMAS[k]) TEMAS[k].foto = `img/mapas/${k}.webp?v=1` });
  const tema = t => TEMAS[t] ? t : 'praia';
  const PARADAS = [[0, '🏁', 'Largada'], [.25, '🥉', 'Bronze'], [.5, '🥈', 'Prata'], [.75, '🥇', 'Ouro'], [1, '🏆', 'Pódio']];

  // progresso: fração do caminho (0 a 1); o Pódio fica no fim (80% da meta da turma)
  function mapa(opts) {
    const k = tema(opts.tema), t = TEMAS[k]; const f = Math.max(0, Math.min(1, opts.fracao || 0)); const [cTr, cBorda, cLuz] = t.trilha;
    const camadas = t.cena();
    const trilha = `<path d="${faixa(1, y => LARG(y) + 5)}" fill="${cBorda}"/><path d="${faixa(1, LARG)}" fill="${cTr}"/>
      <path d="${faixa(1, y => LARG(y) * .16)}" fill="${cLuz}" opacity=".55"/>
      ${f > 0 ? `<path d="${faixa(f, y => LARG(y) * .52)}" fill="${t.ouro}" opacity=".95" ${t.brilho ? 'filter="url(#g-brilho)"' : ''}/>` : ''}`;
    const marcos = PARADAS.map(([p, ic, nome], i) => { const pt = ponto(p), s = Math.max(.6, esc(pt.y)), on = f >= p - 1e-9 && i > 0;
      return `<g class="parada ${on ? 'on' : ''}" transform="translate(${f1(pt.x)} ${f1(pt.y)}) scale(${s.toFixed(3)})">
        ${sombra(4, 2, 1, 20)}<line x1="0" y1="0" x2="0" y2="-30" stroke="#5a5f6e" stroke-width="3"/>
        <g transform="translate(0 -46)"><circle r="20" fill="#fff" stroke="${on ? '#ffc93c' : '#d5dbea'}" stroke-width="5"/>
        <text font-size="${i === 4 ? 22 : 20}" text-anchor="middle" dominant-baseline="central" ${on || i === 0 ? '' : 'opacity=".45"'}>${ic}</text></g>
        <g transform="translate(0 14)"><rect x="-28" y="-9" width="56" height="18" rx="9" fill="rgba(24,32,58,.78)"/><text font-size="11" font-weight="800" fill="#fff" text-anchor="middle" dominant-baseline="central" font-family="Nunito,sans-serif">${nome}</text></g></g>` }).join('');
    const pm = ponto(f), sm = Math.max(.62, esc(pm.y));
    const masc = `<g class="mapa-masc" transform="translate(${f1(pm.x)} ${f1(pm.y)}) scale(${(sm * 1.05).toFixed(3)})">${sombra(0, 0, 1, 20)}<g class="mapa-pula"><g transform="translate(0 -30)"><circle r="23" fill="#fff" stroke="#2f6cf0" stroke-width="4"/><text font-size="27" text-anchor="middle" dominant-baseline="central">${opts.mascote || '⭐'}</text></g></g></g>`;
    // a trilha fica entre o fundo (camadas 0 e .1x) e o primeiro plano (camada 1)
    const fundo = camadas.filter(c => c[0] < 1), frente = camadas.filter(c => c[0] >= 1);
    const cam = c => `<g class="cam" data-d="${c[0]}">${c[1]}</g>`;
    return `<div class="mapa" data-fracao="${f}" data-tema="${k}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.rotulo || 'Mapa da trilha'}">
      <defs>${DEFS_COMUNS}<linearGradient id="g-neb-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.nevoa}" stop-opacity="0"/><stop offset=".45" stop-color="${t.nevoa}" stop-opacity="${t.brilho ? .25 : .45}"/><stop offset="1" stop-color="${t.nevoa}" stop-opacity="0"/></linearGradient><filter id="g-brilho" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <g class="palco">${fundo.map(cam).join('')}
      ${t.foto ? `<g class="cam" data-d=".15"><image href="${t.foto}" x="-12" y="-12" width="${W + 24}" height="${H + 24}" preserveAspectRatio="xMidYMid slice"/></g>` : ''}
      <g class="cam" data-d=".6">${trilha}${marcos}${masc}</g>
      ${t.foto ? '' : frente.map(cam).join('')}
      <rect x="-20" y="${HOR - 30}" width="${W + 40}" height="80" fill="url(#g-neb-${k})" pointer-events="none"/>
      <rect x="-20" y="-20" width="${W + 40}" height="${H + 40}" fill="url(#g-vinheta)" pointer-events="none"/></g>
      <text x="${f1(ponto(1).x)}" y="${f1(ponto(1).y - 40)}" font-size="16" text-anchor="middle" opacity=".9">${t.meta}</text>
    </svg></div>`;
  }

  // cenário do tema para o fundo das telas da criança (sem trilha), com as mesmas camadas do mapa
  function cenario(k) { k = tema(k); const t = TEMAS[k];
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <defs>${DEFS_COMUNS}<linearGradient id="g-neb2-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.nevoa}" stop-opacity="0"/><stop offset=".45" stop-color="${t.nevoa}" stop-opacity="${t.brilho ? .25 : .45}"/><stop offset="1" stop-color="${t.nevoa}" stop-opacity="0"/></linearGradient></defs>
      <g class="palco">${t.cena().map(c => `<g class="cam" data-d="${c[0]}">${c[1]}</g>`).join('')}
      <rect x="-20" y="${HOR - 30}" width="${W + 40}" height="80" fill="url(#g-neb2-${k})"/></g></svg>` }

  // câmera: leve paralaxe ao inclinar o celular ou mover o dedo/mouse (desligada com "reduzir movimento")
  let ligado = false, alvo = [0, 0], atual = [0, 0], raf = 0;
  function animar() { atual = atual.map((v, i) => v + (alvo[i] - v) * .08);
    document.querySelectorAll('.mapa .cam, #cenario .cam').forEach(g => { const d = +g.dataset.d; g.setAttribute('transform', `translate(${f1(atual[0] * d * 9)} ${f1(atual[1] * d * 6)})`) });
    raf = Math.abs(alvo[0] - atual[0]) + Math.abs(alvo[1] - atual[1]) > .002 ? requestAnimationFrame(animar) : 0 }
  const mover = (x, y) => { alvo = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))]; if (!raf) raf = requestAnimationFrame(animar) };
  function ligarCamera() {
    if (ligado || matchMedia('(prefers-reduced-motion: reduce)').matches) return; ligado = true;
    addEventListener('deviceorientation', e => { if (e.gamma == null) return; mover(-e.gamma / 25, -(e.beta - 45) / 35) }, { passive: true });
    addEventListener('pointermove', e => { const m = (e.target.closest && e.target.closest('.mapa')) || document.getElementById('cenario'); if (!m) return; const r = m.closest('#cenario') || m.id === 'cenario' ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : m.getBoundingClientRect(); mover(-((e.clientX - r.left) / r.width - .5) * 2, -((e.clientY - r.top) / r.height - .5) * 2) }, { passive: true });
  }
  // mantido por compatibilidade: as posições agora são calculadas na hora de desenhar
  function posicionar() { ligarCamera() }
  window.MAPA = { TEMAS, mapa, cenario, posicionar, tema, ligarCamera };
})();
