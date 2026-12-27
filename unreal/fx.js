(()=>{
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function sound(){
 const index=fetch('foley.json').then(r=>r.json()),ogg=fetch('foley.ogg').then(r=>r.arrayBuffer());
 let ctx,master,table,bank,muted=false,unlocked=false,failed=false;
 let shoe=[-1,-1],lastFoot=[-2,-2],lastRub=-2,lastSwing=[-2,-2],lastRun=-2,prior='ready',hitTick=-1,lastClock=-1;
 let jump=[-50,-50],lastBrush=-2,ovation=null,bed,roomGain=0,paused=false,peerQuiet=false;
 const history=[];
 function level(){
    if(!master)return;
    master.gain.setTargetAtTime(muted||document.hidden||peerQuiet?0:.83,ctx.currentTime,.016);
 }
 document.addEventListener('visibilitychange',level);
 function listener(hidden){if(peerQuiet!==hidden){peerQuiet=hidden;level()}}
 function crowd(){
    if(!bank||!table.bowl||bed)return;
    bed=ctx.createGain();bed.gain.value=0;bed.connect(master);
    for(let side of [-1,1]){
       const x=ctx.createBufferSource(),p=ctx.createStereoPanner();
       const [t,length]=table.bowl;
       x.buffer=bank;x.loop=true;x.loopStart=t;x.loopEnd=t+length;
       x.playbackRate.value=side===1?.928:1.036;
       p.pan.value=side*.61;x.connect(p).connect(bed);
       x.start(ctx.currentTime,t+(side===1?3.68:0));
    }
    roomGain=0;
 }
 function hush(){
    if(ovation){const now=ctx.currentTime;ovation.volume.gain.setTargetAtTime(0,now,.078);ovation.source.stop(now+.47);ovation=null}
 }
 function reset(){hush();jump=[-50,-50];lastBrush=-2;shoe=[-1,-1];lastFoot=[-2,-2];lastRub=-2;lastSwing=[-2,-2];prior='ready';hitTick=-1;lastClock=-1;lastRun=-2}
 async function unlock(){
  if(!ctx){
   try{
    ctx=new AudioContext({latencyHint:'interactive'});
    master=ctx.createGain();master.gain.value=muted?0:.82;
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-7;limiter.knee.value=8;limiter.ratio.value=4;
    limiter.attack.value=.002;limiter.release.value=.12;
    master.connect(limiter).connect(ctx.destination);
    const resumed=ctx.resume();
    [table,bank]=await Promise.all([index,ogg.then(b=>ctx.decodeAudioData(b))]);
    await resumed;unlocked=true;level();crowd();
   }catch(e){failed=true;console.warn('Court audio',e.message)}
  }else if(ctx.state==='suspended'){await ctx.resume()}
 }
 function play(name,gain,pan,pitch=1,delay=0){
   if(!bank||muted||document.hidden||!table[name]||!unlocked)return;
   const source=ctx.createBufferSource(),volume=ctx.createGain(),space=ctx.createStereoPanner();
   const [start,length]=table[name];
   source.buffer=bank;source.playbackRate.value=pitch;
   space.pan.value=clamp(pan,-.76,.76);volume.gain.value=gain;
   source.connect(volume).connect(space).connect(master);
   source.start(ctx.currentTime+delay,start,length);
   history.push({name,at:ctx.currentTime+delay,gain,pan,pitch});if(history.length>120)history.shift();
   return {source,volume};
 }
 function toggle(){muted=!muted;level();return muted}
 function handle(f,body,hold=false){
   if(bed){
     const v=hold||document.hidden?.025:f.phase==='play'?.142+Math.min(.115,f.rally*.009):.095;
     if(v!==roomGain){roomGain=v;bed.gain.setTargetAtTime(v,ctx.currentTime,.39)}
   }
   if(hold){paused=true;return false}
   paused=false;
   const t=f.time;
   if(prior==='point'&&f.phase!=='point')hush();
   if(lastClock>t+.001)reset();
   lastClock=t;
   for(let i=0;i<2;i++){
     const who=f.players[i],s=who.swing,weight=i?.68:1,pan=who.x*.22;
     if(s&&s.time<-.014&&s.time>-.126&&t-lastSwing[i]>.27){
       lastSwing[i]=t;
       play(s.kind==='smash'?'swish0':s.kind==='clear'?'swish1':s.kind==='serve'?'swish2':'swish3',.49*weight,pan,.96+(f.rally%4)*.022);
     }
     if(body){
       const k=12+8*i,land=body[k+4],speed=body[k+5],brake=body[k+6],air=body[k+7];
       if(air<=-.20&&jump[i]>-.20&&jump[i]<.15){
         play('takeweight',.75*weight,pan,.95-.06*i);
         if(t-lastBrush>.49){play('scuff',.34*weight,pan,.90+.06*i,.054);lastBrush=t}
         lastFoot[i]=lastRun=t;
       }
       jump[i]=air;
       if(shoe[i]>=0&&land>shoe[i]&&f.phase==='play'&&speed>.52&&Math.abs(body[k+7])>.195){
         const delay=clamp(.411-.026*speed,.247,.369);
         const cut=brake>.255&&speed>1.67&&t-lastRub>1.22;
         if(t-lastFoot[i]>delay&&t-lastRun>.154){
           const force=clamp(.17+speed*.068+brake*.145,.17,.59)*weight;
           play('sole'+((land+i*3)%6),force,pan,.879+((land*5+i)%7)*.024);
           if(cut){play('plant'+[1,2,5][land%3],.165*weight,pan,.82+(land%4)*.033,.029);lastRub=t}
           else if(brake>.116&&speed>1.41&&t-lastBrush>.53){
             play('scuff',.32*weight,pan,.86+.036*(land%6),.065);lastBrush=t;
           }
           lastFoot[i]=lastRun=t;
         }
       }
       shoe[i]=land;
     }
   }
   let impact=false;
   if(f.phase==='ready')hitTick=-1;
   if(f.hit&&hitTick!==f.hit.tick&&f.phase==='play'){
     hitTick=f.hit.tick;
     const i=f.hit.side===1?0:1;
     const smash=f.hit.kind==='smash';
     const which=({serve:3,short:5,drop:4,smash:f.speed>97?2:7,clear:f.rally%2?8:0})[f.hit.kind]??6;
     const power=clamp(((f.speed||42)-24)/144,0,1);
     const px=(f.hit.point?.x??f.players[i].x)*.182;
     play('cork'+which,(i?.78:1)*(smash?.94:.96),px,1.027-.069*power+.013*((f.rally*3)%4));
     // A late reflection from the opposite advertising board adds depth to
     // heavy strokes without creating a second directional impact.
     if(smash&&power>.67)play('swish3',.127*power,-px*.6,.72,.038);
     impact=true;
   }
   if(f.phase==='point'&&prior!=='point'){
     play('land',.69,f.ball.x*.21);
     play(f.winner===1?'point1':'point0',f.done?.66:.34,0,1,.19);
     const raise=f.done||f.rally>=5||(f.hit?.kind==='smash'&&f.rally>2);
     ovation=play(raise?'ovation':'applause',f.done?.49:raise?.335:.185,0,.983+((f.tick%17)/470),.115);
   }
   prior=f.phase;
   return impact;
 }
 return {unlock,reset,toggle,handle,listener,get state(){return {muted,unlocked,failed,paused,peerQuiet,ambience:!!bed,rate:ctx?.sampleRate,history:history.slice()}}};
}
function graphics(canvas){
 const ctx=canvas.getContext('2d',{alpha:true,desynchronized:true});
 const light=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Rasterize the four small falloffs once, before play. Compiling a radial
 // shader on the first accelerated canvas frame can stall the WebGPU court.
 function lightMap(edge,center,mid,outer){
   const map=document.createElement('canvas');
   map.width=map.height=edge;
   const brush=map.getContext('2d',{willReadFrequently:true,alpha:true}),r=edge*.5;
   const color=brush.createRadialGradient(r,r,0,r,r,r);
   color.addColorStop(0,center);
   if(mid)color.addColorStop(.18,mid);
   color.addColorStop(1,outer);
   brush.fillStyle=color;brush.fillRect(0,0,edge,edge);
   return map;
 }
 const rim=['#f3ffef','#ffdd8c'].map(c=>lightMap(96,c,null,'rgba(128,232,255,0)'));
 const impactGlow=light?null:['#a8f6ff','#ffd991'].map(c=>lightMap(256,'#fff',c,'rgba(133,205,255,0)'));
 let last=0,trail=[],burst=null,pending=null,width=1,height=1,scale=1,previous=-1,prepared=false;
 function resize(){
   const r=canvas.getBoundingClientRect();scale=clamp(window.devicePixelRatio||1,1,1.5);
   canvas.width=Math.round(r.width*scale);canvas.height=Math.round(r.height*scale);
   width=r.width;height=r.height;ctx.setTransform(scale,0,0,scale,0,0);
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function reset(){trail=[];burst=pending=null;last=0;previous=-1;ctx.clearRect(0,0,width,height)}
 function draw(f,p,now,impact){
   if(now-last>220 || f.time<previous-.01)reset();last=now;previous=f.time;
   const aspect=p?.[30]&&p?.[31]?p[30]/p[31]:16/9;
   const w=Math.min(width,height*aspect),h=w/aspect;
   const px=x=>(width-w)*.5+x*w,py=y=>(height-h)*.5+y*h;
   const k=clamp(w/1220,.66,1.88);
   if(impact){pending={hit:f.rally,kind:f.hit.kind,side:f.hit.side,jump:f.hit.jump,speed:f.hit.speed,t:now};trail=[]}
   if(p&&pending&&p[3]===pending.hit){
     burst={...pending,x:px(p[6]),y:py(p[7]),t:now,angle:null}; pending=null;
   }
   ctx.clearRect(0,0,width,height);
   // Prepare the scaled and rotated sprite paths on the first sized frame.
   // Use one alpha level under the HUD. This emits no gameplay or audio event.
   if(!prepared&&width>=64&&height>=64){
     prepared=true;
     ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1/255;
     ctx.drawImage(rim[0],12,12,27,27);
     if(impactGlow){ctx.translate(20,20);ctx.rotate(.5);ctx.drawImage(impactGlow[0],-10,-10,25,25)}
     ctx.restore();
   }
   if(p&&f.phase==='play'&&p[4]>0&&p[4]<1&&p[5]>0&&p[5]<1){
      const x=px(p[4]),y=py(p[5]);
      if(burst&&burst.angle==null&&Math.hypot(x-burst.x,y-burst.y)>8*k)burst.angle=Math.atan2(y-burst.y,x-burst.x);
      if(!trail.length||trail.at(-1).n!==p[0])trail.push({x,y,t:now,n:p[0]});
      const power=f.hit?.kind==='smash';
      const length=light?44:power?138:91;
      while(trail.length>1&&now-trail[0].t>length)trail.shift();
      ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
      for(let i=1;i<trail.length;i++){
        const a=trail[i-1],b=trail[i],weight=i/trail.length;
        if(Math.hypot(b.x-a.x,b.y-a.y)>width*.22)continue;
        ctx.strokeStyle=power?'#ff9246':'#89edfc';ctx.globalAlpha=weight*(power?.14:.092);
        ctx.lineWidth=k*(1+8.4*weight);
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
        ctx.strokeStyle=power?'#ffca75':'#befff2';ctx.globalAlpha=weight*(power?.76:.56);
        ctx.lineWidth=k*(.5+2.9*weight);
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      }
      ctx.globalAlpha=power?.49:.39;
      ctx.drawImage(rim[power?1:0],x-14*k,y-14*k,28*k,28*k);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
      // A small lit cork remains readable against the scoreboard.
      if(p[29]!==2&&f.age>.024){
        ctx.save();ctx.beginPath();ctx.arc(x,y,k*1.82,0,Math.PI*2);
        ctx.shadowBlur=3*k;ctx.shadowColor='#071321';
        ctx.strokeStyle='rgba(13,32,45,.72)';ctx.lineWidth=.97*k;ctx.stroke();
        ctx.fillStyle=power?'#fff1b5':'#fffef3';ctx.fill();ctx.restore();
      }
   }else if(f.phase!=='play')trail=[];
   if(burst&&!light){
     const smash=burst.kind==='smash'&&burst.speed>93;
     const power=clamp((burst.speed||50)/165,.25,1);
     const u=(now-burst.t)/(smash?357:197+power*86);
     if(u>=1){burst=null;return}
     const r=k*(smash?109:31+power*38),e=1-(1-u)**2.8;
     const color=smash?'#ffd991':'#a8f6ff';
     const phi=burst.angle??(burst.side===1?-1.57:1.57);
     ctx.save();ctx.translate(burst.x,burst.y);ctx.globalCompositeOperation='lighter';ctx.rotate(phi);
     // A short flare at the bed, then directional dust scattered behind the
     // outgoing cork. No camera shake or timing changes on a network court.
     const radius=(smash?34:19)*k*(1+.66*u);
     ctx.globalAlpha=(1-u)**5*(smash?.89:.57);
     ctx.drawImage(impactGlow[smash?1:0],-radius,-radius,2*radius,2*radius);
     ctx.globalAlpha=(1-u)**3*(smash?.73:.45);
     ctx.strokeStyle=color;ctx.lineWidth=(2.25-u)*k;
     ctx.beginPath();ctx.ellipse(2*k,0,r*e*.23,r*e*.68,.08,-1.45,1.45);ctx.stroke();
     const n=smash?36:Math.floor(8+8*power);
     ctx.lineCap='round';
     for(let i=0;i<n;i++){
       const seed=(i*37+burst.hit*11)%67/67,a=i*2.39996+burst.hit*.83;
       const cone=i%3===0,dx=cone?Math.cos(a)*.95:-.52-Math.abs(Math.sin(a))*.45,dy=Math.sin(a)*(cone?.64:1.04);
       const spread=(.27+seed*.92)*r;
       const d=spread*e,tail=(smash?14:9)*(1-u)**2*k*(.18+seed);
       const fall=(u*u)*k*(14+seed*16);
       ctx.strokeStyle=i%3?color:'#fffef7';ctx.globalAlpha=(1-u)**1.75*(.38+seed*.55);
       ctx.lineWidth=k*(i%5===0?1.79:1.04);
       ctx.beginPath();ctx.moveTo(dx*d,dy*d+fall);ctx.lineTo(dx*(d+tail),dy*(d+tail)+fall);ctx.stroke();
     }
     ctx.restore();
   }
 }
 return {draw,reset};
}
window.CourtFX={sound,graphics};
})();
