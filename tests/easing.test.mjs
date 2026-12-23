import {test} from 'node:test'
import assert from 'node:assert/strict'
import {entrance,followWords,crossing,progress,Playhead} from '../src/easing.ts'

const ends=[0,.055,.13,.85,.93,1.65,2.4]
const spans=ends.slice(1).map((end,i)=>({start:ends[i],end}))
const speed=(fn,t,h)=>(fn(t+h)-fn(t))/h

test('word motion is continuous through very short and sustained syllables',()=>{
  for(const softness of [0,.78,1]){
    const at=t=>followWords(spans,t,softness)
    for(const t of ends){
      assert.ok(Math.abs(speed(at,t,.000001)-speed(at,t,-.000001))<.003)
    }
    let prev=at(-1)
    for(let i=-999;i<=3000;i++){
      const next=at(i/1000)
      assert.ok(Number.isFinite(next)&&next>=prev-1e-10)
      prev=next
    }
    assert.equal(at(-1),-.5)
    assert.ok(Math.abs(prev-(spans.length-.94))<1e-8)
  }
})

test('short to long transitions reduce speed spikes without changing start times',()=>{
  const step=.005
  const peak=soft=>Math.max(...Array.from({length:500},(_,i)=>speed(t=>followWords(spans,t,soft),i*step,step)))
  assert.ok(peak(.78)<peak(0)*.68)
  for(const span of spans.slice(1)){
    const reveal=t=>entrance(t,span.start,span.end-span.start,.78)
    assert.equal(reveal(span.start-.01).alpha,0)
    assert.equal(reveal(span.start).alpha,0)
    assert.ok(reveal(span.start+.001).alpha<.001)
    assert.equal(reveal(span.end+.2).alpha,1)
  }
})

test('both shots share a bounded speed even during a short cut',()=>{
  for(const width of [.01,.08,.25,.52]){
    const before=t=>crossing(t,2,width,-1,.78)
    const after=t=>crossing(t,2,width,1,.78)
    for(const t of [2-width,2-width/2,2,2+width/2,2+width]){
      const a=speed(before,t,.000001),b=speed(after,t,.000001)
      assert.ok(Math.abs(a-b)<.0001)
      assert.ok(Math.abs(a)<800)
    }
  }
})

test('seeking and different playback frame rates preserve the same poses',()=>{
  const pose=t=>[followWords(spans,t,.78),progress(t,.43,1.47,.28),entrance(t,.92,.25,.78)]
  const reference=Array.from({length:77},(_,i)=>pose(i/30))
  for(let i=76;i>=0;i--)assert.deepEqual(pose(2*i/60),reference[i])
})

test('playback clock limits jitter and resets on a jump or a rate change',()=>{
  const clock=new Playhead()
  let prev=0
  for(let i=0;i<150;i++){
    const audio=Math.floor((i/60)*40)/40
    const t=clock.sample(1000*i/60,audio,1)
    assert.ok(Math.abs(t-audio)<=.020001)
    if(i)assert.ok(t-prev>.012&&t-prev<.021)
    prev=t
  }
  assert.equal(clock.sample(2500,1,1),1)
  clock.reset()
  assert.equal(clock.sample(2510,1.23,2),1.23)
  assert.equal(clock.sample(3100,3.2,2),3.2)
})

import {rhythm} from '../src/rhythm.ts'
test('a sustained rise with a bass attack triggers a drop, silence does not',()=>{
  const lows=new Float32Array(500),levels=new Float32Array(500)
  assert.equal(Math.max(...rhythm(lows,levels).beats),0)
  lows[200]=.2;levels.fill(.28,200)
  const {beats,drops}=rhythm(lows,levels)
  assert.equal(beats[200],1)
  assert.equal(drops[200],1)
  assert.ok(drops[225]<1&&drops[225]>drops[280])
})
