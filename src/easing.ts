// Sample a path directly in song time, so jumping backwards, dropping a
// frame and rendering the same instant for export all give the same pose.
const unit=(x:number)=>Math.min(1,Math.max(0,x))
export function smooth(x:number){
  const u=unit(x)
  return u*u*u*(10+u*(6*u-15))
}

// Integral of smoothstep over [-radius, radius]. The difference of two of
// these ramps smooths a linear segment without reversing it or adding delay.
function ramp(x:number,radius:number){
  if(x<=-radius)return 0
  if(x>=radius)return x
  const u=(x+radius)/(2*radius)
  return radius*u*u*u*(2-u)
}
export function progress(t:number,start:number,end:number,radius:number){
  if(t<=start-radius)return 0
  if(t>=end+radius)return 1
  if(end-start<1e-6)return smooth((t-start+radius)/(2*radius))
  return unit((ramp(t-start,radius)-ramp(t-end,radius))/(end-start))
}
type Interval={start:number,end:number}
export function followWords(spans:Interval[],t:number,softness:number){
  let pos=-.5
  const radius=.065+.225*softness
  for(let i=0;i<spans.length;i++){
    const {start,end}=spans[i]
    if(t<=start-radius)break
    pos+=progress(t,start,end,radius)*(i===spans.length-1 ? .56 : 1)
  }
  return pos
}

// Opacity stays tied to the onset. Physical settling takes longer and can
// overlap the next syllable, without changing any lyric timestamps.
export function entrance(t:number,start:number,duration:number,softness:number){
  const age=t-start
  const fade=Math.max(.035,Math.min(.045+.086*softness,duration*.45))
  const alpha=start===0?1:smooth(age/fade)
  const settle=.16+.22*softness
  const travel=start===0?1:smooth(age/settle)
  const accent=Math.sin(Math.PI*unit(age/Math.max(.18,Math.min(duration,.55))))**2
  return {alpha,drift:1-travel,scale:.9+.1*travel+.036*accent}
}

// Sides share a velocity at the cut. On fast lines, shorten the move
// instead of squeezing a fixed distance into a few frames.
export function crossing(t:number,at:number,window:number,side:number,softness:number){
  if(window<=0)return 0
  const distance=Math.min(480,window*(1040-360*softness))
  return side*distance*smooth(.5-side*(t-at)/(2*window))
}

// Bridge coarse audio clock ticks using frame timestamps. Re-lock after
// discontinuities and limit the discrepancy even when playback stalls.
export class Playhead{
  private lastFrame=NaN
  private time=0
  reset(){this.lastFrame=NaN}
  sample(ms:number,audio:number,rate:number){
    const delta=(ms-this.lastFrame)/1000
    this.lastFrame=ms
    const prediction=this.time+delta*rate
    const error=audio-prediction
    if(!(delta>0&&delta<.15)||Math.abs(error)>.08){
      this.time=audio
    }else{
      const corrected=prediction+error*(1-Math.exp(-delta/.11))
      this.time=Math.max(audio-.02,Math.min(audio+.02,Math.max(this.time,corrected)))
    }
    return this.time
  }
}
