import {streamArchiveFiles} from './archive.mjs';
self.onmessage=async({data:files})=>{
  try{
    const result=await streamArchiveFiles(files,progress=>self.postMessage({progress}));
    self.postMessage({result});
  }catch(error){self.postMessage({error:error.message});}
};
