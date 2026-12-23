export type Ctx = CanvasRenderingContext2D
export const tau = Math.PI*2
export const clamp = (n:number, lo=0, hi=1)=>Math.min(hi,Math.max(lo,n))
export function random(seed:number){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export function buffer(w:number,h=w){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return canvas.getContext('2d')!
}
function disc(c:Ctx, x:number,y:number,r:number,fill:string|CanvasGradient){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
export function flare(c:Ctx,x:number,y:number,size:number,color='#fff'){
  c.save();c.translate(x,y);c.scale(size*.74,size)
  c.fillStyle=color;c.beginPath();c.moveTo(0,-1)
  for(let i=0;i<4;i++){
    c.bezierCurveTo(.055,-.22,.12,-.065,1,0);c.rotate(Math.PI/2)
  }
  c.fill();c.restore()
}
function halo(c:Ctx,x:number,y:number,r:number,tint:string){
  const grad=c.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,tint);grad.addColorStop(1,'#2900ff00')
  disc(c,x,y,r,grad)
}
export function cover(c:Ctx){
  const rng=random(344)
  c.fillStyle='#b997fb';c.fillRect(0,0,220,220)
  c.translate(110,110);c.rotate(-.38)
  c.fillStyle='#160626'
  for(let i=0;i<220;i++){
    c.rotate(rng()*tau)
    c.beginPath();c.moveTo(-26,0);c.quadraticCurveTo(10,-54,rng()*155+20,-8);c.quadraticCurveTo(18,1,15,22);c.fill()
  }
  flare(c,0,0,95,'#deccff');flare(c,0,0,44,'#17001e')
  c.resetTransform()
  for(let i=0;i<28000;i++){
    c.fillStyle=rng()>.5?'#23032a4f':'#ffdbff4f'
    c.fillRect(rng()*220,rng()*220,rng()*2,rng()*2)
  }
}
export function thumbnail(c:Ctx,style:number){
  const rng=random(120)
  c.fillStyle='#06050b';c.fillRect(0,0,300,194)
  halo(c,150,93,166,['#451893a6','#6646939e','#7637c382','#6337a5c0'][style])
  for(let i=0;i<100;i++)disc(c,300*rng(),194*rng(),rng()*1.7,'#ded6ffa1')
  c.save();c.translate(150,97)
  c.shadowBlur=12;c.shadowColor='#a988ff'
  if(!style){
    c.rotate(-.18)
    c.strokeStyle='#e9cdff';c.lineWidth=2.5
    c.strokeRect(-57,-57,114,114)
    c.fillStyle='#f9f3ff';c.font='italic 119px "Instrument Serif",serif'
    c.textAlign='center';c.fillText('a',0,25)
    flare(c,-57,-57,16);flare(c,57,57,16)
    flare(c,-98,-28,16);flare(c,86,41,11)
  }else if(style===1){
    c.rotate(-.4)
    c.strokeStyle='#f2deff';c.lineWidth=2.6
    for(let i=0;i<3;i++){
      c.beginPath();c.ellipse(0,0,95+i*9,24+i*6,i*.32-.35,0,tau);c.stroke()
    }
    disc(c,0,0,19,'#dfc7ff');flare(c,0,0,48);flare(c,90,-18,14)
  }else if(style===3){
    c.rotate(-.39)
    for(let j=0;j<7;j++){
      c.strokeStyle='rgba(220,197,255,'+(1-j*.11)+')';c.lineWidth=3
      c.beginPath();c.ellipse(-35+j*14,0,67-j*8,88-j*10,0,0,tau);c.stroke()
    }
    flare(c,48,0,32)
  }else{
    c.font='132px "Instrument Serif",serif';c.textAlign='center'
    for(const [x,color] of [[-6,'#f72d8c'],[6,'#347aff'],[0,'#faf2ff']] as const){
      c.fillStyle=color;c.fillText('Aa',x,42)
    }
    c.shadowBlur=0
    for(let i=0;i<28;i++){
      const y=rng()*151+20
      c.drawImage(c.canvas,0,y,300,2+rng()*6,-150+rng()*64-32,y-97,300,3)
    }
  }
  c.restore()
  c.fillStyle='#09012442'
  for(let j=0;j<194;j+=4)c.fillRect(0,j,300,1)
}
export const stars=Array.from({length:230},(_,i)=>{
  const rng=random((i+86)*53471)
  return {x:rng()-.5,y:rng()-.5,z:rng(),r:.4+Math.pow(rng(),4)*2.6,phase:rng()*tau}
})
const sparkle=buffer(80)
halo(sparkle,40,40,40,'#814bffbd');halo(sparkle,40,40,15,'#fff2ff')
disc(sparkle,40,40,5,'#fff')
export function sky(c:Ctx,w:number,h:number,t:number,drift:number,pulse:number,glow:number,view:{roll:number,x:number,y:number,zoom:number}){
  c.save()
  c.fillStyle='#010103';c.fillRect(-w/2,-h/2,w,h)
  const size=Math.min(w,h)/720
  c.scale(size,size);w/=size;h/=size
  c.save();c.scale(1.65,1)
  halo(c,0,0,390,'rgba(77,36,148,'+(.067*glow)+')')
  c.restore()
  c.rotate(view.roll)
  const side=Math.hypot(w,h)
  for(const star of stars){
    const d=(star.z+t*.035*drift)%1
    const scale=(.87+1.04*d)*(1+(view.zoom-1)*d)
    const x=star.x*side*scale+view.x*d*.66,y=star.y*side*scale+view.y*d*.66
    if(Math.abs(x)>side*.32+20||Math.abs(y)>side*.51+20)continue
    const flicker=.7+Math.sin(t*1.9+star.phase)*.28
    c.globalAlpha=clamp(Math.min(d,1-d)*14)*flicker
    const r=star.r*(1+pulse*.2)*(2+d*2.6)*(.93+.32*glow)
    c.drawImage(sparkle.canvas,x-r,y-r,r*2,r*2)
  }
  c.restore()
}
