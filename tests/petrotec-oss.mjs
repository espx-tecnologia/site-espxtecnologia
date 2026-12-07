// Roteiro do Digital One Stop Shop (Petrotec). Da raiz do repositório:
// npm install --no-save playwright && npx playwright install chromium && node tests/petrotec-oss.mjs
// Substitui o roteiro RC1 da versão anterior do protótipo.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const html = await readFile(new URL('../parcerias/petrotec.html', import.meta.url));
const server = createServer((req, res) => { if (req.url === '/' || req.url.startsWith('/#')) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); } else { res.statusCode = 404; res.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = 'http://127.0.0.1:' + server.address().port + '/';
const ROTAS = ['inicio', 'site', 'site-produtos', 'site-cotacao', 'site-ofertas', 'site-suporte', 'site-downloads', 'site-conta', 'site-empresa', 'gestao-hoje', 'gestao-pedidos', 'gestao-whatsapp', 'gestao-produtos', 'gestao-producao', 'gestao-insumos', 'gestao-financeiro', 'gestao-fornecedores', 'gestao-clientes', 'gestao-carteira', 'gestao-alertas', 'gestao-presenca'];
const browser = await chromium.launch({ headless: true });
let falhas = 0;
try {
for (const [W, H] of [[1440, 900], [390, 844]]) {
const ctx = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (c, m) => { if (!c) { console.log(`FALHOU (${W}px):`, m); falhas++; } else console.log(`ok (${W}px)`, m); };
const ir = async hs => { await p.evaluate(x => { location.hash = x; }, hs); await p.waitForTimeout(350); };
const shot = async () => {};
const visivel = sel => p.locator(sel).first().isVisible();
await p.goto(URL0); await p.waitForTimeout(500);
ok(await p.locator('meta[name=robots][content*=noindex]').count() === 1, 'noindex');
for (const r of ROTAS) await ir(r);
ok(errs.length === 0, 'todas as rotas sem erro');
// 1. busca do hub leva ao catálogo filtrado
await ir('site'); await p.fill('#hub-q', 'Hammer'); await p.press('#hub-q', 'Enter'); await p.waitForTimeout(400);
ok((await p.inputValue('#busca-cod')) === 'Hammer', 'busca chega preenchida');
const cards = await p.locator('.cardapio .card').count(); ok(cards >= 1 && cards <= 3, `catálogo filtrado (${cards})`);
await p.locator('.cardapio .btn-add').first().click(); await shot('produtos');
// 2. cotação rápida com texto livre e anexo, sem cadastro
await ir('site-cotacao'); ok(await visivel('text=Itens da sua lista de cotação'), 'item da lista aparece na cotação');
await p.fill('#cot-texto', '4 gaxeta U 63x48x9\n8 back-up 2-214\nvedação da válvula sem código');
await p.setInputFiles('#cot-arq', { name: 'foto-valvula.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
await p.fill('#cot-emp', 'Empresa Teste'); await p.fill('#cot-tel', '22999990000'); await p.check('#cot-urg');
await shot('cotacao'); await p.click('text=Enviar para a equipe técnica');
ok(await visivel('text=Solicitação #4528 recebida'), 'protocolo #4528');
// 3. gestão recebe como veio e identifica linha
await p.click('text=Ver na gestão'); await p.waitForTimeout(400);
ok((await p.evaluate(() => location.hash)) === '#gestao-pedidos', 'atalho cruzado para gestão');
const card = p.locator('.ped', { hasText: '#4528' }); ok(await card.isVisible(), 'cotação #4528 no kanban');
await card.locator('button', { hasText: 'Abrir' }).click(); await p.waitForTimeout(300);
ok(await visivel('.rec-txt'), 'texto original preservado'); ok(await visivel('text=foto-valvula.jpg'), 'anexo preservado');
await p.locator('.livres li').nth(1).locator('.lv-a .btn-s-l').first().click(); await p.waitForTimeout(200);
ok(await p.locator('.livres .lv-identificado').count() === 1, 'linha identificada');
await p.locator('.livres li').nth(2).locator('button', { hasText: 'Esclarecer' }).click();
await p.fill('#perg-2', 'Qual o diâmetro da haste?'); await p.click('text=Perguntar'); await p.waitForTimeout(200);
ok(await p.locator('.livres .lv-esclarecer').count() === 1, 'pergunta registrada'); await shot('recepcao');
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
// 4. PC parcial na cotação #4525 (proposta enviada) ou na primeira com proposta
const col = p.locator('.kb-col', { hasText: 'Proposta enviada' }); const alvo = col.locator('.ped').first();
const numAlvo = (await alvo.locator('.ped-cab b').innerText()).replace('#', '');
await alvo.locator('button', { hasText: 'Registrar PC' }).click(); await p.waitForTimeout(300);
const ins = p.locator('.tab-pc input'); const n = await ins.count(); ok(n >= 1, `itens para aprovar (${n})`);
const q0 = +(await ins.first().inputValue()); await ins.first().fill(String(Math.max(0, q0 - 1)));
await p.fill('#pc-num', 'PC-TESTE-1'); await shot('pc'); await p.click('text=Registrar pedido de compra'); await p.waitForTimeout(300);
ok(await visivel('text=PC-TESTE-1 registrado'), 'PC registrado');
const temSaldo = q0 > 0; ok(!temSaldo || await visivel('.tab-pc .txt-aviso'), 'saldo aparece');
await p.keyboard.press('Escape');
// 5. portal do cliente: Paulo vê o PC-88213 com saldo e conversa
await ir('site-conta'); await p.click('text=Paulo · Marlim'); await p.waitForTimeout(200);
await p.click('.pt-abas >> text=Pedidos'); ok(await visivel('text=PC-88213'), 'PC-88213 no portal');
await p.locator('.pt-lista li', { hasText: 'PC-88213' }).locator('button', { hasText: 'Abrir' }).click(); await p.waitForTimeout(200);
ok(await visivel('.pt-tab'), 'tabela com saldo'); await p.fill('#pt-msg', 'Podem faturar o saldo semana que vem?'); await p.click('.pt-det .msg-form button');
ok(await visivel('text=Podem faturar o saldo semana que vem?'), 'mensagem do cliente'); await shot('portal');
await p.click('.pt-abas >> text=Histórico e recompra'); await p.locator('.pt-lista .btn-bordo').first().click(); await p.waitForTimeout(300);
ok((await p.evaluate(() => location.hash)) === '#site-cotacao', 'recompra abre cotação'); ok((await p.inputValue('#cot-emp')).includes('Marlim'), 'dados da conta preenchidos');
// 6. ofertas ligadas à gestão
await ir('site-ofertas'); const of1 = await p.locator('.oferta').count();
await ir('gestao-produtos'); await p.locator('.g-card', { hasText: 'Ofertas na central' }).locator('[role=switch]').first().click(); await p.waitForTimeout(200);
await ir('site-ofertas'); const of2 = await p.locator('.oferta').count(); ok(of2 !== of1, `oferta liga/desliga (${of1}→${of2})`);
// 7. carteira: metas por PC, concluir e programar
await ir('gestao-carteira'); ok(await visivel('text=Metas do mês por profissional'), 'metas'); await shot('carteira');
const antes = await p.locator('.agenda li').count(); await p.locator('.agenda li').first().locator('button', { hasText: 'Concluir' }).click(); await p.waitForTimeout(200);
ok(await p.locator('.agenda li').count() === antes - 1, 'ação concluída');
const sugs = p.locator('.g-card', { hasText: 'Sugestões pelas regras' }).locator('button', { hasText: 'Programar' });
if (await sugs.count()) { const a2 = await p.locator('.agenda li').count(); await sugs.first().click(); await p.waitForTimeout(200); ok(await p.locator('.agenda li').count() === a2 + 1, 'sugestão programada'); }
// 8. downloads
await ir('site-downloads'); const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.dl-l button').first().click()]); ok(!!(await dl.suggestedFilename()), 'download gerado');
// 9. todas as rotas do gestão sem erro
for (const m of ['hoje', 'whatsapp', 'producao', 'insumos', 'financeiro', 'fornecedores', 'clientes', 'alertas', 'presenca']) await ir('gestao-' + m);
ok(errs.length === 0, 'zero erros de página ' + errs.join(' | '));
// inglês em toda a interface, inclusive a gestão
await p.evaluate(() => { I18N.faltas.clear(); I18N.set('en'); });
for (const r of ROTAS) await ir(r);
const faltas = await p.evaluate(() => { const S = Store.s; const nomes = new Set([...S.clientes.flatMap(c => [c.nome, c.contato]), ...S.fornecedores.map(f => f.nome), ...S.insumos.map(i => i.nome), ...C.equipe.map(u => u.nome), ...C.oss.contas.map(a => a.nome), C.marca.nome, C.marca.razao, C.marca.endereco, C.marca.area.join(', '), C.marca.clientesVitrine.join(', '), ...C.marca.marcas, C.marca.nomeLogo, C.marca.cidade].filter(Boolean));
  return [...I18N.faltas].filter(x => !nomes.has(x) && !S.produtos.some(q => q.codigo === x || q.medida === x) && (/[ãõçáéíóúâêôà]/i.test(x) || /(^|\s)(de|da|do|das|dos|em|para|com|que|não|sem|por|ao|uma|um|e|no|na|os|as)(\s|$)/i.test(x))); });
ok(faltas.length === 0, 'EN sem textos pendentes ' + faltas.slice(0, 5).join(' | '));
ok(await p.locator('html').getAttribute('lang') === 'en', 'lang=en');
await ir('gestao-hoje'); ok((await p.locator('.g-topo h1').innerText()) === 'Today', 'gestão em inglês');
await ctx.close();
}
} finally { await browser.close(); server.close(); }
if (falhas) { console.log(falhas + ' falha(s)'); process.exit(1); }
