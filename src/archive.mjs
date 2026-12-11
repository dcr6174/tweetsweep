export const DAY = 86400000;
const own=(obj,key)=>Object.hasOwn(obj,key);
const validId=x=>typeof x==='string'&&/^[1-9][0-9]{0,24}$/.test(x);
const allowed=/^(?:tweet|tweets|like|likes)(?:-part\d+)?\.(?:js|json)$/i;
const wrapper=/^(?:window\.)?YTD\.(tweet|tweets|like|likes)\.part\d+\s*=\s*/i;
export const maxBytes=48*1024*1024;
export function readPart(name,source) {
  if(!allowed.test(name)) throw Error('Select a tweets.js or like.js file (numbered parts are supported).');
  const raw=source.trim().replace(/^\uFEFF/,'');
  const prefix=raw.match(wrapper);
  const expected=/^likes?/i.test(name)?'likes':'posts';
  if (!prefix && !raw.startsWith('[')) throw Error('Unrecognized archive data. No scripts were run.');
  if (prefix && (/^likes?$/i.test(prefix[1])?'likes':'posts')!==expected) throw Error('The file name and data type do not match.');
  let data; try {data=JSON.parse(raw.slice(prefix?.[0].length??0).replace(/;$/,''));} catch {throw Error('Invalid archive data. Choose the original post or like file.');}
  if(!Array.isArray(data)||data.length>75000) throw Error('Expected an archive array of up to 75,000 entries per part.');
  let skipped=0; const rows=[];
  for(const rawRow of data){
    const isLike=expected==='likes';
    const row=rawRow&&typeof rawRow==='object'&&(isLike?own(rawRow,'like'):own(rawRow,'tweet'))?rawRow[isLike?'like':'tweet']:null;
    const id=isLike?row?.tweetId:row?.id_str;
    const full=row?.full_text??row?.fullText??row?.text;
    if(!validId(id)){skipped++;continue;}
    const text=typeof full==='string'?full.slice(0,20000):'';
    const ms=isLike||typeof row.created_at!=='string'?NaN:Date.parse(row.created_at);
    const date=Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null;
    const reply=validId(row.in_reply_to_status_id_str)||validId(row.in_reply_to_user_id_str);
    const repost=!isLike&&(/^RT @\w+:/u.test(text)||row.retweeted_status!==undefined);
    const media=!isLike&&[row.extended_entities?.media,row.entities?.media].some(x=>Array.isArray(x)&&x.length>0);
    const link=/https?:\/\//i.test(text)||(Array.isArray(row.entities?.urls)&&row.entities.urls.length>0);
    rows.push({key:(isLike?'like:':'post:')+id,id,text,date,kind:isLike?'like':repost?'repost':reply?'reply':'post',media,link,url:'https://x.com/i/web/status/'+id});
  }
  return {rows,skipped};
}
export function combine(parts){
  const bag=new Map(); let skipped=0,duplicates=0;
  for(const part of parts){skipped+=part.skipped;for(const row of part.rows){if(bag.has(row.key)) duplicates++;else bag.set(row.key,row);}}
  return {rows:[...bag.values()],skipped,duplicates};
}
export function filterRows(rows,{query='',kind='all',from='',until='',sort='new'}={}){
  const words=query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return rows.filter(r=>{
    if(kind==='media'?!r.media:kind==='link'?!r.link:kind!=='all'&&r.kind!==kind) return false;
    if((from||until)&&(!r.date||(from&&r.date<from)||(until&&r.date>until))) return false;
    const hay=r.text.normalize('NFKC').toLowerCase();
    return words.every(w=>hay.includes(w));
  }).sort((a,b)=> a.date===b.date? a.key.localeCompare(b.key):!a.date?1:!b.date?-1:sort==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
}
export function exportPlan(rows,marks,date=new Date()){
  return {format:'tweetsweep-review-plan-v1',createdAt:date.toISOString(),note:'Review checklist only. Marked done is self-reported, not verified by X.',items:rows.filter(r=>['queue','done','keep'].includes(marks.get(r.key))).map(r=>({id:r.id,kind:r.kind,state:marks.get(r.key),url:r.url}))};
}
export function readPlan(source,rows){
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
export function queuePage(marks,rows){
  const next=new Map(marks);
  for(const r of rows)if(!next.has(r.key))next.set(r.key,'queue');
  return next;
}
export const demo=[
  ['99101','2025-05-21','Just shipped a little weekend tool. Making things is still my favorite hobby.','post'],
  ['99102','2024-12-11','Thanks for the tip! I found the old link too. https://example.test/old-notes','reply',false,true],
  ['99103','2024-09-08','Old portfolio photo from my first side project.','post',true],
  ['99104','2023-07-09','RT @example: A very good reminder to back up your work.','repost'],
  ['99105','2022-03-06','Testing a temporary link for my old portfolio. https://example.test','post',false,true],
  ['99106',null,'A liked post from the sample archive. Likes don’t include a reliable date here.','like'],
  ['99107','2025-03-05','Today I learned: transit maps are a great design reference.','post',true],
  ['99108','2021-11-10','Archived event announcement. The event has ended.','post']
].map(([id,date,text,kind,media=false,link=false])=>({id,key:(kind==='like'?'like:':'post:')+id,date,text,kind,media,link,url:null}));
