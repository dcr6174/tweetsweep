import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCandidates,runVerifiedBatch} from '../src/x-api-cleanup.mjs';
const id='1720000000000000001', second='1720000000000000002', author='314159265';
const data=items=>({format:'tweetsweep-review-plan-v1',items});
test('queue only, skips manual kinds, rejects protected overlap and oversized batches',()=>{
 assert.deepEqual(readCandidates(data([{id,kind:'reply',state:'queue'},{id,kind:'reply',state:'queue'},{id:second,kind:'like',state:'queue'},{id:'909',kind:'post',state:'keep'}])),{ids:[id],manual:1});
 assert.throws(()=>readCandidates(data([{id,kind:'reply',state:'queue'},{id,kind:'post',state:'keep'}])),/protected/);
 assert.throws(()=>readCandidates(data(Array.from({length:26},(_,n)=>({id:String(n+1),kind:'post',state:'queue'})))),/25/);
});
function mock({owner=author,username='test_user',lookup,removeResponse={data:{deleted:true}},fail=false}={}){
 const calls=[];
 return {calls,fetcher:async(url,opts)=>{
  const u=new URL(url);calls.push({url:u,m:opts.method,redirect:opts.redirect});assert.equal(u.origin,'https://api.x.com');
  if(u.pathname==='/2/users/me')return Response.json({data:{id:author,username}});
  if(u.pathname==='/2/tweets'&&opts.method==='GET')return Response.json(lookup??{data:[{id,author_id:owner},{id:second,author_id:owner}]});
  if(opts.method==='DELETE'){if(fail)throw Error('network');return Response.json(removeResponse);}
  throw Error('Unexpected request');
 }};
}
const base={ids:[id,second],token:'fake-mock-token',expectedHandle:'test_user',confirm:async()=>true};
test('checks identity and ownership, explicitly confirms exact IDs, and makes sequential verified deletes',async()=>{
 const m=mock();
 let ask=0,receipts=[];
 const r=await runVerifiedBatch({...base,fetcher:m.fetcher,confirm:async x=>{ask++;assert.deepEqual(x,{handle:'test_user',ids:[id,second]});assert.equal(m.calls.length,2);return true;},report:x=>receipts.push(x)});
 assert.deepEqual(r,{confirmed:[id,second],remaining:[]});assert.equal(ask,1);assert.deepEqual(receipts,[id,second]);assert(m.calls.every(x=>x.redirect==='error'));
});
test('no writes if canceled, identity mismatch, repost, or foreign post',async()=>{
 for(const opts of [{owner:'8282'},{username:'different'},{lookup:{data:[{id,author_id:author,referenced_tweets:[{type:'retweeted'}]},{id:second,author_id:author}]}}]){
  const m=mock(opts);await assert.rejects(runVerifiedBatch({...base,fetcher:m.fetcher}));assert(!m.calls.some(x=>x.m==='DELETE'));
 }
 const m=mock();
 assert((await runVerifiedBatch({...base,fetcher:m.fetcher,confirm:async()=>false})).cancelled);assert(!m.calls.some(x=>x.m==='DELETE'));
});
test('ambiguous response stops immediately, does not retry, and never reports success',async()=>{
 for(const opts of [{fail:true},{removeResponse:{data:{deleted:false}}}]){
  const m=mock(opts);const r=await runVerifiedBatch({...base,fetcher:m.fetcher});
  assert.deepEqual(r.confirmed,[]);assert.equal(r.uncertain,id);assert.deepEqual(r.remaining,[second]);assert.equal(m.calls.filter(x=>x.m==='DELETE').length,1);
 }
});
