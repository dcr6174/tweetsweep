import {streamArchiveFiles} from '../src/archive.mjs';

const marker='tweetsweep-console';
const htmlSpace=s=>String(s??'').trim().replace(/\s+/g,' ').toLowerCase();
const visible=el=>!!(el&&el.isConnected&&el.getClientRects().length&&el.ownerDocument.defaultView.getComputedStyle(el).visibility==='visible');
const findVisible=(doc,query)=>Array.from(doc.querySelectorAll(query)).filter(visible);
export function profileOwner(doc, origin){
  const links=findVisible(doc,'a[data-testid="AppTabBar_Profile_Link"][href]');
  const handles=new Set(links.map(el=>{const u=new URL(el.href,origin);return u.origin===origin&&u.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/?$/)?.[1].toLowerCase();}).filter(Boolean));
  return handles.size===1?[...handles][0]:null;
}
export function targetArticle(doc,id,handle,origin){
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
export async function deleteOne(tab,{origin,handle,id,stopped=()=>false}){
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
export function startConsole(root=window){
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
