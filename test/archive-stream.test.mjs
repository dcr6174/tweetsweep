import assert from 'node:assert/strict';
import test from 'node:test';
import {maxBytes,streamArchiveFiles} from '../src/archive.mjs';
const code=new TextEncoder();
function fixture(name,text,step=1) {
 const bytes=code.encode(text);
 return {name,size:bytes.length,stream(){let i=0;return new ReadableStream({pull(c){if(i===bytes.length){c.close();return;}c.enqueue(bytes.slice(i,i+step));i=Math.min(bytes.length,i+step);}});}};
}
const record={tweet:{id_str:'1888888888888888888',full_text:'🇮🇳 ಕನ್ನಡ गंगा "quoted" \\ backslash [text] {value}',created_at:'Wed Oct 10 20:19:24 +0000 2018',extras:{nested:[1,2,3]}}};
test('streams UTF-8, escaped punctuation, fences and quoted characters across arbitrary chunk seams',async()=>{
 const x='\uFEFFwindow.YTD.tweets.part123 = '+JSON.stringify([record,record])+';\r\n';
 for(const size of [1,2,7,17,101]){
  const {rows,duplicates}=await streamArchiveFiles([fixture('tweets-part123.js',x,size)]);
  assert.equal(rows.length,1);assert.equal(rows[0].text,record.tweet.full_text);assert.equal(duplicates,1);
 }
});
test('rejects truncated, oversized, wrong archive type, trailing script, and trailing comma',async()=>{
 for(const x of ['window.YTD.tweets.part0 = [{','window.YTD.like.part0 = []','[]; alert(1)','['+JSON.stringify(record)+',]'])
  await assert.rejects(streamArchiveFiles([fixture('tweets.js',x)]));
 await assert.rejects(streamArchiveFiles([{name:'tweets.js',size:maxBytes+1,stream(){throw Error('Stream should not be opened');}}]),/256 MiB/);
});
test('same post and like ID remain separate in numbered parts',async()=>{
 const like={like:{tweetId:record.tweet.id_str,fullText:'Like'}};
 const {rows}=await streamArchiveFiles([fixture('tweets.js',JSON.stringify([record])),fixture('like-part2.js','window.YTD.like.part2 = '+JSON.stringify([like]))]);
 assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.kind),['post','like']);
});
