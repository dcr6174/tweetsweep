import {demo,filterRows,exportPlan,readPlan,queuePage} from './archive.mjs';
const $=id=>document.getElementById(id),notice=s=>{$('notice').textContent=s;};
const size=16;let rows=[],marks=new Map(),view='all',page=0,isDemo=false,worker,timer,cache;
const controls=['query','kind','from','until','sort'];
const labels={post:'Original post',reply:'Reply',repost:'Likely repost',like:'Like'};
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn){const b=node('button',text,'small');b.addEventListener('click',fn);return b;}
function card(row){
 const box=node('article',null,'post'),state=marks.get(row.key);
 const title=node('p',[labels[row.kind],row.date??'Date unavailable',row.media?'Media attached':null,row.link?'Contains link':null].filter(Boolean).join(' · '),'meta');
 if(state)title.append(node('span',{'keep':'Protected','queue':'Queued','done':'Marked done'}[state],'badge'));
 box.append(title,node('p',row.text||'No text in the archive.'));
 const bar=node('div',null,'actions');
 const mark=(value,label)=>{const next=button(label,()=>{if(marks.get(row.key)===value)marks.delete(row.key);else marks.set(row.key,value);render();const replacement=[...$('posts').children].find(e=>e.dataset.key===row.key);replacement?.querySelector('button')?.focus();});next.setAttribute('aria-pressed',String(state===value));return next;};
 box.dataset.key=row.key;
 const action=row.kind==='like'?'Unlike on X ↗':row.kind==='repost'?'Undo repost on X ↗':'Delete on X ↗';
 if(row.url&&!isDemo&&state!=='keep'){
  const a=node('a',action,'open delete-link');a.href=row.url;a.target='_blank';a.rel='noreferrer noopener';bar.append(a);
 }else if(isDemo&&state!=='keep'){
  bar.append(button(action,()=>notice('Sample only. With your real archive this opens the post on X, where you decide what to do.')));
 }
 bar.append(mark('keep',state==='keep'?'Unprotect':'Keep'));
 if($('advanced').open){
  bar.append(mark('queue',state==='queue'?'Unqueue':'Queue'));
  if(state==='queue'||state==='done')bar.append(mark('done',state==='done'?'Clear done':'Mark done'));
 }
 box.append(bar);return box;
}
function render(){
 const filters=Object.fromEntries(controls.map(k=>[k,$(k).value]));
 const bad=filters.from&&filters.until&&filters.from>filters.until;
 const key=JSON.stringify(filters);
 if(cache?.rows!==rows||cache?.key!==key)cache={rows,key,matches:bad?[]:filterRows(rows,filters)};
 const results=view==='all'?cache.matches:cache.matches.filter(r=>marks.get(r.key)===view);
 const total=Math.max(1,Math.ceil(results.length/size));
 page=Math.min(page,total-1);
 const visible=results.slice(page*size,(page+1)*size);
 const counts={keep:0,queue:0,done:0}; for(const state of marks.values())counts[state]++;
 $('imported').textContent=rows.length;$('kept').textContent=counts.keep;$('queued').textContent=counts.queue;$('done').textContent=counts.done;
 $('result-count').textContent=bad?'The start date must come before or match the end date.':results.length+' '+(results.length===1?'match':'matches');
 $('prev').disabled=page===0;$('next').disabled=page>=total-1;$('page-label').textContent='Page '+(page+1)+' of '+total;
 $('queue-page').disabled=view!=='all'||!visible.some(r=>!marks.has(r.key));
 $('queue-page').onclick=()=>{const newly=visible.filter(r=>!marks.has(r.key)).length;marks=queuePage(marks,visible);notice(newly+' added to the review queue. Nothing was deleted.');render();};
 $('export').disabled=marks.size===0||isDemo;$('restore').disabled=isDemo||rows.length===0;
 $('posts').replaceChildren(...(visible.length?visible.map(card):[node('p','No items here. Try a different filter or tab.')]));
}
function setData(next,sample=false){
 rows=next; marks=new Map();isDemo=sample;view='all';page=0;
 for(const k of controls)$(k).value=k==='kind'?'all':k==='sort'?'new':'';
 for(const tab of document.querySelectorAll('[data-view]'))tab.setAttribute('aria-pressed',String(tab.dataset.view==='all'));
 $('workspace').hidden=false;$('metrics').hidden=!$('advanced').open;render();$('work-title').focus();
}
const canReplace=()=>marks.size===0||confirm('Replace this workspace and discard unsaved marks? You can cancel and export your review plan first.');
$('choose').onclick=()=>$('files').click();
$('files').onchange=()=>{
 const files=[...$('files').files];$('files').value='';if(!files.length||!canReplace())return;
 worker?.terminate();
 notice('Reading archive parts on this device…');
 worker=new Worker(new URL('./import-worker.mjs',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{
   if(Number.isInteger(data.progress))return notice('Reading archive on this device: '+data.progress+'%');
   worker.terminate();worker=null;if(data.error)return notice(data.error);
   const {rows,skipped,duplicates}=data.result;setData(rows);
   notice('Imported '+rows.length+' items locally.'+((duplicates||skipped)?' Skipped '+duplicates+' duplicate and '+skipped+' unreadable entries.':''));
 };
 worker.onerror=()=>{worker.terminate();worker=null;notice('Could not read the archive. Try fewer parts or a smaller selection.');};
 worker.postMessage(files);
};
$('demo').onclick=()=>{if(!canReplace())return;worker?.terminate();worker=null;setData(demo,true);notice('You’re viewing fictional sample data. No X account is connected.');};
$('reset').onclick=()=>{if(!canReplace())return;worker?.terminate();worker=null;rows=[];marks.clear();$('posts').replaceChildren();$('workspace').hidden=true;$('choose').focus();notice('Workspace cleared.');};
for(const k of controls)$(k).addEventListener('input',()=>{clearTimeout(timer);page=0;timer=setTimeout(render,k==='query'?110:0);});
for(const tab of document.querySelectorAll('[data-view]'))tab.onclick=()=>{view=tab.dataset.view;page=0;for(const t of document.querySelectorAll('[data-view]'))t.setAttribute('aria-pressed',String(t===tab));render();};
$('advanced').addEventListener('toggle',()=>{
 $('metrics').hidden=!$('advanced').open;
 if(!$('advanced').open&&view!=='all'){
  view='all';page=0;for(const t of document.querySelectorAll('[data-view]'))t.setAttribute('aria-pressed',String(t.dataset.view==='all'));
 }
 if(!$('workspace').hidden)render();
});
for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{page+=step;render();};
$('export').onclick=()=>{
 const url=URL.createObjectURL(new Blob([JSON.stringify(exportPlan(rows,marks),null,2)],{type:'application/json'}));
 const a=node('a');a.href=url;a.download='tweetsweep-review-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 notice('Review plan exported. It contains post IDs and links, but no post text. Keep it private if those links are sensitive.');
};
$('restore').onclick=()=>$('plan').click();
$('plan').onchange=async()=>{
 const f=$('plan').files[0];$('plan').value='';
 if(!f)return;
 if(f.size>12*1024*1024)return notice('Review plans must be under 12 MiB.');
 if(marks.size&&!confirm('Replace existing marks with this review plan?'))return;
 const current=rows;
 try{const next=readPlan(await f.text(),current);if(current!==rows)return;marks=next;notice('Restored '+marks.size+' marks that match this archive.');render();}catch(err){notice(err.message);}
};
