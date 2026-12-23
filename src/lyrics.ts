import {parse as parseYaml} from 'yaml'

type Token={text:string,space:boolean,at?:number}
export type Cue={time:number,text:string,tokens?:Token[],end?:number}
export type WordSpan={text:string,space:boolean,start:number,end:number,source:'lrc'|'estimate'|'audio'}
export type TimedCue=Cue & {spans:WordSpan[]}

const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'word'}):null
function tokenize(text:string){
  const tokens:Token[]=[]
  for(const part of text.matchAll(/\S+/gu)){
    const word=part[0],space=part.index!>0
    if(!cjk.test(word)){tokens.push({text:word,space});continue}
    const pieces=segmenter?Array.from(segmenter.segment(word),s=>s.segment):Array.from(word)
    for(const [i,piece] of pieces.entries()){
      if(i>0&&/^\p{P}+$/u.test(piece))tokens[tokens.length-1].text+=piece
      else tokens.push({text:piece,space:!i&&space})
    }
  }
  return tokens
}

export const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function stamp(t:number){
  const ms=Math.round(t*1000)
  return clock(ms/1000).padStart(5,'0')+'.'+String(ms%1000).padStart(3,'0').replace(/0$/,'')
}
const seconds=(m:RegExpMatchArray)=>Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]||'0'))
export function parseLrc(raw:string,offset=0){
  const shift=offset-Number(raw.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1]||0)/1000
  const cues:Cue[]=[]
  for(const line of raw.split(/\r?\n/)){
    const tags=[...line.matchAll(/\[(\d+):(\d{1,2})(?:[.:,](\d+))?\]/g)]
    if(!tags.length)continue
    const lastTag=tags.at(-1)!
    const body=line.slice(lastTag.index!+lastTag[0].length).trim()
    const marks=[...body.matchAll(/<(\d+):(\d{1,2})(?:[.:,](\d+))?>/g)]
    const tokens:Token[]=[]
    let end:number|undefined
    if(marks.length){
      // A marker may introduce a whole phrase or just mark the end of singing.
      tokens.push(...tokenize(body.slice(0,marks[0].index)))
      for(const [i,mark] of marks.entries()){
        const chunk=body.slice(mark.index!+mark[0].length,marks[i+1]?.index)
        const parts=tokenize(chunk)
        if(parts.length){
          parts[0].space=!!tokens.length&&(parts[0].space||/\s/u.test(body[mark.index!-1]))
          const at=seconds(mark)
          if(Number.isFinite(at))parts[0].at=at
          for(const part of parts)tokens.push(part)
        }else if(i===marks.length-1)end=seconds(mark)
      }
    }
    const text=marks.length?tokens.map(w=>(w.space?' ':'')+w.text).join(''):body
    for(const tag of tags){
      const time=seconds(tag)+shift
      if(!Number.isFinite(time))continue
      const cue:Cue={time:Math.max(0,time),text}
      const delta=time-seconds(tags[0])
      if(tokens.length)cue.tokens=tokens.map(w=>w.at===undefined?w:{...w,at:Math.max(0,w.at+delta)})
      if(end!==undefined&&Number.isFinite(end))cue.end=Math.max(0,end+delta)
      cues.push(cue)
    }
  }
  return cues.sort((a,b)=>a.time-b.time)
}

// Only serialize the original markers in the editor. Reopening it must never
// turn estimates into fixed anchors. An explicit export can freeze the result.
export function formatLrc(cues:Cue[]):string
export function formatLrc(cues:TimedCue[],freeze:true):string
export function formatLrc(cues:(Cue & {spans?:WordSpan[]})[],freeze=false){
  return cues.map(cue=>{
    const spans=freeze?cue.spans:undefined
    const words=spans&&spans.length?spans.map(w=>({...w,at:w.start})):cue.tokens
    const end=spans&&spans.length?spans.at(-1)!.end:cue.end
    const body=words?words.map(w=>(w.space?' ':'')+(w.at===undefined?'':'<'+stamp(w.at)+'>')+w.text).join(''):cue.text
    return '['+stamp(cue.time)+'] '+body+(end===undefined?'':'<'+stamp(end)+'>')
  }).join('\n')
}

type FileWord={text:string,start_ms:number}
type FileLine=FileWord & {end_ms?:number,words?:FileWord[]}
const compact=(s:string)=>s.normalize('NFC').replace(/\s+/gu,'')
// Some LRCLIB records carry timed syllables in a separate lyricsfile. Map
// them to the original text by character position, keeping its word breaks.
function readLyricsfile(raw:string){
  const cues:Cue[]=[]
  if(raw.length>2_000_000)return cues
  const data=parseYaml(raw,{schema:'core',maxAliasCount:0,logLevel:'silent'}) as {lines?:FileLine[]}
  if(!Array.isArray(data?.lines))return cues
  for(const line of data.lines){
    if(!line||!Number.isFinite(line.start_ms)||line.start_ms<0||typeof line.text!=='string')continue
    const cue:Cue={time:line.start_ms/1000,text:line.text.trim()}
    if(Array.isArray(line.words)&&line.words.length){
      const starts=new Map<number,number>()
      let full=''
      for(const word of line.words){
        if(typeof word?.text!=='string')continue
        const chunk=compact(word.text)
        if(!chunk)continue
        if(Number.isFinite(word.start_ms))starts.set(full.length,word.start_ms/1000)
        full+=chunk
      }
      if(starts.size&&compact(cue.text)===full){
        if(line.end_ms!=null&&Number.isFinite(line.end_ms)&&line.end_ms>line.start_ms)cue.end=line.end_ms/1000
        let index=0
        cue.tokens=tokenize(cue.text).map(word=>{
          const at=starts.get(index)
          index+=compact(word.text).length
          return {...word,at}
        })
      }
    }
    cues.push(cue)
  }
  return cues.sort((a,b)=>a.time-b.time)
}
export function hasWordList(raw?:string){
  return typeof raw==='string'&&/^\s*words\s*:/m.test(raw)
}
export function providerCues(lrc:string,lyricsfile?:string){
  const cues=parseLrc(lrc)
  if(!lyricsfile||cues.some(c=>c.text)&&!hasWordList(lyricsfile))return cues
  let extra:Cue[]
  try{extra=readLyricsfile(lyricsfile)}catch{return cues}
  if(!cues.some(c=>c.text))return extra
  const byTime=new Map(extra.map(c=>[Math.round(c.time*100),c]))
  return cues.map(c=>{
    const match=byTime.get(Math.round(c.time*100))
    if(!match?.tokens||c.tokens||compact(match.text)!==compact(c.text))return c
    // Align sub-centisecond rounding differences between LRC and YAML.
    const tokens=match.tokens.map(w=>w.at!==undefined&&w.at<c.time&&w.at>=match.time?{...w,at:c.time}:w)
    return {...c,tokens,end:c.end??match.end}
  })
}

// Adapted from wallpaper-cin's estimateWordWeight and computeWordSpans.
// The same units work for NFC Vietnamese, Latin words and unspaced CJK.
function weight(word:string){
  let value=1.15
  for(const ch of word.normalize('NFC')){
    if(/[\p{L}\p{N}]/u.test(ch))value+=/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/u.test(ch)?2.1:.92
  }
  const pause=/[.!?。！？…]$/u.test(word)?1.6:/[,;:—–、，；：]$/u.test(word)?0.9:0
  return Math.max(1.8,value)+pause
}

export function timeLyrics(cues:Cue[],duration:number,onsets?:Float32Array):TimedCue[]{
  return cues.map((cue,index)=>{
    const limit=Math.min(duration,cues[index+1]?.time??duration)
    const words=cue.tokens??tokenize(cue.text)
    const n=words.length,spans:WordSpan[]=[]
    if(!n||limit<=cue.time)return {...cue,spans}
    const weights=words.map(w=>weight(w.text))
    // Anchor each known start, then fill only the intervals between anchors.
    const anchors=[{index:0,time:cue.time}]
    const fixed=new Set<number>()
    words.forEach((word,i)=>{
      const t=word.at
      if(t===undefined||!Number.isFinite(t)||t>=limit||t<cue.time-.000001)return
      if(i===0)anchors[0].time=Math.max(t,cue.time)
      else if(t>anchors.at(-1)!.time+.000001)anchors.push({index:i,time:t})
      else return
      fixed.add(i)
    })
    const last=anchors.at(-1)!,remaining=n-last.index,room=limit-last.time
    const vocal=Math.min(room*.84,remaining*.44+.35)
    const tail=fixed.has(n-1)?Math.min(room,Math.max(.18,Math.min(1.15,weights[n-1]*.095))):vocal
    const end=Math.min(limit,cue.end!==undefined&&cue.end>last.time?cue.end:last.time+tail)
    anchors.push({index:n,time:end})
    for(let a=0;a<anchors.length-1;a++){
      const left=anchors[a],right=anchors[a+1]
      let total=0,acc=0
      for(let i=left.index;i<right.index;i++)total+=weights[i]
      let start=left.time
      for(let i=left.index;i<right.index;i++){
        acc+=weights[i]
        const end=i+1===right.index?right.time:left.time+(right.time-left.time)*acc/total
        spans.push({text:words[i].text,space:words[i].space,start,end,source:fixed.has(i)?'lrc':'estimate'})
        start=end
      }
    }
    if(onsets)refineStarts(spans,onsets)
    return {...cue,spans}
  })
}

// An onset can move an estimated internal boundary by at most 120 ms and
// less than a third of either adjacent word. No evidence means no change.
function refineStarts(spans:WordSpan[],onsets:Float32Array){
  for(let i=1;i<spans.length;i++){
    const current=spans[i],prev=spans[i-1]
    if(current.source==='lrc')continue
    const t=current.start
    const radius=Math.min(.12,.32*(t-prev.start),.32*(current.end-t))
    if(radius<.025)continue
    let score=.34,chosen=t
    for(let k=Math.ceil((t-radius)*100);k<=Math.floor((t+radius)*100)&&k<onsets.length;k++){
      const value=onsets[k]-.24*Math.abs(k/100-t)/radius
      if(value>score){chosen=k/100;score=value}
    }
    if(Math.abs(chosen-t)>=.005){
      prev.end=current.start=chosen
      current.source='audio'
    }
  }
}
