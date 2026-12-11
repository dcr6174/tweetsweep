import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const get=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
const [html,css,archive,app,worker]=await Promise.all(['index.html','src/style.css','src/archive.mjs','src/app.mjs','src/import-worker.mjs'].map(get));
const moduleLine=source=>source.replace(/^import .*?;\r?\n/m,'');
const core=archive.replace(/^export /gm,'');
const workerCode=core+'\n'+moduleLine(worker);
const script=core+'\n'+moduleLine(app).replace("worker=new Worker(new URL('./import-worker.mjs',import.meta.url),{type:'module'});",
  "const workerFile=URL.createObjectURL(new Blob(["+JSON.stringify(workerCode)+"],{type:'text/javascript'}));\n worker=new Worker(workerFile); URL.revokeObjectURL(workerFile);");
const hash=s=>createHash('sha256').update(s).digest('base64');
if(/<\/script/i.test(script)||/<\/style/i.test(css))throw Error('Unsafe closing tag in static assets');
const csp="default-src 'none'; script-src 'sha256-"+hash(script)+"'; style-src 'sha256-"+hash(css)+"'; worker-src blob:; connect-src 'none'; img-src data:; form-action 'none'; base-uri 'none'; object-src 'none'";
const out=html.replace(/http-equiv="Content-Security-Policy" content="[^"]*"/,'http-equiv="Content-Security-Policy" content="'+csp+'"')
 .replace('<link rel="stylesheet" href="./src/style.css">','<style>'+css+'</style>')
 .replace('<script type="module" src="./src/app.mjs"></script>','<script>'+script+'</script>');
await writeFile(new URL('../TweetSweep.html',import.meta.url),out);
