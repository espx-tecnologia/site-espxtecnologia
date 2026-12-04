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
 await ctx.close();console.log('PASS viewport '+viewport.width+' — request, file, language, management');
}
}finally{await browser.close();server.close()}
