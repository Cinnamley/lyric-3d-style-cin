import {rhythm} from './rhythm'
import {clamp} from './art'
import {clock,hasWordList,providerCues,type Cue} from './lyrics'
export type Meter={beat:number,pan:number,drop:number,energy:number}
export type Song={artist:string,title:string,duration:number,source:string,cues:Cue[]}
export function sample():Song{
  const cues:Cue[]=[]
  const at=(time:number,text:string)=>cues.push({time,text})
  const hook='You know I do it all the time',cut='You know I, you know I'
  for(const t of [9.39,14.6,18.51,21.12,25.04,27.64])at(t,hook)
  at(29.38,'')
  at(32.88,cut);at(37.44,'You know I, '+hook.toLowerCase())
  at(39.45,'Brand new bodily fluid on the carpet')
  at(43.16,"Can't find the air to breathe")
  at(44.68,"I'm too scared to move from this spot")
  at(48.18,"I can't remember my name")
  at(49.86,'What the fuck is wrong with this image?')
  at(52.29,"You look like you've seen a ghost")
  at(55.2,'Passed out in a pool of my own sick')
  for(const t of [58.85,61.49,64])at(t,"I don't think I'll make it to the phone")
  at(69.6,hook);at(71.36,'');at(74.55,cut);at(79.12,'You know I, '+hook.toLowerCase())
  const face="I'll change face and my last name"
  for(const t of [81.13,83.74,86.35,88.96,91.57,94.17,99.39])at(t,face+(t===94.17?' for you':''))
  for(const t of [102,122.87]){
    at(t,"I don't get the point of asking")
    at(t+2.61,"God for something that I don't deserve")
    if(t>120)at(t+4.55,"That I don't deserve")
    at(t+5.26,'I think I laughed a bit too hard')
    at(t+7.89,'I think it hurt')
    at(t+9.2,'I took the mirrors out my house')
    at(t+11.79,"I just can't stand to make it worse")
    at(t+14.4,"I just can't look her in the eye")
    at(t+17.21,"If I can't keep my promise to her")
  }
  at(142.88,"So I won't");at(144.28,'')
  at(162.67,'You know I, '+hook.toLowerCase());at(164.59,'')
  return {artist:'femtanyl',title:'ALL THE TIME',duration:169.273,source:'Bản mẫu · Đã căn theo MP3',cues}
}
export async function lookup(artist:string,title:string,duration:number,automatic:boolean){
  const search=new URLSearchParams({track_name:title})
  if(artist)search.set('artist_name',artist)
  const res=await fetch('https://lrclib.net/api/search?'+search,{signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('LRCLIB tạm thời không phản hồi.')
  type Match={duration:number,artistName:string,trackName:string,syncedLyrics?:string,lyricsfile?:string}
  const all:Match[]=await res.json()
  const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  const rank=(m:Match)=>Math.abs(m.duration-duration)-(/<\d+:\d+/.test(m.syncedLyrics??'')||hasWordList(m.lyricsfile)?0.25:0)
  const matches=all.filter(m=>{
    if(!m.syncedLyrics&&!m.lyricsfile)return false
    if(!automatic)return true
    const close=Math.abs(m.duration-duration)<=Math.min(6,Math.max(2,duration*.025))
    const sameArtist=!artist||normalize(m.artistName).includes(normalize(artist))
    return close&&sameArtist&&normalize(m.trackName)===normalize(title)
  }).sort((a,b)=>rank(a)-rank(b))
  for(const best of matches){
    const cues=providerCues(best.syncedLyrics??'',best.lyricsfile)
      .filter(c=>c.time<duration&&!/^(lyrics by|produced by|composed by)/i.test(c.text))
    if(cues.some(c=>c.text))return {cues,source:'LRCLIB · '+clock(best.duration)+' · '+best.artistName,artist:best.artistName,title:best.trackName}
  }
  throw Error('Chưa có lời đồng bộ. Bạn có thể nhập tệp LRC hoặc chỉnh lời thủ công.')
}
export async function identify(file:File){
  const parts=file.name.replace(/\.[^.]+$/,'').split(/\s+[-–—]\s+/)
  let artist=parts.length>1?parts.shift()!:'',title=parts.join(' - ')
  try{
    const {parseBlob}=await import('music-metadata')
    const {common}=await parseBlob(file,{skipCovers:true})
    artist=common.artist||artist;title=common.title||title
  }catch{/* Untagged files use the filename. */}
  return {artist,title}
}
// Evaluate left/right energy and low-frequency transients at 100 Hz.
// This is independent of the playback device, volume and frame rate.
export class Features{
  pan:Float32Array
  beat:Float32Array
  wave:Float32Array
  onsets:Float32Array
  accents:ReturnType<typeof rhythm>
  channels:number
  constructor(data:AudioBuffer){
    this.channels=data.numberOfChannels
    const step=data.sampleRate/100,n=Math.ceil(data.length/step)
    const left=data.getChannelData(0),right=data.getChannelData(this.channels>1?1:0)
    const channels=Array.from({length:this.channels},(_,i)=>data.getChannelData(i))
    const surrounds=channels.slice(this.channels===4?2:this.channels===5?3:4)
    const centerTrack=this.channels>=3&&this.channels!==4?channels[2]:null
    const sub=this.channels>=6?channels[3]:null
    this.pan=new Float32Array(n);this.beat=new Float32Array(n);this.wave=new Float32Array(n)
    const k=1-Math.exp(-2*Math.PI*135/data.sampleRate)
    // Emphasize the center of the mix, roughly 270–3500 Hz. This is an
    // onset hint only. Instrumental sounds can also occupy this band.
    const hp=1-Math.exp(-2*Math.PI*270/data.sampleRate)
    const lp=1-Math.exp(-2*Math.PI*3500/data.sampleRate)
    const band=new Float32Array(n),bassLevel=new Float32Array(n)
    this.onsets=new Float32Array(n)
    let low=0,base=0,kick=0,balance=0,bass=0,mid=0
    for(let i=0;i<n;i++){
      let l=0,r=0,b=0,peak=0,power=0
      const start=Math.floor(i*step),end=Math.min(data.length,Math.floor((i+1)*step))
      for(let j=start;j<end;j++){
        let a=left[j],d=right[j]
        for(let q=0;q<surrounds.length;q+=2)a+=surrounds[q][j]*.7
        for(let q=1;q<surrounds.length;q+=2)d+=surrounds[q][j]*.7
        const center=centerTrack?centerTrack[j]*.7:0
        a+=center;d+=center
        l+=a*a;r+=d*d
        low+=k*((a+d)*.5+(sub?sub[j]*.5:0)-low)
        const mono=(a+d)*.5
        bass+=hp*(mono-bass)
        mid+=lp*(mono-bass-mid)
        power+=mid*mid
        b+=low*low;peak=Math.max(peak,Math.abs(a),Math.abs(d))
      }
      this.wave[i]=.34*peak+.66*Math.sqrt((l+r)/(2*step))
      const energy=Math.sqrt(b/step)
      bassLevel[i]=energy
      band[i]=Math.max(0,Math.sqrt(power/step)-energy*.39)
      base+=.064*(energy-base)
      kick=Math.max(kick*.91,clamp((energy-base)*5))
      balance+=.085*(clamp((r-l)/(r+l+.16)*3,-1,1)-balance)
      this.beat[i]=kick;this.pan[i]=balance
    }
    this.accents=rhythm(bassLevel,this.wave)
    // Require a sustained rise relative to the previous 40 ms. Reject
    // isolated clicks, steady accompaniment and near-silence.
    for(let i=4;i+4<n;i++){
      const before=(band[i-4]+band[i-3]+band[i-2]+band[i-1])*.25
      const attack=(band[i]+band[i+1])*.5
      const after=(band[i+2]+band[i+3]+band[i+4])/3
      const level=Math.min(attack,after*1.35)
      if(level<.003||band[i]<level*.45||band[i]<=band[i-1])continue
      this.onsets[i]=clamp((level-before)/(level+.003))
    }
  }
  get(t:number,softness:number){
    // Read symmetric windows in audio time. The visual response is identical
    // when playing, seeking or exporting, with no accumulated filter lag.
    const tick=t*100,panRadius=10+10*softness,beatRadius=4+6*softness
    let pan=0,beat=0
    for(let i=Math.floor(tick-panRadius);i<=tick+panRadius;i++){
      const distance=Math.abs(tick-i)
      pan+=(this.pan[i]||0)*Math.max(0,panRadius-distance)
      beat+=(this.beat[i]||0)*Math.max(0,beatRadius-distance)
    }
    const i=Math.floor(tick),f=tick-i
    const sample=(v:Float32Array)=>(v[i]||0)*(1-f)+(v[i+1]||0)*f
    return {drop:sample(this.accents.drops),energy:sample(this.accents.energy),beat:Math.max(sample(this.accents.beats),beat/(beatRadius*beatRadius)),pan:pan/(panRadius*panRadius)}
  }
}
