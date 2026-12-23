import {render60} from './export'
import './style.css'
import {createIcons,FolderOpen,Download,Proportions,ChevronDown,Maximize,Minimize,
  SlidersHorizontal,Captions,RotateCcw,Headphones,Search,Pencil,SkipBack,Play,Pause,SkipForward,
  Volume2,VolumeX,X,Check,Orbit,Waves,Sun,ScanLine} from 'lucide'
import {clamp,cover,thumbnail} from './art'
import {Director,defaults,fx} from './motion'
import {Playhead} from './easing'
import {Features,Song,sample,identify,lookup} from './track'
import {parseLrc,clock,formatLrc,timeLyrics,type TimedCue} from './lyrics'

const icons={FolderOpen,Download,Proportions,ChevronDown,Maximize,Minimize,
 SlidersHorizontal,Captions,RotateCcw,Headphones,Search,Pencil,SkipBack,Play,Pause,SkipForward,
 Volume2,VolumeX,X,Check,Orbit,Waves,Sun,ScanLine}
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>$<HTMLInputElement>(id)
const button=(id:string)=>$<HTMLButtonElement>(id)
const canvas=(id:string)=>$<HTMLCanvasElement>(id)
const set=(id:string,str:string)=>{const el=$(id);if(el.textContent!==str)el.textContent=str}
function icon(id:string,name:string){
  $(id).innerHTML='<i data-lucide="'+name+'"></i>'
  createIcons({icons,root:$(id)})
}
let timeout=0
function toast(message:string){
  set('toast',message);$('toast').hidden=false
  clearTimeout(timeout);timeout=window.setTimeout(()=>$('toast').hidden=true,4300)
}
const screen=canvas('screen'),stage=$('stage'),director=new Director(screen)
const audio=new Audio(),ctx=new AudioContext()
const source=ctx.createMediaElementSource(audio)
const dry=ctx.createGain(),wet=ctx.createGain(),mix=ctx.createGain(),monitor=ctx.createGain()
const spatializer=ctx.createPanner()
spatializer.panningModel='HRTF';spatializer.rolloffFactor=0;spatializer.positionZ.value=-1
source.connect(dry).connect(mix)
source.connect(spatializer).connect(wet).connect(mix)
mix.connect(monitor).connect(ctx.destination)
let song:Song=sample(),features:Features|undefined,active=-2,muted=false,version=0
let timed:TimedCue[]=[],singing:Element|undefined
let lyricsVersion=0,ready=false,raf=0,recording=false
let pcm:AudioBuffer|undefined
const sampleUrl='./sample.mp3'
const sliderKeys=['motion','smoothness','glow','crt'] as const
const styles=['Flow','Orbit','Glitch','Cinema']
styles.forEach((label,i)=>{
  const btn=document.createElement('button')
  btn.innerHTML='<span class="tile"><canvas width="300" height="194"></canvas><i data-lucide="check"></i></span>'+label
  btn.onclick=()=>{fx.style=i;syncFx()}
  $('styles').append(btn)
})
sliderKeys.forEach((key,i)=>{
  const label=document.createElement('label')
  label.innerHTML='<span class="rangeLabel"><i data-lucide="'+['orbit','waves','sun','scan-line'][i]+'"></i>'+
    ['Chuyển động','Độ mượt','Độ phát sáng','Nhiễu CRT'][i]+'<output id="'+key+'Val"></output></span><input id="'+key+'" type="range">'
  $('controls').append(label)
  input(key).oninput=()=>{fx[key]=+input(key).value;syncFx()}
})
createIcons({icons})
cover(canvas('cover').getContext('2d')!)
function fill(id:string,value:number){
  input(id).value=String(value);input(id).style.setProperty('--fill',value+'%')
}
function syncFx(){
  Array.from($('styles').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(fx.style===i)))
  for(const key of sliderKeys){fill(key,fx[key]);set(key+'Val',fx[key]+'%')}
  input('spatial').checked=fx.spatial
  dry.gain.setTargetAtTime(fx.spatial?.79:1,ctx.currentTime,.02)
  wet.gain.setTargetAtTime(fx.spatial?.21:0,ctx.currentTime,.02)
  const count=features?.channels??2
  const kind=count===1?'Mono':count===2?'Stereo':count+' kênh'
  set('type',kind+' · '+(fx.spatial?'Không gian 3D':'Âm thanh gốc'))
  $('spatial').parentElement!.title='Mô phỏng không gian qua tai nghe và di chuyển hình theo hướng âm thanh'
  render()
}
input('spatial').onchange=()=>{fx.spatial=input('spatial').checked;syncFx()}
$('reset').onclick=()=>{Object.assign(fx,defaults);syncFx()}
function tab(lyrics:boolean){
  $('fx').hidden=lyrics;$('lyrics').hidden=!lyrics
  $('fxTab').setAttribute('aria-pressed',String(!lyrics));$('textTab').setAttribute('aria-pressed',String(lyrics))
  $('lines').children[active]?.classList.remove('active')
  active=-2;render()
}
$('fxTab').onclick=()=>tab(false);$('textTab').onclick=()=>tab(true)
function updateLines(){
  timed=timeLyrics(song.cues,song.duration,input('align').checked?features?.onsets:undefined)
  set('source',song.source);$('lines').replaceChildren();active=-2;singing=undefined
  let original=0,estimated=0,adjusted=0
  for(const cue of timed){
    const b=document.createElement('button'),time=document.createElement('time')
    const phrase=document.createElement('span')
    phrase.className='phrase'
    for(const word of cue.spans){
      if(word.source==='lrc')original++
      else estimated++
      if(word.source==='audio')adjusted++
      const token=document.createElement('span')
      token.textContent=word.text
      const source=word.source==='lrc'?'Mốc gốc':word.source==='audio'?'Căn theo âm thanh':'Ước lượng'
      token.title=word.start.toFixed(3)+' s · '+source
      token.onclick=e=>{e.stopPropagation();seek(word.start)}
      if(word.space)phrase.append(' ')
      phrase.append(token)
    }
    if(!cue.spans.length)phrase.textContent=cue.text||'♪'
    time.textContent=clock(cue.time);b.append(time,phrase);b.onclick=()=>seek(cue.time)
    $('lines').append(b)
  }
  $('timing').hidden=!original&&!estimated
  button('saveLrc').disabled=!original&&!estimated
  input('align').parentElement!.hidden=!estimated||!features
  set('syncInfo',original?(estimated?'Gốc + ước lượng':'Mốc từng từ có sẵn'):'Ước lượng từng từ')
  $('syncInfo').title=original+' mốc gốc · '+estimated+' mốc ước lượng · '+adjusted+' mốc được chỉnh theo âm thanh'
  set('title',song.title);set('artist',song.artist||'Chưa rõ nghệ sĩ')
  render()
}
input('align').onchange=updateLines
$('saveLrc').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([formatLrc(timed,true)],{type:'text/plain;charset=utf-8'}))
  a.download=(song.title||'Orbita')+' - Orbita.lrc'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function drawWave(){
  const wave=canvas('wave'),c=wave.getContext('2d')!
  const w=wave.width=Math.round(wave.clientWidth*2),h=wave.height=wave.clientHeight*2
  if(!w||!h||!features)return
  const data=features.wave
  const bars=Math.floor(w/7.2),step=data.length/bars
  c.fillStyle='#8a829d'
  for(let i=0;i<bars;i++){
    let peak=0,avg=0
    for(let j=Math.floor(step*i);j<step*(i+1)&&j<data.length;j++){
      peak=Math.max(peak,data[j]);avg+=data[j]
    }
    const value=clamp(.69*peak+.48*(avg/Math.max(1,step)))
    const size=Math.max(4,h*value)
    c.beginPath();c.roundRect(i*w/bars,(h-size)/2,4.1,size,2);c.fill()
  }
  $('played').style.mask='url('+wave.toDataURL()+') 0 0 / 100% 100%'
}
new ResizeObserver(drawWave).observe($('seek'))
const playhead=new Playhead()
let outputWidth=screen.width,outputHeight=screen.height,previewScale=1
let frameStart=0,frameCount=0,lastDraw=-1
function resizePreview(){
  const scale=recording||audio.paused?1:previewScale
  const w=Math.round(outputWidth*scale),h=Math.round(outputHeight*scale)
  if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
}
function adaptPreview(ms:number){
  if(recording||document.hidden||audio.seeking){frameStart=0;return}
  if(!frameStart){frameStart=ms;frameCount=0;return}
  const elapsed=ms-frameStart
  frameCount++
  if(elapsed<900)return
  const average=elapsed/frameCount
  // Change only after a sustained slowdown. Separate thresholds and a
  // larger recovery window keep the renderer from oscillating.
  if(average>23&&previewScale>.625){
    previewScale=average>36 ? .625:Math.max(.625,previewScale-.1875)
  }else if(average<17.4&&previewScale<1){
    if(elapsed<6000)return
    previewScale=Math.min(1,previewScale+.1875)
  }
  frameStart=0
  resizePreview()
}
function render(time=audio.currentTime){
  if(!ready)return
  lastDraw=time
  const i=timed.findLastIndex(line=>line.time<=time+.000001)
  const meter=features?.get(time,fx.smoothness/100)??{beat:0,pan:0,drop:0,energy:0}
  director.draw(time,meter,timed,song.title,song.duration,features?.accents.drops)
  if(fx.spatial&&ctx.state==='running'){
    const x=clamp(meter.pan*1.75+Math.sin(time*1.2)*.38,-1,1)
    spatializer.positionX.setTargetAtTime(x,ctx.currentTime,.055)
    spatializer.positionY.setTargetAtTime(Math.sin(time*.82)*.24,ctx.currentTime,.055)
    spatializer.positionZ.setTargetAtTime(-Math.sqrt(1-x*x),ctx.currentTime,.055)
  }
  if(i!==active){
    const lines=$('lines')
    lines.children[active]?.classList.remove('active')
    const line=lines.children[i] as HTMLElement
    line?.classList.add('active')
    if(line&&!$('lyrics').hidden&&!lines.matches(':hover'))lines.scrollTo({top:line.offsetTop-lines.offsetTop-lines.clientHeight*.4,behavior:'smooth'})
    active=i
  }
  if(!$('lyrics').hidden){
    const word=timed[i]?.spans.findIndex(w=>time+.000001>=w.start&&time+.000001<w.end)??-1
    const token=word<0?undefined:$('lines').children[i]?.lastElementChild?.children[word]
    if(singing!==token){
      singing?.classList.remove('singing')
      token?.classList.add('singing')
      singing=token
    }
  }
  set('time',clock(time));input('scrub').value=String(time)
  $('seek').style.setProperty('--played',(time/song.duration*100)+'%')
  if(recording){
    $<HTMLProgressElement>('progress').value=time/song.duration
    set('counter',clock(time)+' / '+clock(song.duration))
  }
}
function loop(ms:number){
  if(audio.paused)return
  adaptPreview(ms)
  if(audio.seeking||audio.readyState<3)playhead.reset()
  const time=playhead.sample(ms,audio.currentTime,audio.playbackRate)
  render(Math.min(time,song.duration))
  raf=requestAnimationFrame(loop)
}
function syncPlay(){
  cancelAnimationFrame(raf)
  playhead.reset();frameStart=0;resizePreview()
  for(const id of ['play','bigplay']){
    icon(id,audio.paused?'play':'pause')
    $(id).setAttribute('aria-label',audio.paused?'Phát':'Tạm dừng')
  }
  render()
  if(!audio.paused){raf=requestAnimationFrame(loop);wake()}
  else stage.classList.remove('idle')
}
audio.onplay=syncPlay;audio.onpause=syncPlay
audio.onseeked=()=>{
  playhead.reset()
  if(audio.paused&&Math.abs(lastDraw-audio.currentTime)>.00001)render()
}
audio.onratechange=()=>playhead.reset()
document.addEventListener('visibilitychange',()=>{playhead.reset();frameStart=0})
async function toggle(){
  if(!audio.src){input('music').click();return}
  if(recording)return
  if(!audio.paused){audio.pause();return}
  try{await ctx.resume();await audio.play()}
  catch{toast('Trình duyệt không phát được tệp âm thanh này.')}
}
for(const id of ['play','bigplay','screen'])$(id).onclick=toggle
function seek(time:number){
  if(recording)return
  playhead.reset()
  audio.currentTime=clamp(time,0,song.duration);render()
}
input('scrub').oninput=()=>seek(+input('scrub').value)
$('prev').onclick=()=>seek(song.cues.findLast(x=>x.time<audio.currentTime-.4)?.time??0)
$('next').onclick=()=>seek(song.cues.find(x=>x.time>audio.currentTime+.05)?.time??song.duration)
function volume(){
  const v=muted?0:+input('volume').value
  monitor.gain.setTargetAtTime(v/100,ctx.currentTime,.01)
  input('volume').style.setProperty('--fill',v+'%')
  icon('mute',v?'volume-2':'volume-x')
}
input('volume').oninput=()=>{muted=false;volume()}
$('mute').onclick=()=>{muted=!muted;if(+input('volume').value===0){muted=false;input('volume').value='72'}volume()}
volume()
$('speed').onchange=()=>{audio.playbackRate=+input('speed').value;set('rate',audio.playbackRate+'×')}
$('format').onchange=()=>{
  const ratio=input('format').value;set('aspect',ratio)
  const [w,h]=({'16:9':[1280,720],'9:16':[720,1280],'1:1':[960,960],'4:3':[960,720]} as Record<string,number[]>)[ratio]
  outputWidth=w;outputHeight=h;resizePreview();render()
}
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()
document.onfullscreenchange=()=>icon('expand',document.fullscreenElement?'minimize':'maximize')
let idle=0
function wake(){
  stage.classList.remove('idle');clearTimeout(idle)
  idle=window.setTimeout(()=>{if(!audio.paused)stage.classList.add('idle')},2000)
}
stage.onpointermove=wake
document.onkeydown=e=>{
  if(modal.open||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft')$('prev').click()
  if(e.key==='ArrowRight')$('next').click()
  if(e.code==='KeyF')$('expand').click()
}
async function loadAudio(url:string,file?:File){
  const id=++version
  const revision=++lyricsVersion
  audio.pause()
  const last=audio.src
  if(last.startsWith('blob:'))URL.revokeObjectURL(last)
  pcm=undefined;features=undefined;previewScale=1;resizePreview();playhead.reset()
  canvas('wave').getContext('2d')!.clearRect(0,0,canvas('wave').width,canvas('wave').height)
  $('played').style.mask='none'
  song=file?{title:file.name,artist:'',cues:[],duration:1,source:'Đang đọc nhạc…'}:sample()
  audio.src=url;audio.playbackRate=+input('speed').value
  audio.onloadedmetadata=()=>{
    if(id!==version)return
    if(!Number.isFinite(audio.duration)||features)return
    song.duration=audio.duration
    input('scrub').max=String(song.duration);set('total',clock(song.duration))
    updateLines()
  }
  audio.onerror=()=>toast('Không mở được nhạc. Hãy chọn tệp MP3 hoặc WAV hợp lệ.')
  updateLines();syncFx()
  try{
    const [data,tags]=await Promise.all([
      (file?file.arrayBuffer():fetch(url).then(r=>r.arrayBuffer())).then(raw=>ctx.decodeAudioData(raw)),
      file?identify(file):null
    ])
    if(id!==version)return
    song.duration=data.duration
    input('scrub').max=String(song.duration);set('total',clock(song.duration))
    pcm=data;features=new Features(data);drawWave()
    const auto=tags&&revision===lyricsVersion
    const known=auto&&/all the time/i.test(tags.title)&&/femtanyl/i.test(tags.artist)&&Math.abs(data.duration-169.273)<.35
    if(known)song={...sample(),duration:data.duration}
    else if(auto)Object.assign(song,tags)
    updateLines();syncFx()
    if(auto&&!known)findLyrics(tags.artist,tags.title,true)
  }catch{if(id===version)toast('Không phân tích được âm thanh. Hãy thử tệp MP3 hoặc WAV.')}
}
async function findLyrics(artist:string,title:string,automatic:boolean){
  const id=++lyricsVersion
  song.source='Đang tìm lời trên LRCLIB…';set('source',song.source)
  try{
    const result=await lookup(artist,title,song.duration,automatic)
    if(id!==lyricsVersion)return
    Object.assign(song,result);updateLines()
    if(!automatic)toast('Đã tải lời bài hát từ LRCLIB.')
  }catch(e){
    if(id!==lyricsVersion)return
    song.source=song.cues.length?'Giữ lời hiện tại':'Chưa tìm thấy lời · Nhập LRC để đồng bộ'
    set('source',song.source)
    toast(e instanceof Error&&e.message.includes('đồng bộ')?e.message:'Không lấy được lời từ LRCLIB. Bạn có thể nhập tệp LRC.')
  }
}
$('open').onclick=()=>input('music').click()
input('music').onchange=()=>{
  const file=input('music').files?.[0]
  if(file)loadAudio(URL.createObjectURL(file),file)
  input('music').value=''
}
const modal=$<HTMLDialogElement>('modal')
let cancel=()=>modal.close()
function dialog(subject:string,body:string,label:string,submit:()=>void){
  set('subject',subject);$('body').innerHTML=body;set('submit',label)
  $('submit').hidden=false;set('cancel','Hủy')
  cancel=()=>modal.close()
  $('form').onsubmit=e=>{e.preventDefault();submit()}
  modal.showModal()
}
$('cancel').onclick=$('close').onclick=()=>cancel()
modal.oncancel=e=>{e.preventDefault();cancel()}
$('search').onclick=()=>{
  dialog('Tìm lời trên LRCLIB','<p>Tìm bản lời có thời lượng gần nhất. Chỉ tên bài và nghệ sĩ được gửi đi.</p><label>Tên bài hát<input id="name" required></label><label>Nghệ sĩ<input id="by"></label>','Tìm lời',()=>{
    modal.close();findLyrics(input('by').value.trim(),input('name').value.trim(),false)
  })
  input('by').value=song.artist;input('name').value=song.title
}
$('edit').onclick=()=>{
  dialog('Chỉnh lời bài hát','<p>Dán hoặc mở tệp LRC. Dùng [00:02.50] cho cả câu và &lt;00:02.80&gt; trước từng từ. Orbita tự căn các từ còn thiếu mốc.</p><input type="file" id="lrc" accept=".lrc,.txt"><textarea id="raw" aria-label="Lời đồng bộ" placeholder="[00:09.40] …" spellcheck="false"></textarea><label>Dịch thời gian (giây, số dương để hiện muộn hơn)<input id="offset" type="number" value="0" step="0.01"></label><p id="error"></p>','Áp dụng',()=>{
    const cues=parseLrc(input('raw').value,Number(input('offset').value)).filter(c=>c.time<song.duration)
    if(!cues.length){set('error','Cần ít nhất một dòng có mốc thời gian trong bài.');return}
    lyricsVersion++;song.cues=cues;song.source='Lời tùy chỉnh · '+cues.length+' mốc';updateLines();modal.close()
  })
  input('raw').value=formatLrc(song.cues)
  input('lrc').onchange=async()=>{const f=input('lrc').files?.[0];if(f)input('raw').value=await f.text()}
}
$('export').onclick=()=>{
  const mp4='video/mp4;codecs=avc1.42001f,mp4a.40.2'
  const format=window.MediaRecorder&&[mp4,'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
  if(!audio.src){input('music').click();return}
  const offline=pcm&&window.VideoEncoder&&window.AudioEncoder
  if(!offline&&(!format||!screen.captureStream)){toast('Trình duyệt này chưa hỗ trợ xuất video. Hãy mở bằng Chrome hoặc Edge.');return}
  const ext=format&&format.includes('mp4')?'mp4':'webm'
  const mode='<label>Chế độ xuất<select id="renderMode">'+(offline?'<option value="60">60 FPS · WebM · Từng khung hình</option>':'')+(format&&typeof screen.captureStream==='function'?'<option value="30">30 FPS · '+ext.toUpperCase()+' · Trực tiếp</option>':'')+'</select></label>'
  dialog('Xuất video','<p>'+outputWidth+' × '+outputHeight+' · '+clock(song.duration)+'</p>'+mode+'<p>60 FPS dùng âm thanh stereo gốc và có thể mất nhiều thời gian. Chọn 30 FPS để ghi trực tiếp với Spatial Audio. Giữ tab mở khi xuất.</p><progress id="progress" hidden max="1" value="0"></progress><p id="counter"></p>','Bắt đầu',async()=>{
    if(recording)return
    const resume=audio.currentTime,rate=audio.playbackRate
    audio.pause()
    recording=true;resizePreview();$('submit').hidden=true;$('progress').hidden=false;set('cancel','Dừng xuất')
    input('renderMode').disabled=true
    if(input('renderMode').value==='60'&&pcm){
      const controller=new AbortController(),lines=timed,title=song.title,duration=song.duration,analysis=features
      cancel=()=>controller.abort()
      try{
        const blob=await render60(screen,pcm,t=>director.draw(t,analysis!.get(t,fx.smoothness/100),lines,title,duration,analysis!.accents.drops),controller.signal,n=>{
          $<HTMLProgressElement>('progress').value=n;set('counter',Math.floor(n*100)+'%')
        })
        const a=document.createElement('a')
        a.href=URL.createObjectURL(blob);a.download=title+' - Orbita 60fps.webm';a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),60000)
      }catch{if(!controller.signal.aborted)toast('Không mã hóa được 60 FPS. Hãy thử chế độ ghi trực tiếp.')}
      finally{recording=false;modal.close();seek(resume)}
      return
    }
    const audioTrack=ctx.createMediaStreamDestination()
    mix.connect(audioTrack)
    const stream=screen.captureStream(30)
    stream.addTrack(audioTrack.stream.getAudioTracks()[0])
    let rec:MediaRecorder|undefined,aborted=false,done=false
    const chunks:Blob[]=[]
    function restore(){
      if(done)return
      done=true;recording=false;audio.pause();audio.onended=null;audio.playbackRate=rate
      stream.getTracks().forEach(t=>t.stop());mix.disconnect(audioTrack)
      modal.close();seek(resume)
    }
    cancel=()=>{
      aborted=true
      if(rec&&rec.state!=='inactive')rec.stop()
      restore()
    }
    try{
      await ctx.resume()
      if(aborted)return
      audio.playbackRate=1
      if(audio.currentTime>0)await new Promise<void>(resolve=>{audio.addEventListener('seeked',()=>resolve(),{once:true});audio.currentTime=0})
      if(aborted)return
      render()
      rec=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:7000000})
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      rec.onerror=()=>{cancel();toast('Ghi video bị lỗi.')}
      rec.onstop=()=>{
        if(!aborted&&chunks.length){
          const a=document.createElement('a')
          a.href=URL.createObjectURL(new Blob(chunks,{type:format}));a.download=song.title+' - Orbita.'+ext;a.click()
          setTimeout(()=>URL.revokeObjectURL(a.href),60000)
        }
        restore()
      }
      audio.onended=()=>{if(rec?.state==='recording')rec.stop()}
      rec.start();await audio.play()
    }catch{cancel();toast('Không thể ghi video với trình duyệt này.')}
  })
}
async function init(){
  await document.fonts.load('100px "Instrument Serif"')
  document.querySelectorAll<HTMLCanvasElement>('.tile canvas').forEach((c,i)=>thumbnail(c.getContext('2d')!,i))
  ready=true
  if(import.meta.env.HAS_SAMPLE)loadAudio(sampleUrl)
  else{
    song={artist:'Mở nhạc để bắt đầu',title:'Orbita',duration:1,cues:[],source:'Chưa chọn nhạc'}
    set('total','0:00')
    updateLines();syncFx()

  }
}
init()
