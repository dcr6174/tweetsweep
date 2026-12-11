export const maxBatch=25;
const origin='https://api.x.com';
const idOK=id=>typeof id==='string'&&/^[1-9][0-9]{0,24}$/.test(id);
export function readCandidates(data){
  if(data?.format!=='tweetsweep-review-plan-v1'||!Array.isArray(data.items)||data.items.length>100000)throw Error('Use a TweetSweep review plan.');
  const ids=new Set(),protectedPosts=new Set();
  for(const item of data.items){
    if(item?.kind!=='like'&&idOK(item?.id)&&['keep','done'].includes(item.state))protectedPosts.add(item.id);
  }
  let manual=0;
  for(const item of data.items){
    if(item?.state!=='queue')continue;
    if(!idOK(item.id))throw Error('The queue contains an invalid post ID.');
    if(!['post','reply'].includes(item.kind)){manual++;continue;}
    if(protectedPosts.has(item.id))throw Error('A queued ID is also protected or marked done. Export a clean plan.');
    ids.add(item.id);
  }
  if(ids.size>maxBatch)throw Error('Queue no more than '+maxBatch+' posts and replies for one API run.');
  return {ids:[...ids],manual};
}
export async function runVerifiedBatch({ids,token,expectedHandle,confirm,fetcher=fetch,signal,report=()=>{}}){
  if(!ids.length||ids.length>maxBatch||new Set(ids).size!==ids.length||ids.some(id=>!idOK(id)))throw Error('Invalid batch.');
  if(typeof token!=='string'||!token.trim()||/[\r\n]/.test(token))throw Error('A user-context X OAuth token is required.');
  if(!/^[A-Za-z0-9_]{1,15}$/.test(expectedHandle))throw Error('Expected a valid X handle.');
  async function call(path,method='GET'){
    let res;
    try{
      const timeout=AbortSignal.timeout(12000);
      res=await fetcher(origin+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout});
    }catch{throw Error('X API request did not return a confirmed response.');}
    if(!res.ok)throw Error('X API returned HTTP '+res.status+'.');
    try{return await res.json();}catch{throw Error('X API did not return valid JSON.');}
  }
  const me=(await call('/2/users/me'))?.data;
  if(!idOK(me?.id)||me?.username?.toLowerCase()!==expectedHandle.toLowerCase())throw Error('The authenticated X account does not match the requested handle.');
  const query=new URLSearchParams({ids:ids.join(','),'tweet.fields':'author_id,referenced_tweets'});
  const lookup=await call('/2/tweets?'+query);
  if(!Array.isArray(lookup?.data)||lookup?.errors?.length||lookup.data.length!==ids.length)throw Error('X did not confirm every post. Nothing was deleted.');
  const postMap=new Map(lookup.data.map(post=>[post?.id,post]));
  if(ids.some(id=>{const post=postMap.get(id);return post?.author_id!==me.id||(post.referenced_tweets??[]).some(ref=>ref.type==='retweeted');}))throw Error('A post is missing, belongs to a different account, or is a repost. Nothing was deleted.');
  if(!(await confirm({handle:me.username,ids:[...ids]})))return {confirmed:[],remaining:[...ids],cancelled:true};
  const confirmed=[];
  for(const id of ids){
    if(signal?.aborted)return {confirmed,remaining:ids.slice(confirmed.length),cancelled:true};
    try{
      const reply=await call('/2/tweets/'+id,'DELETE');
      if(reply?.data?.deleted!==true)throw Error('X did not confirm deletion.');
      confirmed.push(id);report(id);
    }catch(error){
      return {confirmed,uncertain:id,remaining:ids.slice(confirmed.length+1),error:error.message};
    }
  }
  return {confirmed,remaining:[]};
}
