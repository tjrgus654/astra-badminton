// A short, private highlight from public positions seen on this court.
// Keep only the data needed to re-pose the scene, at most two 13 s clips.
// This is deliberately independent of the host's game and reconnect ticket.
(function(root){
 'use strict';
 function create(){
   let rolling=[],best=null,ranking=-1,last=-1,settled=false,peak=0,high=0,jumps=0,smashed=0,hit=-1;
   function reset(){
     rolling=[];best=null;ranking=-1;last=hit=-1;settled=false;
     high=peak=jumps=smashed=0;
   }
   function read(f){
     if(f.tick===last)return;
     last=f.tick;
     if(f.phase==='ready'){
       if(settled){rolling=[];settled=false}
       if(rolling.length&&rolling.at(-1).time+.13>f.time)return;
       if(rolling.length>3)rolling.shift();
     }else if(settled)return;
     if(f.hit&&f.hit.tick!==hit){
       hit=f.hit.tick;
       if(f.hit.kind==='smash')smashed++;
       if(f.hit.jump)jumps++;
       peak=Math.max(peak,Math.round(f.speed||0));
     }
     high=Math.max(high,f.rally);
     const changed=rolling.at(-1)?.rally!==f.rally||rolling.at(-1)?.phase!==f.phase;
     if(!changed&&rolling.length&&f.time-rolling.at(-1).time<1/68)return;
     const players=f.players.map(({x,z,vx,vz,swing,body,prep})=>({
       x,z,vx,vz,prep,swing:swing&&{time:swing.time,kind:swing.kind,point:swing.point,velocity:swing.velocity},
       body:body&&{feet:body.feet?.map(v=>({lift:v.lift})),air:body.air,load:body.load,flight:body.flight&&{height:body.flight.height}}
     }));
     rolling.push({...f,players,replay:true,ended:false});
     while(rolling.length>800||rolling.length>3&&rolling[0].time<f.time-13)rolling.shift();
     if(f.phase==='point'){
       const value=100*f.rally+(f.hit?.jump?30:f.hit?.kind==='smash'?12:0)+(f.speed||0)*.03;
       if(value>=ranking&&rolling.length>5){
         ranking=value;best=rolling.slice();
       }
       settled=true;
     }
   }
   function play(){
     if(!best)return null;
     let i=0,stamp=best[0].time,sample=best[0];
     const end=best.at(-1).time;
     const slams=best.filter((f,j)=>f.rally&&f.rally!==best[j-1]?.rally&&f.hit?.kind==='smash').map(f=>f.time);
     const slow=slams.at(-1)??end-.27;
     return {
       frame:()=>sample,
       step(dt){
         if(sample.ended)return sample;
         const dist=stamp-slow;
         const factor=1-.56*Math.exp(-((dist/.155)**2));
         stamp+=dt*(sample.rate||.835)*factor;
         while(i<best.length-1&&best[i+1].time<=stamp)++i;
         sample=best[i];
         if(i===best.length-1&&stamp>=end+.48)sample={...sample,ended:true};
         return sample;
       }
     };
   }
   return {reset,read,play,get available(){return !!best},get stats(){return {peak,high,jumps,smashed}}};
 }
 root.CourtReel={create};
})(window);

