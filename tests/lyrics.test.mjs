import {test} from 'node:test'
import assert from 'node:assert/strict'
import {formatLrc,parseLrc,providerCues,timeLyrics} from '../src/lyrics.ts'

const ms=t=>Math.round(t*1000)
const starts=line=>line.spans.map(w=>ms(w.start))
const compute=(lrc,end=14,signal)=>timeLyrics(parseLrc(lrc),end,signal)
const example='[00:10] Em ơi, đừng vội đi'

test('wallpaper-cin reference weights and vocal rest, including decomposed Vietnamese',()=>{
  const [cue]=compute(example)
  assert.deepEqual(starts(cue),[10000,10410,10943,11605,12140])
  assert.equal(ms(cue.spans.at(-1).end),12550)
  assert.deepEqual(starts(compute(example.normalize('NFD'))[0]),starts(cue))
  assert.ok(starts(compute(example.replace(',',''))[0])[2]<10943)
  assert.equal(ms(compute('[00:00] Ngân',90)[0].spans[0].end),790)
})

test('enhanced timestamps survive repeat tags, signed offsets and editing to 1 ms',()=>{
  const lrc='[offset:120]\n[00:02.50][00:08.50] <00:02.675>Trời <00:03.23>xanh<00:04.00>'
  const raw=parseLrc(lrc,.25)
  assert.deepEqual(raw.map(c=>ms(c.time)),[2630,8630])
  const lines=timeLyrics(raw,12)
  assert.deepEqual(lines.map(starts),[[2805,3360],[8805,9360]])
  assert.deepEqual(lines.map(l=>ms(l.spans.at(-1).end)),[4130,10130])
  assert.deepEqual(compute(formatLrc(raw)).map(starts),lines.map(starts))
  assert.equal(formatLrc(parseLrc('[00:59.999] Một')), '[00:59.999] Một')
  assert.equal(parseLrc('[00:00.00] Đầu tiên',-.1)[0].time,0)
})

test('partial and malformed timestamps preserve all words and valid anchors',()=>{
  const [cue]=compute('[00:02] Trời xanh <00:03>còn mây <00:04>trắng<00:04.25>',5)
  assert.equal(cue.text,'Trời xanh còn mây trắng')
  assert.deepEqual(cue.spans.filter(w=>w.source==='lrc').map(w=>w.start),[3,4])
  assert.equal(cue.spans[2].end,cue.spans[3].start)
  assert.equal(cue.spans.at(-1).end,4.25)
  const [bad]=compute('[00:02] <00:02.1>A <00:01>B <00:12>C <00:03>D',4)
  assert.equal(bad.spans.map(w=>w.text).join(''),'ABCD')
  assert.deepEqual(bad.spans.filter(w=>w.source==='lrc').map(w=>w.start),[2.1,3])
  assert.ok(bad.spans.every(w=>w.end>w.start&&w.end<=4))
})

test('only strong nearby onsets adjust internal estimates',()=>{
  const signal=new Float32Array(400)
  signal[4]=1;signal[43]=1;signal[68]=.92;signal[205]=1
  const line='[00:00] Em ơi'
  assert.deepEqual(starts(compute(line,2)[0]),[0,615])
  const [moved]=compute(line,2,signal)
  assert.deepEqual(starts(moved),[0,680])
  assert.equal(moved.spans[0].end,.68)
  assert.equal(moved.spans[1].source,'audio')
  assert.deepEqual(starts(compute('[00:00] <00:00>Em <00:00.61>ơi',2,signal)[0]),[0,610])
  signal[68]=.12
  assert.deepEqual(starts(compute(line,2,signal)[0]),[0,615])
  assert.deepEqual(starts(compute(line,2,new Float32Array(400))[0]),[0,615])
})

test('rapid and empty lines respect boundaries even at the end of the file',()=>{
  const cues=compute('[00:00] a bb ccc dddd !!!\n[00:00.13]\n[00:01.06] Một hai ba',1.15)
  assert.equal(cues[1].spans.length,0)
  assert.ok(cues[0].spans.at(-1).end<=.13)
  assert.ok(cues.at(-1).spans.at(-1).end<=1.15)
  for(const cue of cues)for(const w of cue.spans)assert.ok(w.start>=cue.time&&w.end>w.start)
})

test('exported estimates become explicit, original editor contents remain editable',()=>{
  const lines=compute(example)
  assert.equal(formatLrc(lines),'[00:10.00] Em ơi, đừng vội đi')
  const exported=compute(formatLrc(lines,true))
  assert.deepEqual(starts(exported[0]),starts(lines[0]))
  assert.ok(exported[0].spans.every(w=>w.source==='lrc'))
  assert.equal(exported[0].spans.at(-1).end,12.55)
  const [east]=compute('[00:00] 星空の中で')
  assert.ok(east.spans.length>1)
  assert.equal(compute(formatLrc([east],true))[0].text,east.text)
})

test('LRCLIB lyricsfile maps syllables, respects end_ms, and degrades safely',()=>{
  const yaml='lines:\n  - text: Hello world\n    start_ms: 2000\n    end_ms: 3800\n    words:\n      - {text: Hel, start_ms: 2020}\n      - {text: lo, start_ms: 2250}\n      - {text: world, start_ms: 3030}'
  const lrc='[00:02] Hello world\n[00:04] Keep this line'
  const [a,b]=timeLyrics(providerCues(lrc,yaml),7)
  assert.deepEqual(starts(a),[2020,3030])
  assert.equal(a.spans[1].end,3.8)
  assert.equal(b.text,'Keep this line')
  assert.deepEqual(starts(timeLyrics(providerCues('',yaml),7)[0]),[2020,3030])
  assert.deepEqual(providerCues(lrc,'lines: ['),parseLrc(lrc))
  assert.deepEqual(providerCues(lrc,yaml.replace('Hello world','Other song')),parseLrc(lrc))
})

test('many short and long lines keep stable ordering within the next cue',()=>{
  const signal=Float32Array.from({length:1500},(_,i)=>i%7===0?.94:.1)
  for(let n=1;n<=36;n++)for(const duration of [.04,.19,.7,1.5,6,12]){
    const raw='[00:00] '+Array.from({length:n},(_,i)=>i%3?'A':'bình minh,').join(' ')
    const [line]=compute(raw,duration,signal)
    assert.ok(line.spans.at(-1).end<=duration)
    line.spans.forEach((w,i)=>{
      assert.ok(w.end>w.start)
      if(i)assert.equal(w.start,line.spans[i-1].end)
    })
  }
})
