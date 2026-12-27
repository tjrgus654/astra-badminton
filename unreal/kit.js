(()=>{
'use strict';
const action=k=>k==='drop'||k==='short'?2:k==='smash'?3:k?1:0;
const stroke=k=>({serve:1,short:2,clear:3,drop:4,smash:5,lift:6,drive:7,push:8,flick:9})[k]||3;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Find the crest for the UE camera using the same high-speed drag curve as the
// source game. This prediction only frames the shot. It never enters the court.
function crest(p){
 let b={...p}, t=0;
 const dt=1/120;
 while(b.vy>0&&t<2){
   const speed=Math.hypot(b.vx,b.vy,b.vz),r=clamp((speed*speed-256)/1188,0,1);
   const drag=b.clearFlight?.212*(1-.32*r*r*(3-2*r)):(b.kAir||.212);
   const c=1-dt*speed*drag;
   b.x+=dt*b.vx;b.z+=dt*b.vz;b.y+=dt*b.vy;
   b.vx*=c;b.vz*=c;b.vy=b.vy*c-dt*9.81;t+=dt;
 }
 return {...b,t};
}
// Choose the announced final interception when a wind-up follows a late
// chase. Earlier plans predict where the player might meet the flight.
function interception(f,hitter) {
 const plan=f.plan||f.target;
 const player=f.players[1-hitter], reach=player?.swing;
 if(!plan||!reach||!reach.point||!(reach.time<0)||f.phase!=='play')return plan;
 return {...plan,...reach.point,eta:-reach.time};
}
function create(){
 const packet=new Float32Array(96),out=new Float32Array(64),legacy=out.subarray(0,32);
 let apex=null,old=-1,seed=-1,generation=0,shown=-1,counter=0;
 function vector(n,p,velocity=false){
    if(!p)return;
    if(Array.isArray(p)){packet[n]=-p[2];packet[n+1]=p[0];packet[n+2]=p[1];return}
    if(velocity){packet[n]=-p.vz||0;packet[n+1]=p.vx||0;packet[n+2]=p.vy||0;return}
    packet[n]=-p.z||0;packet[n+1]=p.x||0;packet[n+2]=p.y||0;
 }
 function render(f,view,id,training=true,couch=false){
   if(!window.shuttlePresent||!f||!f.players)return false;
   const hitter=f.last===1?0:f.last===-1?1:-1, plan=interception(f,hitter);
   const phase=({ready:0,service:1,play:2,point:f.done?4:3})[f.phase]??0;
   if(seed!==id||f.time+.0001<old){
     old=-1;apex=null;seed=id;++generation;counter=0;shown=-1;
   }
   packet.fill(0);
   packet.set([f.time,phase,f.rally,hitter,f.server===-1?1:0,f.score[0],f.score[1],
     f.winner===1?0:f.winner===-1?1:-1,+f.assist,f.age||0]);
   vector(10,f.ball);vector(13,f.ball,true);
   packet[16]=plan&&phase===2?1-hitter:-1;
   if(plan){
     packet[17]=plan.eta;vector(18,plan);
     vector(21,{x:plan.footX??plan.x,z:plan.footZ??plan.z,y:0});
   }
   const sw=f.players[hitter]?.swing;
   packet[24]=f.speed||0;packet[25]=stroke(f.hit?.kind||f.shot);
   if(!apex||counter!==f.rally){
     counter=f.rally;
     apex=crest(f.ball);apex.t+=f.age||0;
     apex.contact=f.hit?.point||sw?.point||f.ball;apex.velocity=f.hit?.velocity||sw?.velocity||[f.ball.vx,f.ball.vy,f.ball.vz];
   }
   vector(26,apex.contact);vector(29,apex.velocity);vector(32,apex);
   // A shared observer packet reports the pre-jump interception height.
   // Apply the rig's measured rise only to the airborne pose and nearby
   // cork samples, with zero offset and zero slope at both ends. Collision,
   // contact time, flight duration, court position and score stay on the host.
   if(phase===2&&hitter>=0){
     const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
     const lift=(y,h)=>h>.165&&y>2.15?clamp(2.675-y,0,Math.min(.257,h*1.04)):0;
     const takeoff=f.players[1-hitter]?.body?.flight?.height||0;
     const rise=plan?lift(plan.y,takeoff):0;
     const after=f.hit?.jump?lift(apex.contact.y,.248):0;
     const approach=plan?ease((.211-plan.eta)/.185):0;
     const release=ease((.142-(f.age||0))/.136);
     packet[20]+=rise;
     packet[28]+=after;
     packet[12]+=(rise*approach+after*release)*ease((Math.abs(f.ball.z)-.30)/.74);
   }
   packet[35]=apex.t;packet[36]=f.serveEta||0;packet[37]=action(f.serveKind)||1;
   packet[38]=view;packet[39]=generation;
   for(let i=0;i<2;i++){
     const n=40+24*i,p=f.players[i],s=p.swing;
     vector(n,p);packet[n+2]=0;vector(n+3,p,true);
     if(s){
       packet[n+6]=action(s.kind);packet[n+7]=s.time;vector(n+8,s.point);vector(n+11,s.velocity);
     }
     const feet=p.body?.feet;
     if(feet)packet.set([feet[0]?.lift||0,feet[1]?.lift||0,p.body.air||0,p.body.load||0],n+14);
     packet[n+18]=action((i===0&&f.incoming?(f.held||f.queued||(f.pending&&s?.kind)):null)||p.prep);
     packet[n+19]=p.body?.flight?.height||0;
     packet[n+20]=i===0?clamp(f.input?.x||0,-1,1):0;
   }
   packet[88]=+training;packet[89]=+couch;packet[90]=f.targetPoints||5;
   // These two unused slots are visual-only, after contact. Never feed
   // either the reaction or the grade back into Rally or a network input.
   packet[91]=f.hit?.defence?clamp((f.hit.defence==='body'?1.08:.97)-(f.speed||0)*.0036,.42,1):0;
   packet[92]=f.hit?.bed??f.hit?.quality??0;
   packet[93]=+(!!f.hit&&f.hit.confirmed!==false&&!f.hit.restored);
   old=f.time;
   if(!window.shuttlePresent(packet,window.shuttlePresent.samples===64?out:legacy))return false;
   if(out[2]!==generation||!out[0]||out[0]===shown)return false;
   shown=out[0];return true;
 }
 return {render,out,packet,get generation(){return generation}};
}
window.CourtRig={create};
})();
