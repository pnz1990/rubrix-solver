// This build also works as a single local file without starting a server.
import {copyFileSync,readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync('dist/'+name,'utf8')
const logo='data:image/svg+xml;base64,'+Buffer.from(read('logo.svg')).toString('base64')
const html=read('index.html')
  .replace(/<script type="module" crossorigin src="(.+?)"><\/script>/,(_,path)=>
    '<script type="module">'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/<link rel="stylesheet" crossorigin href="(.+?)">/,(_,path)=>'<style>'+read(path)+'</style>')
  .replaceAll('./logo.svg',logo)
if(/(?:(?:src|href)="\.\/assets|\.wasm")/.test(html))throw Error('Unbundled reference')
writeFileSync('Rubrix.html',html+'\n<!--'+read('third-party.txt')+'-->')
copyFileSync('Rubrix.html','dist/Rubrix.html')
