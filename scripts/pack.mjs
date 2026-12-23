import {existsSync,readFileSync,writeFileSync} from 'node:fs'
const hasSample=existsSync('public/sample.mp3')
const read=path=>readFileSync('dist/'+path,'utf8')
let html=read('index.html')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,href)=>'<style>'+read(href)+'</style>')
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,(_,src)=>{
    const song=hasSample?'data:audio/mpeg;base64,'+readFileSync('public/sample.mp3').toString('base64'):''
    const js=read(src).replaceAll('./sample.mp3',song).replace(/<\/script/gi,'<\\/script')
    return '<script type="module">'+js+'</script>'
  })
if(hasSample&&!html.includes('data:audio/mpeg;base64,')) throw Error('Missing sample')
writeFileSync('Orbita.html',html)
