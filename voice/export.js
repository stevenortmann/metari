// ZIP, stored entries. No external service receives the recording or review.
const enc = new TextEncoder()
function crc32(bytes) {
 let v=0xffffffff
 for(const b of bytes){ v^=b; for(let i=0;i<8;i++) v=(v>>>1)^((v&1)?0xedb88320:0) }
 return (v^0xffffffff)>>>0
}
function zip(entries){
 const chunks=[],directory=[]
 let at=0,size=0
 for (const [name,data] of entries){
  const bytes=data instanceof ArrayBuffer?new Uint8Array(data):enc.encode(data)
  const file=enc.encode(name), crc=crc32(bytes)
  for(const central of [false,true]){
   const header=new Uint8Array(central?46:30),view=new DataView(header.buffer)
   const u16=(n,v)=>view.setUint16(n,v,true),u32=(n,v)=>view.setUint32(n,v,true)
   const x=central?6:4
   u32(0,central?0x02014b50:0x04034b50)
   if(central)u16(4,20)
   u16(x,20);u16(x+8,33);u32(x+10,crc);u32(x+14,bytes.length);u32(x+18,bytes.length);u16(x+22,file.length)
   if(central){u32(42,at);directory.push(header,file);size+=header.length+file.length}
   else chunks.push(header,file,bytes)
  }
  at+=30+file.length+bytes.length
 }
 const end=new Uint8Array(22),v=new DataView(end.buffer)
 v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,size,true);v.setUint32(16,at,true)
 return new Blob([...chunks,...directory,end],{type:'application/zip'})
}
export function download(key,source){
 const base='Metari-84739-'+(source.changed?'test':'reference')
 const {wav,lines,annotations,quality,run,target}=source
 const json=obj=>JSON.stringify(obj,null,2)+'\n'
 const meta={simulation:true,booking_id:'84739',test_run:source.changed,clock:'milliseconds',duration:53000,recording:'Synthetic two-voice example (Kokoro), constant across test runs. Channel 1 guest, channel 2 agent. Word times are estimates based on synthesis timing.'}
 const data={
  audio:['audio.wav',wav,'audio/wav'],
  text:['transcript.json',json({...meta,annotations,turns:lines}),'application/json'],
  tools:['tools.jsonl',run.log.map(e=>JSON.stringify({simulation:true,...e})).join('\n')+'\n','application/x-ndjson'],
  steps:['decisions.json',json({...meta,description:'Scenario events synchronized with simulated booking actions. Times and response durations use the recording clock.',events:run.steps}),'application/json'],
  scores:['evaluation.json',json({...meta,expected:target,initial:run.initial,actual:run.booking,checks:run.checks,passed:run.passed,total:run.checks.length,data_quality:quality,actions:run.config}),'application/json']
 }
 const blob=key==='all'?zip(Object.values(data)):new Blob([data[key][1]],{type:data[key][2]})
 const a=document.createElement('a');a.download=base+'-'+(key==='all'?'review.zip':data[key][0]);a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
