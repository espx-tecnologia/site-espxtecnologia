// Ventura, a Guia do Aventurma: exploradora brasileira de uns 17 anos, cabelo longo ondulado caramelo, lenço vinho, tênis preto, bússola
// e mochila cheia de emblemas (um de cada turma). Desenhada em SVG com partes móveis e animada por CSS.
// Poses: parada (respira e pisca), acena, comemora, encoraja, aplaude, emblema (guarda o emblema na mochila).
(function () {
  'use strict';
  const PELE = '#e9b48d', PELE2 = '#d49a70', CAB = '#a8703a', CAB2 = '#8a5a2c', LUZ = '#e0ad62', VINHO = '#7a1f2e';
  const braco = (lado) => { const x = lado === 'e' ? 62 : 98;
    return `<g class="v-braco v-braco-${lado}" style="transform-origin:${x}px 108px">
      <rect x="${x - 6}" y="104" width="12" height="24" rx="6" fill="#6f7d45"/>
      <rect x="${x - 5}" y="124" width="10" height="24" rx="5" fill="${PELE}"/>
      <circle cx="${x}" cy="150" r="6.5" fill="${PELE}"/><path d="M${x - 3} 146 q 3 -4 6 0" stroke="${PELE2}" stroke-width="1.2" fill="none" class="v-polegar"/></g>` };
  const perna = (lado) => { const x = lado === 'e' ? 71 : 89, k = lado === 'e' ? -1 : 1;
    return `<g class="v-perna v-perna-${lado}" style="transform-origin:${x}px 160px">
      <rect x="${x - 6.5}" y="158" width="13" height="38" rx="5" fill="${lado === 'e' ? '#b49a6a' : '#a88e5f'}"/>
      <rect x="${x - 8.5}" y="193" width="17" height="11" rx="5" fill="#1d1d22"/>
      <path d="M${x - 4} 201 l3 -5 M${x} 201 l3 -5 M${x + 4} 201 l2.5 -4.2" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="${x - 9}" y="202.5" width="18" height="3" rx="1.5" fill="#f4f4f4"/></g>` };
  const EMBLEMAS = [['#e8553f', '★'], ['#2f6cf0', '◆'], ['#20b56a', '●'], ['#ffc93c', '▲'], ['#8a4fd8', '♥']];
  function svg(opts) {
    opts = opts || {}; const tam = opts.tam || 120, pose = opts.pose || 'parada';
    const emb = EMBLEMAS.map(([c, s], i) => { const x = i % 2 ? 112 : 48, y = 112 + i * 9;
      return `<g><circle cx="${x}" cy="${y}" r="5.5" fill="${c}" stroke="#fff" stroke-width="1.4"/><text x="${x}" y="${y + .5}" font-size="6" fill="#fff" text-anchor="middle" dominant-baseline="central">${s}</text></g>` }).join('');
    return `<svg class="ventura v-${pose}" viewBox="0 0 160 220" width="${tam}" height="${Math.round(tam * 220 / 160)}" role="img" aria-label="Ventura, a guia da turma">
      <defs><radialGradient id="v-rosto" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#f4c9a6"/><stop offset="1" stop-color="${PELE}"/></radialGradient>
        <linearGradient id="v-cabelo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c08646"/><stop offset=".5" stop-color="${CAB}"/><stop offset="1" stop-color="${CAB2}"/></linearGradient>
        <linearGradient id="v-colete" x1="0" x2="1"><stop offset="0" stop-color="#7d8b50"/><stop offset="1" stop-color="#5f6c3a"/></linearGradient></defs>
      <ellipse class="v-sombra" cx="80" cy="212" rx="34" ry="6" fill="#000" opacity=".18"/>
      <g class="v-tudo">
        <!-- mochila com emblemas (atrás do corpo) -->
        <g class="v-mochila"><rect x="44" y="98" width="72" height="62" rx="14" fill="#d9752b"/><rect x="44" y="98" width="72" height="20" rx="10" fill="#b8601f"/>
          <rect x="50" y="88" width="60" height="14" rx="7" fill="#2b8a8a"/><rect x="50" y="93" width="60" height="3" fill="#237373"/>${emb}</g>
        <!-- cabelo longo e ondulado, castanho-claro caramelo com reflexos dourados -->
        <g class="v-cabelo-tras"><path d="M56 50 Q46 72 52 92 Q44 108 52 124 Q46 138 58 146 Q66 140 64 128 L96 128 Q94 140 102 146 Q114 138 108 124 Q116 108 108 92 Q114 72 104 50 Q80 26 56 50 Z" fill="url(#v-cabelo)"/>
          <path d="M54 76 q-4 10 2 20 q-6 10 0 22 M106 76 q4 10 -2 20 q6 10 0 22" stroke="${LUZ}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>
          <path d="M58 104 q-5 12 2 24 M102 104 q5 12 -2 24" stroke="${CAB2}" stroke-width="2" fill="none" stroke-linecap="round"/></g>
        ${perna('e')}${perna('d')}
        <!-- corpo: camiseta, colete, cinto, alça e bússola -->
        <path d="M62 104 Q80 98 98 104 L97 162 L63 162 Z" fill="#f2ede2"/>
        <path d="M62 104 Q68 101 72 102 L74 162 L63 162 Z M98 104 Q92 101 88 102 L86 162 L97 162 Z" fill="url(#v-colete)"/>
        <rect x="66" y="122" width="7" height="7" rx="1.5" fill="#5f6c3a" stroke="#4d5830" stroke-width=".8"/><rect x="87" y="140" width="8" height="8" rx="1.5" fill="#5f6c3a" stroke="#4d5830" stroke-width=".8"/>
        <rect x="63" y="156" width="34" height="7" rx="2" fill="#5a3a22"/><rect x="77" y="156" width="7" height="7" rx="1.5" fill="#d9a441"/>
        <path d="M95 106 L68 156" stroke="#6b4423" stroke-width="3.5" stroke-linecap="round"/>
        <g class="v-bussola"><circle cx="82" cy="132" r="7.5" fill="#d9a441"/><circle cx="82" cy="132" r="5.5" fill="#fdf6e3"/><path d="M82 128 L83.4 132 L82 136 L80.6 132 Z" fill="#e8553f"/><path d="M82 132 L83.4 132 L82 136 L80.6 132 Z" fill="#33415c"/></g>
        <!-- cabeça -->
        <g class="v-cabeca" style="transform-origin:80px 100px">
          <rect x="74" y="90" width="12" height="14" rx="4" fill="${PELE2}"/>
          <path d="M66 100 Q80 110 94 100 L92 106 Q80 114 68 106 Z" fill="${VINHO}"/><path d="M76 106 L80 117 L84 106 Z" fill="#5e1622"/>
          <circle cx="57.5" cy="74" r="4.5" fill="${PELE2}"/><circle cx="102.5" cy="74" r="4.5" fill="${PELE2}"/><circle cx="57.5" cy="80" r="1.5" fill="#ffc93c"/><circle cx="102.5" cy="80" r="1.5" fill="#ffc93c"/>
          <ellipse cx="80" cy="72" rx="21.5" ry="24" fill="url(#v-rosto)"/>
          <!-- franja de lado e mechas onduladas emoldurando o rosto -->
          <path d="M57 74 Q53 46 80 42 Q106 42 104 70 Q100 58 90 54 Q84 60 70 58 Q62 60 57 74 Z" fill="url(#v-cabelo)"/>
          <path d="M70 50 q8 -4 18 0 M92 50 q6 2 9 10" stroke="${LUZ}" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M58 64 q-6 10 -1 20 q-5 8 1 16" stroke="${CAB}" stroke-width="6" fill="none" stroke-linecap="round"/>
          <path d="M102 64 q6 10 1 20 q5 8 -1 16" stroke="${CAB}" stroke-width="6" fill="none" stroke-linecap="round"/>
          <path d="M57 70 q-4 8 0 14 M103 70 q4 8 0 14" stroke="${LUZ}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
          <path d="M66 64 q6 -3 11 -.5 M83 63.5 q5 -2.5 11 .5" stroke="${CAB2}" stroke-width="2" stroke-linecap="round" fill="none" class="v-sobrancelhas"/>
          <g class="v-olhos" style="transform-origin:80px 72px"><ellipse cx="72" cy="72" rx="3.9" ry="4.5" fill="#fff"/><ellipse cx="88" cy="72" rx="3.9" ry="4.5" fill="#fff"/>
            <circle cx="72.6" cy="72.6" r="2.8" fill="#6b3f1f"/><circle cx="88.6" cy="72.6" r="2.8" fill="#6b3f1f"/><circle cx="72.6" cy="72.6" r="1.3" fill="#2a1a10"/><circle cx="88.6" cy="72.6" r="1.3" fill="#2a1a10"/><circle cx="73.7" cy="71.3" r=".9" fill="#fff"/><circle cx="89.7" cy="71.3" r=".9" fill="#fff"/>
            <path d="M67.8 68.4 q4 -2.2 8.2 0 M83.8 68.4 q4 -2.2 8.2 0" stroke="#3a2316" stroke-width="1" fill="none"/></g>
          <path d="M79 76 q1.5 4 -1 5.2" stroke="${PELE2}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
          <circle cx="67.5" cy="81" r="3.8" fill="#e0806f" opacity=".35"/><circle cx="92.5" cy="81" r="3.8" fill="#e0806f" opacity=".35"/>
          <!-- sorriso largo (com dentes) e boca bem aberta de alegria -->
          <g class="v-boca v-boca-sorri"><path d="M70.5 84 Q80 94 89.5 84 Z" fill="#7a2e22"/><path d="M72.5 84.6 Q80 87 87.5 84.6 L87 86 Q80 88.2 73 86 Z" fill="#fff"/></g>
          <g class="v-boca v-boca-aberta"><path d="M70 83 Q80 100 90 83 Z" fill="#7a2e22"/><path d="M72.5 84 Q80 86.5 87.5 84 L87 85.8 Q80 88 73 85.8 Z" fill="#fff"/><ellipse cx="80" cy="92.5" rx="4.5" ry="2" fill="#e0706a"/></g>
        </g>
        ${braco('e')}${braco('d')}
        <!-- brilhos da comemoração -->
        <g class="v-brilhos"><path d="M30 60 l3 -8 3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 z" fill="#ffc93c"/><path d="M126 50 l2 -6 2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 z" fill="#ffc93c"/><path d="M132 100 l2 -5 2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 z" fill="#7fd0ef"/><path d="M22 104 l2 -5 2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 z" fill="#ff7a63"/></g>
      </g>
      <!-- emblema novo voando para a mochila -->
      <g class="v-emblema-novo"><circle cx="0" cy="0" r="9" fill="#ffc93c" stroke="#fff" stroke-width="2"/><text x="0" y=".8" font-size="10" text-anchor="middle" dominant-baseline="central" fill="#8a5a00">★</text></g>
    </svg>`;
  }
  const DUR = { acena: 2200, comemora: 1800, encoraja: 2000, aplaude: 2200, emblema: 2600 };
  // troca a pose de uma Ventura já na tela; depois da animação, volta a ficar parada
  function animar(el, pose) {
    const v = el && (el.classList && el.classList.contains('ventura') ? el : el.querySelector && el.querySelector('.ventura')); if (!v) return;
    v.setAttribute('class', 'ventura v-' + pose); clearTimeout(v._t);
    if (DUR[pose]) v._t = setTimeout(() => v.setAttribute('class', 'ventura v-parada'), DUR[pose]);
  }
  const CSS = `
.ventura{overflow:visible;flex:none}
.ventura .v-braco,.ventura .v-perna,.ventura .v-cabeca,.ventura .v-olhos,.ventura .v-tudo,.ventura .v-mochila{transform-box:view-box}
.ventura .v-tudo{animation:v-respira 3.2s ease-in-out infinite}
.ventura .v-olhos{animation:v-pisca 4.5s infinite}
.ventura .v-braco-e{transform:rotate(8deg)}.ventura .v-braco-d{transform:rotate(-8deg)}
.ventura .v-boca-aberta,.ventura .v-brilhos,.ventura .v-emblema-novo{display:none}
.ventura .v-polegar{display:none}
@keyframes v-respira{50%{transform:translateY(-1.5px)}}
@keyframes v-pisca{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
/* acena */
.ventura.v-acena .v-braco-d{animation:v-tchau .45s ease-in-out 4 alternate}
.ventura.v-acena .v-cabeca{animation:v-inclina 1.8s ease-in-out}
@keyframes v-tchau{from{transform:rotate(-150deg)}to{transform:rotate(-118deg)}}
@keyframes v-inclina{30%,70%{transform:rotate(-6deg)}}
/* comemora */
.ventura.v-comemora .v-tudo{animation:v-pulo .6s cubic-bezier(.3,.7,.4,1) 3}
.ventura.v-comemora .v-braco-e{animation:v-bracos-e .6s ease-in-out 3}.ventura.v-comemora .v-braco-d{animation:v-bracos-d .6s ease-in-out 3}
.ventura.v-comemora .v-perna-e{animation:v-pernas-e .6s ease-in-out 3}.ventura.v-comemora .v-perna-d{animation:v-pernas-d .6s ease-in-out 3}
@keyframes v-bracos-e{0%,100%{transform:rotate(8deg)}30%,60%{transform:rotate(150deg)}}@keyframes v-bracos-d{0%,100%{transform:rotate(-8deg)}30%,60%{transform:rotate(-150deg)}}
@keyframes v-pernas-e{30%,55%{transform:rotate(28deg)}}@keyframes v-pernas-d{30%,55%{transform:rotate(-28deg)}}
.ventura.v-comemora .v-boca-sorri{display:none}.ventura.v-comemora .v-boca-aberta,.ventura.v-comemora .v-brilhos{display:inline}
.ventura.v-comemora .v-brilhos{animation:v-brilha .6s ease-in-out 3 alternate}
.ventura.v-comemora .v-sombra{animation:v-sombra .6s 3}
@keyframes v-pulo{40%{transform:translateY(-22px)}}
@keyframes v-sombra{40%{transform:scaleX(.75);transform-origin:80px 212px;opacity:.1}}
@keyframes v-brilha{from{opacity:.2}to{opacity:1}}
/* encoraja: polegar para cima e acena com a cabeça */
.ventura.v-encoraja .v-braco-d{animation:v-joia 2s ease-in-out forwards}
.ventura.v-encoraja .v-polegar{display:inline}
.ventura.v-encoraja .v-cabeca{animation:v-sim .5s ease-in-out 3}
@keyframes v-joia{0%{transform:rotate(-8deg)}20%,85%{transform:rotate(-125deg)}100%{transform:rotate(-8deg)}}
@keyframes v-sim{50%{transform:rotate(0) translateY(2px)}}
/* aplaude a turma */
.ventura.v-aplaude .v-braco-e{animation:v-palma-e .22s ease-in-out 10 alternate}
.ventura.v-aplaude .v-braco-d{animation:v-palma-d .22s ease-in-out 10 alternate}
.ventura.v-aplaude .v-tudo{animation:v-pulinho .44s ease-in-out 5}
.ventura.v-aplaude .v-boca-sorri{display:none}.ventura.v-aplaude .v-boca-aberta{display:inline}
@keyframes v-palma-e{from{transform:rotate(-38deg)}to{transform:rotate(-58deg)}}
@keyframes v-palma-d{from{transform:rotate(38deg)}to{transform:rotate(58deg)}}
@keyframes v-pulinho{50%{transform:translateY(-4px)}}
/* guarda o emblema da turma na mochila */
.ventura.v-emblema .v-emblema-novo{display:inline;animation:v-voa 1.6s cubic-bezier(.4,.1,.3,1) forwards}
.ventura.v-emblema .v-mochila{animation:v-sacode .4s ease-in-out 1.5s 2}
.ventura.v-emblema .v-braco-d{animation:v-joia 2.6s ease-in-out forwards}
.ventura.v-emblema .v-polegar{display:inline}
.ventura.v-emblema .v-boca-sorri{display:none}.ventura.v-emblema .v-boca-aberta,.ventura.v-emblema .v-brilhos{display:inline}
.ventura.v-emblema .v-brilhos{opacity:0;animation:v-brilha .5s ease-in-out 1.6s 2 alternate}
@keyframes v-voa{0%{transform:translate(80px,-20px) scale(2.2) rotate(-30deg)}55%{transform:translate(130px,40px) scale(1.6) rotate(10deg)}100%{transform:translate(112px,150px) scale(.7) rotate(0)}}
@keyframes v-sacode{50%{transform:rotate(3deg) translateY(-2px)}}
.ventura .v-mochila{transform-origin:80px 130px}
@media (prefers-reduced-motion:reduce){.ventura *{animation:none!important}}`;
  if (!document.getElementById('ventura-css')) { const st = document.createElement('style'); st.id = 'ventura-css'; st.textContent = CSS; document.head.appendChild(st) }
  window.VENTURA = { svg, animar };
})();
