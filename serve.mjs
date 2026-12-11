import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const assets=new Map([
 ['/',['index.html','text/html; charset=utf-8']],
 ['/index.html',['index.html','text/html; charset=utf-8']],
 ...['app','archive','import-worker'].map(name=>['/src/'+name+'.mjs',['src/'+name+'.mjs','text/javascript; charset=utf-8']]),
 ['/src/style.css',['src/style.css','text/css; charset=utf-8']]
]);
const port=Number(process.env.PORT??4173);
createServer(async(req,res)=>{
 const path=req.url?.split('?')[0];
 const asset=assets.get(path);
 if(!['GET','HEAD'].includes(req.method)||!asset){res.writeHead(404).end('Not found');return;}
 try{const data=await readFile(new URL(asset[0],import.meta.url));res.writeHead(200,{'Content-Type':asset[1],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"frame-ancestors 'none'"}).end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(500).end('Unable to load app.');}
}).listen(port,'127.0.0.1',()=>console.log('TweetSweep: http://127.0.0.1:'+port));
