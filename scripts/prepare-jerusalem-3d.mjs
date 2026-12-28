// Materialize the exact licensed optimized model from the team's original repository.
// The large binaries are intentionally cached, not duplicated into this repository.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const manifest=JSON.parse(await readFile(new URL('./jerusalem-3d-assets.json',import.meta.url),'utf8'));
const folder=fileURLToPath(new URL('../public/models/jerusalem-old-city-optimized/',import.meta.url));
const base='https://raw.githubusercontent.com/AbdAL-hadi/Alquds-Hackathon/'+manifest.sourceCommit+'/'+manifest.sourceDirectory+'/';
async function valid(file, expected) {
  try {
    if ((await stat(file)).size !== expected.bytes) return false;
    const hash=createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest('hex')===expected.sha256;
  } catch (error) {
    if (error.code==='ENOENT') return false;
    throw error;
  }
}
async function ensureAsset(entry) {
  const path=resolve(folder,entry.path);
  if (!path.startsWith(resolve(folder)+'/') && !path.startsWith(resolve(folder)+'\\')) throw new Error('Invalid asset path');
  if (await valid(path,entry)) return;
  await mkdir(dirname(path),{recursive:true});
  for (let attempt=1;attempt<=2;attempt++) {
    const temp=path+'.'+process.pid+'.part';
    try {
      const url=base+entry.path.split('/').map(encodeURIComponent).join('/');
      const response=await fetch(url,{signal:AbortSignal.timeout(180000)});
      if (!response.ok || !response.body) throw new Error('HTTP '+response.status);
      await pipeline(Readable.fromWeb(response.body),createWriteStream(temp));
      if (!await valid(temp,entry)) throw new Error('Size or SHA-256 mismatch');
      await rename(temp,path);
      console.log('[Jerusalem 3D] Verified '+entry.path);
      return;
    } catch (error) {
      await rm(temp,{force:true});
      if (attempt===2) throw new Error('Could not prepare '+entry.path+': '+error.message+'. Retry while online, or copy the optimized model directory from the pinned source commit.');
    }
  }
}
let next=0;
await Promise.all(Array.from({length:3},async()=>{
  while (next < manifest.files.length) await ensureAsset(manifest.files[next++]);
}));
console.log('[Jerusalem 3D] All '+manifest.files.length+' original assets verified.');
