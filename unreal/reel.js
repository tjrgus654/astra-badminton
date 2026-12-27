// A short, private highlight from public positions seen on this court.
// Keep only the data needed to re-pose the scene, at most two 13 s clips.
// This is deliberately independent of the host's game and reconnect ticket.
(function(root){
 'use strict';
 function create(){
   let rolling=[],best=null,ranking=-1,last=-1,settled=false,peak=0,high=0,jumps=0,smashed=0,hit=-1;
   let precision=[0,0],saves=[0,0],decided=null;
   function reset(){
     precision=[0,0];saves=[0,0];decided=null;
     rolling=[];best=null;ranking=-1;last=hit=-1;settled=false;
     high=peak=jumps=smashed=0;
   }
   function read(f){
     // A fast serve can skip every ready frame. A remote tab can even
     // resume on a new rally after missing the previous point animation.
     const round=f.round??(f.score?.[0]+f.score?.[1]-Number(f.phase==='point'));
     const start=settled?f.phase!=='point':rolling.length&&Number.isFinite(round)&&round!==rolling.at(-1).round;
     if(start){rolling=[];settled=false;last=-1}
     const h=f.hit;
     if(h&&h.confirmed!==false&&!h.restored&&f.phase==='play'&&h.tick!==decided){
       decided=h.tick;const side=h.side===1?0:1;
       if(h.centre)precision[side]++;
       if(h.defence)saves[side]++;
       // A correction updates the display of this one stroke, not the clock.
       if(h.confirmed)for(let n=rolling.length-1;n>=0&&rolling[n].rally===f.rally;n--)rolling[n].hit=h;
     }
     if(f.tick===last)return;
     last=f.tick;
     if(f.phase==='ready'){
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
     rolling.push({...f,round,players,replay:true,ended:false});
     while(rolling.length>800||rolling.length>3&&rolling[0].time<f.time-13)rolling.shift();
     if(f.phase==='point'){
       const value=75*f.rally+(f.hit?.jump?33:f.hit?.kind==='smash'?14:0)+(f.speed||0)*.03+
          (f.hit?.centre?20:0)+(f.hit?.defence?30:0)+(f.done?52:0);
       if(value>=ranking&&rolling.length>5){
         ranking=value;best=rolling.slice();
       }
       settled=true;
     }
   }
   function play(finish=false){
     if(!best)return null;
     let i=0,stamp=best[0].time,sample=best[0];
     const end=best.at(-1).time;
     const shots=best.filter((f,j)=>f.phase==='play'&&f.rally&&f.rally!==best[j-1]?.rally);
     const last=shots.at(-1);
     const slow=(finish?last:shots.findLast(f=>f.hit?.kind==='smash')||last)?.time??end-.27;
     // The optional second look is another read of the same immutable frames.
     // Never step the simulation or change the standings during playback.
     if(finish){
       stamp=Math.max(stamp,slow-.93);
       while(i<best.length-1&&best[i+1].time<=stamp)++i;
       sample=best[i];
     }
     return {
       frame:()=>sample,
       step(dt){
         if(sample.ended)return sample;
         const dist=stamp-slow;
         const factor=1-(finish?.76:.62)*Math.exp(-((dist/.179)**2));
         stamp+=dt*(sample.rate||.835)*factor;
         while(i<best.length-1&&best[i+1].time<=stamp)++i;
         sample=best[i];
         if(i===best.length-1&&stamp>=end+.48)sample={...sample,ended:true};
         return sample;
       }
     };
   }
   return {reset,read,play,get precision(){return {centre:precision.slice(),saves:saves.slice()}},get available(){return !!best},get stats(){return {peak,high,jumps,smashed}}};
 }
 root.CourtReel={create};
})(window);

