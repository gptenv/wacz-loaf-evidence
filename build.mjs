import {mkdir,readFile,writeFile} from 'node:fs/promises';import {build} from 'esbuild';
const studio=await readFile('src/studio.mjs','utf8');
const template=studio.match(/export function renderStudio\(\)\{return `([\s\S]*?)`;\}/);
if(!template)throw new Error('Browser studio template is missing.');
const client=await build({entryPoints:['src/studio.mjs'],bundle:true,write:false,format:'iife',platform:'browser',target:'es2022'});
const page=template[1].replace('${clientSource()}','')+`<script>${client.outputFiles[0].text}</script>`;
await writeFile('src/studio-page.mjs',`export const STUDIO_HTML=${JSON.stringify(page)};`);
await mkdir('dist',{recursive:true});await build({entryPoints:['src/worker.mjs'],bundle:true,format:'esm',platform:'browser',target:'es2022',external:['url'],outfile:'dist/index.mjs'});console.log('Built dist/index.mjs');
