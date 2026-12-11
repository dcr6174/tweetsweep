import test from 'node:test';
import assert from 'node:assert/strict';
import {profileOwner,targetArticle} from '../console/native-cleanup.mjs';
const origin='https://x.com', id='1888000000000000001';
const current={defaultView:{getComputedStyle:()=>({visibility:'visible'})}};
const shown=extra=>({isConnected:true,ownerDocument:current,getClientRects:()=>[1],...extra});
function articleFor(url,{quoted=false}={}){
 const link=shown({href:url}), time=shown({closest:s=>s==='a[href]'?link:s==='[role="link"]'&&quoted?{}:null});
 return shown({closest:()=>null,querySelectorAll:()=>[time]});
}
test('requires a single same-origin account link',()=>{
 assert.equal(profileOwner({querySelectorAll:()=>[shown({href:origin+'/Owner'})]},origin),'owner');
 assert.equal(profileOwner({querySelectorAll:()=>[shown({href:origin+'/A'}),shown({href:origin+'/B'})]},origin),null);
 assert.equal(profileOwner({querySelectorAll:()=>[shown({href:'https://other.example/owner'})]},origin),null);
});
test('matches the exact post, owner and X origin, not quoted or duplicate candidates',()=>{
 const same=articleFor(origin+'/owner/status/'+id);
 const wrong=articleFor(origin+'/other/status/'+id);
 const unrelated=articleFor(origin+'/owner/status/1888');
 const fake=articleFor('https://other.example/owner/status/'+id);
 const quoted=articleFor(origin+'/owner/status/'+id,{quoted:true});
 assert.equal(targetArticle({querySelectorAll:()=>[wrong,unrelated,fake,quoted,same]},id,'owner',origin),same);
 assert.equal(targetArticle({querySelectorAll:()=>[wrong,unrelated,fake,quoted]},id,'owner',origin),null);
 assert.equal(targetArticle({querySelectorAll:()=>[same,same]},id,'owner',origin),null);
});
