import {Muxer,ArrayBufferTarget} from 'webm-muxer'

export async function render60(canvas:HTMLCanvasElement,pcm:AudioBuffer,draw:(t:number)=>void,signal:AbortSignal,report:(n:number)=>void){
  const {width,height}=canvas,rate=48000,frames=Math.ceil(pcm.duration*60)
  const config={codec:'vp09.00.31.08',width,height,framerate:60,bitrate:8000000}
  const ac={codec:'opus',sampleRate:rate,numberOfChannels:2,bitrate:160000}
  if(!(await VideoEncoder.isConfigSupported(config)).supported||!(await AudioEncoder.isConfigSupported(ac)).supported)throw Error('Codec unavailable')
  const offline=new OfflineAudioContext(2,Math.ceil(pcm.duration*rate),rate)
  const src=offline.createBufferSource()
  src.buffer=pcm;src.connect(offline.destination);src.start()
  const stereo=await offline.startRendering()
  const mux=new Muxer({target:new ArrayBufferTarget(),video:{codec:'V_VP9',width,height,frameRate:60},
    audio:{codec:'A_OPUS',sampleRate:rate,numberOfChannels:2},firstTimestampBehavior:'offset'})
  let failure:Error|undefined
  const error=(e:Error)=>{failure=e}
  const video=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error})
  const audio=new AudioEncoder({output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),error})
  const tick=(i:number)=>Math.round(i*1e6/60)
  const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,5))
  try{
    video.configure(config);audio.configure(ac)
    for(let i=0,pos=0;i<frames;i++){
      while(video.encodeQueueSize>5||audio.encodeQueueSize>12){
        signal.throwIfAborted()
        if(failure)throw failure
        await yieldUI()
      }
      signal.throwIfAborted()
      if(failure)throw failure
      draw(i/60)
      const frame=new VideoFrame(canvas,{timestamp:tick(i),duration:tick(i+1)-tick(i)})
      try{video.encode(frame,{keyFrame:i%120===0})}finally{frame.close()}
      while(pos<stereo.length&&pos<(i+1)*800){
        const n=Math.min(960,stereo.length-pos),data=new Float32Array(2*n)
        for(let ch=0;ch<2;ch++)data.set(stereo.getChannelData(ch).subarray(pos,pos+n),ch*n)
        const block=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:n,numberOfChannels:2,data,timestamp:Math.round(pos*1e6/rate)})
        try{audio.encode(block)}finally{block.close()}
        pos+=n
      }
      if(i%4===0){report(i/frames);await yieldUI()}
    }
    await Promise.all([video.flush(),audio.flush()])
    signal.throwIfAborted()
    if(failure)throw failure
    mux.finalize()
    return new Blob([mux.target.buffer],{type:'video/webm'})
  }finally{
    if(video.state!=='closed')video.close()
    if(audio.state!=='closed')audio.close()
  }
}
