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


 // Exercise partial purchase and outstanding technical questions in the live browser.
 const partial=await p.evaluate(()=>{
  mode='manage';person='u3';
  const q=normalizeRFQ({id:'QA-PARTIAL',cid:'c1',items:Array.from({length:5},(_,n)=>({name:'QA material '+n,qty:4,unit:'UN',answers:{},state:'Pronto para cotar',price:50,lead:'5 dias'})),stage:1,owner:'u1',created:date(),msgs:[],events:[],value:0,partial:'Não informado'});
  S.quotes.push(q);let i=q.items[4];recordClarification(q,i.lineId,'Confirme a medida');
  const blocked=!!offerCheck(q).error;const key=q.clarifications[0].id;
  const denied=!recordClarificationAnswer(q,'c2',key,'50 mm');const answered=recordClarificationAnswer(q,'c1',key,'50 mm');
  q.partial='Sim';q.partialEvidence='Confirmação fictícia QA';let ready=offerCheck(q).ready;
  q.revisions.push({n:1,date:date(),lines:ready.map(i=>({...structuredClone(i),priorConfirmed:0}))});
  const r=q.revisions[0],d={'Número do PO':'QA-PARTIAL-PO','Data do PO':'2026-12-04','Confirmar 0':4,'Confirmar 1':4};
  const c=orderCheck(q,r,d);q.orders.push({ref:c.ref,date:d['Data do PO'],lines:c.lines,owner:q.owner,revision:1});
  const duplicate=!!orderCheck(q,r,d).error;const excess=!!orderCheck(q,r,{...d,'Número do PO':'QA-EXCESS'}).error;
  return {blocked,denied,answered,ready:ready.length,confirmed:buyerProgress(q).confirmed,closed:fullyOrdered(q),duplicate,excess};
 });
 assert.deepEqual(partial,{blocked:true,denied:true,answered:true,ready:4,confirmed:2,closed:false,duplicate:true,excess:true});
 console.log('PASS viewport '+viewport.width+' — partial PO 2/5, clarification, duplicate/excess guards');

 await ctx.close();

 {
 // COM-RC1-02: all transitions through the interface. State reads only for assertions.
 const ui=await browser.newContext({viewport});const page=await ui.newPage();const faults=[];page.on('pageerror',e=>faults.push(e.message));page.on('dialog',d=>d.accept());
 const click=(name,root=page)=>root.getByRole('button',{name,exact:true}).first().click();
 const dialog=page.locator('.dialog');const field=(name)=>dialog.locator('[name="'+name+'"]');
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('petrotec.v3')));
 const close=()=>click('Fechar',dialog);
 const nav=async(name)=>{if(await dialog.count())await close();await click(name)};
 async function openManage(id,claim=false){await nav('Gestão · demo');await click('Atendimentos e vendas');let card=page.locator('.lane .card').filter({hasText:id+' ·'});if(claim){await click('Assumir',card);if(await dialog.count())await click('Atribuir',dialog)}await click('Abrir',page.locator('.lane .card').filter({hasText:id+' ·'}))}
 async function openPortal(id){await nav('Área do cliente');if(!(await page.getByText('Acompanhe suas necessidades',{exact:true}).count()))await click('Comprador QA · Empresa Fictícia');await click('Acompanhar e conversar',page.locator('#app .card').filter({has:page.getByText(id,{exact:true})}))}
 await page.goto('http://127.0.0.1:'+server.address().port);
 assert.ok(await page.getByText('Dados apenas neste navegador · Sem envio externo, autenticação real ou integração com ERP/WhatsApp',{exact:true}).isVisible());
 await click('Encaminhar minha necessidade');await field('Sua necessidade').fill('Preciso de uma vedação, não conheço a medida.');await field('Empresa').fill('Empresa Fictícia');await field('Nome').fill('Comprador QA');await field('E-mail').fill('comprador@example.test');await field('intakeFiles').setInputFiles({name:'orientacao.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% fictício para QA')});await click('Encaminhar minha necessidade',dialog);
 await dialog.getByText('Solicitação registrada na demonstração',{exact:true}).waitFor();let q=(await state()).quotes.at(-1);const first=q.id;assert.equal(q.intake.files[0].saved,true);assert.equal(q.intake.raw,'Preciso de uma vedação, não conheço a medida.');
 await click('Ativar acesso demonstrativo',dialog);await field('email').fill('comprador@example.test');await click('Ativar acesso',dialog);
 await openManage(first,true);await click('Solicitar esclarecimento',dialog);await field('Pergunta ao cliente').fill('Qual o diâmetro interno?');await click('Registrar pergunta',dialog);
 await openPortal(first);await click('Responder',dialog);await field('Resposta').fill('20 mm, medida ilustrativa.');await click('Enviar resposta',dialog);assert.ok(await dialog.getByText('Resposta: 20 mm, medida ilustrativa.',{exact:true}).isVisible());
 q=(await state()).quotes.find(q=>q.id===first);assert.equal(q.clarifications[0].status,'Respondido — conferir');console.log('PASS COM-RC1 journey 1 viewport '+viewport.width);
 // Second request: unstructured document, specialist interpretation, partial offer and purchase.
 await nav('Área do cliente');await click('Nova necessidade');await field('intakeFiles').setInputFiles({name:'lista-ficticia.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% lista fictícia')});await click('Encaminhar minha necessidade',dialog);await dialog.getByText('Solicitação registrada na demonstração',{exact:true}).waitFor();q=(await state()).quotes.at(-1);const second=q.id;
 await openManage(second,true);await click('Identificar mais materiais',dialog);await field('Materiais identificados').fill('Descrição;Quantidade;Unidade\nO-ring QA;4;UN\nGaxeta QA;4;UN\nJunta QA;4;UN\nRetentor QA;4;UN\nVedação QA;4;UN');await click('Adicionar para conferência',dialog);
 await click('Conferir interpretação',dialog);for(let n=1;n<=4;n++){await field('Decisão '+n).selectOption('Confirmado')}await click('Salvar conferência',dialog);
 await click('Solicitar esclarecimento',dialog);await field('Material').selectOption({label:'Vedação QA'});await field('Pergunta ao cliente').fill('Qual a especificação da vedação?');await click('Registrar pergunta',dialog);
 await openPortal(second);await click('Responder',dialog);await field('Resposta').fill('Ainda não tenho a especificação. Autorizo proposta parcial.');await click('Enviar resposta',dialog);
 await openManage(second);await click('Conferir documentos e proposta parcial',dialog);await dialog.locator('select[name^="Documento "]').first().selectOption('Conferido');await field('Permite proposta parcial').selectOption('Sim');await field('Evidência da autorização').fill('Resposta do comprador QA nesta solicitação.');await click('Salvar conferência',dialog);
 await click('Tratar itens',dialog);for(let n=1;n<=4;n++){await field('Status '+n).selectOption('Pronto para cotar');await field('Preço unitário '+n).fill('50');await field('Prazo '+n).fill('5 dias úteis')}await click('Salvar tratamento dos itens',dialog);
 await click('Emitir proposta',dialog);await field('Validade').fill('2027-01-31');await click('Registrar proposta enviada (simulação)',dialog);
 await click('Registrar PO',dialog);await field('Número do PO').fill('PO-QA-UI');await field('Confirmar 0').fill('4');await field('Confirmar 1').fill('4');await click('Confirmar pedido',dialog);
 q=(await state()).quotes.find(q=>q.id===second);assert.equal(q.orders[0].lines.length,2);assert.equal(q.revisions[0].lines.length,4);assert.equal(q.value,400);assert.ok(q.stage<6);assert.ok(q.intake.files[0].saved);assert.ok(q.items[0].referenceOnly);console.log('PASS COM-RC1 journey 2 viewport '+viewport.width);
 // Third request: re-quote from actual PO history created by the UI.
 await nav('Área do cliente');await page.getByText('Materiais já adquiridos',{exact:true}).waitFor();await click('Cotar novamente',page.locator('#app .card').filter({has:page.getByRole('heading',{name:'O-ring QA',exact:true})}));await field('Quantidade').fill('2');await click('Adicionar à nova cotação',dialog);
 assert.equal(await field('E-mail').inputValue(),'comprador@example.test');await dialog.getByRole('checkbox').check();await click('Enviar solicitação',dialog);await dialog.getByText('Solicitação recebida!',{exact:true}).waitFor();
 let repeat=(await state()).quotes.at(-1);assert.equal(repeat.items[0].price,0);assert.equal(repeat.items[0].lead,'');assert.equal(repeat.items[0].qty,2);assert.equal(repeat.items[0].answers['Referência de compra anterior'],'PO-QA-UI');assert.equal(repeat.cid,q.cid);assert.deepEqual(faults,[]);console.log('PASS COM-RC1 journey 3 viewport '+viewport.width);

 // COM-RC1-04: management changes public content, independent PT/EN, persisted after reload.
 await nav('Gestão · demo');await click('Conhecimento e publicação');
 const ptTitle=page.locator('[name="Título da experiência inicial"]');const oldPT=await ptTitle.inputValue();await ptTitle.fill('Central técnica QA em português');await click('Salvar configuração pública');
 await click('Textos da central');const oldEN=await field('uxTitle').inputValue();await field('uxTitle').fill('QA technical centre in English');await click('Salvar conteúdo em inglês',dialog);
 await nav('Produtos e soluções');assert.ok(await page.getByRole('heading',{name:'Central técnica QA em português',exact:true}).isVisible());await click('EN');assert.ok(await page.getByRole('heading',{name:'QA technical centre in English',exact:true}).isVisible());await page.reload();assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.ok(await page.getByRole('heading',{name:'QA technical centre in English',exact:true}).isVisible());
 await click('PT');await nav('Gestão · demo');await click('Conhecimento e publicação');await page.locator('[name="Título da experiência inicial"]').fill(oldPT);await click('Salvar configuração pública');await click('Textos da central');await field('uxTitle').fill(oldEN);await click('Salvar conteúdo em inglês',dialog);await nav('Produtos e soluções');assert.ok(await page.getByRole('heading',{name:oldPT,exact:true}).isVisible());
 assert.deepEqual(faults,[]);console.log('PASS COM-RC1-04 public content PT/EN management persistence and restore viewport '+viewport.width);


 // PET-COM-003: portfolio and account rules through the actual interface.
 await nav('Gestão · demo');await click('Clientes e CRM');
 const accountCard=(name)=>page.locator('#app .card').filter({has:page.getByRole('heading',{name,exact:true})});
 const account=async(name)=>{if(await dialog.count())await close();await click('Relacionamento 360°',accountCard(name))};
 await account('Atlântico Offshore (fictícia)');await click('Nova unidade',dialog);await field('Unidade').fill('Unidade QA');await click('Salvar unidade',dialog);
 await click('Novo contato',dialog);await field('Nome').fill('Contato QA');await field('E-mail').fill('carteira@example.test');await field('Unidade').selectOption({label:'Unidade QA'});await click('Salvar contato',dialog);
 assert.ok(await dialog.getByText('Unidade QA',{exact:true}).isVisible());assert.ok(await dialog.getByText(/Contato QA ·/).isVisible());
 let crmState=await state();let aa=crmState.crm.accounts.find(a=>a.name==='Atlântico Offshore (fictícia)');let bb=crmState.crm.accounts.find(a=>a.name==='Mares Engenharia (fictícia)');assert.notEqual(aa.segment,bb.segment);assert.equal(crmState.clients.filter(c=>c.aid===aa.id).length,2);
 await click('Registrar interação',dialog);await field('Contato').selectOption({label:'Contato QA'});await field('Contexto e resultado').fill('Contato recente, sem nova compra.');await click('Salvar interação',dialog);
 assert.ok(await dialog.getByText('Contato recente, sem nova compra.',{exact:true}).isVisible());await close();
 await account('Empresa Fictícia');assert.ok(await dialog.getByText(/PO PO-QA-UI/).isVisible());await close();
 await click('Regras de relacionamento');await click('Nova regra',dialog);await field('Ação sugerida').fill('QA contato segmentado');await field('Evento').selectOption('contact');await field('Segmento').selectOption(bb.segment);await field('Intervalo em dias').fill('1');await click('Salvar regra',dialog);await close();
 await click('Minha operação');let suggestion=page.locator('.notice').filter({has:page.getByText('QA contato segmentado',{exact:true})});assert.equal(await suggestion.count(),1);await click('Programar ação',suggestion);await click('Programar',dialog);
 assert.equal(await page.locator('.notice').filter({has:page.getByText('QA contato segmentado',{exact:true})}).count(),1);
 let action=page.locator('.notice').filter({has:page.getByText('QA contato segmentado',{exact:true})});await click('Adiar',action);await field('Motivo').fill('Aguardar disponibilidade do contato.');await click('Confirmar adiamento',dialog);await click('Registrar resultado',action);await field('Contexto e resultado').fill('QA: oportunidade de conversar sobre aplicações.');await field('Resultado').selectOption('Oportunidade identificada');await click('Salvar interação',dialog);
 crmState=await state();let rule=crmState.crm.rules.find(r=>r.title==='QA contato segmentado'),acts=crmState.actions.filter(a=>a.ruleBase?.startsWith('crm:'+rule.id+':'));assert.equal(acts.length,1);assert.equal(acts[0].done,true);assert.equal(acts[0].aid,bb.id);assert.equal(acts[0].deferrals.length,1);assert.equal(crmState.crm.interactions.filter(i=>i.actionId===acts[0].id).length,1);
 // Read-only evaluation of future date: no state manipulation.
 assert.equal(await page.evaluate(id=>{let r=S.crm.rules.find(x=>x.title==='QA contato segmentado');return crmCandidates(crmAccount(id),r,crmPlus(crmToday(),2)).length},bb.id),1);
 assert.deepEqual(faults,[]);console.log('PASS PET-COM-003 portfolio, contacts, partial PO, segmented rule, deduplication, deferral, completion, next cycle viewport '+viewport.width);

 await ui.close();
 }
console.log('PASS viewport '+viewport.width+' — request, file, language, management');
}
}finally{await browser.close();server.close()}
