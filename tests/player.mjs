import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'

// A known 680 ms onset is 65 ms after the estimated start of "ơi".
function audio(){
  const hz=44100,n=hz*4,buf=Buffer.alloc(44+2*n)
  buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8)
  buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22)
  buf.writeUInt32LE(hz,24);buf.writeUInt32LE(hz*2,28)
  buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34)
  buf.write('data',36);buf.writeUInt32LE(2*n,40)
  for(let i=0;i<n;i++){
    const t=i/hz
    if(t>=.68&&t<1||t>=2.8&&t<3.2)buf.writeInt16LE(Math.round(8000*Math.sin(t*2*Math.PI*740)),44+2*i)
  }
  return buf
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.setDefaultTimeout(10000)
try{
  const original='[00:00.00] Em ơi\n[00:02.00] <00:02.200>Nắng <00:02.751>lên<00:03.610>'
  await page.route('https://lrclib.net/**',route=>route.fulfill({
    json:[{trackName:'Demo',artistName:'Orbita',duration:4,syncedLyrics:original}],
    headers:{'access-control-allow-origin':'*'}
  }))
  await page.goto(process.env.TEST_URL??new URL('../Orbita.html',import.meta.url).href)
  await page.waitForFunction(()=>document.querySelector('#title').textContent==='Orbita')
  await page.setInputFiles('#music',{name:'Orbita - Demo.wav',mimeType:'audio/wav',buffer:audio()})
  await page.click('#textTab')
  await page.waitForSelector('#lines .phrase span')
  const words=page.locator('#lines .phrase span')
  const times=()=>words.evaluateAll(tokens=>tokens.map(x=>parseFloat(x.title)))
  const adjusted=await times()
  console.log('With audio',adjusted)
  assert.equal(adjusted.length,4)
  assert.ok(Math.abs(adjusted[1]-.68)<=.011)
  assert.deepEqual(adjusted.slice(2),[2.2,2.751])
  await page.click('#align')
  assert.deepEqual(await times(),[0,.615,2.2,2.751])
  await page.click('#align')
  assert.deepEqual(await times(),adjusted)
  await words.nth(3).click()
  await page.waitForFunction(()=>document.querySelector('.singing')?.textContent==='lên')
  assert.equal(await page.locator('#lines .active').count(),1)
  await page.click('#edit')
  const lrc=await page.inputValue('#raw')
  assert.equal(lrc,'[00:00.00] Em ơi\n[00:02.00] <00:02.20>Nắng <00:02.751>lên<00:03.61>')
  await page.fill('#offset','0.10')
  await page.click('#submit')
  assert.deepEqual((await times()).slice(2),[2.3,2.851])
  const download=page.waitForEvent('download')
  await page.click('#saveLrc')
  const saved=await readFile(await (await download).path(),'utf8')
  assert.match(saved,/<00:02\.851>lên<00:03\.71>/)
  const frozen=await times()
  await page.click('#edit')
  await page.fill('#raw',saved)
  await page.click('#submit')
  assert.deepEqual(await times(),frozen)
  assert.equal(await page.isVisible('#align'),false)
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:880})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(process.env.SCREENSHOTS)await page.screenshot({path:'.test/lyrics-'+width+'.png',fullPage:true})
  }
  await page.setViewportSize({width:1440,height:900})
  await page.click('#fxTab')
  assert.equal(await page.inputValue('#smoothness'),'78')
  for(const width of [360,900,1440]){
    await page.setViewportSize({width,height:900})
    assert.ok(await page.evaluate(()=>{
      const box=id=>document.querySelector(id).getBoundingClientRect()
      return box('#smoothness').bottom<=box('#glow').top&&box('.spatial').bottom<=box('aside').bottom
        &&box('#crt').bottom<=box('.spatial').top+1&&box('.styles').bottom<=box('#motion').top
    }),'Effects do not fit at '+width)
  }
  await page.locator('#smoothness').fill('100')
  assert.equal(await page.textContent('#smoothnessVal'),'100%')
  await page.click('#reset')
  assert.equal(await page.inputValue('#smoothness'),'78')
  // Compare the actual canvas commands before and after the known word boundary.
  await page.evaluate(()=>{
    const draw=CanvasRenderingContext2D.prototype.fillText
    window.seen=[]
    CanvasRenderingContext2D.prototype.fillText=function(word,...rest){
      if(this.canvas.id==='screen'&&this.globalAlpha>.001)window.seen.push(word)
      return draw.call(this,word,...rest)
    }
  })
  const seek=async t=>page.evaluate(t=>{
    const scrub=document.querySelector('#scrub')
    window.seen=[];scrub.value=t;scrub.dispatchEvent(new Event('input'))
    return window.seen
  },t)
  await page.click('#fxTab')
  for(const i of [1,2,0,3]){
    await page.locator('#styles button').nth(i).click()
    const early=await seek(2.79),on=await seek(3.02),again=await seek(2.79)
    assert.ok(!early.includes('lên')&&on.includes('lên')&&!again.includes('lên'),JSON.stringify({i,early,on,again}))
    // The line starts 200 ms before the first word. Do not flash the song title.
    const gap=await seek(2.2)
    assert.ok(!gap.includes('demo')&&!gap.includes('d')&&!gap.includes('nắng'))
  }
  assert.deepEqual(errors,[])
  console.log('Audio toggle, click to seek, offset, LRC export/import, responsive layout and all 4 canvas modes passed')
}finally{
  if(errors.length)console.log(errors)
  await browser.close()
}
