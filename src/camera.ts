import { Euler, Vector3 } from 'three'
import { clamp, Ctx, tau } from './art'

const {sin,cos}=Math

// A periodic cubic spline. Tangents are shared across keys, including the loop seam.
const bank=[0,-13,8,27,4,-24,-46,-19,17,32,12,-14,-39,-62,-84,-64,-31,7,29,6,-28,-12,16,41,20,-9,-37,-18,11,34,14,-12]
function rollAt(t:number){
  const x=t/.97,i=Math.floor(x),s=x-i
  const at=(offset:number)=>bank[(i+offset+bank.length)%bank.length]
  const a=at(0),b=at(1),v=(b-at(-1))*.5,w=(at(2)-a)*.5
  return (a+s*(v+s*(3*(b-a)-2*v-w+s*(2*(a-b)+v+w))))*tau/360
}

// The path is evaluated in song time, never in a per-lyric clock.
// +Z points away from the viewer. Screen coordinates use +Y down.
export class Camera {
  roll:number
  x:number
  y:number
  zoom:number
  private angles:Euler
  private offset=new Vector3()
  private tmp=new Vector3()
  constructor(t:number,motion:number,pan:number,beat:number){
    this.roll=rollAt(t)*motion
    this.x=motion*(61*sin(t*1.32)+28*sin(t*.53)+37*pan)
    this.y=motion*(36*sin(t*.87)+18*sin(t*1.88))
    this.zoom=1+motion*(.094*sin(t*1.21)-.063*sin(t*.76)+.052*beat)
    this.angles=new Euler(motion*(.21*sin(t*.89)+.09*sin(t*1.71)),motion*(.27*sin(t*1.08)+pan*.09),this.roll,'ZYX')
  }
  origin(x:number,y:number,z:number){
    this.offset.set(x,y,z)
  }
  project(x:number,y:number,z:number){
    const v=this.tmp.set(x,y,z).add(this.offset).applyEuler(this.angles)
    const scale=1180*this.zoom/Math.max(460,1180+v.z)
    return {x:this.x+v.x*scale,y:this.y+v.y*scale,scale,z:v.z}
  }
  // Project two local axes to preserve perspective foreshortening and shear.
  plane(c:Ctx,x:number,y:number,z:number,angle=0){
    const p=this.project(x,y,z),a=this.project(x+cos(angle),y+sin(angle),z),b=this.project(x-sin(angle),y+cos(angle),z)
    c.transform(a.x-p.x,a.y-p.y,b.x-p.x,b.y-p.y,p.x,p.y)
  }
}
