// Run from repository root: npm install --no-save playwright && npx playwright install chromium && node tests/petrotec-rc1.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../parcerias/petrotec.html',import.meta.url));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
try{
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port);
 await p.getByRole('button',{name:'Encaminhar minha necessidade',exact:true}).click();
 await p.locator('[name="Sua necessidade"]').fill('Vedação desconhecida — exemplo de teste');
 await p.locator('[name="E-mail"]').fill('qa@example.test');
 await p.locator('[name="intakeFiles"]').setInputFiles({name:'rfq-teste.txt',mimeType:'text/plain',buffer:Buffer.from('Descrição;Quantidade\nO-ring;2\nGaxeta;3')});
 await p.locator('.dialog').getByRole('button',{name:'Encaminhar minha necessidade',exact:true}).click();
 await p.getByText('Solicitação registrada na demonstração',{exact:true}).waitFor();
 const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('petrotec.v3')));
 const q=state.quotes.at(-1);assert.equal(q.intake.raw,'Vedação desconhecida — exemplo de teste');assert.equal(q.intake.files[0].saved,true);
 await p.getByRole('button',{name:'Fechar',exact:true}).first().click();
 await p.getByRole('button',{name:'EN',exact:true}).click();
 assert.equal(await p.locator('html').getAttribute('lang'),'en');
 await p.getByRole('button',{name:'PT',exact:true}).click();
 await p.getByRole('button',{name:'Gestão · demo',exact:true}).click();
 assert.ok(await p.getByText('Gestão integrada',{exact:true}).isVisible());
 await p.evaluate(()=>{go('manage','funnel');detail(S.quotes.at(-1).id,false)});
 assert.ok(await p.getByText('Recepção original',{exact:true}).isVisible());
 assert.deepEqual(errors,[]);

 // Integrated commercial journey, using the same browser state and actual application handlers.
 await p.evaluate(()=>{let q=S.quotes.at(-1);assign(q.id,'u1');normalizeRFQ(q);q.items.forEach(i=>{i.intakePending=false;i.answers??={};delete i.answers.Quantidade;i.state='Pronto para cotar';i.price=100;i.lead='5 dias';});q.partial='Sim';update();detail(q.id,false)});
 await p.evaluate(()=>propose(S.quotes.at(-1).id));
 await p.locator('[name="Validade"]').fill('2027-01-31');
 await p.getByRole('button',{name:'Registrar proposta enviada (simulação)',exact:true}).click();
 const issued=await p.evaluate(()=>S.quotes.at(-1).revisions.at(-1));
 assert.ok(issued.lines.length>0);
 await p.evaluate(()=>purchase(S.quotes.at(-1).id));
 await p.locator('[name="Número do PO"]').fill('QA-PO-001');
 await p.locator('[name="Confirmar 0"]').fill('1');
 await p.getByRole('button',{name:'Confirmar pedido',exact:true}).click();
 const ordered=await p.evaluate(()=>{let q=S.quotes.at(-1);return {orders:q.orders.length,value:q.value,materials:buyerMaterials(q.cid).length}});
 assert.equal(ordered.orders,1);assert.equal(ordered.value,100);assert.equal(ordered.materials,1);
 await p.evaluate(()=>{portal=S.quotes.at(-1).cid;go('portal')});
 assert.ok(await p.getByText('Materiais já adquiridos',{exact:true}).isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS viewport '+viewport.width+' — proposal, purchase order, customer history');

 await ctx.close();console.log('PASS viewport '+viewport.width+' — request, file, language, management');
}
}finally{await browser.close();server.close()}
