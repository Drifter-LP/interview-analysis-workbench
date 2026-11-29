const{chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 const base='http://127.0.0.1:9896',p=await b.newPage();
 const login=async page=>{assert.ok((await page.request.post(base+'/auth/login',{headers:{Origin:base},data:{username:'qa_owner',password:'temporary-qa-login-123'}})).ok());await page.route('**/auth/changelog',r=>r.fulfill({json:{items:[]}}));await page.goto(base+'/');await page.waitForFunction(()=>window.emptyCoachmarkGuide&&window.researchNavigation)};
 await login(p);await p.evaluate(()=>switchView('editor'));await p.locator('#cmTourRoot').waitFor();
 await p.waitForResponse(r=>r.url().endsWith('/auth/guide-seen')&&r.status()===200).catch(()=>{});
 const fresh=await b.newPage();await login(fresh);await fresh.evaluate(()=>switchView('editor'));await fresh.locator('#cmReopenPill').waitFor();assert.ok(await fresh.locator('#cmTourRoot').isHidden());
 await fresh.locator('#cmReopenPill').click();await fresh.locator('#cmTourRoot').waitFor();
 let historyDone=false;
 await p.route('**/api/research-projects/speed-qa/word-cooccurrence**',async r=>{if(r.request().url().endsWith('/history')){await new Promise(resolve=>setTimeout(resolve,1800));historyDone=true;return r.fulfill({json:[]})}return r.fulfill({json:{status:'review',step:2,revision:1,interviews:[{id:'synthetic',name:'虚构测试',text:'社区服务',blocks:[{id:'qa',start:0,end:4,include:true,kind:'content'}],issues:[]}]}})});
 await p.evaluate(()=>{const project={id:'speed-qa',name:'虚构速度验收',interviews:[]};researchProjects=[project];selectedResearchProject=project;switchView('analysis','focused')});
 const started=Date.now();await p.getByRole('button',{name:'词语探索',exact:true}).click();await p.waitForFunction(()=>wordCooccurrence.active&&!wordCooccurrence.loading&&wordCooccurrence.materials.length===1);
 assert.equal(historyDone,false,'draft must render before slow history');console.log('FIRST_RENDER_MS',Date.now()-started,'HISTORY_DELAY_MS',1800);
 console.log('PASS account-level guide memory with fresh browser storage, manual reopen, slow history not blocking');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
