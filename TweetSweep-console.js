/* TweetSweep - experimental X browser UI archive cleanup. No tokens or private endpoints. */
(()=>{
"use strict";
const DAY = 86400000;
const own=(obj,key)=>Object.hasOwn(obj,key);
const validId=x=>typeof x==='string'&&/^[1-9][0-9]{0,24}$/.test(x);
const allowed=/^(?:tweet|tweets|like|likes)(?:-part\d+)?\.(?:js|json)$/i;
const wrapper=/^(?:window\.)?YTD\.(tweet|tweets|like|likes)\.part\d+\s*=\s*/i;
const maxBytes=256*1024*1024;
const maxEntries=200000;
const maxEntryChars=2*1024*1024;
const maxDisplayChars=32000000;
function readPart(name,source) {
  if(!allowed.test(name)) throw Error('Select a tweets.js or like.js file (numbered parts are supported).');
  const raw=source.trim().replace(/^\uFEFF/,'');
  const prefix=raw.match(wrapper);
  const expected=/^likes?/i.test(name)?'likes':'posts';
  if (!prefix && !raw.startsWith('[')) throw Error('Unrecognized archive data. No scripts were run.');
  if (prefix && (/^likes?$/i.test(prefix[1])?'likes':'posts')!==expected) throw Error('The file name and data type do not match.');
  let data; try {data=JSON.parse(raw.slice(prefix?.[0].length??0).replace(/;$/,''));} catch {throw Error('Invalid archive data. Choose the original post or like file.');}
  if(!Array.isArray(data)||data.length>75000) throw Error('Expected an archive array of up to 75,000 entries per part.');
  let skipped=0; const rows=[];
  for(const item of data){
    const row=normalizeRow(item,expected);
    if(row)rows.push(row);else skipped++;
  }
  return {rows,skipped};
}
function normalizeRow(rawRow,expected){
    const isLike=expected==='likes';
    const row=rawRow&&typeof rawRow==='object'&&(isLike?own(rawRow,'like'):own(rawRow,'tweet'))?rawRow[isLike?'like':'tweet']:null;
    const id=isLike?row?.tweetId:row?.id_str;
    const full=row?.full_text??row?.fullText??row?.text;
    if(!validId(id))return null;
    const text=typeof full==='string'?full.slice(0,20000):'';
    const ms=isLike||typeof row.created_at!=='string'?NaN:Date.parse(row.created_at);
    const date=Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null;
    const reply=validId(row.in_reply_to_status_id_str)||validId(row.in_reply_to_user_id_str);
    const repost=!isLike&&(/^RT @\w+:/u.test(text)||row.retweeted_status!==undefined);
    const media=!isLike&&[row.extended_entities?.media,row.entities?.media].some(x=>Array.isArray(x)&&x.length>0);
    const link=/https?:\/\//i.test(text)||(Array.isArray(row.entities?.urls)&&row.entities.urls.length>0);
    return {key:(isLike?'like:':'post:')+id,id,text,date,kind:isLike?'like':repost?'repost':reply?'reply':'post',media,link,url:'https://x.com/i/web/status/'+id};
}

// Read the JSON array incrementally without evaluating its optional X wrapper.
// Scan one object at a time and never assemble the whole file in memory.
async function streamPart(file,consume,onBytes){
  const kind=/^likes?/i.test(file.name)?'likes':'posts';
  const reader=file.stream().getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let header='',state='header',depth=0,inString=false,escape=false,buffer='',used=0;
  function chunk(text){
    let mark=state==='object'?0:-1;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(state==='header'){
        if(c!=='['){header+=c;if(header.length>240)throw Error('This file does not start with a recognized X archive header.');continue;}
        const h=header.trim(),match=h.match(wrapper);
        if(h&&(!match||match[0]!==h||(/^likes?$/i.test(match[1])?'likes':'posts')!==kind))throw Error('The archive header does not match this file.');
        state='first';continue;
      }
      if(state==='object'){
        if(inString){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')inString=false;}
        else if(c==='"')inString=true;
        else if(c==='{'||c==='[')depth++;
        else if(c==='}'||c===']'){
          if(--depth===0){
            if(buffer.length+i+1-mark>maxEntryChars)throw Error('An archive entry is too large to read safely.');
            let raw; try{raw=JSON.parse(buffer+text.slice(mark,i+1));}catch{throw Error('An archive entry contains invalid JSON.');}
            consume(normalizeRow(raw,kind));buffer='';mark=-1;state='separator';
          }
        }
        continue;
      }
      if(c===' '||c==='\t'||c==='\r'||c==='\n')continue;
      if((state==='first'||state==='separator')&&c===']'){state='finished';continue;}
      if(state==='separator'&&c===','){state='next';continue;}
      if((state==='first'||state==='next')&&c==='{'){depth=1;state='object';mark=i;continue;}
      if(state==='finished'&&c===';'){state='closed';continue;}
      throw Error('The archive is not a valid list of post or like records.');
    }
    if(mark>=0){if(buffer.length+text.length-mark>maxEntryChars)throw Error('An archive entry is too large to read safely.');buffer+=text.slice(mark);}
  }
  try{
    while(true){
      const {value,done}=await reader.read();if(done)break;
      used+=value.byteLength;if(used>file.size||used>maxBytes)throw Error('The archive exceeded the import limit.');
      let text;try{text=decoder.decode(value,{stream:true});}catch{throw Error('Archive must be valid UTF-8.');}
      chunk(text);onBytes(value.byteLength);
    }
    let tail;try{tail=decoder.decode();}catch{throw Error('Archive must be valid UTF-8.');}
    chunk(tail);
    if(state!=='finished'&&state!=='closed')throw Error('The archive is incomplete. Choose the original file or download it again.');
  }finally{try{await reader.cancel();}catch{}reader.releaseLock();}
}
async function streamArchiveFiles(files,onProgress=()=>{}){
  const total=files.reduce((n,f)=>n+f.size,0);
  if(!files.length||files.length>40||total>maxBytes)throw Error('Choose up to 40 post or like files totaling at most 256 MiB.');
  const rows=new Map();let processed=0,last=0,skipped=0,duplicates=0,entries=0,displayChars=0;
  for(const file of files){
    if(!allowed.test(file.name))throw Error('Choose tweets.js or like.js from your archive’s data folder. Numbered parts are supported.');
    await streamPart(file,row=>{
      if(++entries>maxEntries)throw Error('Open fewer archive parts: one workspace can display up to 200,000 records.');
      if(!row){skipped++;return;} if(rows.has(row.key)){duplicates++;return;}
      displayChars+=row.text.length;
      if(displayChars>maxDisplayChars)throw Error('This archive has too much post text for one workspace. Choose fewer parts if available.');
      rows.set(row.key,row);
    },bytes=>{
      processed+=bytes;
      if(processed-last>=4*1024*1024){last=processed;onProgress(Math.min(99,Math.floor(processed/total*100)));}
    });
  }
  return {rows:[...rows.values()],skipped,duplicates};
}

function combine(parts){
  const bag=new Map(); let skipped=0,duplicates=0;
  for(const part of parts){skipped+=part.skipped;for(const row of part.rows){if(bag.has(row.key)) duplicates++;else bag.set(row.key,row);}}
  return {rows:[...bag.values()],skipped,duplicates};
}
function filterRows(rows,{query='',kind='all',from='',until='',sort='new'}={}){
  const words=query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return rows.filter(r=>{
    if(kind==='media'?!r.media:kind==='link'?!r.link:kind!=='all'&&r.kind!==kind) return false;
    if((from||until)&&(!r.date||(from&&r.date<from)||(until&&r.date>until))) return false;
    const hay=r.text.normalize('NFKC').toLowerCase();
    return words.every(w=>hay.includes(w));
  }).sort((a,b)=> a.date===b.date? a.key.localeCompare(b.key):!a.date?1:!b.date?-1:sort==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
}
function exportPlan(rows,marks,date=new Date()){
  return {format:'tweetsweep-review-plan-v1',createdAt:date.toISOString(),note:'Review checklist only. Marked done is self-reported, not verified by X.',items:rows.filter(r=>['queue','done','keep'].includes(marks.get(r.key))).map(r=>({id:r.id,kind:r.kind,state:marks.get(r.key),url:r.url}))};
}
function readPlan(source,rows){
  let data; try{data=JSON.parse(source);}catch{throw Error('This review plan is not valid JSON.');}
  if(data?.format!=='tweetsweep-review-plan-v1'||!Array.isArray(data.items)||data.items.length>100000) throw Error('Choose an exported TweetSweep review plan.');
  const index=new Map(rows.map(r=>[r.key,r]));const marks=new Map();
  for(const item of data.items){
    if(!validId(item?.id)||!['queue','done','keep'].includes(item.state)) continue;
    const key=(item.kind==='like'?'like:':'post:')+item.id;
    if(index.get(key)?.kind===item.kind&&!marks.has(key)) marks.set(key,item.state);
  }
  return marks;
}
function queuePage(marks,rows){
  const next=new Map(marks);
  for(const r of rows)if(!next.has(r.key))next.set(r.key,'queue');
  return next;
}
const demo=[
  ['99101','2025-05-21','Just shipped a little weekend tool. Making things is still my favorite hobby.','post'],
  ['99102','2024-12-11','Thanks for the tip! I found the old link too. https://example.test/old-notes','reply',false,true],
  ['99103','2024-09-08','Old portfolio photo from my first side project.','post',true],
  ['99104','2023-07-09','RT @example: A very good reminder to back up your work.','repost'],
  ['99105','2022-03-06','Testing a temporary link for my old portfolio. https://example.test','post',false,true],
  ['99106',null,'A liked post from the sample archive. Likes don’t include a reliable date here.','like'],
  ['99107','2025-03-05','Today I learned: transit maps are a great design reference.','post',true],
  ['99108','2021-11-10','Archived event announcement. The event has ended.','post']
].map(([id,date,text,kind,media=false,link=false])=>({id,key:(kind==='like'?'like:':'post:')+id,date,text,kind,media,link,url:null}));


const marker='tweetsweep-console';
const htmlSpace=s=>String(s??'').trim().replace(/\s+/g,' ').toLowerCase();
const visible=el=>!!(el&&el.isConnected&&el.getClientRects().length&&el.ownerDocument.defaultView.getComputedStyle(el).visibility==='visible');
const findVisible=(doc,query)=>Array.from(doc.querySelectorAll(query)).filter(visible);
function profileOwner(doc, origin){
  const links=findVisible(doc,'a[data-testid="AppTabBar_Profile_Link"][href]');
  const handles=new Set(links.map(el=>{const u=new URL(el.href,origin);return u.origin===origin&&u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/?$/)?.[1].toLowerCase();}).filter(Boolean));
  return handles.size===1?[...handles][0]:null;
}
function targetArticle(doc,id,handle,origin){
  const match=[];
  for(const article of findVisible(doc,'article[data-testid="tweet"]')){
    if(article.closest('[role="link"]'))continue;
    const times=findVisible(article,'[data-testid="User-Name"] a[href] time');
    // Quoted timestamps cannot qualify, and a changed DOM is not guessed.
    const topTime=times.find(time=>!time.closest('[role="link"]'));
    if(!topTime)continue;
    const link=topTime.closest('a[href]'),u=new URL(link.href,origin);
    if(u.origin===origin&&u.pathname.toLowerCase()===('/'+handle+'/status/'+id).toLowerCase())match.push(article);
  }
  return match.length===1?match[0]:null;
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cutoff=(condition,note)=>{if(condition)throw Error(note);};
async function waitFor(open,probe,stopped,error,timeout=12000){
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline){
    cutoff(stopped(),'Stopped by you.');const d=open();
    if(d){
      const alerts=findVisible(d,'[role="alert"],[data-testid="toast"],[role="dialog"]').map(el=>htmlSpace(el.textContent));
      cutoff(alerts.some(t=>/rate limit|try again later|temporarily restrict|verify your identity|account is locked|could not delete|failed to delete/.test(t)),'X reported a restriction or error. Nothing will be retried automatically.');
      const v=probe(d);if(v)return v;
    }
    await sleep(140);
  }
  throw Error(error);
}
async function deleteOne(tab,{origin,handle,id,stopped=()=>false}){
  if(!/^[1-9][0-9]{0,24}$/.test(id)||!/^[a-z0-9_]{1,15}$/.test(handle))throw Error('Invalid post or handle.');
  const path='/'+handle+'/status/'+id;
  const docs=()=>{
    cutoff(tab.closed,'The cleanup tab was closed.');
    try {
      const location=tab.location;if(location.href==='about:blank')return null;
      if(location.origin!==origin)throw Error();
      return tab.document;
    } catch {throw Error('The cleanup tab left X or X blocked access.');}
  };
  tab.location.href=origin+path;
  const {doc,article}=await waitFor(docs,d=>{
    if(d.location.pathname.toLowerCase()!==path)return null;
    const owner=profileOwner(d,origin),article=targetArticle(d,id,handle,origin);
    cutoff(owner&&owner!==handle,'The signed-in X account changed.');
    return owner===handle&&article?{doc:d,article}:null;
  },stopped,'Could not open or verify ownership of this post.');
  if(findVisible(doc,'[role="menu"],[role="dialog"]').length)throw Error('Close any existing X menus or dialogs first.');
  const menus=findVisible(article,'[data-testid="caret"]');
  if(menus.length!==1)throw Error('Could not identify this post’s own menu.');
  menus[0].click();
  const remove=await waitFor(docs,d=>{
    if(d.location.pathname.toLowerCase()!==path||profileOwner(d,origin)!==handle||targetArticle(d,id,handle,origin)!==article)return null;
    const all=findVisible(d,'[role="menuitem"]').filter(el=>htmlSpace(el.textContent)==='delete');
    return all.length===1?all[0]:null;
  },stopped,'Could not identify this post’s Delete menu item.',3500);
  cutoff(stopped(),'Stopped by you.');remove.click();
  const confirm=await waitFor(docs,d=>{
    if(d.location.pathname.toLowerCase()!==path||profileOwner(d,origin)!==handle)return null;
    const buttons=findVisible(d,'[data-testid="confirmationSheetConfirm"]').filter(el=>{
      const dialog=el.closest('[role="dialog"]');return dialog&&htmlSpace(el.textContent)==='delete'&&/\bdelete (?:this |your )?post\b/.test(htmlSpace(dialog.textContent));
    });
    return buttons.length===1?buttons[0]:null;
  },stopped,'X did not show the expected permanent-deletion confirmation.',3500);
  cutoff(stopped(),'Stopped by you.');confirm.click();
  await waitFor(docs,d=>findVisible(d,'[role="alert"],[data-testid="toast"],[role="status"]').some(el=>['your post was deleted','your post was deleted.','post deleted','post deleted.','your tweet was deleted','your tweet was deleted.'].includes(htmlSpace(el.textContent))),()=>false,'X did not confirm deletion. It may have happened; check the item manually. Do not retry automatically.',4500);
}
function startConsole(root=window){
  const doc=root.document, origin=root.location.origin;
  if(origin!=='https://x.com'){console.error('Open your own profile on https://x.com first.');return;}
  const handle=profileOwner(doc,origin);
  if(!handle||root.location.pathname.toLowerCase().replace(/\/$/,'')!=='/'+handle){console.error('Open your own X profile’s Posts tab and verify that you are signed in.');return;}
  if(doc.getElementById(marker))return;
  const ov=doc.createElement('section');
  ov.id=marker;ov.setAttribute('aria-label','TweetSweep archive cleanup');ov.setAttribute('role','region');
  Object.assign(ov.style,{position:'fixed',right:'16px',bottom:'16px',zIndex:'2147483647',width:'min(480px, calc(100vw - 32px))',maxHeight:'calc(100vh - 32px)',overflow:'auto',padding:'20px',borderRadius:'18px',background:'#102820',color:'#eef7f5',border:'1px solid #76bda1',boxShadow:'0 12px 40px #0008',font:'16px/1.45 system-ui'});
  const make=(tag,text)=>{const el=doc.createElement(tag);if(text)el.textContent=text;ov.append(el);return el;};
  const button=(text,fn)=>{const b=make('button',text);b.type='button';Object.assign(b.style,{margin:'4px 5px 4px 0',padding:'8px 12px',borderRadius:'8px',border:'1px solid #76bda1',background:'#dbfff0',color:'#102820',cursor:'pointer'});b.addEventListener('click',fn);return b;};
  make('h2','TweetSweep · Archive cleanup');
  make('p','Signed in as @'+handle+'. This can permanently delete your own posts and replies. Your archive is not modified. Reposts and likes are not included.');
  let rows=[],done=[],skipped=[],cursor=0,failed=null,stop=false,busy=false,importVersion=0;
  const file=make('input');file.type='file';file.multiple=true;file.accept='.js,.json';file.setAttribute('aria-label','Choose your tweets.js archive');
  const status=make('p','Choose tweets.js to preview. No deletion happens during import.');status.setAttribute('role','status');
  const preview=make('details');const summary=doc.createElement('summary');summary.textContent='Preview first 10 post IDs';
  const ids=doc.createElement('pre');Object.assign(ids.style,{overflowWrap:'anywhere',whiteSpace:'pre-wrap'});preview.append(summary,ids);preview.hidden=true;
  const typed=make('input');typed.type='text';typed.setAttribute('aria-label','Type the exact phrase to enable cleanup');typed.placeholder='Confirmation phrase';typed.autocomplete='off';typed.maxLength=70;typed.disabled=true;
  const go=button('Delete reviewed archive posts',async()=>{
    if(busy||failed||cursor>=rows.length||typed.value!==phrase()||profileOwner(doc,origin)!==handle||root.location.pathname.toLowerCase().replace(/\/$/,'')!=='/'+handle)return;
    const tab=root.open('about:blank','_blank');
    if(!tab){status.textContent='Your browser blocked the cleanup tab. No changes were made.';return;}
    busy=true;file.disabled=true;go.disabled=true;typed.disabled=true;halt.disabled=false;skip.disabled=true;stop=false;failed=null;
    try{
      for(;cursor<rows.length;){
        if(stop)break;const row=rows[cursor];
        if(profileOwner(doc,origin)!==handle)throw Error('The source X profile changed.');
        status.textContent='Confirmed '+done.length+' of '+rows.length+'. Checking post '+row.id+'…';
        failed=row.id;
        await deleteOne(tab,{origin,handle,id:row.id,stopped:()=>stop});
        done.push(row.id);cursor++;failed=null;
        if(!stop)await sleep(600);
      }
      status.textContent='Confirmed '+done.length+' of '+rows.length+' deleted. '+(stop?'Stopped by you.':skipped.length?skipped.length+' older or unverified posts need manual review.':'All supported posts in this import were confirmed.');
    }catch(e){status.textContent='Confirmed '+done.length+' of '+rows.length+'. Stopped at '+(failed??'the account check')+': '+e.message;}
    finally{
      busy=false;halt.disabled=true;review.disabled=false;skip.disabled=!failed;typed.value='';typed.disabled=!!failed||cursor>=rows.length;
      // Reconfirm every resume. An uncertain ID must be manually checked or explicitly skipped.
      file.disabled=true;
    }
  });
  const phrase=()=>'DELETE '+(rows.length-cursor)+' @'+handle;
  const halt=button('Stop',()=>{stop=true;halt.disabled=true;status.textContent='Stopping after the current X action resolves…';});
  const skip=button('Skip unverified post',()=>{
    if(busy||!failed||!root.confirm('Skip this unverified item? Check it on X yourself. It will not be retried.'))return;
    skipped.push(failed);cursor++;failed=null;skip.disabled=true;typed.value='';typed.disabled=cursor>=rows.length;
    status.textContent=skipped.length+' skipped. '+(cursor<rows.length?'Type '+phrase()+' to reconsider the remaining posts.':'No more posts; save the result to review skipped IDs.');
  });
  const review=button('Save result',()=>{
    const data={handle,planned:rows.length,confirmed:done,skipped,uncertain:failed,notAttempted:rows.slice(cursor+(failed?1:0)).map(r=>r.id)};
    const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=doc.createElement('a');a.href=href;a.download='tweetsweep-cleanup-result.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),1500);
  });
  button('Close',()=>{if(busy){stop=true;return;}importVersion++;ov.remove();});
  go.disabled=true;halt.disabled=true;review.disabled=true;skip.disabled=true;
  file.addEventListener('change',async()=>{
    const version=++importVersion,files=[...file.files];rows=[];typed.value='';typed.disabled=true;go.disabled=true;preview.hidden=true;
    if(!files.length)return;
    status.textContent='Reading archive locally…';
    try {
      const data=await streamArchiveFiles(files,p=>{if(version===importVersion)status.textContent='Reading locally: '+p+'%';});
      if(version!==importVersion)return;
      rows=data.rows.filter(r=>r.kind==='post'||r.kind==='reply');
      const extras=data.rows.length-rows.length;
      status.textContent=rows.length+' posts/replies planned. '+extras+' reposts/likes excluded. '+data.skipped+' unreadable entries. Type '+phrase()+' to approve permanent deletion.';
      ids.textContent=rows.slice(0,10).map(r=>r.id).join('\n');typed.disabled=!rows.length;preview.hidden=!rows.length;
    }catch(e){if(version===importVersion)status.textContent=e.message;}
  });
  typed.addEventListener('input',()=>{go.disabled=busy||!!failed||cursor>=rows.length||typed.value!==phrase();});
  doc.body.append(ov);file.focus();
}

startConsole();
})();
