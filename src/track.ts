import {clamp} from './art'
export type Cue={time:number,text:string}
export type Meter={beat:number,pan:number}
export type Song={artist:string,title:string,duration:number,source:string,cues:Cue[]}
export const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
export const stamp=(s:number)=>'['+clock(Math.round(s*100)/100).padStart(5,'0')+'.'+String(Math.round(s*100)%100).padStart(2,'0')+']'
export function parseLrc(raw:string){
  const shift=Number(raw.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1]||0)/1000
  const cues:Cue[]=[]
  for(const line of raw.split(/\r?\n/)){
    const tags=[...line.matchAll(/\[(\d+):(\d\d(?:[.:]\d+)?)\]/g)]
    const text=line.slice(line.lastIndexOf(']')+1).replace(/<\d+:[\d.]+>/g,'').trim()
    for(const tag of tags){
      const time=+tag[1]*60+Number(tag[2].replace(':','.'))-shift
      cues.push({time:Math.max(0,time),text})
    }
  }
  return cues.sort((a,b)=>a.time-b.time)
}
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
  type Match={duration:number,artistName:string,trackName:string,syncedLyrics:string}
  const all:Match[]=await res.json()
  const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  const matches=all.filter(m=>{
    if(!m.syncedLyrics)return false
    if(!automatic)return true
    const close=Math.abs(m.duration-duration)<=Math.min(6,Math.max(2,duration*.025))
    const sameArtist=!artist||normalize(m.artistName).includes(normalize(artist))
    return close&&sameArtist&&normalize(m.trackName)===normalize(title)
  }).sort((a,b)=>Math.abs(a.duration-duration)-Math.abs(b.duration-duration))
  const best=matches[0]
  if(!best)throw Error('Chưa có lời đồng bộ. Bạn có thể nhập tệp LRC hoặc chỉnh lời thủ công.')
  const cues=parseLrc(best.syncedLyrics).filter(c=>c.time<duration&&!/^(lyrics by|produced by|composed by)/i.test(c.text))
  if(!cues.length)throw Error('Không tìm thấy mốc thời gian phù hợp.')
  return {cues,source:'LRCLIB · '+clock(best.duration)+' · '+best.artistName,artist:best.artistName,title:best.trackName}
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
    let low=0,base=0,kick=0,balance=0
    for(let i=0;i<n;i++){
      let l=0,r=0,b=0,peak=0
      const start=Math.floor(i*step),end=Math.min(data.length,Math.floor((i+1)*step))
      for(let j=start;j<end;j++){
        let a=left[j],d=right[j]
        for(let q=0;q<surrounds.length;q+=2)a+=surrounds[q][j]*.7
        for(let q=1;q<surrounds.length;q+=2)d+=surrounds[q][j]*.7
        const center=centerTrack?centerTrack[j]*.7:0
        a+=center;d+=center
        l+=a*a;r+=d*d
        low+=k*((a+d)*.5+(sub?sub[j]*.5:0)-low)
        b+=low*low;peak=Math.max(peak,Math.abs(a),Math.abs(d))
      }
      this.wave[i]=.34*peak+.66*Math.sqrt((l+r)/(2*step))
      const energy=Math.sqrt(b/step)
      base+=.064*(energy-base)
      kick=Math.max(kick*.91,clamp((energy-base)*5))
      balance+=.085*(clamp((r-l)/(r+l+.16)*3,-1,1)-balance)
      this.beat[i]=kick;this.pan[i]=balance
    }
  }
  get(t:number){
    // Interpolate a short triangular window to keep stereo transients from
    // snapping the camera sideways while retaining fast bass accents.
    const tick=t*100
    let pan=0,beat=0
    for(let i=Math.floor(tick)-9;i<=Math.ceil(tick)+9;i++){
      const distance=Math.abs(tick-i)
      pan+=(this.pan[i]||0)*Math.max(0,10-distance)/100
      beat+=(this.beat[i]||0)*Math.max(0,4-distance)/16
    }
    return {beat,pan}
  }
}
