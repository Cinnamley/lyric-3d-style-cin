import './style.css'
import {createIcons,FolderOpen,Download,Proportions,ChevronDown,Maximize,Minimize,
  SlidersHorizontal,Captions,RotateCcw,Headphones,Search,Pencil,SkipBack,Play,Pause,SkipForward,
  Volume2,VolumeX,X,Check,Orbit,Sun,ScanLine} from 'lucide'
import {clamp,cover,thumbnail} from './art'
import {Director,defaults,fx} from './motion'
import {Features,Song,sample,identify,lookup,parseLrc,clock,stamp} from './track'

const icons={FolderOpen,Download,Proportions,ChevronDown,Maximize,Minimize,
 SlidersHorizontal,Captions,RotateCcw,Headphones,Search,Pencil,SkipBack,Play,Pause,SkipForward,
 Volume2,VolumeX,X,Check,Orbit,Sun,ScanLine}
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>$<HTMLInputElement>(id)
const button=(id:string)=>$<HTMLButtonElement>(id)
const canvas=(id:string)=>$<HTMLCanvasElement>(id)
const set=(id:string,str:string)=>{$(id).textContent=str}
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
let lyricsVersion=0,ready=false,raf=0,recording=false
const sampleUrl='./sample.mp3'
const sliderKeys=['motion','glow','crt'] as const
const styles=['Flow','Orbit','Glitch']
styles.forEach((label,i)=>{
  const btn=document.createElement('button')
  btn.innerHTML='<span class="tile"><canvas width="300" height="194"></canvas><i data-lucide="check"></i></span>'+label
  btn.onclick=()=>{fx.style=i;syncFx()}
  $('styles').append(btn)
})
sliderKeys.forEach((key,i)=>{
  const label=document.createElement('label')
  label.innerHTML='<span class="rangeLabel"><i data-lucide="'+['orbit','sun','scan-line'][i]+'"></i>'+
    ['Chuyển động','Độ phát sáng','Nhiễu CRT'][i]+'<output id="'+key+'Val"></output></span><input id="'+key+'" type="range">'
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
  active=-2;render()
}
$('fxTab').onclick=()=>tab(false);$('textTab').onclick=()=>tab(true)
function updateLines(){
  set('source',song.source);$('lines').replaceChildren();active=-2
  for(const cue of song.cues){
    const b=document.createElement('button'),time=document.createElement('time')
    time.textContent=clock(cue.time);b.append(time,cue.text||'♪');b.onclick=()=>seek(cue.time)
    $('lines').append(b)
  }
  set('title',song.title);set('artist',song.artist||'Chưa rõ nghệ sĩ')
  render()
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
function render(){
  if(!ready)return
  const time=audio.currentTime
  const i=song.cues.findLastIndex(line=>line.time<=time+.0001)
  const meter=features?.get(time)??{beat:0,pan:0}
  director.draw(time,meter,song.cues,i,song.title,song.duration)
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
  set('time',clock(time));input('scrub').value=String(time)
  $('seek').style.setProperty('--played',(time/song.duration*100)+'%')
  if(recording){
    $<HTMLProgressElement>('progress').value=time/song.duration
    set('counter',clock(time)+' / '+clock(song.duration))
  }
}
function loop(){
  render()
  raf=requestAnimationFrame(loop)
}
function syncPlay(){
  cancelAnimationFrame(raf)
  for(const id of ['play','bigplay']){
    icon(id,audio.paused?'play':'pause')
    $(id).setAttribute('aria-label',audio.paused?'Phát':'Tạm dừng')
  }
  render()
  if(!audio.paused){raf=requestAnimationFrame(loop);wake()}
  else stage.classList.remove('idle')
}
audio.onplay=syncPlay;audio.onpause=syncPlay
audio.onseeked=render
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
  screen.width=w;screen.height=h;render()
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
  features=undefined
  canvas('wave').getContext('2d')!.clearRect(0,0,canvas('wave').width,canvas('wave').height)
  $('played').style.mask='none'
  song=file?{title:file.name,artist:'',cues:[],duration:1,source:'Đang đọc nhạc…'}:sample()
  audio.src=url;audio.playbackRate=+input('speed').value
  audio.onloadedmetadata=()=>{
    if(id!==version)return
    song.duration=audio.duration
    input('scrub').max=String(song.duration);set('total',clock(song.duration))
    render()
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
    features=new Features(data);drawWave();syncFx()
    if(tags&&revision===lyricsVersion){
      if(/all the time/i.test(tags.title)&&/femtanyl/i.test(tags.artist)&&Math.abs(data.duration-169.273)<.35){
        song=sample();updateLines()
      }else{
        Object.assign(song,tags);updateLines();findLyrics(tags.artist,tags.title,true)
      }
    }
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
  dialog('Chỉnh lời bài hát','<p>Mỗi dòng bắt đầu bằng [phút:giây.phần trăm]. Bạn có thể dán lời hoặc mở tệp LRC.</p><input type="file" id="lrc" accept=".lrc,.txt"><textarea id="raw" aria-label="Lời đồng bộ" placeholder="[00:09.40] …" spellcheck="false"></textarea><label>Dịch thời gian (giây, số dương để hiện muộn hơn)<input id="offset" type="number" value="0" step="0.01"></label><p id="error"></p>','Áp dụng',()=>{
    const cues=parseLrc(input('raw').value).map(c=>({...c,time:c.time+Number(input('offset').value)})).filter(c=>c.time>=0&&c.time<song.duration)
    if(!cues.length){set('error','Cần ít nhất một dòng có mốc thời gian trong bài.');return}
    lyricsVersion++;song.cues=cues;song.source='Lời tùy chỉnh · '+cues.length+' mốc';updateLines();modal.close()
  })
  input('raw').value=song.cues.map(c=>stamp(c.time)+' '+c.text).join('\n')
  input('lrc').onchange=async()=>{const f=input('lrc').files?.[0];if(f)input('raw').value=await f.text()}
}
$('export').onclick=()=>{
  const mp4='video/mp4;codecs=avc1.42001f,mp4a.40.2'
  const format=window.MediaRecorder&&[mp4,'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
  if(!format||!screen.captureStream){toast('Trình duyệt này chưa hỗ trợ xuất video. Hãy mở bằng Chrome hoặc Edge.');return}
  const ext=format.includes('mp4')?'mp4':'webm'
  dialog('Xuất video','<p>'+screen.width+' × '+screen.height+' · '+ext.toUpperCase()+' · '+clock(song.duration)+'</p><p>Video được ghi từ đầu bài ở tốc độ 1×. Giữ tab này ở phía trước cho đến khi ghi xong. Âm lượng nghe thử không ảnh hưởng tới tệp xuất.</p><progress id="progress" hidden max="1" value="0"></progress><p id="counter"></p>','Bắt đầu',async()=>{
    if(recording)return
    const resume=audio.currentTime,rate=audio.playbackRate
    audio.pause()
    recording=true;$('submit').hidden=true;$('progress').hidden=false;set('cancel','Dừng xuất')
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
