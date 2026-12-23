// Compare short-term bass energy against the local background at 100 Hz.
export function rhythm(low:Float32Array,levels:Float32Array){
  const n=low.length,beats=new Float32Array(n),drops=new Float32Array(n),energy=new Float32Array(n)
  const sum=new Float64Array(n+1)
  let last=-24,lastDrop=-180,avg=0
  for(let i=0;i<n;i++)sum[i+1]=sum[i]+levels[i]
  function mean(a:number,b:number){
    a=Math.max(0,a);b=Math.min(n,b)
    return (sum[b]-sum[a])/Math.max(1,b-a)
  }
  for(let i=0;i<n;i++){
    avg+=.035*(low[i]-avg)
    const now=mean(i-14,i+16),base=mean(i-220,i-12)
    energy[i]=Math.min(1,now*3.5)
    if(i-last<22||low[i]<.012||low[i]<avg*1.32||low[i]<low[i-1]||low[i]<=low[i+1])continue
    last=i
    const hit=Math.min(1,(low[i]-avg)*8)
    const drop=i>110&&i-lastDrop>180&&mean(i,i+65)>Math.max(.05,base*1.46)
    if(drop)lastDrop=i
    for(let j=Math.max(0,i-24);j<Math.min(n,i+120);j++){
      const dt=(j-i)/100
      beats[j]=Math.max(beats[j],hit*Math.exp(-((dt/(dt<0?.07:.18))**2)))
      if(drop)drops[j]=Math.max(drops[j],Math.exp(-((dt/(dt<0?.16:.55))**2)))
    }
  }
  return {beats,drops,energy}
}
