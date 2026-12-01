// Mapas ilustrados da trilha da Olimpíada. Um caminho só, com quatro ambientes. Tudo em SVG, sem imagens externas.
(function () {
  'use strict';
  const CAMINHO = 'M 70 445 C 170 475, 305 435, 288 372 C 272 312, 92 334, 80 272 C 68 210, 282 232, 288 172 C 294 112, 110 132, 108 80 C 106 42, 196 30, 272 44';
  const PARADAS = [[0, '🏁', 'Largada'], [.25, '🥉', 'Bronze'], [.5, '🥈', 'Prata'], [.75, '🥇', 'Ouro'], [1, '🏆', 'Pódio']];
  const e = (x, y, s, t, extra) => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="middle" dominant-baseline="central" ${extra || ''}>${t}</text>`;
  const TEMAS = {
    praia: { nome: 'Praia', icone: '🏖️', meta: '🏝️', estrada: '#e2b878', borda: '#c8924f', faixa: '#fff6e0',
      fundo: `<defs><linearGradient id="g-praia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe9ff"/><stop offset=".16" stop-color="#bfe9ff"/><stop offset=".16" stop-color="#4cb7e6"/><stop offset=".3" stop-color="#7fd0ef"/><stop offset=".3" stop-color="#f7e3ad"/><stop offset="1" stop-color="#f3d58f"/></linearGradient></defs>
        <rect width="360" height="480" fill="url(#g-praia)"/>
        <path d="M0 140 Q 40 128 80 140 T 160 140 T 240 140 T 320 140 T 400 140" stroke="#fff" stroke-width="4" fill="none" opacity=".7"/>
        <path d="M0 105 Q 30 97 60 105 T 120 105 T 180 105" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/>
        <path d="M200 95 Q 230 87 260 95 T 320 95 T 380 95" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/>
        ${e(330, 26, 34, '☀️')}${e(44, 112, 28, '⛵')}${e(320, 120, 22, '🐬')}${e(195, 118, 18, '🐠')}
        ${e(32, 210, 34, '🌴')}${e(330, 245, 36, '🌴')}${e(34, 380, 30, '⛱️')}${e(330, 455, 26, '🦀')}${e(185, 300, 22, '🐚')}${e(326, 330, 24, '🏐')}${e(40, 300, 22, '🩴')}${e(190, 410, 22, '🏰')}` },
    parque: { nome: 'Parque de diversões', icone: '🎡', meta: '🎪', estrada: '#f4e2b8', borda: '#d7b979', faixa: '#ff8a5c',
      fundo: `<rect width="360" height="480" fill="#a6e08f"/>
        <circle cx="60" cy="380" r="70" fill="#97d480"/><circle cx="310" cy="230" r="80" fill="#97d480"/><circle cx="180" cy="40" r="60" fill="#b4e89e"/>
        <path d="M200 300 q 30 -40 60 0 q 30 -40 60 0" stroke="#e8553f" stroke-width="4" fill="none" opacity=".55"/>
        ${e(320, 110, 46, '🎡')}${e(36, 200, 38, '🎢')}${e(326, 300, 34, '🎠')}${e(42, 360, 32, '🎪')}${e(190, 305, 26, '🍿')}${e(330, 455, 26, '🍭')}
        ${e(30, 40, 26, '🎈')}${e(55, 25, 22, '🎈')}${e(185, 415, 24, '🎟️')}${e(330, 25, 22, '🎆')}` },
    floresta: { nome: 'Floresta', icone: '🌳', meta: '🏡', estrada: '#c89a62', borda: '#9b6d3a', faixa: '#f5e1c0',
      fundo: `<rect width="360" height="480" fill="#7dc47c"/>
        <path d="M360 0 C 300 90, 360 160, 330 240 S 360 400, 300 480 L 360 480 Z" fill="#5bb4e0" opacity=".85"/>
        <circle cx="70" cy="140" r="60" fill="#6ab56a"/><circle cx="200" cy="420" r="50" fill="#6ab56a"/>
        ${e(30, 40, 34, '🌲')}${e(60, 30, 28, '🌲')}${e(34, 200, 36, '🌳')}${e(40, 360, 34, '🌲')}${e(330, 455, 24, '🍄')}${e(186, 300, 24, '🦊')}
        ${e(340, 140, 24, '🐟')}${e(325, 330, 24, '🦆')}${e(190, 410, 26, '🌸')}${e(185, 130, 22, '🐿️')}${e(330, 30, 26, '🦉')}` },
    espaco: { nome: 'Espaço', icone: '🚀', meta: '🌍', estrada: '#6a5ad8', borda: '#4a3cb0', faixa: '#ffe066',
      fundo: `<defs><linearGradient id="g-esp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14183d"/><stop offset="1" stop-color="#3a2878"/></linearGradient></defs>
        <rect width="360" height="480" fill="url(#g-esp)"/>
        ${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 360}" cy="${(i * 53) % 480}" r="${i % 3 ? 1.2 : 2}" fill="#fff" opacity="${.4 + (i % 5) / 10}"/>`).join('')}
        ${e(320, 120, 44, '🪐')}${e(36, 200, 34, '🌙')}${e(330, 300, 30, '🛸')}${e(40, 370, 28, '☄️')}${e(330, 455, 24, '👽')}${e(186, 300, 22, '⭐')}${e(40, 35, 22, '✨')}${e(190, 410, 22, '🛰️')}` }
  };
  const tema = t => TEMAS[t] ? t : 'praia';
  // progresso: fração do caminho (0 a 1); o Pódio fica no fim (80% da meta do time)
  function mapa(opts) {
    const t = TEMAS[tema(opts.tema)]; const f = Math.max(0, Math.min(1, opts.fracao || 0)); const pc = (f * 100).toFixed(2);
    return `<div class="mapa" data-fracao="${f}"><svg viewBox="0 0 360 480" role="img" aria-label="${opts.rotulo || 'Mapa da trilha'}">
      ${t.fundo}
      <path d="${CAMINHO}" fill="none" stroke="${t.borda}" stroke-width="30" stroke-linecap="round"/>
      <path d="${CAMINHO}" fill="none" stroke="${t.estrada}" stroke-width="24" stroke-linecap="round"/>
      <path d="${CAMINHO}" fill="none" stroke="${t.faixa}" stroke-width="3" stroke-dasharray="8 10" stroke-linecap="round" opacity=".9"/>
      <path class="mapa-feito" d="${CAMINHO}" pathLength="100" fill="none" stroke="#ffc93c" stroke-width="12" stroke-linecap="round" stroke-dasharray="${pc} 200" opacity=".95"/>
      ${PARADAS.map(([p, ic, nome], i) => `<g class="parada ${f >= p - 1e-9 && i > 0 ? 'on' : ''}" data-f="${p}">
        <circle r="19" fill="#fff" stroke="${f >= p - 1e-9 && i > 0 ? '#ffc93c' : '#d5dbea'}" stroke-width="5"/>
        <text font-size="${i === 4 ? 22 : 20}" text-anchor="middle" dominant-baseline="central" ${f >= p - 1e-9 || i === 0 ? '' : 'opacity=".45"'}>${ic}</text>
        <g transform="translate(0 31)"><rect x="-27" y="-9" width="54" height="18" rx="9" fill="rgba(24,32,58,.72)"/><text font-size="11" font-weight="800" fill="#fff" text-anchor="middle" dominant-baseline="central" font-family="Nunito,sans-serif">${nome}</text></g></g>`).join('')}
      <g class="mapa-masc" data-f="${f}"><g class="mapa-pula"><circle r="22" fill="#fff" stroke="#2f6cf0" stroke-width="4"/><text font-size="26" text-anchor="middle" dominant-baseline="central">${opts.mascote || '⭐'}</text></g></g>
    </svg></div>`;
  }
  // posiciona paradas e mascote no caminho (precisa do SVG na página)
  function posicionar(raiz) {
    (raiz || document).querySelectorAll('.mapa svg').forEach(svg => {
      const p = svg.querySelector('.mapa-feito'); if (!p) return; const L = p.getTotalLength();
      svg.querySelectorAll('[data-f]').forEach(g => { const pt = p.getPointAtLength(L * +g.dataset.f); g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`) });
    });
  }
  window.MAPA = { TEMAS, mapa, posicionar, tema };
})();
