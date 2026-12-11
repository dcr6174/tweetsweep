import {readPart,combine,maxBytes} from './archive.mjs';
self.onmessage=async({data:files})=>{
  try{
    if(files.length>40||files.reduce((n,f)=>n+f.size,0)>maxBytes) throw Error('Select up to 40 post/like parts and 48 MiB per import.');
    const parts=[];for(const f of files){parts.push(readPart(f.name,await f.text()));}
    self.postMessage({result:combine(parts)});
  }catch(error){self.postMessage({error:error.message});}
};
