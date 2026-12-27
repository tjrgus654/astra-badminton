(()=>{
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function sound(){
 const index=fetch('foley.json').then(r=>r.json()),ogg=fetch('foley.ogg').then(r=>r.arrayBuffer());
 let ctx,master,table,bank,muted=false,unlocked=false,failed=false;
 let shoe=[-1,-1],lastFoot=[-2,-2],lastRub=-2,lastSwing=[-2,-2],lastRun=-2,prior='ready',hitTick=-1,lastClock=-1;
 let jump=[-50,-50],lastBrush=-2,ovation=null,bed,roomGain=0,paused=false,peerQuiet=false;
 const history=[];
 let delayCrowd=-10,catchCheer=null,landed=[true,true],takeoff=[-10,-10],lastGrade='';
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
 function reset(){hush();lastGrade='';landed=[true,true];takeoff=[-10,-10];delayCrowd=-10;
    if(catchCheer){catchCheer.volume.gain.setTargetAtTime(0,ctx.currentTime,.04);catchCheer.source.stop(ctx.currentTime+.18);catchCheer=null}
    jump=[-50,-50];lastBrush=-2;shoe=[-1,-1];lastFoot=[-2,-2];lastRub=-2;lastSwing=[-2,-2];prior='ready';hitTick=-1;lastClock=-1;lastRun=-2}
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
 function play(name,gain,pan,pitch=1,delay=0,tone=null){
   if(!bank||muted||document.hidden||!table[name]||!unlocked)return;
   const source=ctx.createBufferSource(),volume=ctx.createGain(),space=ctx.createStereoPanner();
   const [start,length]=table[name];
   source.buffer=bank;source.playbackRate.value=pitch;
   space.pan.value=clamp(pan,-.76,.76);volume.gain.value=gain;
   // Equalise just this string-bed transient. Never pitch or pause the mix.
   let input=source;
   if(tone){
      for(const [hz,db] of tone){
         const eq=ctx.createBiquadFilter();eq.type='peaking';eq.frequency.value=hz;
         eq.Q.value=hz===210?.84:1;eq.gain.value=db;input=input.connect(eq);
      }
   }
   input.connect(volume).connect(space).connect(master);
   source.start(ctx.currentTime+delay,start,length);
   history.push({name,at:ctx.currentTime+delay,gain,pan,pitch});if(history.length>120)history.shift();
   return {source,volume};
 }
 function toggle(){muted=!muted;level();return muted}
 function handle(f,body,hold=false){
   if(bed){
     const tense=f.duel&&!f.done&&Math.max(...f.score)>=(f.targetPoints||5)-1;
     const v=hold||document.hidden?.025:f.phase==='play'?.142+Math.min(.115,f.rally*.009)+(tense?.052:0):tense?.146:.095;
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
       // The rig sends time *until* contact. A camera or a remote seat
       // may first see the jump after launch. Arm the landing in either
       // case but never play a delayed push-off near the shuttle impact.
       const airborne=air<=.220&&air>-.208;
       if(landed[i]&&airborne&&f.rally>0&&t-takeoff[i]>.52){
         landed[i]=false;takeoff[i]=t;
         if(air>=.142){
           play('takeweight',.75*weight,pan,.95-.06*i);
           if(t-lastBrush>.49){play('scuff',.34*weight,pan,.90+.06*i,.054);lastBrush=t}
           lastFoot[i]=lastRun=t;
         }
       }
       if(!landed[i]&&air<=-.208&&jump[i]>-.208){
         landed[i]=true;
         if(air>-.38){
           play('takeweight',.72*weight,pan,.825);
           play('sole'+(i+2),.27*weight,pan,.89,.057);
           lastFoot[i]=lastRun=t;
         }
       }
       jump[i]=air;
       if(shoe[i]>=0&&land>shoe[i]&&f.phase==='play'&&speed>.52&&!airborne){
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
   if(f.phase==='ready'){hitTick=-1;lastGrade=''}
   const contact=f.hit,gradeKey=(f.round??0)+'/'+f.rally;
   if(contact?.confirmed!==false&&contact&&!contact.restored&&f.phase==='play'&&lastGrade!==gradeKey){
     lastGrade=gradeKey;
     if(contact.defence&&f.rally>=3&&t-delayCrowd>2.8){
        delayCrowd=t;
        catchCheer=play('applause',contact.centre?.155:.103,0,.95,.14);
        if(catchCheer){
          const gain=catchCheer.volume.gain;
          gain.setTargetAtTime(.0001,ctx.currentTime+.42,.13);catchCheer.source.stop(ctx.currentTime+1.17);
        }
     }
   }
   if(f.hit&&!f.hit.restored&&hitTick!==f.hit.tick&&f.phase==='play'){
     hitTick=f.hit.tick;
     const i=f.hit.side===1?0:1;
     const smash=f.hit.kind==='smash';
     const which=({serve:3,short:5,drop:4,smash:f.speed>97?2:7,clear:f.rally%2?8:0})[f.hit.kind]??6;
     const power=clamp(((f.speed||42)-24)/144,0,1);
     const px=(f.hit.point?.x??f.players[i].x)*.182;
     const strong=smash&&power>.61,guard=!!contact.defence,clean=contact.centre===true;
     const tone=strong?[[210,clean?6:3],[930,-1.9],[4080,clean?3.5:1.4]]:
        guard?[[345,2.6],[3900,clean?2.6:.9]]:clean?[[220,-1.4],[4050,2.3]]:null;
     if(bed&&strong){
       const now=ctx.currentTime;
       bed.gain.cancelScheduledValues(now);bed.gain.setTargetAtTime(roomGain*.69,now,.008);
       bed.gain.setTargetAtTime(roomGain,now+.076,.065);
     }
     const pitch=1.027-.069*power+.013*((f.rally*3)%4)+(guard?-.063:clean?.012:0);
     play('cork'+which,(i?.78:1)*(strong?.88:guard?.98:.96),px,pitch,0,tone);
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
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let intensity=1;try{const pref=sessionStorage.getItem('shuttlebeat.impact');if(['0','1','2'].includes(pref))intensity=+pref}catch{}
 const level=()=>motion.matches?0:intensity;
 function toggle(){if(!motion.matches){intensity=(intensity+1)%3;try{sessionStorage.setItem('shuttlebeat.impact',String(intensity))}catch{}}
   reset();return level()}
 let floor=null,stage=-1,scene=-1,cameraPending=0;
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
 const impactGlow=['#a8f6ff','#ffd991'].map(c=>lightMap(256,'#fff',c,'rgba(133,205,255,0)'));
 let last=0,trail=[],burst=null,pending=null,width=1,height=1,scale=1,previous=-1,prepared=false;
 function resize(){
   const r=canvas.getBoundingClientRect();scale=clamp(window.devicePixelRatio||1,1,1.5);
   canvas.width=Math.round(r.width*scale);canvas.height=Math.round(r.height*scale);
   width=r.width;height=r.height;ctx.setTransform(scale,0,0,scale,0,0);
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function reset(){trail=[];floor=burst=pending=null;stage=-1;scene=-1;cameraPending=0;last=0;previous=-1;ctx.clearRect(0,0,width,height)}
 function draw(f,p,now,impact,view){
   const light=level()===0,film=!light&&(intensity===2||f.replay);
   // The HUD and renderer submit on separate threads. Never connect the old
   // camera projection to a new one, including on a replay angle change.
   if(p&&view!==undefined&&p[29]!==view){reset();cameraPending=2;return}
   if(p&&p[29]!==scene){trail=[];floor=burst=null;scene=p[29];cameraPending=1}
   if(p&&cameraPending&&p[0]!==stage){cameraPending--;stage=p[0];ctx.clearRect(0,0,width,height);
      if(!impact)return}
   if(now-last>220 || f.time<previous-.01)reset();last=now;previous=f.time;
   const aspect=p?.[30]&&p?.[31]?p[30]/p[31]:16/9;
   const w=Math.min(width,height*aspect),h=w/aspect;
   const px=x=>(width-w)*.5+x*w,py=y=>(height-h)*.5+y*h;
   const k=clamp(w/1220,.66,1.88);
   if(impact){pending={...f.hit,hit:f.rally,t:now};trail=[];floor=null}
   if(f.phase==='ready'||f.phase==='service')pending=floor=burst=null;
   if(p&&f.phase==='point'&&!floor&&f.rally>0&&p[28]>=3&&p[3]===f.rally)
     floor={t:now,hot:f.hit?.kind==='smash'};
   if(pending&&(pending.hit!==f.rally||now-pending.t>210))pending=null;
   if(p&&pending&&p[3]===pending.hit&&p[28]===2){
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
      const length=light?37:power?(film?145:112):f.hit?.defence?57:f.hit?.kind==='drop'?53:83;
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
   if(floor&&!light&&p&&f.phase==='point'){
      const a=(now-floor.t)/(film?345:215);
      if(a>=0&&a<1&&p[10]>0&&p[10]<1&&p[11]>0&&p[11]<1){
        const d=k*(7+(film?50:34)*(1-(1-a)**3));
        ctx.save();ctx.translate(px(p[10]),py(p[11]));ctx.globalCompositeOperation='lighter';
        ctx.globalAlpha=(1-a)**2*.54;
        ctx.drawImage(impactGlow[floor.hot?1:0],-1.3*d,-d*.32,d*2.6,d*.64);
        ctx.lineWidth=1.32*k;ctx.strokeStyle=floor.hot?'#ffdd99':'#c6fff0';
        ctx.beginPath();ctx.ellipse(0,0,d,d*.18,0,0,6.284);ctx.stroke();ctx.restore();
      }
   }
   if(!burst||light||f.phase!=='play'||!p||burst.hit!==f.rally)return;
   const clean=!!f.hit?.centre&&f.hit.confirmed!==false,def=!!burst.defence;
   const smash=burst.kind==='smash'&&burst.speed>93;
   const power=clamp((burst.speed||50)/173,.16,1),jump=+!!burst.jump;
   const elapsed=now-burst.t,u=elapsed/(film?(smash?299:190):smash?186:def?124:112);
   if(u>=1){burst=null;return}
   const slow=1-u,rise=1-slow**3;
   const size=k*(film?1.22:1)*(p[29]===2?.67:1)*(clean?1:.79);
   const size0=smash?54+power*28+17*jump:def?35:17+22*power;
   const heat=smash?1:0,bright=impactGlow[heat],color=heat?'#ffca72':def?'#74edff':'#bcffed';
   const phi=burst.angle??(burst.side===1?-1.57:1.57);
   const front=clamp(1-elapsed/(film?105:69),0,1);
   ctx.save();ctx.translate(burst.x,burst.y);ctx.globalCompositeOperation='lighter';ctx.rotate(phi);ctx.scale(size,size);
   const halo=(x,y,rx,ry,alpha)=>{
     ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(bright,x-rx,y-ry,2*rx,2*ry)
   };
   const bend=size0*(.21+.72*rise);
   halo(0,0,size0*1.15,size0*.93,.29*slow**3);
   halo(0,0,size0*.5,size0*.46,.92*front+.12*slow);
   halo(0,0,size0*.76,3.2,.75*front);
   if(clean)halo(0,0,3.2,size0*.37,.68*front);
   ctx.lineCap='round';ctx.strokeStyle=color;
   const ray=(a,b,c,d,e,g,w,opacity)=>{
      ctx.globalAlpha=opacity;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a,b);ctx.quadraticCurveTo(c,d,e,g);ctx.stroke()
   };
   // A compressed rim at the strings. The open side follows the actual
   // outgoing velocity. A defensive catch folds back toward the player.
   const sign=def?-1:1;
   for(const side of [-1,1]){
      const dy=side*bend;
      ray(-sign*bend*.48,dy*.85,sign*bend*.34,dy*.48,sign*bend*.1,0,1.65,.84*slow**2);
      if(clean||smash)ray(-sign*bend*.68,dy*.73,0,dy*.52,-sign*bend*.09,0,.98,.62*slow**2);
   }
   if(smash&&burst.angle!=null&&elapsed<140&&p[3]===burst.hit){
      const dx=px(p[4])-burst.x,dy=py(p[5])-burst.y;
      const x=(dx*Math.cos(phi)+dy*Math.sin(phi))/size,y=(dy*Math.cos(phi)-dx*Math.sin(phi))/size;
      if(x>5&&x<width*.29/size&&Math.abs(y)<.34*x){
         const run=Math.min(x,film?149:109),spread=run*.145;
         halo(x-run*.5,y*.63,run*.58,Math.max(2,spread),.45*slow**2);
         for(const side of [-1,1])ray(x-run,y+side*spread,x-run*.53,y+side*spread*.52,x-3,y,1.1,.88*slow**2);
      }
   }
   const n=smash?(film?35:19)+(clean?5:0):def?9:6;
   for(let i=0;i<n;i++){
      const seed=(i*37+burst.hit*11)%67/67,a=i*2.39996+burst.hit*.83;
      const dx=i%4===0?Math.cos(a)*.79:-.29-Math.abs(Math.sin(a))*.65,dy=Math.sin(a);
      const d=(.23+seed*.92)*size0*(.09+rise),tail=(smash?14:6)*slow**2*(.18+seed);
      const fall=(u*u)*(8+seed*10);
      ctx.strokeStyle=i%3?color:'#fffdf6';ctx.globalAlpha=slow**1.67*(.36+seed*.57);
      ctx.lineWidth=i%5===0?1.8:1;ctx.beginPath();ctx.moveTo(dx*d,dy*d+fall);ctx.lineTo(dx*(d+tail),dy*(d+tail)+fall);ctx.stroke();
   }
   ctx.restore();
 }
 return {draw,reset,toggle,level};
}
window.CourtFX={sound,graphics};
})();
