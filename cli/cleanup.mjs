import {open} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {readCandidates,runVerifiedBatch} from '../src/x-api-cleanup.mjs';

const [path,...args]=process.argv.slice(2);
const usage='Usage: node cli/cleanup.mjs PLAN.json [--apply HANDLE]\nDefault is offline preview: no token or network needed.';
if(!path||path==='--help'){console.log(usage);process.exit(path?0:1);}
if(args.length!==0&&(args.length!==2||args[0]!=='--apply')){console.error(usage);process.exit(1);}
const stop=new AbortController();
process.on('SIGINT',()=>stop.abort());
try {
  const handle=await open(path,'r');let content;
  try{
    const info=await handle.stat();
    if(!info.isFile()||info.size>12*1024*1024)throw Error('Expected a local review plan under 12 MiB.');
    const bytes=Buffer.alloc(info.size+1);
    const {bytesRead}=await handle.read(bytes,0,bytes.length,0);
    if(bytesRead!==info.size)throw Error('Review plan changed while reading it.');
    content=JSON.parse(bytes.subarray(0,bytesRead).toString('utf8'));
  }finally{await handle.close();}
  const {ids,manual}=readCandidates(content);
  const lines=ids.map(id=>'https://x.com/i/web/status/'+id);
  console.log('Selected posts/replies: '+ids.length+'; queued items needing manual action on X: '+manual);
  if(lines.length)console.log(lines.join('\n'));
  if(args.length===0){console.log('Offline preview. Nothing was sent or deleted.');}
  else if(ids.length===0){console.log('Nothing to apply.');}
  else{
    if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error('Apply needs an interactive terminal.');
    console.log('X API requests may be billed. Deleting posts or replies is permanent.');
    const output=await runVerifiedBatch({ids,expectedHandle:args[1].replace(/^@/,''),token:process.env.TWEETSWEEP_X_TOKEN,signal:stop.signal,
      confirm:async ({handle,ids})=>{
        const phrase='DELETE '+ids.length+' @'+handle;
        const prompt=createInterface({input:process.stdin,output:process.stdout});
        try{return await prompt.question('Type '+phrase+' to proceed, or press Enter to cancel: ',{signal:stop.signal})===phrase;}
        catch{return false;}finally{prompt.close();}
      },report:id=>console.log('X confirmed deletion of '+id)});
    console.log(JSON.stringify(output,null,2));
    if(output.error){console.error('Stopped without retrying. Check the uncertain item directly on X before retrying.');process.exitCode=2;}
  }
}catch(e){console.error(e instanceof SyntaxError?'Review plan is not valid JSON.':e.message);process.exitCode=1;}
