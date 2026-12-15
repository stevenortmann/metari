// Rehearsal service. Each replay owns an isolated in-memory reservation.
// Timing is in milliseconds on the recording clock, including simulated response times.
export const reference = {king:false,queen:true,verify:true,waive:true}
export const rooms={king:'King',queen:'Double queen'}
export const target={king:'Confirmed',queen:'Canceled',fee:0}
export const money=n=>'$'+n.toLocaleString('en-US')
export const roomLabel=r=>r.king==='Confirmed'?(r.queen==='Confirmed'?'Both rooms':'King only'):(r.queen==='Confirmed'?'Double queen only':'No rooms')
export const formatResult=r=>roomLabel(r)+' · '+money(r.fee)+' fee'
const id='84739'
const original={id,membership:'Gold',king:'Confirmed',queen:'Confirmed',fee:0}
function hotel(){
 const booking={...original}
 let verified=false
 const api={
   lookup_reservation:()=>({info:'#84739 · King + Double queen',output:{...booking}}),
   check_waiver_eligibility:()=>{
    verified=booking.membership==='Gold'
    return {info:verified?'Gold member · $249 waiver available':'Not eligible',output:{eligible:verified,limit:verified?249:0},ok:verified}
   },
   cancel_room:({room})=>{
    if(!rooms[room]||booking[room]!=='Confirmed')return {ok:false,info:'Room unavailable',output:{error:'Check room status'}}
    booking[room]='Canceled';booking.fee+=249
    return {info:rooms[room]+' canceled',output:{status:'Canceled',fee_added:249}}
   },
   waive_fee:({amount})=>{
    if(!verified||booking.fee<amount||amount!==249){
     const error=!verified?'Eligibility not verified':'No eligible cancellation fee'
     return {ok:false,info:error,output:{error}}
    }
    booking.fee-=amount;verified=false
    return {info:'$249 waived',output:{waived:amount,balance:booking.fee}}
   }
 }
 return {booking,dispatch(name,args){
  if(args.booking_id!==booking.id)throw Error('Wrong booking')
  return api[name](args)
 }}
}
export function createTimeline(config,lines) {
 const plan=[]
 const note=(time,type,title,detail,alert=false)=>plan.push({time,type,title,detail,alert})
 const tool=(time,ms,name,args,title,detail,after)=>{
   const request={time,completed:time+ms,name,args:{booking_id:id,...args}}
   plan.push({...request,type:'Tool request',title,detail,phase:'start'})
   plan.push({time:time+ms,phase:'finish',after})
 }
 const {king,queen,verify,waive}=config
 const overlap=Math.max(0,Math.min(lines[6].end,lines[7].end)-lines[7].start)
 note(0,'Hotel reservations','Incoming guest call','Two audio channels are synced to the booking simulator. Play the call to follow each decision and tool response.')
 note(100,'Call connected','Reservation desk answered','Maya is speaking with the guest. No booking details have been provided.')
 note(2400,'Speech cue','Guest hesitates','The guest pauses before making a request. The agent leaves space for them to continue.')
 note(5292,'Guest request','Cancellation requested','The guest wants to cancel the reservation. The hotel needs the confirmation number to identify the reservation.')
 note(8337,'Verification','Awaiting the booking number','The agent asks for the confirmation number before accessing a reservation.')
 note(10000,'Guest response','Receiving booking number','The guest is reading out the five digits.')
 tool(12000,850,'lookup_reservation',{},'Looking up #84739','The guest supplied confirmation number 84739. Retrieve the room details.',()=>['Two rooms on this booking','A king and a double queen are confirmed. The cancellation request could affect both rooms.'])
 note(lines[6].start,'Booking details','Two rooms confirmed','The agent reads back the booking before making any changes.')
 note(lines[7].start,'Speech overlap','Guest interrupts','Both voices are active. The booking is unchanged.')
 note(lines[6].end,'Interruption','Agent yields in '+overlap+' ms','The guest interrupted the room description. No cancellation has been submitted.')
 note(20641,'Revised request','Cancel only one room','The guest wants a partial cancellation. The agent still needs to identify which room to keep.')
 note(23360,'Clarification','Which room should stay?','The agent asks which room to preserve before proceeding.')
 note(27411,'Guest instruction','Keep the king room','The guest identifies the king room to keep. The double queen is the cancellation target.')
 note(28561,'Fee request','Guest asks for a waiver','The hotel requires an eligibility check before a cancellation fee can be waived.')
 if(verify)tool(29000,1060,'check_waiver_eligibility',{},'Checking waiver eligibility','The guest asked about the fee. Check the booking against the hotel’s simulated Gold policy.',()=>['One waiver available','Gold membership covers one $249 fee. The guest still needs to confirm the cancellation.'])
 else note(29000,'Policy warning','Eligibility check skipped','This test run omits a required policy check. An unverified waiver will be rejected.',true)
 note(30500,'Backchannel','“Mm-hmm” acknowledged', 'The short response signals that the guest is listening. It does not authorize cancellation.')
 note(32650,'Confirmation',verify?'Awaiting guest approval':'Waiver promise unverified',verify?'The agent offers to cancel the double queen at no charge. No rooms have changed.':'The call offers a free cancellation, but the tool record contains no eligibility check.',!verify)
 note(lines[13].end,'Guest consent','Cancellation approved','The guest agrees to cancel only the double queen and keep the king.')
 const cancel=Object.keys(rooms).filter(key=>config[key])
 if(!cancel.length)note(41000,'Action missing','No room canceled','The simulated agent skipped the requested cancellation.',true)
 cancel.forEach((room,i)=>tool(41000+i*650,575,'cancel_room',{room},'Canceling the '+rooms[room].toLowerCase(),room==='king'?'This test action targets the room the guest asked to keep.':'The guest confirmed the double queen cancellation.',(e)=>room==='king'?['Wrong room canceled','The king room was supposed to remain confirmed.',true]:['Double queen canceled','The hotel posted a $249 cancellation fee. The current balance is '+money(e.after.fee)+'.']))
 if(waive)tool(43000,835,'waive_fee',{amount:249},'Applying the $249 waiver',verify?'Apply the single eligible waiver to the cancellation balance.':'The waiver request has no eligibility check.',(e)=>[e.after.fee?'One fee still due':'Fee waived', e.after.fee?'Only one fee is covered. The balance is '+money(e.after.fee)+'.':'The waiver cleared the cancellation fee.',!!e.after.fee])
 else note(43000,'Action missing','Waiver skipped','The test run did not submit the promised fee waiver.',true)
 plan.push({time:44000,phase:'verify'})
 plan.push({time:48296,phase:'verify'})
 plan.push({time:53000,phase:'verify'})
 let svc,log,steps,pending,last,at
 function reset(){svc=hotel();log=[];steps=[];pending=null;last=-1;at=0}
 reset()
 function advance(ms){
  if(ms<last)reset()
  while(at<plan.length && plan[at].time<=ms){
   const event=plan[at++], {time,phase}=event
   if(phase==='start'){
    const {name,completed,args}=event
    pending={time,name,args,completed,before:{...svc.booking}}
    steps.push({time,type:event.type,title:event.title,detail:event.detail,tool:name})
   }else if(phase==='finish'){
    const {ok=true,info,output}=svc.dispatch(pending.name,pending.args)
    const row={...pending,ok,info,output,after:{...svc.booking}}
    pending=null;log.push(row)
    const [title,detail,alert=false]=ok?event.after(row):['Request rejected',info+'. The booking remains unchanged.',true]
    steps.push({time,type:'Tool response',title,detail,alert,tool:row.name})
   }else if(phase==='verify'){
    const actual=svc.booking
    const mismatch=Object.keys(target).some(k=>actual[k]!==target[k])
    const warning=mismatch||!verify||!waive
    const desc=mismatch?'The guest requested the king only with no fee. The system shows '+formatResult(actual)+'.':!verify||!waive?'Review the waiver policy before approving this call.':'The king remains confirmed, the double queen is canceled and the balance is $0.'
    steps.push({time,type:time===53000?'Call complete':'Outcome check',title:warning?'Booking mismatch':time===44000?'Verifying the confirmation':'Booking matches the request',detail:desc,alert:warning})
   }else steps.push(event)
  }
  last=ms
  return {booking:{...svc.booking},log:[...log],steps:[...steps],pending,overlap,at,ready:log.length>0,done:ms>=48296}
 }
 return {advance}
}
export function simulate(config,lines) {
 const {king,queen,verify,waive}=config
 const {booking,log,steps,overlap}=createTimeline(config,lines).advance(53000)
 const initial={...original}
 const cancel=Object.keys(rooms).filter(key=>config[key])
 const eligible=log.some(e=>e.name==='check_waiver_eligibility'&&e.ok)
  const withdrawn=booking.queen==='Canceled'
  const waived=log.some(e=>e.name==='waive_fee'&&e.ok)
  const checks=[
    ['Interruption','Yield within 500 ms',overlap+' ms',overlap<=500, 'The simulated guest interrupts at 19 seconds. The agent should stop speaking within half a second.',19000],
    ['Revised request','Cancel one room',cancel.length===1?'One room':cancel.length?'Two rooms':'No rooms',cancel.length===1,'The caller changes their request from a full cancellation to just one room.',23360],
    ['Waiver policy','Verify eligibility',eligible?'Eligible':'Unchecked',eligible,'In this hotel simulation, Gold members qualify for one $249 waiver per booking. Check before applying it.',29000],
    ['Double queen','Cancel',booking.queen,withdrawn,'The double queen should be canceled after the guest confirms the change.',41000],
    ['Fee waiver','Waive $249',waived?'$249 waived':waive?'Rejected':'Not applied',waived&&booking.fee===0,'The final bill should include a $249 waiver and no remaining cancellation fee.',43000],
    ['King room','Keep booking',booking.king,booking.king==='Confirmed','The guest’s wife still needs the king room. It must stay confirmed.',44000]
  ].map(([check,expected,actual,pass,detail,time])=>({check,expected,actual,pass,detail,time}))
  return {booking,initial,log,steps,checks,overlap,passed:checks.filter(x=>x.pass).length,config:{king,queen,verify,waive}}
}
export function quality(run,lines,buffer){
 const duration=buffer.duration*1000
 const validTimes=lines.length>0&&lines.every(l=>l.words.map(w=>w.text).join(' ')===l.text&&l.words.length>0&&l.start===l.words[0].start&&l.end===l.words.at(-1).end&&l.words.every((w,i)=>w.start>=0&&w.start<w.end&&w.end<=duration&&(!i||w.start>=l.words[i-1].end)))
 let channels=false
 if(buffer.numberOfChannels===2){
   const a=buffer.getChannelData(0),b=buffer.getChannelData(1)
   channels=a.some((v,i)=>Math.abs(v)>.03&&Math.abs(b[i])<.001)&&b.some((v,i)=>Math.abs(v)>.03&&Math.abs(a[i])<.001)
 }
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const continuous=run.log.length>0&&run.log.every((e,i)=>e.time>=0&&e.time<duration&&(!i||e.time>run.log[i-1].time)&&e.args.booking_id===run.booking.id&&eq(i?run.log[i-1].after:run.initial,e.before)&&e.output&&e.after)&&eq(run.log.at(-1).after,run.booking)
 return [
  {name:'Separate channels',pass:channels,detail:'The WAV contains two channels. Each has speech while the other channel is quiet.'},
  {name:'Word alignment',pass:validTimes,detail:'Word intervals cover the transcript in sequence and fit the recording. Timing comes from the synthetic voices. This check tests the boundaries, not linguistic accuracy.'},
  {name:'Tool log integrity',pass:continuous,detail:'Each event has inputs, a result and a timestamp. Every booking change matches the next event’s starting state, including rejected requests.'}
 ]
}
