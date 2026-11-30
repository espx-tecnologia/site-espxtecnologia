// Geradores de questões de Matemática. Cada questão nasce de uma "semente": o id g:<topico>:<semente>
// recria exatamente a mesma questão (para a revisão dias depois) e a resposta é sempre calculada, nunca digitada.
(function () {
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
  const N = n => n.toLocaleString('pt-BR');
  const R = v => 'R$ ' + v.toFixed(2).replace('.', ',');
  const D = (v, casas) => (casas === undefined ? String(+v.toFixed(3)) : v.toFixed(casas)).replace('.', ',');
  function ctx(r) {
    const int = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pick = arr => arr[Math.floor(r() * arr.length)];
    return { int, pick, r };
  }
  // monta 4 alternativas únicas; distratores inválidos são trocados por vizinhos
  function alt(certo, distratores, fmt, r) {
    fmt = fmt || (x => typeof x === 'number' ? N(x) : String(x));
    const vistos = new Set([fmt(certo)]); const lista = [certo];
    for (const d of distratores) { if (lista.length >= 4) break; if (d === undefined || d === null || (typeof d === 'number' && (d < 0 || !isFinite(d)))) continue; const f = fmt(d); if (!vistos.has(f)) { vistos.add(f); lista.push(d) } }
    let k = 1; while (lista.length < 4 && typeof certo === 'number') { const d = certo + k * (k % 2 ? 1 : -1) * (Math.abs(certo) > 50 ? 10 : 1); k++; if (d < 0) continue; const f = fmt(d); if (!vistos.has(f)) { vistos.add(f); lista.push(d) } }
    return { o: lista.map(fmt), c: 0 };
  }
  const nomes = ['Ana', 'Bia', 'Caio', 'Davi', 'Duda', 'Lia', 'Malu', 'Nina', 'Theo', 'Gabi', 'Rafa', 'Leo', 'Clara', 'Joana', 'Pedro', 'Sofia'];

  const G = {
    'mat-4-numeros'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const base = x.int(10, 98) * 1000; const ns = new Set(); while (ns.size < 4) ns.add(base + x.int(0, 999)); const arr = [...ns]; const m = Math.max(...arr);
        return { e: 'Qual é o MAIOR número?', ...alt(m, arr.filter(v => v !== m)), x: 'Compare da esquerda para a direita: dezenas de milhar, unidades de milhar, centenas...' } }
      if (t === 1) { const n = x.int(10000, 99999); const s = String(n); let pos; do { pos = x.int(0, 3) } while (s[pos] === '0'); const dig = +s[pos]; const val = dig * Math.pow(10, 4 - pos);
        return { e: `No número ${N(n)}, quanto vale o algarismo ${dig} que está na ${['dezena de milhar', 'unidade de milhar', 'centena', 'dezena'][pos]}?`, ...alt(val, [dig, val * 10, val / 10]), x: `Na ${['dezena de milhar', 'unidade de milhar', 'centena', 'dezena'][pos]}, o ${dig} vale ${N(val)}.` } }
      const a = x.int(1, 9), b = x.int(0, 9), c = x.int(1, 9), d = x.int(0, 9), e = x.int(1, 9); const n = a * 10000 + b * 1000 + c * 100 + d * 10 + e;
      return { e: `${N(a * 10000)} + ${N(b * 1000)} + ${c * 100} + ${d * 10} + ${e} é igual a:`, ...alt(n, [a * 10000 + b * 1000 + c * 100 + e * 10 + d, a * 1000 + b * 100 + c * 10 + d + e, a * 10000 + c * 1000 + b * 100 + d * 10 + e]), x: 'Junte cada parte na sua casa: dezenas de milhar, milhar, centena, dezena e unidade.' };
    },
    'mat-4-adicao-subtracao'(x) {
      const n = x.pick(nomes), t = x.int(0, 2);
      if (t === 0) { const a = x.int(120, 2500), b = x.int(80, 1500); return { e: `A biblioteca da escola tinha ${N(a)} livros e ganhou ${N(b)}. Com quantos livros ficou?`, ...alt(a + b, [a + b + 100, a + b - 10, a - b > 0 ? a - b : a + b + 10]), x: `${N(a)} + ${N(b)} = ${N(a + b)}` } }
      if (t === 1) { const a = x.int(400, 3000), b = x.int(100, a - 50); return { e: `${n} juntou ${N(a)} pontos num jogo e gastou ${N(b)} numa fase bônus. Quantos pontos sobraram?`, ...alt(a - b, [a + b, a - b + 10, a - b - 100]), x: `${N(a)} − ${N(b)} = ${N(a - b)}` } }
      const a = x.int(150, 900), b = x.int(150, 900); return { e: `Numa gincana, o time azul fez ${N(a)} pontos e o time verde fez ${N(b)}. Quantos pontos os dois times fizeram juntos?`, ...alt(a + b, [Math.abs(a - b), a + b + 10, a + b - 100]), x: `${N(a)} + ${N(b)} = ${N(a + b)}` };
    },
    'mat-4-multiplicacao'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const f = x.int(4, 12), c = x.int(6, 15); return { e: `Na festa, as cadeiras foram arrumadas em ${f} fileiras com ${c} cadeiras cada. Quantas cadeiras são?`, ...alt(f * c, [f + c, f * c + c, f * c - f]), x: `${f} × ${c} = ${f * c}` } }
      if (t === 1) { const p = x.int(3, 9), q = x.int(4, 12); return { e: `Um pacote tem ${p} figurinhas. Quantas figurinhas vêm em ${q} pacotes?`, ...alt(p * q, [p + q, p * q + p, p * (q - 1)]), x: `${q} × ${p} = ${p * q}` } }
      const a = x.int(12, 49), b = x.int(3, 9); return { e: `Quanto é ${a} × ${b}?`, ...alt(a * b, [a * b + 10, a * b - b, a * (b + 1)]), x: `${a} × ${b} = ${a * b}. Dica: ${Math.floor(a / 10) * 10} × ${b} + ${a % 10} × ${b}.` };
    },
    'mat-4-divisao'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const k = x.int(3, 9), q = x.int(6, 25); const tot = k * q; return { e: `${N(tot)} figurinhas serão divididas igualmente entre ${k} amigos. Quantas cada um recebe?`, ...alt(q, [q + 1, q - 1, tot - k, k]), x: `${tot} ÷ ${k} = ${q}` } }
      if (t === 1) { const cx = x.pick([6, 10, 12, 15, 20, 24]), q = x.int(3, 12); return { e: `Uma granja coloca ${cx} ovos em cada caixa. Quantas caixas são necessárias para ${cx * q} ovos?`, ...alt(q, [q + 1, q - 1, cx * q - cx, q * 2]), x: `${cx * q} ÷ ${cx} = ${q}` } }
      const d = x.int(11, 25), q = x.int(3, 9); return { e: `Quanto é ${d * q} ÷ ${d}?`, ...alt(q, [q + 1, q - 1, q + 2, d]), x: `${d} × ${q} = ${d * q}, então ${d * q} ÷ ${d} = ${q}.` };
    },
    'mat-4-multiplos'(x) {
      const m = x.int(3, 9), s = x.int(1, 6); const seq = [0, 1, 2, 3].map(i => m * (s + i)); const prox = m * (s + 4);
      if (x.int(0, 1)) return { e: `Qual é o próximo número da sequência? ${seq.join(', ')}, ...`, ...alt(prox, [prox + 1, prox - 1, prox + m]), x: `A sequência pula de ${m} em ${m}: ${seq[3]} + ${m} = ${prox}.` };
      const certo = m * x.int(3, 9); const outros = [certo + 1, certo + 2, certo - 1].filter(v => v % m !== 0);
      return { e: `Qual destes números é múltiplo de ${m}?`, ...alt(certo, outros.concat([certo + 3, certo + 4].filter(v => v % m !== 0))), x: `${certo} = ${m} × ${certo / m}.` };
    },
    'mat-4-igualdades'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const a = x.int(12, 80), b = x.int(10, 90); return { e: `Que número falta? ▢ + ${a} = ${a + b}`, ...alt(b, [a + b + a, b + 10, b - 1]), x: `${a + b} − ${a} = ${b}` } }
      if (t === 1) { const a = x.int(3, 9), b = x.int(3, 9); return { e: `Que número falta? ${a} × ▢ = ${a * b}`, ...alt(b, [b + 1, b - 1, a * b - a]), x: `${a} × ${b} = ${a * b}` } }
      const a = x.int(10, 40), b = x.int(5, 30), c = x.int(2, 15); return { e: `Se ${a} + ${b} = ${a + b}, então ${a} + ${b} + ${c} = ${a + b} + ▢. Qual é o número?`, ...alt(c, [a + b + c, c + 1, a]), x: 'Se colocamos o mesmo número dos dois lados, a igualdade continua verdadeira.' };
    },
    'mat-4-fracoes'(x) {
      const t = x.int(0, 2); const fr = [[2, 'metade'], [3, 'um terço'], [4, 'um quarto'], [5, 'um quinto'], [10, 'um décimo']];
      if (t === 0) { const [d, nome] = x.pick(fr); const q = x.int(2, 9) * d; return { e: `Quanto é ${nome} (1/${d}) de ${q}?`, ...alt(q / d, [q / d + 1, q - q / d, q * d > 200 ? q / d + 2 : q * d]), x: `Divida ${q} em ${d} partes iguais: ${q} ÷ ${d} = ${q / d}.` } }
      if (t === 1) { const ds = [2, 3, 4, 5, 10, 100]; let a = x.pick(ds), b; do { b = x.pick(ds) } while (b === a); const maior = a < b ? a : b;
        return { e: `Qual fração é MAIOR: 1/${a} ou 1/${b}?`, o: [`1/${maior}`, `1/${a === maior ? b : a}`, 'São iguais', 'Não dá para saber'], c: 0, x: 'Com o mesmo numerador 1, quanto MENOS partes o inteiro é dividido, MAIOR é cada parte.' } }
      const d = x.pick([4, 5, 8, 10]); return { e: `Uma pizza foi cortada em ${d} pedaços iguais. Cada pedaço é que fração da pizza?`, o: [`1/${d}`, `${d}/1`, `1/${d * 2}`, `${d - 1}/${d}`], c: 0, x: `O inteiro tem ${d} partes iguais; cada uma é 1/${d}.` };
    },
    'mat-4-dinheiro'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const p = x.int(150, 1890) / 100, pago = p < 5 ? 5 : p < 10 ? 10 : p < 20 ? 20 : 50; const tr = Math.round((pago - p) * 100) / 100;
        return { e: `Um lanche custa ${R(p)}. Quem paga com uma nota de ${R(pago)} recebe quanto de troco?`, ...alt(tr, [tr + 1, Math.round((tr + 0.1) * 100) / 100, Math.round((tr - 0.5) * 100) / 100], R), x: `${R(pago)} − ${R(p)} = ${R(tr)}` } }
      if (t === 1) { const m = x.pick([10, 25, 50]), q = x.int(2, 9); const v = m * q / 100; return { e: `Quanto dinheiro são ${q} moedas de ${m} centavos?`, ...alt(v, [m * q, (m * q + 10) / 100, q / 10].map(v => typeof v === 'number' && v > 20 ? v / 100 : v), R), x: `${q} × ${m} centavos = ${m * q} centavos = ${R(v)}.` } }
      const p = x.int(4, 20) * 5, d = x.pick([5, 10, 15]); return { e: `Um brinquedo custa ${R(p)} e está com desconto de ${R(d)}. Qual o novo preço?`, ...alt(p - d, [p + d, p - d - 5, p - 2 * d], R), x: `Desconto é abatimento: ${R(p)} − ${R(d)} = ${R(p - d)}.` };
    },
    'mat-4-tempo'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const h = x.int(7, 17), m = x.pick([0, 10, 15, 20, 30, 40, 45]), dur = x.pick([25, 35, 40, 45, 50, 55, 70, 75, 90]); const fim = h * 60 + m + dur;
        const hm = v => `${Math.floor(v / 60)}h${String(v % 60).padStart(2, '0')}`; const fmt = v => v >= 60 ? `${Math.floor(v / 60)} h ${v % 60 ? (v % 60) + ' min' : ''}`.trim() : `${v} min`;
        return { e: `O treino começou às ${hm(h * 60 + m)} e terminou às ${hm(fim)}. Quanto tempo durou?`, ...alt(dur, [dur + 10, dur - 5, dur + 60], fmt), x: `De ${hm(h * 60 + m)} até ${hm(fim)} passam ${fmt(dur)}.` } }
      if (t === 1) { const h = x.int(2, 5); return { e: `Quantos minutos há em ${h} horas?`, ...alt(h * 60, [h * 100, h * 30, h * 60 + 60]), x: `1 hora = 60 minutos; ${h} × 60 = ${h * 60}.` } }
      const m = x.int(2, 6); return { e: `Quantos segundos há em ${m} minutos?`, ...alt(m * 60, [m * 100, m * 10, m * 60 + 30]), x: `1 minuto = 60 segundos; ${m} × 60 = ${m * 60}.` };
    },
    'mat-4-medidas'(x) {
      const t = x.int(0, 3);
      if (t === 0) { const m = x.int(2, 9); return { e: `Quantos centímetros há em ${m} metros?`, ...alt(m * 100, [m * 10, m * 1000, m * 100 + 10]), x: '1 metro = 100 centímetros.' } }
      if (t === 1) { const k = x.int(2, 9); return { e: `${k} quilos são quantos gramas?`, ...alt(k * 1000, [k * 100, k * 10, k * 10000]), x: '1 quilograma = 1.000 gramas.' } }
      if (t === 2) { const l = x.int(2, 6); return { e: `Uma jarra tem ${l} litros de suco. Quantos mililitros são?`, ...alt(l * 1000, [l * 100, l * 10, l * 500]), x: '1 litro = 1.000 mililitros.' } }
      const c = x.int(2, 8) * 250; return { e: `Quantos copos de 250 mL dá para encher com ${N(c)} mL de água?`, ...alt(c / 250, [c / 250 + 1, c / 100, c / 250 * 2]), x: `${N(c)} ÷ 250 = ${c / 250}` };
    },
    'mat-4-area-perimetro'(x) {
      const a = x.int(2, 9), b = x.int(2, 9);
      if (x.int(0, 1)) return { e: `Um retângulo na malha quadriculada ocupa ${a} quadradinhos de comprimento e ${b} de largura. Quantos quadradinhos tem a área?`, ...alt(a * b, [a + b, 2 * (a + b), a * b + a]), x: `Área = ${a} × ${b} = ${a * b} quadradinhos.` };
      return { e: `Um canteiro retangular mede ${a} m por ${b} m. Quantos metros de cerca são precisos para contorná-lo (perímetro)?`, ...alt(2 * (a + b), [a * b, a + b, 2 * a + b]), x: `Perímetro = ${a} + ${b} + ${a} + ${b} = ${2 * (a + b)} m.` };
    },
    'mat-4-tabelas'(x) {
      const itens = x.pick([['Maçã', 'Banana', 'Uva', 'Manga'], ['Futebol', 'Vôlei', 'Natação', 'Dança'], ['Gato', 'Cachorro', 'Peixe', 'Coelho']]);
      const vs = itens.map(() => x.int(3, 18)); while (new Set(vs).size < 4) vs[x.int(0, 3)] = x.int(3, 18);
      const tab = itens.map((it, i) => `${it}: ${vs[i]} votos`).join(' · '); const t = x.int(0, 2);
      if (t === 0) { const i = vs.indexOf(Math.max(...vs)); return { e: `Votação da turma. ${tab}. Qual foi o MAIS votado?`, o: [itens[i], ...itens.filter((_, j) => j !== i)], c: 0, x: `${itens[i]} teve ${vs[i]} votos, o maior número.` } }
      if (t === 1) { const tot = vs.reduce((p, c) => p + c, 0); return { e: `Votação da turma. ${tab}. Quantas pessoas votaram ao todo?`, ...alt(tot, [tot + 1, tot - vs[0], tot + 10]), x: `${vs.join(' + ')} = ${tot}` } }
      const i = x.int(0, 3); let j; do { j = x.int(0, 3) } while (j === i); const dif = Math.abs(vs[i] - vs[j]);
      return { e: `Votação da turma. ${tab}. Quantos votos de diferença entre ${itens[i]} e ${itens[j]}?`, ...alt(dif, [vs[i] + vs[j], dif + 1, dif + 2]), x: `${Math.max(vs[i], vs[j])} − ${Math.min(vs[i], vs[j])} = ${dif}` };
    },

    'mat-5-numeros'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const n = x.int(100000, 999999); const s = String(n); let p; do { p = x.int(0, 2) } while (s[p] === '0'); const v = +s[p] * Math.pow(10, 5 - p);
        return { e: `No número ${N(n)}, quanto vale o algarismo ${s[p]} da ${['centena de milhar', 'dezena de milhar', 'unidade de milhar'][p]}?`, ...alt(v, [+s[p], v / 10, v * 10 > 9000000 ? v / 100 : v * 10]), x: `${s[p]} na ${['centena de milhar', 'dezena de milhar', 'unidade de milhar'][p]} vale ${N(v)}.` } }
      if (t === 1) { const base = x.int(100, 998) * 1000; const ns = new Set(); while (ns.size < 4) ns.add(base + x.int(0, 1999)); const arr = [...ns]; const m = Math.min(...arr);
        return { e: 'Qual é o MENOR número?', ...alt(m, arr.filter(v => v !== m)), x: 'Compare casa por casa, começando pela centena de milhar.' } }
      const n = x.int(100, 999) * 1000 + x.int(0, 999); const arred = Math.round(n / 1000) * 1000;
      return { e: `Arredondando ${N(n)} para o milhar mais próximo, fica:`, ...alt(arred, [Math.floor(n / 1000) * 1000 === arred ? arred + 1000 : arred - 1000, Math.round(n / 100) * 100, Math.round(n / 10000) * 10000]), x: 'Olhe a centena: de 500 para cima, sobe; abaixo de 500, fica.' };
    },
    'mat-5-decimais'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const a = x.int(1, 9) / 10, b = Math.round((a - x.int(1, 9) / 100 + (x.int(0, 1) ? 0.1 : 0)) * 100) / 100; if (a === b) return G['mat-5-decimais'](x);
        const m = Math.max(a, b); return { e: `Qual número é MAIOR: ${D(a)} ou ${D(b)}?`, o: [D(m), D(Math.min(a, b)), 'São iguais', 'Não dá para comparar'], c: 0, x: `Compare os décimos primeiro: ${D(a, 2)} e ${D(b, 2)}.` } }
      if (t === 1) { const u = x.int(1, 9), d = x.int(0, 9), c = x.int(1, 9); const v = u + d / 10 + c / 100;
        return { e: `O número ${u} inteiros, ${d} décimos e ${c} centésimos se escreve:`, o: [D(v, 2), `${u},${c}${d}`, `${u}${d},${c}`, `${u},${d}${c}0`.replace(/0$/, '') === D(v, 2) ? `${u},0${d}${c}` : `${u},${d}${c}0`], c: 0, x: 'Depois da vírgula vêm os décimos e, em seguida, os centésimos.' } }
      const a = x.int(11, 99) / 10; return { e: `Quantos décimos há em ${D(a)}?`, ...alt(Math.round(a * 10), [Math.round(a * 100), Math.floor(a), Math.round(a * 10) % 10]), x: `Cada inteiro tem 10 décimos: ${D(a)} = ${Math.round(a * 10)} décimos.` };
    },
    'mat-5-fracoes'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const n = x.int(1, 4), d = n + x.int(1, 5), k = x.int(2, 5); return { e: `Complete para ficar equivalente: ${n}/${d} = ▢/${d * k}`, ...alt(n * k, [n + k, n * k + 1, d * k - n]), x: `Multiplicamos em cima e embaixo por ${k}: ${n}×${k} = ${n * k}.` } }
      if (t === 1) { const p = x.int(2, 7), q = p + x.int(1, 4); return { e: `${p} pizzas foram divididas igualmente entre ${q} crianças. Que fração de pizza cada uma recebe?`, o: [`${p}/${q}`, `${q}/${p}`, `1/${q}`, `${p}/${p + q}`], c: 0, x: `Fração também é divisão: ${p} ÷ ${q} = ${p}/${q}.` } }
      const d = x.pick([3, 4, 5, 6, 8, 10]), n = x.int(2, d - 1), q = d * x.int(2, 8); return { e: `Quanto é ${n}/${d} de ${q}?`, ...alt(q / d * n, [q / d, q / n, q - q / d]), x: `${q} ÷ ${d} = ${q / d}; ${q / d} × ${n} = ${q / d * n}.` };
    },
    'mat-5-porcentagem'(x) {
      const ps = [[10, 10], [25, 4], [50, 2], [75, 4 / 3]]; const [p] = x.pick(ps); const t = x.int(0, 1);
      const base = p === 10 ? x.int(2, 30) * 10 : p === 50 ? x.int(4, 60) * 2 : x.int(2, 25) * 4; const v = base * p / 100;
      if (t === 0) return { e: `Quanto é ${p}% de ${N(base)}?`, ...alt(v, [base / 10 === v ? base / 4 : base / 10, base - v, v + p === v ? v + 1 : v + 10]), x: `${p}% é ${{ 10: 'a décima parte', 25: 'a quarta parte', 50: 'a metade', 75: 'três quartos' }[p]}: ${N(v)}.` };
      return { e: `Uma mochila custa ${R(base)} e está com ${p}% de desconto. Quanto fica o preço com desconto?`, ...alt(base - v, [v, base - p, base - v + 10], R), x: `Desconto: ${p}% de ${R(base)} = ${R(v)}; ${R(base)} − ${R(v)} = ${R(base - v)}.` };
    },
    'mat-5-operacoes'(x) {
      const t = x.int(0, 3);
      if (t === 0) { const a = x.int(200, 2500) / 100, b = x.int(150, 1800) / 100; const s = Math.round((a + b) * 100) / 100; return { e: `${x.pick(nomes)} comprou um livro de ${R(a)} e um caderno de ${R(b)}. Quanto gastou?`, ...alt(s, [Math.round((s + 1) * 100) / 100, Math.round((s - 0.1) * 100) / 100, Math.round(Math.abs(a - b) * 100) / 100], R), x: `${R(a)} + ${R(b)} = ${R(s)}` } }
      if (t === 1) { const a = x.int(12, 45), b = x.int(12, 35); return { e: `Uma escola tem ${b} turmas com ${a} alunos cada. Quantos alunos ao todo?`, ...alt(a * b, [a * b + 10, a + b, a * (b - 1)]), x: `${a} × ${b} = ${N(a * b)}` } }
      if (t === 2) { const d = x.int(3, 9), q = x.int(21, 140); return { e: `${N(d * q)} reais de prêmio serão divididos igualmente entre ${d} times. Quanto recebe cada time?`, ...alt(q, [q + 1, q * 2, q - 10]), x: `${N(d * q)} ÷ ${d} = ${q}` } }
      const p = x.int(2, 9) + x.int(1, 9) / 10, q = x.int(2, 6); const v = Math.round(p * q * 100) / 100; return { e: `Um caderno custa ${R(p)}. Quanto custam ${q} cadernos?`, ...alt(v, [Math.round((v + 1) * 100) / 100, Math.round((p + q) * 100) / 100, Math.round((v - p) * 100) / 100], R), x: `${q} × ${R(p)} = ${R(v)}` };
    },
    'mat-5-contagem'(x) {
      const t = x.int(0, 2); const a = x.int(2, 5), b = x.int(2, 6);
      if (t === 0) return { e: `${x.pick(nomes)} tem ${a} camisetas e ${b} bermudas. De quantas maneiras diferentes pode se vestir com uma camiseta e uma bermuda?`, ...alt(a * b, [a + b, a * b + 1, a * b * 2]), x: `Cada camiseta combina com cada bermuda: ${a} × ${b} = ${a * b}.` };
      if (t === 1) return { e: `Uma sorveteria tem ${a + 2} sabores e ${b} coberturas. Quantos sorvetes diferentes dá para montar com 1 sabor e 1 cobertura?`, ...alt((a + 2) * b, [a + 2 + b, (a + 2) * b - 1, (a + 2) * (b + 1)]), x: `${a + 2} × ${b} = ${(a + 2) * b}` };
      const c = x.int(2, 3); return { e: `Para ir de casa à praça há ${a} caminhos, e da praça à escola há ${c}. Quantos trajetos diferentes de casa à escola passando pela praça?`, ...alt(a * c, [a + c, a * c + a, a * c * 2]), x: `${a} × ${c} = ${a * c}` };
    },
    'mat-5-igualdades'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const a = x.int(4, 12), b = x.int(3, 12); return { e: `Que número falta? ▢ × ${a} = ${a * b}`, ...alt(b, [b + 1, a * b - a, b - 1]), x: `${a * b} ÷ ${a} = ${b}` } }
      if (t === 1) { const n = x.pick(nomes), a = x.int(12, 60), b = x.int(5, 40); return { e: `${n} tinha alguns reais. Ganhou ${b} reais e ficou com ${a + b}. Quantos reais tinha antes?`, ...alt(a, [a + b + b, a + 1, b]), x: `▢ + ${b} = ${a + b}, então ▢ = ${a + b} − ${b} = ${a}.` } }
      const a = x.int(2, 9), b = x.int(2, 9), k = x.int(2, 5); return { e: `${a} + ${b} = ${a + b}. Se multiplicarmos os dois lados por ${k}, o lado direito fica:`, ...alt((a + b) * k, [a + b + k, (a + b) * k + k, a * k + b]), x: 'Fazer a mesma conta nos dois lados mantém a igualdade.' };
    },
    'mat-5-proporcao'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const q = x.int(2, 4), p = x.int(3, 9), q2 = q + x.int(1, 4); return { e: `${q} cadernos custam ${R(q * p)}. Quanto custam ${q2} cadernos iguais?`, ...alt(q2 * p, [q2 * p + p, q * p + q2, q2 * p - 1], R), x: `Cada caderno custa ${R(p)}; ${q2} × ${R(p)} = ${R(q2 * p)}.` } }
      if (t === 1) { const x1 = x.int(2, 3), b = x.pick([10, 12, 15, 20]), k = x.int(2, 4); return { e: `Uma receita usa ${x1} xícaras de farinha para ${b} bolinhos. Quantas xícaras para ${b * k} bolinhos?`, ...alt(x1 * k, [x1 + k, x1 * k + 1, x1 * b * k]), x: `${b * k} bolinhos é ${k} vezes a receita: ${x1} × ${k} = ${x1 * k}.` } }
      const p = x.int(4, 20), tot = p * 3, a = x.pick(nomes); return { e: `${tot} balas serão divididas entre ${a} e o irmão, e ${a} recebe o DOBRO do irmão. Quantas balas ${a} recebe?`, ...alt(p * 2, [tot / 2, p, p * 2 + 1]), x: `São 3 partes iguais (2 para ${a}, 1 para o irmão): ${tot} ÷ 3 = ${p}; ${a} fica com ${p * 2}.` };
    },
    'mat-5-medidas'(x) {
      const t = x.int(0, 3);
      if (t === 0) { const v = x.int(11, 49) / 10; return { e: `${D(v)} kg são quantos gramas?`, ...alt(Math.round(v * 1000), [Math.round(v * 100), Math.round(v * 10), Math.round(v * 1000) + 100]), x: `1 kg = 1.000 g; ${D(v)} × 1.000 = ${N(Math.round(v * 1000))} g.` } }
      if (t === 1) { const c = x.int(110, 490); return { e: `${c} cm são quantos metros?`, ...alt(c / 100, [c / 10, c / 1000, c], v => D(v) + ' m'), x: `100 cm = 1 m; ${c} ÷ 100 = ${D(c / 100)} m.` } }
      if (t === 2) { const m = x.int(70, 200); const h = Math.floor(m / 60), r = m % 60; const fmt = v => `${Math.floor(v / 60)} h ${v % 60} min`;
        return { e: `${m} minutos é o mesmo que:`, ...alt(m, [m + 10, m - 20, h * 100 + r], fmt), x: `${m} = ${h} × 60 + ${r}.` } }
      const k = x.int(2, 9); return { e: `Uma garrafa tem 500 mL. Quantas garrafas enchem ${k} litros?`, ...alt(k * 2, [k, k * 5, k * 2 + 1]), x: `${k} L = ${N(k * 1000)} mL; ${N(k * 1000)} ÷ 500 = ${k * 2}.` };
    },
    'mat-5-area-volume'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const a = x.int(2, 5), b = x.int(2, 4), c = x.int(2, 4); return { e: `Uma caixa foi preenchida com cubinhos: ${a} de comprimento, ${b} de largura e ${c} de altura. Quantos cubinhos cabem?`, ...alt(a * b * c, [a + b + c, a * b, a * b * c + a]), x: `${a} × ${b} × ${c} = ${a * b * c} cubinhos.` } }
      if (t === 1) { const l = x.int(3, 12); return { e: `Um quadrado tem lados de ${l} cm. Qual é a área?`, ...alt(l * l, [4 * l, l * 2, l * l + l], v => v + ' cm²'), x: `Área = ${l} × ${l} = ${l * l} cm².` } }
      const pares = [[[6, 2], [4, 4]], [[5, 1], [3, 3]], [[7, 1], [4, 4]], [[6, 3], [5, 4]], [[8, 2], [5, 5]]]; const [[a, b], [c, d]] = x.pick(pares);
      return { e: `Os retângulos A (${a} cm × ${b} cm) e B (${c} cm × ${d} cm) têm o mesmo perímetro, ${2 * (a + b)} cm. E as áreas?`, o: [`A tem ${a * b} cm² e B tem ${c * d} cm²`, `Os dois têm ${a * b} cm²`, `Os dois têm ${c * d} cm²`, `A tem ${2 * (a + b)} cm² e B também`], c: 0, x: 'Mesmo perímetro não quer dizer mesma área.' };
    },
    'mat-5-geometria'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const pol = x.pick([['triângulo', 3], ['quadrilátero', 4], ['pentágono', 5], ['hexágono', 6], ['octógono', 8]]); return { e: `Quantos vértices tem um ${pol[0]}?`, ...alt(pol[1], [pol[1] + 1, pol[1] - 1, pol[1] * 2]), x: `Num polígono, o número de vértices é igual ao de lados: ${pol[1]}.` } }
      if (t === 1) { const a = x.int(1, 8), b = x.int(1, 8); if (a === b) return G['mat-5-geometria'](x); return { e: `No plano cartesiano, o ponto (${a}, ${b}) fica:`, o: [`${a} para a direita e ${b} para cima`, `${b} para a direita e ${a} para cima`, `${a} para a esquerda e ${b} para baixo`, `${a + b} para a direita`], c: 0, x: 'O primeiro número é o eixo horizontal (x); o segundo, o vertical (y).' } }
      const s = x.pick([['um cubo', '6 quadrados', 6], ['uma pirâmide de base quadrada', '4 triângulos e 1 quadrado', 5], ['um prisma de base triangular', '2 triângulos e 3 retângulos', 5], ['um cilindro', '2 círculos e 1 retângulo', 3], ['uma pirâmide de base triangular', '4 triângulos', 4]]);
      return { e: `A planificação de ${s[0]} tem quantas partes?`, ...alt(s[2], [s[2] + 1, s[2] - 1, s[2] + 2]), x: `A planificação de ${s[0]} tem ${s[2]} partes: ${s[1]}.` };
    },
    'mat-5-probabilidade'(x) {
      const t = x.int(0, 2);
      if (t === 0) { const v = x.int(2, 5), a = x.int(2, 7); return { e: `Num saco há ${v} bolas vermelhas e ${a} azuis. Tirando uma sem olhar, qual a chance de ser vermelha?`, o: [`${v}/${v + a}`, `${v}/${a}`, `1/${v + a}`, `${a}/${v + a}`], c: 0, x: `São ${v + a} bolas, ${v} vermelhas: ${v} em ${v + a}.` } }
      if (t === 1) { const ev = x.pick([['um número par', 3], ['um número maior que 4', 2], ['o número 6', 1], ['um número menor que 3', 2], ['um número ímpar', 3]]); return { e: `Jogando um dado comum (1 a 6), qual a chance de sair ${ev[0]}?`, o: [`${ev[1]}/6`, `1/${ev[1]}`, `${6 - ev[1]}/6`, `${ev[1]}/${6 - ev[1] || 1}`].filter((v, i, a) => a.indexOf(v) === i).concat(['6/6']).slice(0, 4), c: 0, x: `Há ${ev[1]} resultados favoráveis entre 6 possíveis.` } }
      const n = x.int(4, 8); return { e: `Uma roleta tem ${n} partes iguais, numeradas de 1 a ${n}. Qual a chance de parar no 1?`, o: [`1/${n}`, `${n}/1`, `1/${n - 1}`, `${n - 1}/${n}`], c: 0, x: `1 parte favorável entre ${n} iguais.` };
    },
    'mat-5-graficos'(x) {
      const meses = ['jan', 'fev', 'mar', 'abr', 'mai']; const vs = meses.map(() => x.int(8, 40)); while (new Set(vs).size < 5) vs[x.int(0, 4)] = x.int(8, 40);
      const tab = meses.map((m, i) => `${m}: ${vs[i]}`).join(' · '); const t = x.int(0, 2);
      if (t === 0) { const i = vs.indexOf(Math.min(...vs)); return { e: `Livros lidos pela turma por mês: ${tab}. Em que mês leram MENOS?`, o: [meses[i], ...meses.filter((_, j) => j !== i).slice(0, 3)], c: 0, x: `${meses[i]} teve ${vs[i]}, o menor valor.` } }
      if (t === 1) { const s = vs.slice(0, 3).reduce((a, b) => a + b, 0); return { e: `Livros lidos pela turma por mês: ${tab}. Quantos livros no primeiro trimestre (jan, fev e mar)?`, ...alt(s, [s + vs[3], s - vs[0], s + 1]), x: `${vs.slice(0, 3).join(' + ')} = ${s}` } }
      let sobe = 0; for (let i = 1; i < 5; i++) if (vs[i] > vs[i - 1]) sobe++;
      return { e: `Livros lidos pela turma por mês: ${tab}. Em quantas passagens de um mês para o seguinte o número AUMENTOU?`, ...alt(sobe, [4 - sobe, sobe + 1, sobe === 0 ? 2 : sobe - 1]), x: 'Compare cada mês com o anterior: jan→fev, fev→mar, mar→abr, abr→mai.' };
    }
  };

  window.GERADOR_MAT = {
    tem: id => !!G[id],
    gerar(topico, seed) {
      const r = rng(seed); let q, n = 0;
      // se sair alternativa repetida, sorteia de novo (continua determinístico pela mesma semente)
      do { q = G[topico](ctx(r)); n++ } while (n < 20 && !(q.o.length === 4 && new Set(q.o).size === 4 && q.c >= 0 && q.c < 4));
      // embaralha as alternativas de forma determinística
      const ordem = q.o.map((_, i) => i); for (let i = ordem.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]] }
      return { id: `g:${topico}:${seed}`, topico, e: q.e, o: ordem.map(i => q.o[i]), c: ordem.indexOf(q.c), x: q.x };
    }
  };
})();
