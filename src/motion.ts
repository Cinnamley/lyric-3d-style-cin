import { crossing, entrance, followWords, progress, smooth } from './easing'
import { Camera } from './camera'
import { Euler, Vector3 } from 'three'
import { buffer, clamp, Ctx, flare, random, sky, tau } from './art'
import type { Meter } from './track'
import type { TimedCue, WordSpan } from './lyrics'

export const defaults={style:3,motion:72,smoothness:78,glow:80,crt:38,spatial:true}
export const fx={...defaults}
const {sin,cos,min,max}=Math
const ease=(a:number)=>clamp(a)**2*(3-2*clamp(a))
const out=(a:number)=>1-(1-clamp(a))**3
const pt=new Vector3(), spin=new Euler()
const font='px "Instrument Serif","Times New Roman",serif'
const widths=new Map<string,number>()
function width(c:Ctx,s:string){
  if(!widths.has(s)){
    c.font='100'+font
    widths.set(s,c.measureText(s).width/100)
  }
  return widths.get(s)!
}
function type(c:Ctx,word:string,x:number,y:number,size:number,rotation=0,ratio=1){
  // Keep one font size in the browser's glyph cache while the camera moves.
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(ratio*size/160,size/160)
  c.font='160'+font;c.textAlign='center'
  c.fillStyle='#fff9ff';c.fillText(word,0,40.8);c.restore()
}
function arcText(c:Ctx,text:string,y:number,size:number,r:number,enter:number,t:number){
  const opacity=c.globalAlpha
  const chars=Array.from(text),advance=chars.map(ch=>width(c,ch)+.028)
  const total=advance.reduce((a,b)=>a+b,0)
  size=min(size,742/total)
  let x=-size*total/2
  chars.forEach((ch,i)=>{
    const step=advance[i]*size,a=(x+step/2)/r
    const u=out(enter*1.6-i/chars.length*.6)
    c.globalAlpha=opacity*u
    const wave=i*.55-t*2.53
    type(c,ch,r*sin(a),y+r*(1-cos(a))+(1-u)*size*.82+sin(wave)*size*.037,
      size*(.35+.65*u+.035*sin(wave+.63)),a+(1-u)*.8+.056*cos(wave))
    x+=step
  })
  c.globalAlpha=opacity
}
function ornament(c:Ctx,x:number,y:number,s:number){
  c.save();c.shadowBlur=13*fx.glow/80;c.shadowColor='#987aff';flare(c,x,y,s,'#e9deff');c.restore()
}
// A single word clock serves both rows of a line and every point on the ring.
// Once a word has entered, it stays with its group until the camera moves on.
function wordMotion(shot:Shot,i:number,t:number){
  const span=shot.spans?.[i]
  if(span)return entrance(t,span.start,span.end-span.start,fx.smoothness/100)
  const step=(shot.end-shot.start)/shot.words.length,at=shot.start+i*step
  const enter=at===0?1:smooth((t-at)/min(.38,step*.7))
  return {alpha:enter,scale:.85+.15*enter,drift:1-enter}
}

function wordPosition(shot:Shot,t:number,u:number){
  return shot.spans?followWords(shot.spans,t,fx.smoothness/100):u*shot.words.length-.5
}

function lineRow(c:Ctx,shot:Shot,first:number,last:number,t:number,y:number,em:number,r:number){
  const words=shot.words.slice(first,last)
  const advances=words.map(w=>Array.from(w).reduce((sum,ch)=>sum+width(c,ch)+.028,0))
  const gap=width(c,' ')+.028
  const total=advances.reduce((a,b)=>a+b,0)+gap*(words.length-1)
  const size=min(em,742/total)
  const states=words.map((_,i)=>wordMotion(shot,first+i,t))
  // Allocate full word slots before reveal. Only a gentle continuous pan
  // recenters the row, so a long new word cannot shove earlier letters.
  const lastSpan=shot.spans?.[last-1]
  const pan=lastSpan&&words.length>1?1-progress(t,shot.spans![first].start,lastSpan.start,.24):0
  let x=-.5*size*total+min(84,.16*size*total)*pan
  for(let i=0;i<words.length;i++){
    const {alpha,scale,drift}=states[i]
    const advance=(advances[i]+gap)*size
    const a=(x+.5*advance-.5*gap*size+size*.09*drift)/r
    x+=advance
    if(!alpha)continue
    c.save()
    c.translate(r*sin(a),y+r*(1-cos(a))+size*.135*drift)
    c.rotate(a-.055*drift)
    c.globalAlpha*=alpha
    arcText(c,words[i],0,size*scale,r,1,t+i*.21)
    c.restore()
  }
}
function lettering(c:Ctx,shot:Shot,t:number,u:number,hero:boolean,roll:number){
  const {words}=shot
  const split=words.length>3||words.join(' ').length>17?Math.ceil(words.length/2):words.length
  const bottom=words.length>split
  const drift=sin(t*.73)
  c.save()
  const travel=(u-.5)*min(1,(shot.end-shot.start+shot.lead+shot.tail)/1.5)
  c.translate(hero?68*sin(t*1.1):-(bottom?245:424)*travel,hero?34*sin(t*.95):84*sin(travel*5))
  c.rotate(-.12+.07*drift-.51*roll-(hero?0:.89)*travel)
  const scale=hero?1+.115*sin(t*1.33):.99+.21*sin(travel*4.6)
  c.scale(scale,scale)
  if(hero){
    c.save();c.rotate(-.14+.08*drift)
    c.strokeStyle='#d9c2ff99';c.lineWidth=1.4;c.setLineDash([4,15]);c.lineDashOffset=-t*24
    c.beginPath();c.ellipse(0,0,460,206,0,0,tau);c.stroke()
    c.setLineDash([]);c.strokeStyle='#c597ff85'
    c.beginPath();c.ellipse(0,0,474,191,0,.12,2.45);c.stroke()
    c.beginPath();c.ellipse(0,0,474,191,0,3.24,5.88);c.stroke()
    for(const a of [t*.47+1.06,t*.47+1.06+Math.PI]){
      ornament(c,460*cos(a),206*sin(a),26)
    }
    c.restore()
    ornament(c,-371,-134,27);ornament(c,391,120,16)
    ornament(c,-419,-91,8);ornament(c,355,153,7)
  }
  lineRow(c,shot,0,split,t,bottom?-103:-36,hero?186:160,1020+drift*152)
  if(bottom)lineRow(c,shot,split,words.length,t,88,142,-1100)
  else{
    ornament(c,0,120,20)
    ornament(c,-52,119,6);ornament(c,52,119,6)
  }
  c.restore()
}
// Soft monotonic position mapping. Unlike a clamped ease, its derivative stays
// positive even when the camera passes directly through a word's focal plane.
function glide(x:number){
  return x-(.16-.00135*fx.smoothness)*sin(tau*x)/tau
}
function opening(c:Ctx,cam:Camera,time:number,t:number,pulse:number,frames:Frame[]){
  const alpha=c.globalAlpha
  const d=time-2.55
  const depart=.5+.5*Math.tanh((time-5.65)*1.2)
  c.save()
  const up=.5+.5*Math.tanh((time-7.16)*1.62)
  cam.plane(c,47*d-58+232*depart,-18*d+49-520*up,46-82*sin(.99*d)+222*depart,.09*d)
  c.globalAlpha=alpha*(1-ease((time-7.19)/1.41))
  card(c,'all',.08+d*.152,t,pulse)
  c.restore()
  c.save()
  const a=time-5.88
  cam.plane(c,-175-112*a*a-55*a,12-114*a,58-110*sin(a*1.61),-.48*cam.roll-.28*a)
  c.globalAlpha=alpha*(1-ease((time-7.68)/1.36))
  arcText(c,'the',0,162,714,(time-4.63)*.86,t)
  c.restore()
  c.save()
  const b=time-8.14
  cam.plane(c,80-178*b,9-120*b,71-142*sin(b*1.61),-.6*cam.roll-.37*b)
  wordFrame(c,frames[2],0,0,0,1,174*width(c,'time'),t,1.32,()=>{
    arcText(c,'time',0,174,798,(time-6.29)*.84,t)
  },ease((time-6.29)*1.64))
  c.restore()
}

// Sweep past the near section of a large 3D ring. The camera follows the tangent,
// so the previous words bank away as the next ones round the bend.
function orbit(c:Ctx,cam:Camera,shot:Shot,u:number,elapsed:number,t:number,pulse:number,full:boolean){
  const {words}=shot
  const opacity=c.globalAlpha,n=words.length
  const step=tau/max(3,n)
  const travel=full?elapsed*.96:step*(shot.spans?wordPosition(shot,t,u):(n-.24)*u-.34)
  const segments=Math.ceil(156/n)
  const radius=full?315:436+52*sin(t*1.35)
  const foreshorten=full?.69+.15*sin(t*.84):.78+.105*cos(t*1.25)
  const lift=full?0:radius*foreshorten-97+sin(t*1.72)*64
  const tilt=-cam.roll*(full?.17:.55)+.25*sin(t*.97)
  const ca=cos(tilt),sa=sin(tilt)
  function point(a:number){
    const x=radius*sin(a),y=lift-foreshorten*radius*cos(a)
    const z=(full?198:151)*sin(a+.68+t*.71)+ (full?0:115*(1-cos(a)))
    return cam.project(ca*x-sa*y,sa*x+ca*y,z)
  }
  const coords=words.map((word,i)=>{
    const state=wordMotion(shot,i,t)
    const a=i*step-travel+state.drift*min(.16,step*.15),p=point(a)
    const focus=.5+.5*cos(a),em=min(full?109:154,(radius*step*.62)/max(.43,width(c,word)))
    const size=em*(full?1:.72+.28*focus)*state.scale
    const gap=min(.41*step,(width(c,word)*size*.5+32)/radius)
    return {word,a,p,gap:gap*state.alpha,size,focus,alpha:state.alpha}
  })
  c.lineCap='round';c.setLineDash(full?[25,23]:[44,36]);c.lineWidth=(full?4.5:7.4)+pulse
  c.lineDashOffset=-t*32
  c.strokeStyle='#f6eeffdb'
  for(let i=0;i<n;i++){
    const next=coords[(i+1)%n]
    const start=coords[i].a+coords[i].gap,end=next.a+(i===n-1?tau:0)-next.gap
    c.beginPath()
    for(let j=0;j<=segments;j++){
      const p=point(start+(end-start)*j/segments)
      c.lineTo(p.x,p.y)
    }
    c.stroke()
  }
  c.setLineDash([])
  if(full){
    const center=cam.project(0,0,0)
    ornament(c,center.x,center.y,28+16*pulse)
  }
  for(const {word,a,p,size,focus,alpha} of coords.sort((a,b)=>b.p.z-a.p.z)){
    if(!alpha)continue
    const q=point(a+.005)
    const angle=full?cam.roll*.51+sin(a)*.39:Math.atan2(q.y-p.y,q.x-p.x)
    c.globalAlpha=opacity*alpha*(.5+focus*.5)
    type(c,word,p.x,p.y,size*p.scale*(1+pulse*.04),angle)
  }
  c.globalAlpha=opacity
}
type FramePoint={x:number,y:number,depth:number}
type PaintText=()=>void

// depth is signed distance to the type plane divided by perspective W.
// Interpolating it on screen gives the exact crossing, even on a long edge.
function layeredFrame(c:Ctx,points:FramePoint[],paint:PaintText,weight:number,alpha=1,glint=false){
  const rear=new Path2D(),front=new Path2D()
  function segment(path:Path2D,a:FramePoint,b:FramePoint){
    path.moveTo(a.x,a.y);path.lineTo(b.x,b.y)
  }
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length]
    const from=a.depth<0?front:rear,to=b.depth<0?front:rear
    if(from===to){segment(from,a,b);return}
    const t=a.depth/(a.depth-b.depth)
    const cut={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,depth:0}
    segment(from,a,cut)
    segment(to,cut,b)
  })
  function pass(near:boolean){
    c.save()
    c.globalAlpha*=alpha
    c.lineCap='round'
    if(near){
      // A narrow dark rim keeps the edge legible across luminous glyphs.
      c.strokeStyle='rgba(10,3,33,.86)';c.lineWidth=weight+4.6;c.stroke(front)
      c.strokeStyle='#dbcaff';c.lineWidth=weight+.65;c.stroke(front)
    }else{
      c.strokeStyle='rgba(204,185,255,.52)';c.lineWidth=weight*.69;c.stroke(rear)
    }
    const tip=points[0]
    if(glint&&(tip.depth<0)===near)ornament(c,tip.x,tip.y,near?16:10)
    c.restore()
  }
  pass(false)
  c.save()
  paint()
  c.restore()
  pass(true)
}

function card(c:Ctx,word:string,u:number,t:number,pulse:number){
  const opacity=c.globalAlpha
  spin.set(.74*cos(t*1.16),1.27*sin(3.68*u-1.01)+.19*sin(t*1.12),2.05*u-.73+.33*cos(t*1.67))
  const letters=new Euler(spin.x*.32,spin.y*.44,spin.z*.38)
  const normal=new Vector3(0,0,1).applyEuler(letters)
  const points:FramePoint[]=[]
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    pt.set(x*181,y*181,0).applyEuler(spin)
    const p=850/(850+pt.z)
    points.push({x:pt.x*p,y:pt.y*p,depth:pt.dot(normal)*p})
  }
  const size=min(207,331/width(c,word)),chars=Array.from(word)
  let pos=-width(c,word)*size/2
  layeredFrame(c,points,()=>{
    chars.forEach((ch,i)=>{
      const w=width(c,ch)*size,g=out(u*3-i/chars.length*.72)
      pt.set(pos+w/2,(1-g)*120,0).applyEuler(letters)
      const p=850/(850+pt.z)
      c.globalAlpha=opacity*g
      type(c,ch,pt.x*p,pt.y*p,size*p*(1+.08*pulse),spin.z*.38+(1-g)*1.2,cos(spin.y*.44))
      pos+=w
    })
  },3.9)
}
// Flat outlines projected after rotating their vertices on all three axes.
// Each frame is attached to the same projected center as its word.
type Frame='none'|'square'|'hexagon'|'circle'|'diamond'|'triangle'
const outlines:Frame[]=['hexagon','circle','diamond','triangle','square']
const outlineSides={square:4,hexagon:6,circle:80,diamond:4,triangle:3}
// The rotating outline intersects the line's local plane at z = 0.
function lineFrame(c:Ctx,cam:Camera,shot:Shot,t:number,u:number,paint:PaintText){
  const shape=shot.lineFrame
  if(shape==='none'){paint();return}
  const n=outlineSides[shape]
  const k=t*.76+shot.start*.47+u*min(.64,(shot.end-shot.start)*.32)
  const pitch=.7*sin(k*1.21+.63)
  const yaw=1.09*cos(k*1.36)
  const rotation=new Euler(pitch,yaw,-cam.roll*.55+.24*sin(k*.9),'ZXY')
  const factor=shape==='square'?1.35:shape==='triangle'?1.22:1
  const points=Array.from({length:n},(_,i)=>{
    const a=tau*i/n+(shape==='square'?Math.PI/4:-Math.PI/2)
    pt.set(472*factor*cos(a),287*factor*sin(a),0).applyEuler(rotation)
    const p=cam.project(pt.x,pt.y,pt.z)
    return {x:p.x,y:p.y,depth:pt.z*p.scale}
  })
  const center=cam.project(0,0,0)
  const extent=points.reduce((v,p)=>max(v,Math.abs(p.x-center.x)/530,Math.abs(p.y-center.y)/312),1)
  for(const p of points){
    p.x=center.x+(p.x-center.x)/extent
    p.y=center.y+(p.y-center.y)/extent
  }
  layeredFrame(c,points,paint,4.2,1,true)
}
function wordFrame(c:Ctx,shape:Frame,x:number,y:number,angle:number,scale:number,span:number,t:number,phase:number,paint:PaintText,alpha=1){
  if(shape==='none'){paint();return}
  const n=outlineSides[shape]
  const k=t+phase
  const rotation=new Euler(.59*cos(k*1.43),.94*sin(k*1.12),.46*sin(k*1.27)+.43*k)
  const radius=clamp(span*.5+58,174,249)
  const factor=shape==='square'?1.36:shape==='triangle'?1.38:shape==='diamond'?1.24:shape==='hexagon'?1.09:1
  const points:FramePoint[]=[]
  for(let j=0;j<n;j++){
    const a=j*tau/n+(shape==='square'?Math.PI/4:-Math.PI/2)
    const stretch=shape==='diamond'?1.2:1
    pt.set(cos(a)*radius*factor,sin(a)*radius*factor*stretch,0).applyEuler(rotation)
    const p=scale*1060/(1060+pt.z)
    points.push({x:x+(pt.x*cos(angle)-pt.y*sin(angle))*p,y:y+(pt.x*sin(angle)+pt.y*cos(angle))*p,depth:pt.z*p})
  }
  layeredFrame(c,points,paint,3.9*scale,alpha)
}
function fly(c:Ctx,cam:Camera,shot:Shot,u:number,t:number,pulse:number,glitch:boolean){
  const {words,frames}=shot
  const opacity=c.globalAlpha
  const position=glide(wordPosition(shot,t,u))
  const pts=words.map((word,i)=>{
    const d=i-position
    const distance=Math.sqrt(d*d+.19)-.435
    const z=distance*685+86*sin(t+i*.55)
    const x=516*d,y=198*sin(1.08*d+i*.56)*Math.tanh(distance)+66*d
    const p=cam.project(x,y,z)
    return {word,i,d,p}
  }).sort((a,b)=>b.p.z-a.p.z)
  for(const {word,i,d,p} of pts){
    const reveal=shot.spans?wordMotion(shot,i,t).alpha:1
    const leave=smooth((-d-.32)/.9)
    const visibility=reveal*(1-.62*leave)*ease((d+2.2)/1.16)*ease((1.29-d)/1.01)
    if(!visibility)continue
    const scale=p.scale*(1+pulse*.064)*(1-.22*leave)
    const size=min(207,637/width(c,word))*scale
    const angle=cam.roll*.44+.39*d+.16*sin(t*1.75+i*4)
    c.globalAlpha=opacity*visibility
    const shape=frames[i]
    if(shape&&shape!=='none'){
      const framedSize=min(size,438*scale/width(c,word))
      wordFrame(c,shape,p.x,p.y,angle,scale,framedSize*width(c,word)/scale,t,i*1.87+shot.start,()=>{
        type(c,word,p.x,p.y,framedSize,angle)
      })
    }else type(c,word,p.x,p.y,size,angle)
    if(glitch){
      c.globalAlpha*=.19
      type(c,word,p.x,p.y-size*.79,size,angle)
      type(c,word,p.x,p.y+size*.79,size,angle)
    }
  }
  c.globalAlpha=opacity
}
const texture=buffer(192)
const rng=random(241)
for(let y=0;y<192;y++)for(let x=0;x<192;x++){
  texture.fillStyle='rgba(6,1,25,'+(rng()*.17+(y%4===0?.53:0)+(x%3===0?.16:0))+')'
  texture.fillRect(x,y,1,1)
}

// Cinematic scenes share a moving focus plane. Integrate the shutter along
// the projected path rather than blending unrelated frames across a seek.
function cinema(c:Ctx,cam:Camera,shot:Shot,t:number,meter:Meter,motion:number){
  const opacity=c.globalAlpha
  const travel=(time:number)=>wordPosition(shot,time,0)
  const mode=shot.layout
  function point(d:number,time:number,strand=0){
    const a=d*1.36+time*.62+strand*Math.PI
    if(mode==='tunnel')return cam.project(96*sin(d*1.4+time*.65),57*cos(a),d*455)
    if(mode==='helix')return cam.project(d*300,125*sin(a),156*cos(a)+Math.abs(d)*156)
    if(mode==='layers')return cam.project(338*d,110*sin(a),Math.abs(d)*346-60*cos(time))
    return cam.project(398*sin(d*.83),136*sin(d*1.04+time*.81),300*(1-cos(d*.89)))
  }
  const pos=travel(t)
  c.save()
  c.lineWidth=1.55+meter.beat
  c.strokeStyle='#c5a4ff'
  if(mode==='tunnel'){
    for(let j=0;j<13;j++){
      const z=((j*172-t*150*motion+2300)%2236+2236)%2236
      const p=cam.project(0,0,z-410)
      c.globalAlpha=opacity*.45*sin(Math.PI*z/2236)**2
      c.beginPath();c.ellipse(p.x,p.y,415*p.scale,277*p.scale,cam.roll*.42+t*.16+z*.0006,0,tau);c.stroke()
    }
  }else if(mode==='layers'){
    for(let i=0;i<6;i++){
      const p=cam.project(340*cos(i*2.4+t*.36),195*sin(i*2.4+t*.36),i*145-180)
      c.save();c.translate(p.x,p.y);c.rotate(cam.roll*.4+.16*t+i*.32)
      c.globalAlpha=opacity*.22;c.strokeRect(-155*p.scale,-90*p.scale,310*p.scale,180*p.scale);c.restore()
    }
  }else{
    const strands=mode==='helix'?2:1
    for(let k=0;k<strands;k++){
      c.beginPath()
      for(let j=-54;j<=54;j++){
        const p=point(j/18,t,k)
        c.lineTo(p.x,p.y+67*p.scale)
      }
      c.globalAlpha=opacity*.36;c.stroke()
    }
    if(strands===2)for(let j=-10;j<=10;j++){
      const d=j*.24-(pos%.24),a=point(d,t),b=point(d,t,1)
      c.globalAlpha=opacity*.16;c.beginPath();c.moveTo(a.x,a.y+67*a.scale);c.lineTo(b.x,b.y+67*b.scale);c.stroke()
    }
  }
  c.restore()
  const shutter=.022*motion
  const previous=travel(t-shutter)
  const items=shot.words.map((word,i)=>{
    const d=i-pos
    return {word,i,d,p:point(d,t)}
  }).sort((a,b)=>b.p.z-a.p.z)
  for(const {word,i,d,p} of items){
    const state=wordMotion(shot,i,t)
    const focus=smooth(1-Math.abs(d)/1.14)
    const alpha=opacity*state.alpha*smooth(1-Math.abs(d)/1.7)*(.22+.78*focus)
    if(alpha<.002)continue
    const size=min(155,492/width(c,word))*state.scale*p.scale*(.72+.28*focus)
    const before=point(i-previous,t-shutter)
    const dx=clamp(before.x-p.x,-35,35),dy=clamp(before.y-p.y,-35,35)
    const blur=(1-focus)*min(6,Math.abs(p.z)*.011+1.2)
    const angle=.34*cam.roll+.11*sin(t+i)
    c.save()
    if(blur>.65)c.filter='blur('+blur.toFixed(1)+'px)'
    const streak=clamp(Math.hypot(dx,dy)/25)*.35
    if(streak>.03)for(let j=4;j>0;j--){
      c.globalAlpha=alpha*streak*(5-j)/10
      type(c,word,p.x+dx*j/4,p.y+dy*j/4,size,angle)
    }
    c.globalAlpha=alpha*(1-streak*.54)
    type(c,word,p.x,p.y,size,angle)
    c.restore()
  }
}

type Layout='curve'|'tunnel'|'helix'|'layers'|'title'|'opening'|'arc'|'card'|'orbit'|'fly'|'glitch'
type Shot={start:number,end:number,layout:Layout,words:string[],spans?:WordSpan[],lead:number,tail:number,frames:Frame[],lineFrame:Frame}
export function timeline(cues:TimedCue[],title:string,duration:number,style:number,drops?:Float32Array){
  const list:Shot[]=[]
  const split=(s:string)=>(s.trim().toLowerCase()||'♪').split(/\s+/)
  const name=split(title)
  const lineShapes:Frame[]=["square","hexagon","diamond","circle","triangle"]
  let lineIndex=0
  function add(start:number,end:number,layout:Layout,words:string[],spans?:WordSpan[]){
    if(end<=start)return
    const lineFrame=layout==='arc'?lineShapes[lineIndex++%lineShapes.length]:'none'
    list.push({start,end,layout,words,spans,lead:0,tail:0,frames:[],lineFrame})
  }
  function rest(start:number,end:number){
    if(end<=start)return
    // Avoid flashing the song title between a line marker and a slightly
    // later first word. Real instrumental breaks retain their title shot.
    if(end-start<.65&&cues.length){
      const previous=list.at(-1)
      if(previous)previous.end=end
      if(previous||end<duration)return
    }
    if(style===1)add(start,end,'orbit',name)
    else if(style===2){
      const count=Math.ceil((end-start)/4)
      for(let j=0;j<count;j++)add(start+(end-start)*j/count,start+(end-start)*(j+1)/count,'glitch',name)
    }else if(start===0&&title==='ALL THE TIME'&&end>=9){
      add(start,2.55,'title',name)
      add(2.55,end,'opening',name)
    }else add(start,end,'title',name)
  }
  function lyrics(spans:WordSpan[],end:number,index:number){
    const start=spans[0].start,length=end-start
    const words=spans.map(w=>w.text.toLowerCase())
    const vocal=spans.at(-1)!.end-start
    // Use a stable row when the camera would otherwise need several
    // full-width sweeps in a fraction of a second.
    const rapid=words.length>1&&vocal/words.length<.155
    if(style===3){
      const scene=(drops?.[Math.round(start*100)]??0)>.52?'tunnel':(['curve','tunnel','helix','layers'] as const)[index%4]
      add(start,end,rapid?'arc':scene,words,spans);return
    }
    if(style!==0){add(start,end,style===1?'orbit':rapid?'arc':'glitch',words,spans);return}
    if(rapid||length<.45){add(start,end,'arc',words,spans);return}
    if(words.join(' ')==='you know i do it all the time'&&length>1.2){
      const hit=spans[5].start
      add(start,hit,'arc',words.slice(0,5),spans.slice(0,5))
      add(hit,end,(['orbit','arc','fly'] as const)[index%3],words.slice(5),spans.slice(5))
      return
    }
    const layout=(['card','orbit','fly','arc','orbit','arc','fly','orbit'] as const)[index%8]
    if(layout==='card'&&words.length>1&&length>=1.6&&spans[1].start-start>=.52){
      const turn=spans[1].start
      add(start,turn,'card',[words[0]],[spans[0]])
      add(turn,end,'fly',words.slice(1),spans.slice(1))
    }else add(start,end,layout==='card'&&words.length>1?'arc':layout,words,spans)
  }
  let cursor=0
  cues.forEach(({spans},i)=>{
    if(!spans.length)return
    const start=spans[0].start,next=min(cues[i+1]?.time??duration,duration)
    rest(cursor,start)
    const count=Math.ceil(spans.length/8)
    const end=next-start>6.8?min(next,spans.at(-1)!.end+1.15):next
    for(let j=0;j<count;j++){
      const from=Math.round(j*spans.length/count),to=Math.round((j+1)*spans.length/count)
      lyrics(spans.slice(from,to),spans[to]?.start??end,i+j)
    }
    cursor=end
  })
  rest(cursor,duration)
  if(list.length&&list[0].start>0)list[0].lead=min(.32,list[0].start)
  for(let i=1;i<list.length;i++){
    const prev=list[i-1],now=list[i]
    const short=min(prev.end-prev.start,now.end-now.start)
    prev.tail=now.lead=min(.52,short*.46)
  }
  // Assign once per timeline, never per frame. Count the existing square too.
  let singles=0,framed=0,variant=0
  for(const shot of list){
    if(style!==0||!['opening','card','fly'].includes(shot.layout))continue
    shot.frames=shot.words.map((_,i)=>{
      const square=shot.layout==='card'||(shot.layout==='opening'&&i===0)
      const decorate=square||framed*2<=singles
      singles++
      if(!decorate)return 'none'
      framed++
      return square?'square':outlines[variant++%outlines.length]
    })
  }
  return list
}

export class Director{
  c:Ctx
  bloom=buffer(256,144)
  haze=buffer(128,72)
  strips=buffer(1,1)
  mask:CanvasPattern
  private shots:Shot[]=[]
  private last?:{cues:TimedCue[],title:string,duration:number,style:number,drops?:Float32Array}
  constructor(canvas:HTMLCanvasElement){
    this.c=canvas.getContext('2d',{alpha:false})!
    this.mask=this.c.createPattern(texture.canvas,'repeat')!
  }
  draw(time:number,meter:Meter,cues:TimedCue[],title:string,duration:number,drops?:Float32Array){
    const c=this.c,{width:w,height:h}=c.canvas
    const motion=fx.motion/72,style=fx.style
    const t=time,pan=fx.spatial?meter.pan:0,pulse=meter.beat*motion
    if(this.last?.cues!==cues||this.last.title!==title||this.last.duration!==duration||this.last.style!==style||this.last.drops!==drops){
      this.shots=timeline(cues,title,duration,style,drops)
      this.last={cues,title,duration,style,drops}
    }
    const softness=fx.smoothness/100
    const cam=new Camera(time,motion,pan,meter.beat,softness,meter.drop,meter.energy)
    c.save();c.translate(w/2,h/2)
    sky(c,w,h,time,motion,pulse,fx.glow/80,cam)
    const fit=min(w/1080,h/720)
    c.scale(fit,fit)
    // Each shared boundary defines one displacement for BOTH shots. The two
    // positions differ by the spacing between them, with matching velocities.
    function transfer(at:number,window:number,side:number){
      const distance=motion*(1+.22*meter.drop)*crossing(time,at,window,side,softness)
      const turn=.72*sin(at*1.52)-.19
      return {x:distance*sin(turn),y:distance*cos(turn),z:distance*.32}
    }
    for(const shot of this.shots){
      const {start,end,layout,words,lead,tail}=shot
      if(time<start-lead||time>end+tail)continue
      const enter=lead?ease((time-start+lead)/(2*lead)):1
      const exit=tail?ease((time-end+tail)/(2*tail)):ease(1-(end-time)/min(.55,(end-start)*.36))
      const opacity=enter*(1-exit)
      if(!opacity)continue
      const u=progress(time,start-lead,end+tail,min(.32,(end-start)*.4)*(.3+.7*softness))
      const a=lead?transfer(start,lead,1):{x:0,y:0,z:0}
      const b=transfer(end,tail||.42,-1)
      cam.origin(a.x+b.x,a.y+b.y,a.z+b.z)
      c.save()
      c.globalAlpha=opacity
      switch(layout){
        case 'curve':
        case 'tunnel':
        case 'layers':
        case 'helix':
          cinema(c,cam,shot,t,meter,motion);break
        case 'title':
        case 'arc':
          lineFrame(c,cam,shot,t,u,()=>{
            cam.plane(c,0,0,0)
            lettering(c,shot,t,u,layout==='title',cam.roll)
          })
          break
        case 'opening': opening(c,cam,time,t,pulse,shot.frames);break
        case 'orbit': orbit(c,cam,shot,u,time-start+lead,t,pulse,style===1);break
        case 'card':
          cam.plane(c,(u-.5)*152,(.5-u)*110,186*(u-.5))
          c.globalAlpha*=wordMotion(shot,0,t).alpha
          card(c,words[0],.19+.64*progress(t,start,end,.15+.21*softness),t,pulse)
          break
        case 'glitch':
        case 'fly': fly(c,cam,shot,u,t,pulse,layout==='glitch');break
      }
      c.restore()
    }
    c.restore()
    this.finish(time,fx.glow/80,fx.crt/100,pulse,style===2)
  }
  finish(t:number,glow:number,crt:number,beat:number,glitch:boolean){
    const c=this.c,{width:w,height:h}=c.canvas
    c.save()
    if(glow){
      // Compose both halos offscreen. Only one full-size blend per frame.
      const b=this.bloom,d=this.haze
      const bw=Math.round(w/5),bh=Math.round(h/5)
      if(b.canvas.width!==bw||b.canvas.height!==bh){
        b.canvas.width=bw;b.canvas.height=bh
        d.canvas.width=Math.round(bw/2);d.canvas.height=Math.round(bh/2)
      }
      b.drawImage(c.canvas,0,0,bw,bh)
      b.globalCompositeOperation='multiply';b.fillStyle='#b281ff';b.fillRect(0,0,bw,bh)
      b.globalCompositeOperation='source-over'
      d.globalCompositeOperation='copy'
      d.filter='blur(2.4px)';d.drawImage(b.canvas,0,0,d.canvas.width,d.canvas.height)
      b.globalCompositeOperation='copy'
      b.filter='blur(1.85px)';b.drawImage(b.canvas,0,0)
      b.filter='none';b.globalCompositeOperation='lighter'
      b.globalAlpha=.68;b.drawImage(d.canvas,0,0,bw,bh)
      b.globalAlpha=1;b.globalCompositeOperation='source-over'
      c.globalCompositeOperation='lighter'
      c.globalAlpha=clamp(.78*glow);c.drawImage(b.canvas,0,0,w,h)
      c.globalCompositeOperation='source-over'
    }
    if(glitch){
      // A single snapshot avoids serializing the whole canvas for each stripe.
      const src=this.strips
      if(src.canvas.width!==w||src.canvas.height!==h){src.canvas.width=w;src.canvas.height=h}
      src.drawImage(c.canvas,0,0)
      const strength=1-.54*fx.smoothness/100
      for(let i=0;i<14;i++){
        const phase=i*7.31+t*(3.9+i%4)
        const y=h*(i+.42+.36*sin(phase*.47))/14
        const strip=1+h*(.008+.013*(1+cos(phase*.83)))
        const envelope=.5+.5*sin(phase)
        const x=strength*(25+beat*22)*sin(phase*1.8)*envelope
        c.globalAlpha=.18+.46*envelope
        c.drawImage(src.canvas,0,y,w,strip,x,y,w,strip)
      }
    }
    if(crt){
      c.globalAlpha=crt;c.fillStyle=this.mask;c.fillRect(0,0,w,h)
    }
    c.restore()
  }
}
