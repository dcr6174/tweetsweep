import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const archive=await readFile(new URL('src/archive.mjs',root),'utf8');
const cleanup=await readFile(new URL('console/native-cleanup.mjs',root),'utf8');
const strip=txt=>txt.replace(/^import .*;\r?\n/m,'').replace(/^export /gm,'');
await writeFile(new URL('TweetSweep-console.js',root),'/* TweetSweep - experimental X browser UI archive cleanup. No tokens or private endpoints. */\n(()=>{\n"use strict";\n'+strip(archive)+'\n'+strip(cleanup)+'\nstartConsole();\n})();\n');
