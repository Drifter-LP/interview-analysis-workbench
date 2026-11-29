/* Feature selection UI. Stopword edits stay local until explicitly applied. */
window.renderFeatureWords = function({root,heading,nextButton,draft,autoTokenize=false,apply,recommend,showSource,notify,setPending=()=>{}}) {
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const button=(text,cls='')=>{const n=el('button',cls,text);n.type='button';return n;};
 const page=el('div','fw-page');root.append(page);
 const settings=el('div','fw-settings');
 const mode=el('select','fw-mode');mode.setAttribute('aria-label','统计文本范围');mode.title='仅受访者回答：只统计明确标注的受访者回答；整块原文包含提问。';mode.append(new Option('仅受访者回答','answers'),new Option('整块原文（包含提问）','all'));mode.value=draft.token_mode||'answers';
 const initial=new Set(draft.stopwords||[]);let stops=new Set(initial),saving=false,focusWord='',hitIndex=0;
 const changed=()=>stops.size!==initial.size||[...stops].some(w=>!initial.has(w));
 const stopButton=button('停用词','fw-stop-trigger');stopButton.title=`管理停用词（${initial.size} 个）`;stopButton.setAttribute('aria-expanded','false');stopButton.setAttribute('aria-haspopup','dialog');
 const rerun=button('重新分词');rerun.hidden=Array.isArray(draft.candidates)&&draft.candidates.length>0;settings.append(rerun);if(nextButton){nextButton.title='确认已选词并生成词语共现图';settings.append(nextButton);}if(heading){heading.classList.add('fw-heading');heading.append(settings);}else page.append(settings);
 const grid=el('div','fw-grid'),main=el('section','fw-candidates'),side=el('aside','fw-selected');grid.append(main,side);page.append(grid);
 const toolbar=el('div','fw-toolbar'),title=el('h3','','候选词'),search=el('input'),single=el('input');
 const total=el('small','fw-total');title.append(total);
 search.type='search';search.placeholder='搜索候选词';search.setAttribute('aria-label','搜索候选词');
 const ai=button('AI 推荐','fw-ai');ai.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z"/></svg><span>AI 推荐</span>';
 const toolbarActions=el('div','fw-toolbar-actions');toolbarActions.append(mode,ai);toolbar.append(title,toolbarActions);
 const filters=el('div','fw-filters'),singleLabel=el('label','fw-single-filter');single.type='checkbox';singleLabel.append(single,'隐藏单字词');filters.append(search,singleLabel);main.append(toolbar,filters);
 const sideHead=el('div','fw-side-head'),sideTitle=el('h3'),sideBody=el('div','fw-side-body');sideHead.append(sideTitle,stopButton);side.append(sideHead,sideBody);
 const recommendationBox=el('section','fw-recommendation');recommendationBox.hidden=true;main.append(recommendationBox);
 const objective=el('input');objective.placeholder='研究关注点（可选，例如：医保政策如何影响诊疗）';objective.maxLength=1000;objective.setAttribute('aria-label','AI推荐研究关注点');
 const run=button('开始推荐','primary'),dismiss=button('收起'),actions=el('div','fw-recommend-actions'),recommendations=el('div','fw-recommend-results');run.title='使用 DeepSeek Flash；仅发送项目名称、候选词及块频和填写的关注点，不发送访谈原文或录音。';actions.append(run,dismiss);recommendationBox.append(objective,actions,recommendations);
 let recommending=false;
 ai.onclick=()=>{recommendationBox.hidden=!recommendationBox.hidden;};dismiss.onclick=()=>{recommendationBox.hidden=true;};
 run.onclick=async()=>{
  if(recommending||saving)return;if(changed()||mode.value!==(draft.token_mode||'answers')){notify('请先应用统计范围或保存停用词，再推荐');return;}
  recommending=true;run.disabled=true;run.textContent='AI推荐中…';recommendations.replaceChildren();rerun.disabled=true;stopButton.disabled=true;mode.disabled=true;
  try{
   const data=await recommend({revision:draft.revision,objective:objective.value.trim()});if(!page.isConnected)return;
   const picks=[],skipped=data.skipped_count>0?`，已跳过 ${data.skipped_count} 条未采用的推荐`:'',note=el('p','fw-note',`保留 ${data.recommendations.length} 个合格推荐${skipped}。勾选后加入，不覆盖已有选择。`);note.setAttribute('role','status');recommendations.append(note);
   for(const row of data.recommendations){const label=el('label','fw-recommend-row'),check=el('input'),detail=el('span');check.type='checkbox';check.checked=true;check.dataset.recommendedWord=row.word;detail.append(el('strong','',row.word),el('small','',row.reason));label.append(check,detail);recommendations.append(label);picks.push(check);}
   const accept=button('加入勾选推荐词','primary');accept.onclick=()=>{let n=0;for(const check of picks)if(check.checked&&valid.has(check.dataset.recommendedWord)&&!chosen.has(check.dataset.recommendedWord)){chosen.add(check.dataset.recommendedWord);n++;}draw();notify(`已新增 ${n} 个推荐词，原有选择已保留`);};recommendations.append(accept);
  }catch(e){if(page.isConnected){const error=el('p','fw-note',(e.message||'推荐未完成。')+' 已选词未改变。');error.setAttribute('role','alert');recommendations.append(error);}}
  finally{recommending=false;if(page.isConnected){run.disabled=false;run.textContent='重新推荐';rerun.disabled=stopButton.disabled=mode.disabled=false;}}
 };
 const list=el('div','fw-word-list');main.append(list);const empty=el('div','fw-empty-state');main.append(empty);
 const resultFooter=el('footer','fw-result-footer'),resultCount=el('span');resultFooter.append(resultCount,el('span','','数字表示包含该词的文本块数'));main.append(resultFooter);
 const valid=new Set((draft.candidates||[]).map(x=>x.word)),chosen=new Set((draft.selected_words||[]).filter(w=>valid.has(w)));draft.selected_words=[...chosen];
 const summary=el('p','fw-note');summary.hidden=true;page.append(summary);
 function preview(word){
  sideBody.querySelector('.fw-preview')?.remove();if(!word)return;
  const box=el('section','fw-preview');box.append(el('h3','',`原文预览 · ${word}`));
  const hits=[];for(const t of draft.interviews||[])for(const b of t.blocks||[])if(b.include&&(b.tokens||[]).includes(word))hits.push({t,b});
  if(hits.length){
   hitIndex=Math.min(hitIndex,hits.length-1);
   const {t,b}=hits[hitIndex],quoteBox=el('div','fw-quote-box'),quoteHead=el('div','fw-quote-head'),nav=el('div','fw-quote-nav'),quote=el('p','fw-quote');
   const blockIndex=t.blocks.indexOf(b)+1,label=el('span','',`${t.name} · 第 ${String(blockIndex).padStart(2,'0')} 块`);label.title=t.name;
   const count=el('span','',`${hitIndex+1} / ${hits.length}`);count.setAttribute('aria-live','polite');nav.append(count);
   for(const [delta,symbol,name] of [[-1,'‹','上一段原文'],[1,'›','下一段原文']]){
    const arrow=button(symbol);arrow.setAttribute('aria-label',name);arrow.disabled=!hits[hitIndex+delta];arrow.onclick=()=>{hitIndex+=delta;preview(word);const arrows=[...sideBody.querySelectorAll('.fw-quote-nav button')];(arrows.find(x=>x.getAttribute('aria-label')===name&&!x.disabled)||arrows.find(x=>!x.disabled))?.focus({preventScroll:true});};nav.append(arrow);
   }
   quoteHead.append(label,nav);
   const text=Array.from(t.text).slice(b.start,b.end).join(''),match=text.indexOf(word);
   if(match<0)quote.textContent=text;else quote.append(text.slice(0,match),el('mark','',word),text.slice(match+word.length));
   quoteBox.append(quoteHead,quote);box.append(quoteBox);
   const link=button('查看原文上下文 ↗','fw-link');link.onclick=()=>showSource(t,b);box.append(link);
  }else box.append(el('p','fw-note','重新分词后可查看对应原文。'));
  sideBody.append(box);
 }
 function sync(){
  draft.selected_words=[...chosen];
  sideTitle.textContent=`已选特征词 · ${chosen.size}`;
  if(!chosen.has(focusWord)){focusWord=chosen.values().next().value||'';hitIndex=0;}
  const tags=el('div','fw-selected-tags');
  for(const word of chosen){const tag=button(word);tag.title=word;tag.setAttribute('aria-pressed',String(word===focusWord));tag.onclick=()=>{focusWord=word;hitIndex=0;sync();[...sideBody.querySelectorAll('.fw-selected-tags button')].find(x=>x.textContent===word)?.focus({preventScroll:true});};tags.append(tag);}
  sideBody.replaceChildren(tags);
  if(chosen.size<2)sideBody.append(el('p','fw-note','请至少勾选 2 个候选词。'));
  list.querySelector('.fw-focused-word')?.classList.remove('fw-focused-word');
  if(focusWord)list.querySelector(`input[data-word="${CSS.escape(focusWord)}"]:checked`)?.parentElement.classList.add('fw-focused-word');
  summary.textContent=`已选 ${chosen.size} 个特征词`;
  pending();
  preview(focusWord);
 }
 function draw(){
  const scroll=list.scrollTop;list.replaceChildren();const q=search.value.trim().toLowerCase(),allCandidates=draft.candidates||[],rows=allCandidates.filter(x=>x.word.toLowerCase().includes(q)&&(!single.checked||Array.from(x.word).length!==1));
  rows.sort((a,b)=>b.blocks-a.blocks);
  total.textContent=`${allCandidates.length} 个`;resultCount.textContent=rows.length===allCandidates.length?`显示全部 ${allCandidates.length} 个候选词`:`显示 ${rows.length} / ${allCandidates.length} 个候选词`;
  for(const x of rows){const label=el('label','fw-word'),input=el('input'),term=el('span','fw-term',x.word);term.title=x.word;input.type='checkbox';input.dataset.word=x.word;input.checked=chosen.has(x.word);label.classList.toggle('selected',input.checked);label.append(input,term,el('small','',String(x.blocks)));input.onchange=()=>{if(input.checked){chosen.add(x.word);focusWord=x.word;hitIndex=0;}else chosen.delete(x.word);label.classList.toggle('selected',input.checked);sync();};list.append(label);}
  empty.replaceChildren();
  if(saving){
   const box=el('div','fw-loading-state');box.setAttribute('role','status');
   const spin=el('span','fw-spinner');spin.setAttribute('aria-hidden','true');
   box.append(spin,el('span','','正在分词…'));empty.append(box);
  }else if(!rows.length){
   if(!allCandidates.length&&mode.value==='answers'){
    const msg=el('p','fw-note','按「仅受访者回答」统计时没有候选词。可切换为整块原文重新提取，统计将包括提问。');
    const switchBtn=button('切换为「整块原文（包含提问）」并提取词语','primary fw-switch-all');
    switchBtn.onclick=()=>{mode.value='all';mode.dispatchEvent(new Event('change'));};
    empty.append(msg,switchBtn);
   }else{
    empty.append(el('p','fw-note','没有匹配的候选词'));
   }
  }
  empty.hidden=!saving&&!!rows.length;list.hidden=!rows.length;list.scrollTop=scroll;sync();
 }
 search.oninput=single.onchange=()=>{list.scrollTop=0;draw();};draw();
 const pop=el('section','fw-popover');pop.setAttribute('popover','manual');pop.setAttribute('role','dialog');pop.setAttribute('aria-label','停用词管理');page.append(pop);
 const head=el('header'),popTitle=el('h3'),close=button('×','fw-close');close.setAttribute('aria-label','关闭停用词管理');head.append(popTitle,close);
 const find=el('input');find.type='search';find.placeholder='搜索停用词';find.setAttribute('aria-label','搜索停用词');
 const addRow=el('div','fw-add-row'),entry=el('input'),add=button('+ 添加');entry.placeholder='输入新词';entry.setAttribute('aria-label','添加停用词');addRow.append(entry,add);
 const helper=el('p','fw-note','支持粘贴多个词，空格或换行分隔；自动去重'),chips=el('div','fw-stop-list'),changes=el('div','fw-changes'),diff=el('span'),reset=button('撤销修改','fw-link');changes.append(diff,reset);
 const footer=el('footer'),cancel=button('取消'),save=button('保存并重新分词','primary');footer.append(cancel,save);
 pop.append(head,find,addRow,helper,chips,changes,el('p','fw-note','保存前不会改变当前分词结果。'),footer);
 function pending(){setPending(saving||changed()||mode.value!==(draft.token_mode||'answers')||chosen.size<2);}
 pending();
 mode.onchange=()=>{
  if(changed()){notify('请先保存或取消停用词修改');mode.value=draft.token_mode||'answers';pending();return;}
  submit(initial);
 };
 function drawStops(){
  popTitle.textContent=`停用词管理 · ${stops.size} 个`;chips.replaceChildren();const q=find.value.trim().toLowerCase();
  for(const w of stops){if(!w.toLowerCase().includes(q))continue;const tag=el('span','fw-stop-tag');if(!initial.has(w))tag.classList.add('added');const remove=button('×');remove.setAttribute('aria-label','删除停用词 '+w);remove.disabled=saving;remove.onclick=()=>{stops.delete(w);drawStops();};tag.append(el('span','',w),remove);chips.append(tag);}
  if(!chips.childElementCount)chips.append(el('p','fw-note','没有匹配的停用词'));
  const added=[...stops].filter(w=>!initial.has(w)).length,deleted=[...initial].filter(w=>!stops.has(w)).length;
  diff.textContent=changed()?`待保存：新增 ${added} 个 · 删除 ${deleted} 个`:'未修改';reset.disabled=!changed()||saving;save.disabled=!changed()||saving;pending();
 }
 function addWords(){const words=entry.value.split(/\s+/u).filter(Boolean);if(!words.length)return;let count=0;for(const w of words)if(!stops.has(w)){stops.add(w);count++;}entry.value='';drawStops();if(!count)notify('这些词已在停用词中，未重复添加');}
 add.onclick=addWords;entry.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addWords();}};find.oninput=drawStops;reset.onclick=()=>{stops=new Set(initial);drawStops();};
 const controller=new AbortController();
 function position(){const r=stopButton.getBoundingClientRect(),width=Math.min(540,innerWidth-24);pop.style.width=width+'px';pop.style.left=Math.max(12,Math.min(r.left,innerWidth-width-12))+'px';pop.style.top=Math.max(12,Math.min(r.bottom+10,innerHeight-pop.offsetHeight-12))+'px';}
 function hide(discard=false){if(saving)return;if(changed()&&!discard){notify('停用词尚未保存，请保存或点击“取消”放弃修改');return;}if(pop.matches(':popover-open'))pop.hidePopover();stopButton.setAttribute('aria-expanded','false');stopButton.focus();}
 stopButton.onclick=()=>{if(pop.matches(':popover-open')){hide();return;}stops=new Set(initial);find.value=entry.value='';drawStops();pop.showPopover();position();stopButton.setAttribute('aria-expanded','true');find.focus();};
 close.onclick=()=>hide();cancel.onclick=()=>{stops=new Set(initial);drawStops();hide(true);};
 document.addEventListener('pointerdown',e=>{if(pop.matches(':popover-open')&&!pop.contains(e.target)&&!stopButton.contains(e.target))hide();},{signal:controller.signal});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop.matches(':popover-open')){e.preventDefault();hide();}},{signal:controller.signal});
 window.addEventListener('resize',()=>{if(pop.matches(':popover-open'))position();},{signal:controller.signal});
 async function submit(newStops,automatic=false){
  if(saving)return;saving=true;save.disabled=cancel.disabled=close.disabled=add.disabled=entry.disabled=find.disabled=rerun.disabled=mode.disabled=stopButton.disabled=true;main.inert=side.inert=true;chips.querySelectorAll('button').forEach(b=>b.disabled=true);setPending(true);
  draw();
  try{await apply({mode:mode.value,stopwords:[...newStops],keep:[...chosen],automatic});}
  catch(error){if(!automatic||error.status!==422)notify(error.message);mode.value=draft.token_mode||'answers';rerun.hidden=false;}
  finally{saving=false;if(page.isConnected){save.disabled=cancel.disabled=close.disabled=add.disabled=entry.disabled=find.disabled=rerun.disabled=mode.disabled=stopButton.disabled=false;main.inert=side.inert=false;drawStops();draw();}}
 }
 save.onclick=()=>submit(stops);rerun.onclick=()=>{if(changed()){notify('请先保存或取消停用词修改');return;}submit(initial);};
 const autoTimer=autoTokenize?setTimeout(()=>{if(page.isConnected&&!root.hidden)submit(initial,true);},0):null;
 return ()=>{clearTimeout(autoTimer);controller.abort();pop.remove();settings.remove();};
};
