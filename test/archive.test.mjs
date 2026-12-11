import assert from 'node:assert/strict';
import test from 'node:test';
import {readPart,combine,filterRows,exportPlan,readPlan,queuePage,demo} from '../src/archive.mjs';
const tweet=(id,extra={})=>({tweet:{id_str:id,full_text:'Hello World',created_at:'Wed Oct 10 20:19:24 +0000 2018',...extra}});
const wrap=array=>'window.YTD.tweets.part0 = '+JSON.stringify(array)+';';
test('official-shaped archive wrapper is treated as literal data',()=>{
 const id='1888888888888888888';
 const {rows:[row]}=readPart('tweets-part1.js',wrap([tweet(id,{full_text:'<img src=x onerror=alert(1)>',in_reply_to_status_id_str:'1'})]));
 assert.equal(row.id,id);assert.equal(row.kind,'reply');assert.equal(row.date,'2018-10-10');assert.match(row.text,/^<img/);assert.equal(row.url,'https://x.com/i/web/status/'+id);
});
test('does not execute content, accept different archive types or coerce unsafe/number IDs',()=>{
 assert.throws(()=>readPart('tweets.js','globalThis.bad = true;'));
 assert.throws(()=>readPart('tweets.js',wrap([])+'globalThis.bad = true;'));
 assert.throws(()=>readPart('direct-messages.js','[]'));
 assert.throws(()=>readPart('tweets.js','window.YTD.like.part0 = [];'));
 assert.equal(readPart('tweets.js',wrap([tweet(123),tweet('1/child')])).skipped,2);
 assert.equal(readPart('tweets.js',wrap([tweet('1',{created_at:{toString:0}})])).rows[0].date,null);
});
test('deduplicates post parts but retains separate like for the same ID',()=>{
 const p=readPart('tweets.js',wrap([tweet('5',{full_text:'RT @test: old'})]));
 const l=readPart('like.js','window.YTD.like.part0 = [{"like":{"tweetId":"5","fullText":"Like text"}}];');
 assert.equal(l.rows[0].text,'Like text');
 const all=combine([p,p,l]);assert.equal(all.rows.length,2);assert.equal(all.duplicates,1);assert.equal(all.rows[0].kind,'repost');
});
test('includes boundary dates, filters case-insensitively, and excludes unknown like dates from date range',()=>{
 assert.equal(filterRows(demo,{kind:'link',query:'OLD'}).length,2);
 assert.deepEqual(filterRows(demo,{from:'2024-09-08',until:'2024-09-08'}).map(x=>x.id),['99103']);
 assert.equal(filterRows(demo,{kind:'like',from:'2000-01-01'}).length,0);
 assert.equal(filterRows(demo,{kind:'media',sort:'old'})[0].id,'99103');
});
test('queuing cannot overwrite protected or completed items',()=>{
 const first=new Map([[demo[0].key,'keep'],[demo[1].key,'done']]);
 const next=queuePage(first,demo.slice(0,3));assert.deepEqual([...next.values()],['keep','done','queue']);assert.equal(first.size,2);
});
test('plan omits all text and restores only matching id, kind, and known states',()=>{
 const marks=new Map([[demo[0].key,'keep']]);const plan=exportPlan(demo,marks,new Date('2026-05-06T00:00:00Z'));
 assert(!JSON.stringify(plan).includes(demo[0].text));assert.deepEqual([...readPlan(JSON.stringify(plan),demo)], [...marks]);
 plan.items[0].kind='reply';assert.equal(readPlan(JSON.stringify(plan),demo).size,0);
});
