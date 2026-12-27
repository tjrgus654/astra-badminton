/*! Shuttlebeat · WebCourt · 03da112 · v11 */
(function(root){'use strict';
const Shape=(()=>{
'use strict';
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const mad=(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
const lerp=(a,b,t)=>mad(a,sub(b,a),t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.sqrt(dot(a,a));
const unit=a=>mul(a,1/(len(a)||1));
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],TAU=2*Math.PI;
const point=b=>[b.x,b.y??0,b.z];
function frame(o,x,y,z){
return (a,b,c)=>[o[0]+a*x[0]+b*y[0]+c*z[0],o[1]+a*x[1]+b*y[1]+c*z[1],o[2]+a*x[2]+b*y[2]+c*z[2]];
}
return {add,sub,mul,mad,lerp,cross,len,unit,Y,point,frame};})();
const Footwork=(()=>{
'use strict';
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const mix=(a,b,f)=>a+(b-a)*f;
function ease(x){x=clamp(x);return x*x*(3-2*x)}
function settle(t){const u=clamp(t);return u*u*u*(10+u*(6*u-15))}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function offset(p,x,z,yaw=0){
const s=p.side,c=Math.cos(yaw),d=Math.sin(yaw);
return {x:p.x+s*(x*c-z*d),z:p.z+s*(x*d+z*c)};
}
function stance(p,k,angle,spread=.275,stagger=.085){
return {...offset(p,k*spread,k*stagger,angle),yaw:angle+k*.28};
}
function init(p,server){
const yaw=server?-.14:.05;
p.body={
feet:[-1,1].map(k=>({k,...stance(p,k,yaw,.268,server?-.092:.063),
lift:0,pitch:0,step:null,planted:true,age:.5})),
side:p.side,support:0,swingLeg:0,rise:0,drive:0,sway:0,hip:yaw,torso:server?-.16:.12,look:0,lookUp:server?-.19:0,
vx:0,vz:0,load:0,coil:0,low:0,extend:0,dx:0,dz:-p.side,backhand:server?1:0,
bounce:0,down:0,air:0,hop:0,landing:0,split:0,flight:null,
next:1,delay:0,braceId:-1,stepId:0,stamp:0,impact:0,phase:'ready'
};
}
function start(foot,to,duration,lift,type,wait=0) {
foot.step={type,to,duration,lift,t:-wait,x:foot.x,z:foot.z,
yaw:foot.yaw,base:foot.lift,angle:foot.pitch};
if(!wait)foot.planted=false;
}
function advance(f,m,h){
f.age+=h;
const step=f.step;
if(!step||(step.t+=h)<0)return;
const u=clamp(step.t/step.duration);
const flight=step.type==='jump',deck=step.type==='split';
const gait=step.type==='step'||step.type==='push';
const retreat=gait&&step.reverse;
const a=flight?ease((u-.13)/.74):retreat?settle(u):gait?ease(u*.94+u*u*.06):ease(u);
const arc=4*u*(1-u);
f.planted=false;
f.x=mix(step.x,step.to.x,a);f.z=mix(step.z,step.to.z,a);
f.yaw=mix(step.yaw,step.to.yaw,a);
f.lift=(1-u)*step.base+step.lift*arc;
if(flight){
const tuck=arc*clamp(.5+f.k*(.45-u)*3)*clamp(step.lift*4);
f.lift+=.137*tuck;
f.z+=.148*tuck*m.side;
if(step.scissor){
const behind=ease(u/.24)*(1-ease((u-.24)/.48));
f.z+=m.side*f.k*behind*step.scissor;
}
}
f.pitch=(1-u)*step.angle+arc*(deck?.06:flight?.28+.19*f.k*Math.cos(u*Math.PI):.49-.66*u);
if(gait){
const drive=step.drive??0;
const bend=Math.sin(Math.PI*u);
const heel=Math.sin(Math.PI*clamp(u/.73));
const toe=Math.sin(Math.PI*clamp((u-.64)/.36));
f.lift=step.base*(1-a)+step.lift*bend*bend*(1+.48*drive*(1-2*u));
f.pitch=step.angle*(1-a)+(.26+.66*drive)*heel-(.16+.07*drive)*toe;
if(retreat){
const lift=arc**3;
f.lift=step.base*(1-a)+step.lift*lift;
const roll=settle((u-.51)/.27)*(1-settle((u-.78)/.22));
f.pitch=step.angle*(1-a)-.12*lift+(.23+.22*drive)*roll;
f.x+=m.side*f.k*.047*lift;
}else f.x+=m.side*f.k*.047*bend;
}
if(u>=1){
f.step=null;f.planted=true;f.age=0;f.pitch=0;f.lift=0;
m.stepId++;m.stamp=f.k;
m.impact=flight?1:deck?.36:step.type==='reach'?.86:clamp(step.lift*4.8,.21,.8);
}
}
function airborneTooLong(m,f,speed){
const other=m.feet[f.k===1?0:1];
if(!other.step||other.planted)return false;
const allowed=.057*ease((speed-2.05)/2.3)*(1-m.extend);
return other.step.duration-other.step.t>allowed;
}
function paceStep(p,m,f,h){
const step=f.step;
if(!step||step.t<0||!['step','push'].includes(step.type)||p.speed<.55)return;
const foot=m.feet[f.k===1?0:1];
if(!foot.planted)return;
const hip=offset(p,foot.k*.103,0,m.hip);
const ux=p.vx/p.speed,uz=p.vz/p.speed;
const dx=hip.x-foot.x,dz=hip.z-foot.z;
const behind=dx*ux+dz*uz,across=dx*uz-dz*ux;
const reach=Math.sqrt(Math.max(.08,.475**2-across**2));
const float=.048*ease((p.speed-2.05)/2.3)*(1-m.extend);
const window=Math.max(h,(reach-behind)/p.speed+float);
const left=step.duration-step.t;
const rate=clamp(left/window,1,3);
step.t+=h*(rate-1);
if(m.extend>.14)return;
const ahead=(step.to.x-p.x)*ux+(step.to.z-p.z)*uz;
const target=p.speed*(left/rate+.055);
const push=clamp(target-ahead,-h*5,h*8)*ease((p.speed-.75)/1.9);
step.to.x+=ux*push;step.to.z+=uz*push;
}
function takeoff(p,m,power,time,local,aim){
const up=clamp(time,.088,.237),d=up*2;
const height=4.905*up*up;
const driftX=aim?aim.x:clamp(p.vx*.38,-1.05,1.05);
const driftZ=aim?aim.z:clamp(p.vz*.38,-1.05,1.05)-p.side*(power?.48:.28);
m.flight={t:0,up,height,driftX,driftZ};
for(const f of m.feet){
const lead=f.k===1;
const turn=local?clamp(driftX*p.side*.16+p.x*p.side*.036,-.21,.21):0;
const brake=local?clamp(driftZ*p.side,-1,1):0;
const to=stance(p,f.k,-.43+turn,.239+Math.abs(turn)*.19,-.095+.035*brake);
to.x+=driftX*d;to.z+=driftZ*d;
start(f,to,d+(lead?.044-.011*brake:0),height+(lead?.01:.069),'jump');
}
m.landing=0;m.delay=d+.036;
}
function jumpSmash(p,g,stick){
const m=p.body,t=g.plan;
if(!t||t.b.y<2.14||m.flight||m.split||m.landing||p.recovery||distance(p,t)>.81)return;
const left=t.t-g.age;
if(left<.16||left>.39)return;
const length=Math.hypot(stick.x,stick.z);
if(length<.75)return;
const speed=1.12/length;
takeoff(p,m,true,.237,!g.network,{x:stick.x*speed,z:stick.z*speed});
m.flight.directed=true;
m.flight.release=m.spring||0;
}
function update(p,g,h){
const m=p.body,s=p.side,sw=p.swing;
const local=!g.network;
const initialSpring=m.spring||0;
if(local){
if(m.braking)for(const f of m.feet){
const a=f.step;
if(a&&['push','step'].includes(a.type)&&a.t>0)a.t=Math.min(a.duration,a.t+h*.9);
}
m.braking=false;
}
const server=(g.phase==='ready'||g.phase==='service')&&g.server===s&&(!g.doubles||g.serving===p);
const service=server||sw?.kind==='serve'||sw?.kind==='short';
const attack=g.phase==='play'&&g.last===-s&&(!g.doubles||p.slot===g.owner);
const plan=attack?g.plan:null;
const remain=plan?plan.t-g.age:10;
const eta=sw?-sw.time:remain;
const target=sw?.point||(remain<0?g.ball:plan?.b);
const dx=target?target.x-p.x:0,dz=target?target.z-p.z:-s;
const range=Math.hypot(dx,dz),y=target?.y??1.3;
const high=ease((y-1.45)/.68),power=(sw?.kind||p.prep)==='smash';
const close=1-ease((range-1.24)/1.1);
const tau=sw?.time??-10,quiet=1-ease((tau-.09)/.3);
const moving=clamp(p.speed/4.3);
const approach=service?0:ease((.51-eta)/.32)*quiet*close;
const prepare=service?0:Math.max(p.charge*(.28+.55*ease((1-eta)/.68)),approach)*(1-ease((tau+.096)/.12));
const relax=1-ease((tau-.06)/.24);
const follow=ease((tau+.087)/.185)*(1-ease((tau-.159)/.253));
const uncoil=ease((tau+.138)/.18)*(1-ease((tau-.116)/.271));
const blend=(key,v,rate)=>m[key]=mix(m[key],v,1-Math.exp(-rate*h));
const ball=g.ball;
blend('vx',p.vx,16);blend('vz',p.vz,16);
blend('look',ball?Math.atan2((ball.x-p.x)*s,Math.max(1.4,(p.z-ball.z)*s))*.64:0,13);
blend('lookUp',ball?clamp(Math.atan2(ball.y-1.48,Math.max(1.1,distance(p,ball))),-.52,.88):server?-.19:0,15);
if(target&&range>.045&&tau<.01){
blend('dx',dx/range,25);blend('dz',dz/range,25);
}
const backhand=service?1:1-ease((dx*s+.40)/.48);
if(tau<.001)blend('backhand',backhand,30);
const low=(1-high)*approach;
const lunge=clamp((range-.38)*1.15+.46*clamp(1.52-y));
blend('extend',low*lunge*relax,22);
blend('low',low*clamp((1.81-y)*.86)*relax,22);
blend('coil',prepare,26);
blend('load',high*approach*ease((eta-.10)/.11),21);
const pace=clamp(p.speed/5.8);
const lateral=Math.abs(p.vx)>Math.abs(p.vz)*1.35;
const sprint=ease((p.speed-1.35)/3.5);
const runIn=!lateral&&p.vz*s<0;
const retreat=local&&!lateral?ease((p.vz*s-.55)/2.6)*(1-ease((tau+.18)/.17)):0;
const sideOn=clamp(p.vx*s*(runIn?.157:.092)+retreat*(.57+.22*high),-.74,.91);
const [lf,rf]=m.feet;
const gait=ease((p.speed-.18)/2.11)*(1-m.extend)*(m.flight||m.split?0:1);
const transfer=Number(rf.planted)-Number(lf.planted);
const striding=clamp((lf.z-rf.z)*s*1.62,-1,1);
blend('support',transfer*gait,22);
blend('swingLeg',striding*gait,19);
blend('drive',sprint*gait*(runIn?1:lateral?.36:.48),15);
blend('rise',gait*(Math.min(lf.lift,rf.lift)>.004?.036:
.017*(1-sprint)-.022*Math.sin(Math.PI*clamp(Math.min(lf.age,rf.age)/.145))),32);
const walk=local?(1-sprint)*(1-m.extend):0;
blend('sway',m.support*(.029-.019*pace+.034*walk),18+7*walk);
const stride=-m.swingLeg;
const reaching=low*(.38+m.backhand*.55);
const show=(sw?.showing||p.prep)==='drop'?-.09:.04;
const opening=plan?ease((.16-remain)/.12):0;
const turn=high*(.95+show)*prepare*(1-.43*opening)-reaching;
const swingTurn=follow*(high*.94+(1-high)*(.38-.82*m.backhand));
const hipTurn=high*approach*ease((eta+.042)/.215);
const serveRelease=service?1-ease((tau+.12)/.24):0;
blend('hip',.05+m.look*.36+sideOn+.16*stride+.63*hipTurn-.55*reaching
-.56*uncoil*(high+(1-high)*(.40-.68*m.backhand))-.19*serveRelease+.24*p.stumble,23);
blend('torso',.12+m.look*.66+sideOn-.15*stride+turn-swingTurn-.28*serveRelease+.34*p.stumble,32);
m.delay-=h;
m.landing=Math.max(0,m.landing-h);m.split=Math.max(0,m.split-h);
const overhead=!service&&attack&&high>.7&&range<.98&&eta>0;
const opponent=g.doubles?g.phase==='service'?g.serving:
g.last===s?g.receiver:g.athlete(g.hitter):s===1?g.ai:g.you;
const theirTime=opponent.swing?.time;
const serveReturn=(local||g.doubles)&&['serve','short'].includes(opponent.swing?.kind);
const splitSoon=opponent.side===-s&&(serveReturn?attack&&theirTime===0:
theirTime!==undefined&&theirTime>=-.083&&theirTime<0);
if(local){
const lead=power?.226:.141;
const load=overhead&&(power||p.prep)&&!m.flight&&!m.landing&&eta>lead;
const left=eta-lead;
const dip=load?ease((.15-left)/.105)*ease(left/.048):0;
const drive=load?ease((.069-left)/.069):0;
m.pushOff=drive;
m.spring=drive*.062-dip*.067;
}
if(attack&&plan&&power&&!sw&&(p.bot||(!g.shared&&s===-1))&&remain<=.245){
const gap=distance(p,plan);
if(gap>.21)jumpSmash(p,g,{x:(plan.x-p.x)/gap,z:(plan.z-p.z)/gap});
}
if(!m.flight&&!m.split&&m.landing<=0){
if(overhead&&((power&&eta<=.226)||(sw&&eta<=.114)||(p.prep&&eta<=.141))){
takeoff(p,m,power,eta,local);
if(local){
m.flight.release=initialSpring;
if(power){
const depth=(rf.z-lf.z)*s;
for(const f of m.feet)f.step.scissor=clamp((.52-depth)*.47,.07,.37);
}
}
}else if(splitSoon&&p.speed<2.9&&tau<-.15){
m.split=.20;m.delay=.15;
for(const f of m.feet){
const to=stance(p,f.k,.055,.334,.046);
to.x+=p.vx*.096;to.z+=p.vz*.096;
start(f,to,.146,.027,'split',serveReturn?2*h:0);
}
}
}
if(m.flight){
const a=m.flight;
a.t+=h;
m.air=clamp(a.t/(2*a.up));
m.hop=4*m.air*(1-m.air)*a.height;
if(local){
m.pushOff=ease(1-a.t/.096);m.spring=a.release*m.pushOff;
m.recoil=clamp(a.height/.25);
}
if(a.t>=2*a.up){
m.flight=null;m.hop=0;m.air=0;
if(a.directed)m.landing=m.landTime=.29;
else if(local)m.landing=m.landTime=.133+.076*m.recoil;
else {m.landing=.195;delete m.landTime}
}
}
const landing=Math.sin(m.landing/(m.landTime||.195)*Math.PI);
m.down=(local?.038+.058*(m.recoil||0):.078)*landing;
const split=m.split>.054?Math.sin((m.split-.054)/.146*Math.PI):0;
m.bounce=.022*split+m.rise+(m.spring||0);
m.phase=m.flight?'flight':m.landing?'land':m.split?'split':m.extend>.28?'lunge':
p.speed>.45?(Math.abs(p.vx)>Math.abs(p.vz)*1.35?'chasse':p.vz*s>0?'retreat':'run'):'ready';
if(plan&&m.braceId!==g.rally&&!m.flight&&!m.split&&remain<.16&&remain>-.19&&
range<1.88&&low*lunge>.27){
const f=m.feet[1],toward=Math.max(1.4,p.vx*m.dx+p.vz*m.dz);
const duration=local?clamp(remain-.032,.04,.14):clamp(Math.max(remain-.019,(range-.75)/toward),.075,.18);
const to={
x:p.x+p.vx*duration*.91+m.dx*.55+.092*s,
z:s*clamp(s*(p.z+p.vz*duration*.91+m.dz*.55),.145,7.42),
yaw:clamp(Math.atan2(m.dx*s,-m.dz*s),-1.44,1.44)
};
if(local){
to.z=s*clamp(to.z*s,.23,7.42);
const rear=m.feet[0];
if(rear.step){
const back=rear.step;
back.duration=Math.min(back.duration,back.t+Math.max(.043,duration-.02));
back.to.z=s*clamp(back.to.z*s,to.z*s+.23,7.46);
}
}
start(f,to,duration,.113,'reach');
m.next=-1;m.braceId=g.rally;m.delay=duration+.04;
}
const absorb=local&&m.landing>0&&m.landTime-m.landing<.126;
if(!server&&!m.flight&&!absorb&&m.split<=.05&&m.delay<=0){
const run=pace;
const interval=clamp(.48/(1+p.speed*.27),.182,.39)*(lateral?.91:1);
const duration=p.speed<.52?.223:interval*(local?.79+.24*sprint:.85+.43*sprint);
const lead=duration+Math.min(.39/Math.max(1,p.speed),interval*(.55-.17*sprint));
const brace=low*lunge;
const yaw=clamp(m.hip,-.75,.75);
let candidate=null;
for(const f of m.feet){
if(f.step||f.age<.032||sprint<.15&&m.feet.some(q=>!q.planted))continue;
if(local&&airborneTooLong(m,f,p.speed))continue;
if(f.k===1&&m.extend>.25&&f.age<.18)continue;
const k=f.k,forward=k===1;
const to=stance(p,k,yaw,.268-(lateral?.086:.176)*clamp(p.speed/2.6),.084*(1-clamp(p.speed/2)));
to.yaw=yaw+k*mix(.28,.095,run);
const shift=lateral&&k*p.vx*s<0?duration+.022:lead;
to.x+=p.vx*shift;to.z+=p.vz*shift;
if(brace>.03){
const reach=forward?.66:-.42;
to.x=mix(to.x,p.x+p.vx*lead*.7+m.dx*reach+.112*k*s,brace);
to.z=mix(to.z,p.z+p.vz*lead*.7+m.dz*reach,brace);
to.yaw=mix(to.yaw,forward?clamp(Math.atan2(m.dx*s,-m.dz*s),-1.32,1.32):-.88,brace);
}
if(plan&&remain<lead+.075&&remain>0){
const w=clamp(.92-remain/(lead+.075))*(1-brace);
to.x-=p.vx*lead*w;to.z-=p.vz*lead*w;
}
to.z=s*clamp(s*to.z,.115,7.48);
const diff=distance(f,to);
const open=local&&lateral&&p.speed>.62&&k*p.vx*s>0&&distance(lf,rf)<.5;
const priority=diff+(open?.76:0)+(m.next===k?.105:0)+(forward?brace*.21:0);
const settled=p.speed<.58&&brace<.05;
if((diff>(settled?.225:.146)||Math.abs(to.yaw-f.yaw)>(settled?.59:.405))&&(!candidate||priority>candidate.priority))
candidate={f,to,priority,diff};
}
if(candidate){
const {f,to,diff}=candidate;
const push=brace>.25&&f.k===1;
const length=push?clamp(eta-.018,.085,.172):duration;
const lift=(p.speed<.7?.016:.036)+.028*clamp(diff)+sprint*(runIn?.157:lateral?.039:.077);
start(f,to,length,lift,push?'reach':'step');
f.step.drive=m.drive;
m.next=-f.k;
m.delay=push||p.speed<.52?length:interval;
}
}
const starts=local?[lf.x,lf.z,rf.x,rf.z]:null;
if(local)for(const f of m.feet)paceStep(p,m,f,h);
for(const f of m.feet){
const swing=f.step;
if(!g.legacy&&swing&&swing.reverse===undefined&&(swing.type==='step'||swing.type==='push')){
const backward=p.vz*s;
swing.reverse=!lateral&&(backward>.38||backward>.06&&(swing.to.z-swing.z)*s>.16);
}
advance(f,m,h);
const k=f.k;
const hip=offset(p,k*.103,0,m.hip);
hip.x+=m.dx*m.extend*.174;hip.z+=m.dz*m.extend*.174;
const radius=.515+.132*m.extend+.09*clamp(f.lift*7);
const d=distance(f,hip);
const behind=(f.x-hip.x)*p.vx+(f.z-hip.z)*p.vz<0;
if(f.planted&&f.age>0&&d>radius-.049&&(behind||d>radius+.035)&&
(!absorb||d>.55)&&(!local||!airborneTooLong(m,f,p.speed))){
const to=stance(p,k,clamp(m.hip,-.75,.75),.18,.035);
if(k<0&&m.extend>.29){
to.x=p.x+p.vx*.082-m.dx*.355-.13*s;
to.z=s*clamp(s*(p.z+p.vz*.082-m.dz*.355),.115,7.48);
to.yaw=-.92;
start(f,to,.089,.025,'drag');
}else{
const duration=.178+.042*sprint;
const lead=duration+(lateral&&k*p.vx*s<0?.016:.058);
to.x+=p.vx*lead;to.z+=p.vz*lead;
to.z=s*clamp(s*to.z,.115,7.48);
start(f,to,duration,.078+.127*m.drive,'push');
f.step.drive=m.drive;
m.next=-k;
}
m.delay=Math.max(m.delay,sprint<.15?.219:.116);
}
if(local&&f.planted&&k===1&&m.landing)f.pitch=.18*ease((m.landing-.06)/.095);
if(local&&f.planted&&k===-1&&m.landing)f.pitch=.26*ease((m.landing-.06)/.095);
if(local&&f.planted&&!m.landing)f.pitch=m.pushOff*.28;
if(!f.planted||f.age===0){
const a=s*Math.cos(m.hip),b=s*Math.sin(m.hip);
let dx=f.x-hip.x,dz=f.z-hip.z;
const cross=Math.min(0,(dx*a+dz*b)*k+.006);
dx-=cross*k*a;dz-=cross*k*b;
const scale=Math.min(1,radius/Math.max(.01,Math.hypot(dx,dz)));
f.x=hip.x+dx*scale;f.z=s*clamp(s*(hip.z+dz*scale),.115,7.48);
}
}
if(local){
for(const f of m.feet){
const trail=(f.x-p.x)*p.vx+(f.z-p.z)*p.vz;
const push=ease((-trail-.32)/1.42)*(.18+.28*m.drive);
const wanted=f.pitch+(f.step?0:push+(f.k<0?.34*m.extend:0));
const prev=f.solePitch??0;
f.solePitch=prev+clamp(wanted-prev,-12*h,12*h);
}
if(m.extend>.26&&rf.planted&&(!lf.planted||!lf.age)&&m.dz*s<-.28){
lf.z=s*Math.max(lf.z*s,rf.z*s+.24*m.extend);
}
m.coast=!m.flight&&!m.split&&m.feet.every(f=>!f.planted&&['step','push'].includes(f.step?.type));
}
const axisX=Math.cos(m.hip)*s,axisZ=Math.sin(m.hip)*s;
const separation=(rf.x-lf.x)*axisX+(rf.z-lf.z)*axisZ;
if(local){
const clearance=.175*(1-ease((Math.abs((rf.z-lf.z)*axisX-(rf.x-lf.x)*axisZ)-.12)/.21));
const left=!lf.planted||!lf.age,right=!rf.planted||!rf.age;
if(separation<clearance){
const gap=(clearance-separation)*(left&&right?.5:1);
if(left){lf.x-=gap*axisX;lf.z-=gap*axisZ}
if(right){rf.x+=gap*axisX;rf.z+=gap*axisZ}
}
for(const f of m.feet)if(!f.planted||!f.age){
const i=f.k+1,x=starts[i],z=starts[i+1];
const limit=h*(4.6+2.12*p.speed+9*m.extend);
const ratio=Math.min(1,limit/(Math.hypot(f.x-x,f.z-z)||1e-6));
f.x=mix(x,f.x,ratio);f.z=s*clamp(s*mix(z,f.z,ratio),.115,7.48);
}
}else if(separation<.16&&distance(lf,rf)<.25){
for(const f of m.feet)if(!f.planted){
const adjust=(.16-separation)*(lf.planted||rf.planted?1:.5)*f.k;
f.x+=adjust*axisX;f.z+=adjust*axisZ;
}
}
}
return {init,update,jumpSmash};
})();
const Posture=(()=>{
const vectors=Shape;
const {Y,add,sub,mul,mad,cross,unit,len,frame,point}=vectors;
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const shaft=game=>game.network?.545:.516;
function pose(game,p,sw=p.swing){
const s=p.side,me=s===1,t=game.clock,M=p.body;
const tau=sw?.time??-1,step=clamp(p.run),phase=p.stride;
const service=sw?.kind==='serve'||sw?.kind==='short';
const serve=(game.phase==='ready'||game.phase==='service')&&s===game.server&&(!game.doubles||game.serving===p);
const plan=game.last===-s&&(!game.doubles||p.slot===game.owner)&&game.phase==='play'?game.plan:null;
const tracked=plan?point(game.age-(game.behind||0)>plan.t?game.ball:plan.b):null;
let target=sw?point(sw.point):tracked;
if(tracked&&sw?.wind&&tau<0&&(!game.network||game.format==='online')){
target=vectors.lerp(tracked,target,ease((1+tau/sw.wind)*1.6));
}
const high=target?ease((target[1]-1.39)/.83):0;
const reach=sw?ease(1+tau/(sw.wind||.1))*(1-ease(tau/.19)):0;
const follow=sw?ease(tau/.128)*(1-ease((tau-.16)/.265)):0;
const power=sw?.kind==='smash'||p.prep==='smash';
const jump=!game.network&&M.flight?high*ease(M.flight.height/.16):0;
const open=jump*ease((M.air-.12)/.41)*(1-ease((M.air-.56)/.37));
const stretch=reach+(1-reach)*open;
const lefty=sw?.hand??M.backhand;
const anticipate=M.coil,backhand=lefty*(1-high);
const dir=unit([M.dx,0,M.dz]);
const right=a=>[Math.cos(a)*s,0,Math.sin(a)*s],back=a=>cross(right(a),Y);
const yaw=M.torso,hipAngle=M.hip;
const hipR=right(hipAngle),hipB=back(hipAngle);
const hipTilt=(.054*M.support+.04*M.swingLeg-.12*M.extend+.13*high*reach);
const belt=unit(mad(hipR,Y,hipTilt)),belly=cross(hipB,belt);
const y=.888+.009*Math.sin(t*3.9+s)+M.bounce+M.hop-M.down-
.077*step-.105*M.load-.166*M.extend-.074*M.low;
let center=mad(mad([p.x,y,p.z],hipR,M.sway),dir,.198*M.extend+.054*stretch);
if(open)center[2]+=s*.047*open;
const feet=M.feet.map(f=>{
const out=right(f.yaw),heel=back(f.yaw);
const trailing=(f.x-p.x)*p.vx+(f.z-p.z)*p.vz;
const push=ease((-trailing-.32)/1.42)*(.18+.28*M.drive);
const pitch=f.solePitch??(f.pitch+(f.step?0:push+(f.k<0?.34*M.extend:0)));
const sole=unit(mad(heel,Y,pitch)),up=cross(sole,out);
const offset=pitch>0?.176:.094;
const pivot=-.092*sole[1];
const foot=mad([f.x,.092*up[1]+offset*Math.abs(sole[1])+f.lift,f.z],heel,
pitch>0?pivot-.176*(1-up[1]):pivot+.094*(1-up[1]));
return {foot,out,heel,sole,up};
});
for(let i=0;i<3;i++)for(let j=0;j<2;j++){
const hip=mad(mad(center,belt,j?.103:-.103),belly,-.03);
const v=sub(feet[j].foot,hip),d=len(v);
if(d>.866)center=mad(center,v,1-.866/d);
}
const waist=frame(center,belt,belly,hipB);
const forward=mul(back(yaw),-1);
const arch=high*(ease((M.hop+.018)/.17)*.13+.065*M.load)*(1-stretch)*(1-follow);
let spine=unit(add([M.vx*.026,1,M.vz*.026],mul(forward,.215+.091*step+.28*follow-.42*high*anticipate*(1-open)-arch)));
spine=unit(mad(spine,dir,.58*M.extend+.31*M.low));
spine=unit(mad(spine,right(yaw),high*(anticipate*.14*(1-open)-.24*stretch-.21*follow)-.055*M.support));
const rise=.448+.069*high*stretch;
if(target&&reach){
const joint=mad(mad(center,spine,rise),unit(cross(spine,back(yaw))),.204);
const gap=sub(target,joint);
const lean=clamp((len(gap)-1.145)*2.65,0,.49)*reach;
spine=unit(mad(spine,unit(gap),lean));
}
if(target&&!service){
const weight=Math.max(reach,anticipate*(sw?1-ease(tau/.176):1));
const space=sub(target,center);
const axis=unit([space[0]-.076*s,0,space[2]-.17*s]);
const d=space[0]*axis[0]+space[2]*axis[2];
const needed=.35*ease((.67-Math.abs(space[1]-.62))/.39);
const past=spine[0]*axis[0]+spine[2]*axis[2];
const max=clamp((d-needed)/.66,-.46,.91);
if(past>max&&weight>0){
const transverse=unit(mad(spine,axis,-past));
const safe=add(mul(transverse,Math.sqrt(1-max*max)),mul(axis,max));
spine=unit(add(mul(spine,1-weight),mul(safe,weight)));
}
}
const R=unit(cross(spine,back(yaw))),B=cross(R,spine);
const chest=frame(center,R,spine,B);
let shoulder=chest(.204,.448+.069*high*stretch,0);
if(target&&reach){
const extra=.545-shaft(game);
const extension=clamp(len(sub(target,shoulder))-1.165+extra,0,.087+extra);
shoulder=mad(shoulder,unit(sub(target,shoulder)),extension*reach);
}
return {s,me,M,sw,tau,step,phase,service,serve,plan,target,high,reach,follow,power,lefty,anticipate,backhand,right,yaw,hipAngle,hipR,hipB,center,feet,waist,spine,R,B,chest,shoulder};
}
function reachable(game,p,point,kind){
const body=pose(game,p,{point,kind,time:0});
return len(sub(body.shoulder,body.target))<=(game.network?1.182:.637+shaft(game));
}
function contactFrame(game,p){
const q=pose(game,p,{...p.swing,time:0});
return {origin:q.shoulder,head:q.chest(0,.658,-.037)};
}
return {pose,reachable,contactFrame,shaft};
})();
const Rally = (function rules(hypot) {
'use strict';
const Rig=Posture;
const Steps=Footwork;
const dt=1/240, drag=.212, gravity=9.81, cork=.019, half=2.59, back=6.70;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const netHeight=x=>1.524+.026*(x/3.05)**2;
const norm=(x,z)=>{let n=hypot(x,z)||1;return [x/n,z/n]};
function resistance(kind) {
return kind==='drop'?.228:kind==='short'?.218:drag;
}
function clearDrag(speed2){
const t=clamp((speed2-16*16)/(38*38-16*16));
return drag*(1-.32*t*t*(3-2*t));
}
function liftSlope(p,to,quality){
const low=clamp((2.22-p.y)/1.62),lift=low*low*(3-2*low);
const base=to.slope??.75;
const extra=to.slope==null?.085+.215*lift:base===1.07?.15*lift:base===.57?.09*lift:0;
return base+.085*(1-quality)+extra;
}
function frontWeight(p,to){
if(to.slope!=null&&to.slope!==1.07)return 0;
const ease=t=>clamp(t)**2*(3-2*clamp(t));
return ease((3-Math.abs(p.z))/1.4)*ease((1.84-p.y)/.6)*ease((Math.abs(to.z)-4.6)/.9);
}
function apexGoal(p,to,quality,range){
const low=clamp((2.22-p.y)/1.62),lift=low*low*(3-2*low),loose=1-quality;
return mix(clamp(4.78+.231*range+.27*loose,5.7,7.62),clamp(4.8+.18*range-.35*loose,5.3,6.8),lift)+
(to.slope===1.07?.5:0);
}
function loft(y,forward,up,over,net){
const h=1/40;
let x=0,peak=y,climb=0,above=0;
for(let i=0;i<200;i++){
const v2=forward*forward+up*up,k=.5*h*clearDrag(v2)*Math.sqrt(v2);
const mx=forward*(1-k),my=up*(1-k)-h*gravity*.5,m2=mx*mx+my*my;
const m=h*clearDrag(m2)*Math.sqrt(m2),next=up-my*m-h*gravity,to=y+h*my,far=x+h*mx;
if(up>0){
if(y<over&&to>=over)climb=x+h*mx*(over-y)/(to-y);
if(next<=0)peak=y+.5*h*up*up/(up-next);
}
if(x<=net&&far>net)above=y+(to-y)*(net-x)/(far-x);
if(to<=cork)return {reach:x+h*mx*(y-cork)/(y-to),peak,climb,above};
x=far;y=to;forward-=mx*m;up=next;
}
return {reach:x,peak,climb,above};
}
function aimLoft(y,forward,up,apex,span,distance,over){
const e=.004;
for(let i=0;i<4;i++){
const a=loft(y,forward,up,over),b=loft(y,forward*(1+e),up,over),c=loft(y,forward,up*(1+e),over);
const s=a[span],rise=a.peak-y;
const fs=(b[span]-s)/(e*s),fr=(b.peak-a.peak)/(e*rise);
const us=(c[span]-s)/(e*s),ur=(c.peak-a.peak)/(e*rise);
const ds=distance/s-1,dr=(apex-y)/rise-1,det=fs*ur-fr*us;
forward*=clamp(1+(ds*ur-dr*us)/det,.6,1.6);
up*=clamp(1+(dr*fs-ds*fr)/det,.6,1.6);
}
return {forward,up};
}
function fly(b,h=dt) {
const kAir=b.kAir??drag,fall=b.boltGravity??gravity;
const v0=hypot(b.vx,b.vy,b.vz);
const k=.5*h*(b.clearFlight?clearDrag(v0*v0):kAir)*v0;
const x=b.vx*(1-k), y=b.vy*(1-k)-h*fall*.5, z=b.vz*(1-k);
const vm=hypot(x,y,z);
const m=h*(b.clearFlight?clearDrag(vm*vm):kAir)*vm;
b.x+=h*x; b.y+=h*y; b.z+=h*z;
b.vx-=x*m; b.vy-=y*m+h*fall; b.vz-=z*m;
return b;
}
function crossing(prev,b){
if(prev.z*b.z>0||prev.z===b.z)return null;
const a=prev.z/(prev.z-b.z),x=mix(prev.x,b.x,a);
return {x,margin:mix(prev.y,b.y,a)-netHeight(x)-cork};
}
function deflect(b,margin){
b.y+=.021-margin;b.vz*=.58;b.vx*=.72;b.vy=Math.max(.24,b.vy*.55);
}
function overhead(rules,kind,b,to){
return rules.shotRisk===true&&kind==='smash'&&b.y>=1.84&&!to.drive&&!to.flat;
}
function smashRisk(b,q){
const low=clamp((2.40-b.y)/.56),rear=clamp((Math.abs(b.z)-2.60)/3);
return clamp((.75-q)/.45)*(.55*low+.45*rear);
}
function solve(p,to,kind,quality=1,power=1,rules={}) {
const range=dist(p,to), net=range*Math.abs(p.z/(to.z-p.z));
const steps=60,ds=range/steps,kAir=resistance(kind);
const clearFlight=rules.clearFlight===true&&kind==='clear';
let crossing;
function height(u,speed) {
let y=p.y, w=gravity/(speed*speed);
crossing=0;
for(let i=0;i<steps;i++) {
const start=clearFlight?clearDrag(gravity*(1+u*u)/w):kAir;
const q=ds*start*Math.sqrt(1+u*u);
const v=u-w*ds*.5, mid=w*(1+q);
if(i*ds<=net) crossing=y+v*(net-i*ds);
y+=ds*v; u-=ds*mid;
const air=clearFlight?clearDrag(gravity*(1+v*v)/mid):kAir;
w+=2*ds*air*Math.sqrt(1+v*v)*mid;
if(y<-.1||w>1e5)return -1;
}
return y;
}
function speed(u) {
let lo=1,hi=105;
for(let j=0;j<15;j++){
const mid=(lo+hi)*.5;
if(height(u,mid)>cork)hi=mid;else lo=mid;
}
height(u,hi);
return hi;
}
const clear=kind==='clear'||kind==='serve';
const drop=kind==='drop'||kind==='short';
const arcShot=clearFlight&&rules.clearLoft===true&&rules.arcShot===true;
const arc=arcShot&&!(to.slope<.5),flat=to.slope!=null&&to.slope!==1.07;
let max=drop||clear?Infinity:(32+47*quality)*power;
let horizontal=Infinity,launch=Infinity;
if(!rules.legacy&&kind!=='serve'&&kind!=='short'&&!clear){
const pair=rules.doubles,push=to.drive||to.flat||p.y<1.84;
const depth=drop?Math.abs(to.z):Math.min(2,Math.abs(to.z)*.74);
const distance=net+(range-net)*Math.min(1,depth/Math.max(.01,Math.abs(to.z)));
const close=pair&&rules.modern===true&&!drop&&Math.abs(p.z)<2.6;
const guarded=close&&rules.shotRisk===true;
const seconds=drop?(pair?.53:.46):guarded?(push?.42:.40):
push?(pair?(close?.38:.45):.295):(pair?(close?.32:.435):.265);
horizontal=Math.expm1(kAir*distance)/(kAir*seconds);
if(drop&&rules.softDrop===true){
const z=Math.abs(p.z),low=p.y<1.84,line=hypot(to.x-p.x,z+5)/(z+5);
const far=guarded?(low?.42:.40):low?(pair?(close?.38:.45):.295):(pair?(close?.32:.435):.265);
const near=guarded?.245:pair?(close?(low?.22:.2):.26):.162;
launch=.94*Math.min((low?(pair?39:46):(pair?54:63))*(.76+.24*quality),(pair?.88+.12*quality:1)*
Math.min(Math.expm1(drag*line*(z+2))/(drag*far),Math.expm1(drag*line*(z+1))/(drag*near)));
horizontal=Math.min(horizontal,launch);
const climb=Math.max(0,netHeight(0)+(to.clearance??.09)+.14*(1-quality)-p.y);
launch=hypot(launch,Math.sqrt((3+8*clamp(1-z/.5)*clamp(netHeight(0)-p.y))*gravity*climb));
}
if(!drop){
const front=net+(range-net)*Math.min(1,1/Math.max(.01,Math.abs(to.z)));
const first=guarded?.245:pair?(close?(push?.22:.2):.26):.162;
horizontal=Math.min(horizontal,Math.expm1(kAir*front)/(kAir*first));
if(pair)horizontal*=.88+.12*quality;
max=Math.min(max,(push?(pair?39:46):(pair?54:63))*(.76+.24*quality));
}
}
const steep=overhead(rules,kind,p,to);
const top=netHeight(p.x+(to.x-p.x)*net/range)+cork;
const tape=top+
(drop?(to.clearance??.09)+.14*(1-quality):clear?(arc?.13:.46):(to.drive||to.flat)?.044+.13*(1-quality):.085+(steep?.05:.21)*(1-quality));
let u=clear?(kind==='serve'?1.23:(to.slope??.75)+.085*(1-quality)):0;
let vh=speed(u),plain=Infinity;
if(!clear || crossing<tape&&!arc) {
if(arcShot)plain=loft(p.y,vh,vh*u,tape,net).peak;
let lo=-p.y/range,hi=Math.max(.52,(tape-p.y)/Math.max(.12,net)+.8);
for(let j=0;j<13;j++){
u=(lo+hi)*.5; vh=speed(u);
if(crossing<tape||vh>horizontal||vh*Math.sqrt(1+u*u)>max)lo=u;else hi=u;
}
u=hi;vh=speed(u);
}
const cap=drop?Math.min(rules.legacy||kind==='short'?28:36,launch):clearFlight?Math.min(51,38+quality*(15-quality)):
clear?43+25*quality:Math.min(79,max);
vh=Math.min(vh,horizontal,cap/hypot(1,u));
if(clearFlight&&rules.clearLoft===true){
const launch=vh*hypot(1,u),room=clamp((cap-launch)/10);
function lift(above,ceiling,attempts){
if(above<=.00001)return;
const maxHorizontal=vh*1.025;
let low=u,high=u+above;
for(let i=0;i<attempts;i++){
const slope=i?(low+high)*.5:high,forward=speed(slope);
if(forward<=maxHorizontal&&forward*hypot(1,slope)<=ceiling&&(arc||crossing>=tape)){
low=u=slope;vh=forward;
if(!i)break;
}else high=slope;
}
}
lift(Math.max(0,liftSlope(p,to,quality)-u)*room*room*(3-2*room),Math.min(cap,launch*1.08),5);
if(rules.frontLift===true&&!arc){
const weight=frontWeight(p,to);
const speedLimit=Math.min(cap,launch*1.30,29);
if(weight&&vh*hypot(1,u)<speedLimit){
const desired=(to.slope===1.07?1.36:1.25)-.10*(1-quality);
lift(weight*(desired-u),speedLimit,8);
}
}
}
if(arcShot){
let forward=vh,up=vh*u,path=loft(p.y,forward,up,tape,net);
const short=()=>clamp((tape-path.above)/1.2);
const t=clamp((Math.abs(to.z)-4.2)/1.1),deep=t*t*(3-2*t);
const goal=mix(4.8,apexGoal(p,to,quality,range),deep);
const usual=flat?deep*(to.dig??0):deep;
const room=to.quick?0:.33+.75*clamp(1-Math.abs(p.z)/1.2)+(flat?.18:.48)*clamp((1.5-p.y)/.8);
const rise=clamp((tape+room*(1-usual)-path.above)/1.2);
let apex=mix(path.peak,goal,1-(1-usual)*(1-rise));
if(arc&&apex>path.peak+.0001){
const v=aimLoft(p.y,forward,up*Math.sqrt((apex-p.y)/(path.peak-p.y)),apex,'reach',range,tape);
const df=v.forward-forward,du=v.up-up,a=df*df+du*du,b=forward*df+up*du;
const spare=Math.max(0,cap*cap-forward*forward-up*up);
const part=Math.min(1,(Math.sqrt(b*b+a*spare)-b)/a);
forward+=part*df;up+=part*du;path=loft(p.y,forward,up,tape,net);
}
apex=arc?path.peak+.6*short():Math.max(plain,goal+.6);
if(arc?path.above<tape:path.peak>apex){
const pace=Math.sqrt((apex-p.y)/(path.peak-p.y));
const closer=path.climb?clamp(net/path.climb,.1):.5;
({forward,up}=aimLoft(p.y,forward*pace*closer,up*pace,apex,'climb',net,tape));
}
if(forward>0&&up>0){vh=forward;u=up/forward}
}
if(!rules.legacy&&kind==='drop'){
height(u,vh);
if(crossing<tape-.003){
let lo=u,hi=Math.max(u+.75,(tape-p.y)/Math.max(.01,net)+1.15);
for(let i=0;i<13;i++){
const mid=(lo+hi)*.5;
height(mid,Math.min(vh,cap/hypot(1,mid)));
if(crossing<tape)lo=mid;else hi=mid;
}
u=hi;vh=Math.min(vh,cap/hypot(1,u));
}
}
if(!rules.legacy&&kind==='smash'){
height(u,vh);
const extra=steep?.23*Math.max(0,to.depthAim||0):0;
const push=rules.frontPush===true&&to.push===true;
const ceiling=push?top+clamp(p.y-top+.015*net,.026,.052+.063*(1-quality)):
tape+extra+(rules.doubles&&rules.modern===true&&Math.abs(p.z)<2.6&&p.y>=1.84?.04:.08);
const floor=push?-.23:-.4;
if(crossing>ceiling&&u>floor){
let lo=floor,hi=u;
for(let i=0;i<13;i++){
const mid=(lo+hi)*.5;
height(mid,Math.min(horizontal,cap/hypot(1,mid)));
if(crossing<ceiling)lo=mid;else hi=mid;
}
u=hi;vh=Math.min(horizontal,cap/hypot(1,u));
}
}
if(steep){
const aim=to.depthAim||0,risk=smashRisk(p,quality);
const down=(.22-.16*Math.min(0,aim))/Math.max(1,net);
u+=risk*mix(-down,.20,Math.max(0,aim));
vh=Math.min(vh,horizontal,cap/hypot(1,u));
}
const velocity={vx:(to.x-p.x)*vh/range,vy:vh*u,vz:(to.z-p.z)*vh/range,kAir};
if(clearFlight)velocity.clearFlight=true;
return velocity;
}
function turnFeathers(q,x,y,z,v,h){
const speed=Math.min(v,24),damping=Math.exp(-2.875*speed*h);
const torque=(21.25/2.875)*speed*(1-damping);
const wx=q.wx*damping+(q.y*z-q.z*y)*torque;
const wy=q.wy*damping+(q.z*x-q.x*z)*torque;
const wz=q.wz*damping+(q.x*y-q.y*x)*torque;
const along=wx*q.x+wy*q.y+wz*q.z;
q.wx=wx-along*q.x;q.wy=wy-along*q.y;q.wz=wz-along*q.z;
const dx=q.x+h*(q.wy*q.z-q.wz*q.y),dy=q.y+h*(q.wz*q.x-q.wx*q.z),dz=q.z+h*(q.wx*q.y-q.wy*q.x);
const norm=hypot(dx,dy,dz);
q.x=dx/norm;q.y=dy/norm;q.z=dz/norm;
const forward=speed*clamp(q.x*x+q.y*y+q.z*z);
const old=q.rate;
q.rate=mix(old,-6*forward,1-Math.exp(-.5*speed*h));
q.spin+=(old+q.rate)*h*.5;
}
function feathers(g,h){
const {ball:b,skirt:q}=g;
const v=hypot(b.vx,b.vy,b.vz)||.001;
const x=-b.vx/v,y=-b.vy/v,z=-b.vz/v;
if(g.clearLoft===true&&!g.arcade&&!g.augmented){
turnFeathers(q,x,y,z,v,h);
if(!g.network)q.axis=transport(q,q.axis);
return;
}
let ax=q.y*z-q.z*y,ay=q.z*x-q.x*z,az=q.x*y-q.y*x;
let a=hypot(ax,ay,az);
const dot=q.x*x+q.y*y+q.z*z;
if(a<.00001&&dot<0){ax=1;ay=0;az=0;a=1}
const tumble=g.age<.28&&g.proc?.includes('spin')?clamp((.28-g.age)/.12):0;
const frequency=clamp(18+2.22*v,20,94)*(1-.56*tumble);
const impulse=frequency**2*Math.atan2(a,dot)*h/(a||1);
const damping=Math.exp(-1.28*frequency*h);
q.wx=q.wx*damping+ax*impulse;
q.wy=q.wy*damping+ay*impulse;
q.wz=q.wz*damping+az*impulse;
const rx=q.x+h*(q.wy*q.z-q.wz*q.y), ry=q.y+h*(q.wz*q.x-q.wx*q.z), rz=q.z+h*(q.wx*q.y-q.wy*q.x);
const n=hypot(rx,ry,rz);
q.x=rx/n;q.y=ry/n;q.z=rz/n;
if(!g.network)q.axis=transport(q,q.axis);
const spin=g.network?Math.min(105,v*3.6):Math.min(64,v*1.28);
q.rate=mix(q.rate,spin,1-Math.exp(-8*h));q.spin+=q.rate*h;
}
function transport(q,u=[1,0,0]){
const d=u[0]*q.x+u[1]*q.y+u[2]*q.z;
const x=u[0]-d*q.x,y=u[1]-d*q.y,z=u[2]-d*q.z;
const length=hypot(x,y,z);
if(length<1e-5)return transport(q,Math.abs(q.y)<.8?[0,1,0]:[0,0,1]);
return [x/length,y/length,z/length];
}
function predict(ball) {
const b={...ball},path=[];
for(let i=0;i<1200;i++){
if(!(i%2))path.push({t:i*dt,x:b.x,y:b.y,z:b.z,vy:b.vy});
fly(b);
if(b.y<=cork)break;
}
return {path,land:b};
}
function gapToLine(b,network,doubles=false){
return Math.min((doubles?3.05:half)+cork+(network?0:.021)-Math.abs(b.x),
back+cork+(network?0:.022)-Math.abs(b.z));
}
function actor(side) {
return {side,x:0,z:side*3.6,vx:0,vz:0,stride:0,speed:0,run:0,
swing:null,prep:null,charge:0,stumble:0,brake:0,turnTicks:0,turning:false,cancelAfter:0,lunge:0,recovery:0};
}
function fitness(p,b,high=false){
const dx=b.x-p.x,dz=(p.z-b.z)*p.side;
const h=clamp((b.y-1.45)/1.17), reach=1.38-.71*h;
const range=hypot(dx, (dz-.30)*(dz<.30?1.32:1.02));
const dy=Math.max(0,b.y-(high?2.68:2.48));
if(b.y<.21||b.y>(high?2.93:2.68)||b.z*p.side<.075)return -10;
const elevation=Math.max(0,b.y-1.5-(high?.26:.085));
const span=hypot(dx-.095*p.side,dz-.17,elevation,Math.max(0,.93-b.y));
return Math.min(1-hypot(range/reach,dy/.31), (1.39-span)*1.55);
}
function station(b,p){
const wide=(b.x-p.x)*p.side;
const offset=wide<-.49&&b.y<1.7?-.48:.32;
return {x:clamp(b.x-offset*p.side,-2.82,2.82),z:p.side*clamp(b.z*p.side+.44+.24*clamp(1.6-b.y),.63,6.73)};
}
const runSpeed=5.85,runAccel=25,turnDuration=6;
const botSpeed=[3.92,4.56,5.3],pairSpeed=[4.1,4.95,5.68];
const botAccel=[15,17.2,20.1],pairAccel=[16,20,25];
function partnerMotion(g,p){
const tired=clamp((g.rally-6)/16),scale=1-.39*tired,level=g.pairLevel(p);
const top=pairSpeed[level]*scale;
return {top,accel:pairAccel[level]*scale,delay:.03+.19*tired};
}
function timeToStation(p,s,speed,accel){
const d=Math.max(0,dist(p,s)-.25);
if(!d)return 0;
const [x,z]=norm(s.x-p.x,s.z-p.z);
const turn=p.turnTicks||(reversing(p,x,z)?turnDuration:0);
const delay=Math.max(turn*dt,p.recovery||0,p.brake||0,p.body?.landing||0);
const v=clamp(p.vx*x+p.vz*z,-speed,speed),run=(speed*speed-v*v)/(2*accel);
return delay+(d<=run?(Math.sqrt(v*v+2*accel*d)-v)/accel:(speed-v)/accel+(d-run)/speed);
}
const reversing=(p,x,z)=>p.speed>1.6&&x*p.vx+z*p.vz<-.72*p.speed;
function intercept(path,p,cpu,level,height=2.43) {
let best=null,rank=1e9;
const v=cpu?(p.slot?pairSpeed:botSpeed)[level]:runSpeed;
const a=cpu?(p.slot?pairAccel:botAccel)[level]:runAccel;
for(const b of path){
if(b.z*p.side<.18||b.y>2.52||b.y<.32||b.vy>1)continue;
const s=station(b,p), d=dist(p,s);
const [x,z]=norm(s.x-p.x,s.z-p.z);
const turn=p.turnTicks||(reversing(p,x,z)?turnDuration:0);
const delay=Math.max(turn*dt,p.recovery||0,p.brake||0);
const start=clamp((v-p.vx*x-p.vz*z)/(2*a),0,.22);
const slack=b.t-delay-(cpu?[.12,.07,.035][level]:.02)-start-d/v;
const cost=Math.abs(b.y-height)*.31+b.t*.11+Math.max(0,-slack)*1.7+d*.025;
if(cost<rank){rank=cost;best={...s,b,t:b.t,slack}}
}
return best;
}
function move(p,x,z,speed,accel,h,minZ=.43,maxZ=7.04,brake=false){
const want=Math.min(1,hypot(x,z)), [ux,uz]=norm(x,z);
if(p.brake&&want>.25&&p.swing&&p.swing.time>=p.cancelAfter)p.brake=0;
if(p.brake)speed=Math.min(speed,2.4);
if(p.recovery>0){
if(z*p.side>0)speed=Math.min(speed,2.4);
p.recovery=Math.max(0,p.recovery-h);
if(!p.recovery)p.lunge=0;
}
if(!p.body.flight&&!p.body.coast&&want>.2&&!p.turnTicks&&!p.turning&&reversing(p,ux,uz))
p.turnTicks=turnDuration;
if(p.turnTicks){
p.turnTicks--;p.turning=true;speed=0;accel=34;
}else{
if(!reversing(p,ux,uz))p.turning=false;
if(want&&p.speed<1.55)accel=Math.min(31,accel*1.2);
}
let ax=ux*speed*want-p.vx,az=uz*speed*want-p.vz;
const k=Math.min(1,h*accel/(hypot(ax,az)||1));
const flight=p.body.flight;
if(flight){p.vx=flight.driftX;p.vz=flight.driftZ}
else if(p.body.coast){
p.body.braking=ax*p.vx+az*p.vz<-.1;
}else{
const brace=p.body.landing&&p.body.landTime?1-.52*p.body.landing/p.body.landTime:1;
p.vx+=ax*k*brace;p.vz+=az*k*brace;
}
if(!flight&&!p.body.coast&&p.body.extend>.24&&p.z*p.side<1.93&&p.vz*p.side<0){
p.lunge=Math.max(p.lunge,clamp(-z*p.side));
p.recovery=.055+.15*p.lunge;
const room=Math.max(0,p.z*p.side-(1.28-.54*p.lunge));
const safe=Math.sqrt(2*24*room);
if(-p.vz*p.side>safe)p.vz=p.side*Math.min(-safe,p.vz*p.side+33*h);
}
if(brake&&!flight){
const limit=(v,room)=>Math.sign(v)*Math.min(Math.abs(v),
Math.sqrt(Math.max(0,54*room)+(27*h)**2)-27*h);
p.vx=limit(p.vx,3.18-Math.sign(p.vx)*p.x);
p.vz=limit(p.vz,p.vz*p.side>0?maxZ-p.z*p.side:p.z*p.side-minZ);
}
p.x=clamp(p.x+p.vx*h,-3.18,3.18);
p.z=p.side*clamp(p.z*p.side+p.vz*p.side*h,minZ,maxZ);
if(Math.abs(p.x)>=3.18&&p.x*p.vx>0)p.vx=0;
if((p.z*p.side<=minZ&&p.vz*p.side<0)||(p.z*p.side>=maxZ&&p.vz*p.side>0))p.vz=0;
p.speed=hypot(p.vx,p.vz);
p.stride+=p.speed*h*(3.7-.20*p.speed);
p.run=mix(p.run,clamp(p.speed/3.7),h*16);
p.stumble=Math.max(0,p.stumble-h);
p.brake=Math.max(0,p.brake-h);
p.charge=clamp(p.charge+(p.prep?h*3.8:-h*6));
if(p.swing&&(p.swing.time+=h)>.45)p.swing=null;
}
function chargedSpeed(p,t,x,z,force,speed,accel){
if(!t)return speed;
const along=force?((t.x-p.x)*x+(t.z-p.z)*z)/force:dist(p,t);
const fine=.18+.21*clamp(-z*p.side);
const pace=mix(fine,1,clamp((along-.12)/.22));
if(!force)return speed*pace; // neutral retains automatic positioning
const top=speed*Math.min(1,force);
const limit=Math.sqrt(fine*fine+2*accel*Math.max(0,along-.05)/(top*top));
return speed*Math.min(pace,limit);
}
function toward(p,t,speed,a,h,charging=false) {
const d=dist(p,t),[x,z]=norm(t.x-p.x,t.z-p.z);
const f=clamp(Math.min(d*2,Math.sqrt(2*a*d)/speed));
if(charging)speed*=mix(.18+.21*clamp(-z*p.side),1,clamp((d-.42)/.75));
move(p,x*f,z*f,speed,a,h);
}
function grip(p,b){
const offset=(b.x-p.x)*p.side;
return Math.abs(offset)<.14?'body':offset<0?'back':'fore';
}
const matchLengths=Object.freeze([7,15,21]);
function targetOf(g){
if(g.arcade||g.tour||g.format==='tour'||g.format==='arcade'||g.format==='pairsArcade')return 5;
if(g.zones||g.format==='zones')return 7;
return matchLengths.includes(g.targetPoints)?g.targetPoints:7;
}
const scoreCap=g=>g.zones||g.format==='zones'?7:({5:5,7:11,15:21,21:30})[targetOf(g)];
function configureOffline(g,points=15){
g.straightAim=true;g.shotRisk=true;g.frontPush=true;g.adaptiveRival=true;g.clearFlight=true;
g.pairTactics=true;g.clearLoft=true;g.frontLift=true;g.pairPace=true;g.pairCover=true;g.aimOnly=true;
g.moveChoice=true;g.autoBase=false;
g.arcShot=true;g.softDrop=true;
g.targetPoints=matchLengths.includes(points)?points:15;
return g;
}
function gameOver(g,a,b){
const high=Math.max(a,b);
return high>=targetOf(g)&&(Math.abs(a-b)>=2||high>=scoreCap(g));
}
const sharedCards=['dash','spin','cross','appeal','chain'];
class Match {
constructor(event=()=>{},rng=Math.random) {
this.emit=event; this.rng=rng;
this.format='single';this.outfit=null;
this.level=1; this.guide=true; this.autoBase=true;
this.reset();
}
get autoRival(){return this.format==='single'&&this.autoMove&&!this.network}
get soloPair(){
return this.pairTactics===true&&!this.network&&this.format==='doubles'&&
this.humans?.length===1&&this.humans[0]===1;
}
get autoPair(){return this.pairMove===true&&this.soloPair}
pairLevel(p){return p.slot===2&&this.soloPair?1:this.level}
get adapts(){return this.adaptiveRival===true&&this.autoRival&&this.level>0}
get dropRead(){
if(this.arcShot!==true||!this.adapts||this.lastAttack!=='drop')return 0;
return clamp((this.runLength-1)/3)*(this.level===2?1:.6);
}
get duo(){return this.format==='duo'}
get shared(){return this.duo||this.doubles}
get roster(){return this.doubles?[this.you,this.ai,this.mate,this.rivalMate]:[this.you,this.ai]}
athlete(slot){return slot===2?this.mate:slot===-2?this.rivalMate:slot===1?this.you:this.ai}
get serving(){return this.athlete(this.doubles?this.serviceSlot:this.server)}
get myTurn(){return !this.doubles||(this.phase==='ready'||this.phase==='service'?this.serving:this.receiver)===this.you}
get tour(){return this.format==='tour'}
get rival(){return this.tour?['rally','net','guard','read'][this.stage]:'rin'}
get zones(){return this.format==='zones'}
get arcade(){return this.format==='arcade'||this.format==='pairsArcade'}
get receiver(){return this.doubles?this.athlete(this.owner):this.shared&&this.last===1?this.ai:this.you}
get direction(){return this.doubles?this.receiver.stick:this.shared&&this.last===1?this.second:this.input}
get needsCard(){return this.arcade&&this.phase==='ready'&&this.cards.length<3&&this.rounds>=2*this.cards.length}
has(id,side=1){
return (this.arcade||this.augmented)&&(side===1?this.cards:this.rivalCards).includes(id);
}
draw(side,count){
const pool=sharedCards.filter(id=>!this.has(id,side)&&
!(this.arcade&&id==='chain'&&this.scores[side===1?0:1]>=4));
return Array.from({length:count},()=>pool.splice(Math.floor(this.rng()*pool.length),1)[0]);
}
equip(style){
this.outfit=style;this.you.outfit=style;
}
reset(format=this.format,stage=0){
if(format==='tour')this.stage=stage;else delete this.stage;
delete this.usedBolt;
this.format=format;
this.doubles=format==='doubles'||format==='pairsArcade';
if(this.doubles){
this.humans=[1];this.right=[1,-1];this.athleteInput={};
}else for(const key of ['humans','right','mate','rivalMate','owner','serviceSlot','hitter','athleteInput'])delete this[key];
this.augmented=false;this.draft=null;this.rivalCards=[];this.rivalSpent=false;
this.laneRun=this.priorLean=0;
if(!this.shared){this.pattern=null;this.scoutLean=0}
if(this.arcade){
this.reserve=this.kept=this.featured=null;this.skipped=[];this.cardStats={};
}
if(this.zones)this.claims=[0,0];else delete this.claims;
if(format==='single')this.winners={clear:0,drop:0,smash:0};
else delete this.winners;
this.second={x:0,z:0};this.cards=[];this.rounds=0;this.spent=false;this.offers=null;
this.input={x:0,z:0};this.clock=0; this.scores=[0,0]; this.server=1; this.best=0;this.fastest=0;this.tricks=0;this.habits={};
this.ready();
}
ready(){
delete this.boltServe;delete this.driveServe;delete this.whiffed;
delete this.clearTempo;delete this.pairClock;
if(this.network)delete this.course;
if(this.adaptiveRival)delete this.straightRun;
if(this.doubles){this.covered=this.teamShot=false;this.coverCheck=this.teamHits=this.covers=0}
if(!this.shared){this.settled=0;this.attackLine=false}
this.reviewers=0;this.reservedShot=false;this.lastAim=null;
if(this.arcade)this.activeCards=[];
this.attack=false;this.rivalCombo=0;delete this.floated;
if(this.shotRisk===true){this.attackDrop=false;this.overhead=null}
if(this.augmented&&this.cards.length<3&&this.rounds>=2*this.cards.length)
this.draft=[this.draw(1,3),this.draw(-1,3)];
this.phase='ready';this.done=false;this.wait=0;this.age=0;this.rally=0;this.ball=null;this.flight=this.origin=this.end=null;this.originAge=0;
if(this.shared){
delete this.chance;delete this.tactic;delete this.lastAttack;delete this.runLength;
}else{
this.chance=false;this.tactic='';this.lastAttack=null;this.runLength=0;
}
this.you=actor(1);this.you.outfit=this.outfit;this.ai=actor(-1);if(this.tour)this.ai.outfit=this.rivalKit;
this.combo=0;this.veil=0;this.proc=null;this.held=0;this.plan=null; this.last=null;
this.hold=null;this.cool=0; this.pending=null;
this.read=null; this.react=0;this.history=[];
const s=this.server, r=s===1?this.you:this.ai, other=s===1?this.ai:this.you;
this.court=s*(this.scores[s===1?0:1]%2?-1:1);
if(this.doubles){
this.mate=actor(1);this.rivalMate=actor(-1);
const lane=this.court*s;
for(const [i,p] of this.roster.entries()){
const slot=p.side*(i<2?1:2);
const right=this.right[p.side===1?0:1]===slot;
const active=(right?1:-1)===lane;
p.slot=slot;p.bot=!this.humans.includes(slot);
const stick=this.athleteInput?.[slot];
p.stick=stick||{x:0,z:0};
p.x=p.side*(right?1:-1)*(active?(p.side===s?.84:1.12):1.32);
p.z=p.side*(active?(p.side===s?2.58:3.28):4.58);
if(active){
if(p.side===s)this.serviceSlot=slot;
else this.owner=slot;
}
Steps.init(p,active&&p.side===s);
}
this.hitter=null;
}else{
r.x=.84*this.court; r.z=2.58*s;
other.x=-1.12*this.court;other.z=-3.66*s;
Steps.init(r,true);Steps.init(other,false);
}
this.skirt={x:0,y:1,z:0,wx:0,wy:0,wz:0,spin:0,rate:0};
this.decision=null;this.graze=0;delete this.lineCall;delete this.grazeX;
}
setMove(x,z,side=1){
if(this.hold&&side===(this.doubles?this.owner:-this.last)){
const prev=this.direction;
if(x||z)this.lastAim=null;
else if(prev.x||prev.z)this.lastAim={x:prev.x,z:prev.z,t:this.clock};
}
if(this.doubles){
this.athleteInput[side]=this.athlete(side).stick={x,z};
if(Math.abs(side)===2)return;
}
if(side===1)this.input={x,z};else this.second={x,z};
}
get canBolt(){
return !this.network&&this.format==='single'&&this.phase==='ready'&&this.server===1;
}
press(kind='clear',side=1,drive=false) {
if(kind==='bolt'&&(!this.canBolt||side!==1))return;
if(this.needsCard||this.draft)return;
if(this.doubles){
if(side!==(this.phase==='ready'?this.serviceSlot:this.owner)||this.athlete(side).dazed>0)return;
side=Math.sign(side);
}
if(this.shared&&side!==(this.phase==='ready'?this.server:-this.last))return;
if(this.phase==='over'){this.reset();return}
if(this.phase==='point'){if(!this.network&&this.wait>.32&&!this.done)this.ready();return}
if(this.phase==='ready') {
if(kind==='bolt'||(drive&&this.network&&this.serveAim&&kind==='clear')){
this.driveServe=true;
if(!this.network)this.usedBolt=true;
kind='clear';
}
this.phase='service'; this.wait=0;
this.service=this.server===1||this.shared?(kind==='drop'?'short':'serve'):
(this.rng()<.25?'short':'serve');
const a=this.serving;
if(!this.network){
const receiver=this.server===1?this.ai:this.you;
if(!this.shared&&this.server===-1){
const r=this.rng();
if(receiver.z<3.21&&r<.76)this.service='serve';
if(receiver.z>4.12&&r<.62)this.service='short';
this.course=this.rng()<[.09,.27,.4][this.level]?1:0;
}else this.course=this.serveLane();
}else if(this.aimDoubles)this.course=this.serveLane();
a.prep=this.service;
return;
}
if(this.phase!=='play'||(!this.shared&&this.last===1)||this.pending||this.cool>0)return;
if(this.hold&&this.hold!==kind){this.release(kind,this.doubles?this.owner:side);return}
this.reservedShot=false;this.lastAim=null;this.hold=kind;this.receiver.prep=kind;this.held=0;
if(kind==='smash')this.prepareSmash();
}
reserveShot(kind){
if(this.shared||this.network||this.autoMove&&this.format==='single'||this.last!==-1||this.phase!=='play')return;
if(!this.hold){this.press(kind);this.reservedShot=true;return}
if(this.hold===kind)return;
this.hold=this.receiver.prep=kind;
if(kind==='smash')this.prepareSmash();
}
prepareSmash(){
if(!this.network)this.loadOverhead();
if(!this.receiver.bot&&!this.autoPair&&!this.autoAll&&!(this.aimOnly&&this.autoRival))Steps.jumpSmash(this.receiver,this,this.direction);
}
playReservation(){
if(!this.hold||this.network||this.shared||!this.plan)return;
if(this.plan.t-this.age>this.windup()+dt*.5)return;
if(this.canHit())this.release(this.hold);
}
loadOverhead(){
const p=this.receiver,t=this.plan;
if(!t||t.b.y<2.24||t.t-this.age<.245||p.body.flight)return;
const offset=this.flight.offset||0;
let best=t,error=Math.abs(t.b.y-2.63);
for(const b of this.flight.path){
const time=b.t+offset;
if(time>=t.t)break;
if(time<t.t-.084||time-this.age<.207||b.vy>0||b.y>2.69)continue;
const pos=station(b,p),d=dist(p,pos);
if(d>.68+5.7*(time-this.age-.2)||Math.abs(b.y-2.63)>=error)continue;
best={...pos,b,t:time,slack:t.slack+time-t.t};
error=Math.abs(b.y-2.63);
}
this.plan=best;
}
windup(cover=this.doubles&&this.covered){
const block=!this.legacy&&this.doubles&&this.attack;
return (this.hold&&this.held>.13?11:cover?14:block?12:22)*dt;
}
aim(){
const stick=this.direction;
return this.hold&&!stick.x&&!stick.z&&this.lastAim&&this.clock-this.lastAim.t<.085?this.lastAim:stick;
}
release(kind,side=1){
if(this.doubles){if(side!==this.owner)return;side=Math.sign(side)}
if(this.shared&&side!==-this.last)return;
if(!this.hold||this.phase!=='play')return;
let wind=this.windup();
const p=this.receiver,axis=this.aim();
if(this.guide&&this.plan&&dist(p,this.plan)<.67){
const early=this.plan.t-this.age-wind;
if(early>0&&early<=.066&&this.future(wind).y>2.45&&!this.canHit(kind))
wind+=Math.round(early/dt)*dt;
}
this.hold=null;this.lastAim=null;
this.pending={kind,wind,left:wind,aim:axis.x,depth:axis.z};
const showing=p.prep;
p.prep=kind;
p.swing={time:-wind,wind,kind,showing,point:this.future(wind)};
if(!this.network){
const tip=p.swing.point;
const to=this.target(kind,axis.x,tip,.85,axis.z);
if(to.body)this.pending.body=to;
const preview=this.shape(side,tip,to,kind);
const v=solve(tip,preview.to,preview.shot,.85,1,this);
p.swing.exit=[v.vx,v.vy,v.vz];
}
}
future(t) {
const b={...this.ball};
for(let i=0;i<Math.ceil(t/dt-1e-8);i++){
const prev=!this.network&&b.z*(b.z+b.vz*dt)<=0?{x:b.x,y:b.y,z:b.z}:null;
fly(b);
const hit=prev&&crossing(prev,b);
if(hit&&hit.margin<.018){
if(hit.margin<-.016)return {x:b.x,y:b.y,z:b.z,blocked:true};
deflect(b,hit.margin);
}
}
return {x:b.x,y:b.y,z:b.z};
}
movePlayer(incoming,h,p=this.you){
const {plan:t,ball:b}=this,{x,z}=p.stick||(p.side===1?this.input:this.second);
const dash=incoming&&this.age<.52&&(p.side===1?this.cards:this.rivalCards).includes('dash');
const top=dash?6.65:runSpeed,accel=dash?31:runAccel,force=hypot(x,z);
if(this.autoPair&&p.slot===1||this.autoAll&&this.doubles&&!p.bot){
if(incoming&&t&&this.age>=.135)toward(p,t,top,accel,h);
else move(p,0,0,0,34,h);
return;
}
if(this.autoMove&&this.format==='single'&&!this.network&&p.side===1||this.autoAll&&!this.doubles){
if(incoming&&t&&(!this.autoAll||this.age>=.135))toward(p,t,top,accel,h);
else if(!incoming&&(this.autoBase||this.moveChoice)&&!p.brake)toward(p,{x:b.x*.055,z:p.side*3.43},3.79,18,h);
else move(p,0,0,0,34,h);
return;
}
const speed=incoming&&this.hold&&!this.reservedShot
?chargedSpeed(p,t,x,z,force,top,accel):top;
const gap=incoming&&t&&this.guide&&!this.moveChoice?dist(p,t):Infinity;
if(gap<.90&&force<.75&&(!force||x*(t.x-p.x)+z*(t.z-p.z)>0)){
const help=.30*(1-force/.75)*Math.min(1,gap*3)/(gap||1);
move(p,x+help*(t.x-p.x),z+help*(t.z-p.z),speed,accel,h,.43,7.04,!this.network);
}else if(!incoming&&this.autoBase&&!x&&!z&&!p.brake){
const base={x:b.x*.055,z:p.side*3.43};
if(dist(p,base)<.24)move(p,0,0,0,24,h);
else toward(p,base,3.79,18,h);
}else move(p,x,z,speed,force?accel:34,h,.43,7.04,!this.network);
}
canHit(kind=this.hold||'clear',cue=false){
if(this.phase!=='play'||(!this.shared&&this.last!==-1)||this.pending||this.cool>0)return false;
const wind=this.windup(),active=this.receiver,b=this.ball;
if(active.dazed>0)return false;
if(b.z*active.side<0&&(b.z+b.vz*wind)*active.side<.075)return false;
const goal=this.future(wind);
if(goal.blocked)return false;
if(goal.y<.21||goal.y>2.93||goal.z*active.side<.075||dist(active,goal)>2.28)return false;
if(!this.network){
const high=kind==='smash';
if(!high&&goal.y>2.68)return false;
const radius=(1.38-.71*clamp((goal.y-1.45)/1.17))*1.045;
const room=wind*Math.max(7.23,active.speed);
if(hypot(active.x-goal.x,active.z-goal.z-.30*active.side)>radius+room)return false;
}
const m=active.body;
const body={...m,flight:m.flight&&{...m.flight},
feet:m.feet.map(f=>({...f,step:f.step&&{...f.step,to:{...f.step.to}}}))};
const p={...active,body,prep:kind,swing:{kind,point:goal,time:-wind,wind,showing:active.prep}};
const g={clock:this.clock,network:this.network,age:this.age,plan:this.plan,format:this.format,autoMove:this.autoMove,autoPair:this.autoPair,
moveChoice:this.moveChoice,autoAll:this.autoAll,
doubles:this.doubles,owner:this.owner,hitter:this.hitter,athlete:id=>this.athlete(id),phase:'play',guide:this.guide,
last:this.last,rally:this.rally,input:this.input,second:this.second,cards:this.cards,rivalCards:this.rivalCards,ball:{...this.ball},
you:active.side===1?p:this.you,ai:active.side===1?this.ai:p};
for(let left=Math.round(wind/dt);left>0;left--){
g.clock+=dt;g.age+=dt;
this.movePlayer.call(g,true,dt,p);
const before=(!this.network||cue)&&g.ball.z*(g.ball.z+dt*g.ball.vz)<=0?{...g.ball}:null;
fly(g.ball);
const hit=before&&crossing(before,g.ball);
if(hit&&hit.margin<.018){
return false;
}
if(left>1)Steps.update(p,g,dt);
}
return fitness(p,goal,kind==='smash')>=-.045&&Rig.reachable(g,p,goal,kind);
}
get aimDoubles(){return this.doubles&&this.serveAim===true}
get modern(){return this.straightAim===true}
get tolerance(){return this.doubles&&this.modern?-.1:-.045}
serveLane(){
if(this.network&&!this.aimDoubles)return 0;
const x=(this.serving.stick||(this.server===1?this.input:this.second)).x;
return Math.abs(x)<.32?0:Math.sign(-x*this.court);
}
serveTarget(short,lane=0){
if(this.driveServe){
const x=lane>0?2.06:lane<0?.44:1.34;
return {x:-this.court*x,z:-this.server*5.28,clearance:.09};
}
const width=lane>0?(short?2.07:2.23):lane<0?.24:short?(this.network&&!this.aimDoubles?.46:1.03):1.31;
const to={x:-this.court*width,z:-this.server*(short?2.33:this.doubles?5.62:6.09)};
if(short&&(!this.network||this.aimDoubles)&&lane){
to.clearance=lane<0?.053:.124;
to.z-=this.server*(lane<0?-.135:.15);
}
return to;
}
servePoint(){
const a=this.serving;
return {x:a.x-.14*a.side,y:1.10,z:a.z-.61*a.side};
}
serve(){
const s=this.server;
const p=this.servePoint();
const short=this.service==='short';
const to=this.serveTarget(short,this.boltServe?1:this.course);
this.phase='play';this.wait=0;
this.launch(s,p,to,this.service,1,false);
}
shape(side,from,to,kind){
to={...to};
const push=kind==='smash'&&this.pushWindow(from);
if(push)to.push=to.drive=true;
const defence=!push&&this.attack&&from.y<1.84?grip(this.doubles?this.receiver:side===1?this.you:this.ai,from):null;
let shot=kind;
if(defence==='body'){
shot='clear';to={x:from.x*.35,z:-side*3.55,slope:1.48};
}else if(defence==='back'){
shot='drop';
const lane=Math.sign(to.x)||side;
to={x:lane*clamp(Math.abs(to.x)+.32,1.75,2.39),z:-side*1.68,clearance:.068};
}else if(defence==='fore'&&kind!=='drop'){
const drive=kind==='smash'&&this.canDrive(from);
shot=drive?'smash':'clear';
if(this.arcShot===true&&!drive){
const low=kind==='clear'?clamp((1.84-from.y)/.64):1,dig=low*low*(3-2*low),slope=to.slope;
to={x:mix(to.x,clamp(mix(from.x,to.x,.55),-2.32,2.32),dig),z:mix(to.z,-side*6.17,dig)};
if(slope===.57||slope===1.07)Object.assign(to,{slope,dig});
}else to={x:clamp(mix(from.x,to.x,.32),-2.32,2.32),z:-side*(drive?6.16:6.38),drive,slope:.62};
}
const spin=kind==='drop'&&shot==='drop'&&this.has('spin',side);
const cross=from.x*to.x<-.55&&this.has('cross',side);
if(spin)to.z=-side*Math.max(.68,Math.abs(to.z)-.19);
if(cross)to.x=Math.sign(to.x)*Math.min(this.doubles?2.94:2.48,Math.abs(to.x)+.16);
return {to,defence,shot,spin,cross};
}
launch(side,from,to,kind,q,trick){
const a=this.doubles?(this.rally?this.receiver:this.serving):side===1?this.you:this.ai, receiver=side===1?this.ai:this.you;
const hand=kind==='serve'||kind==='short'?1:a.body.backhand;
const result=this.shape(side,from,to,kind);
const {defence,shot,spin,cross}=result;
to=result.to;
if(defence==='body'&&side===-1&&!this.shared)this.chance=true;
const power=this.autoRival?[.66,.88,1][this.level]:[.48,.69,.798][this.level];
const attackingDrop=!this.legacy&&kind==='drop'&&shot==='drop'&&!defence;
const steep=overhead(this,shot,from,to);
const push=!!to.drive&&(this.frontPush===true?to.push===true:this.canAttackDrop(from));
const block=this.shotRisk===true&&this.overhead&&defence;
let threshold=.69;
if(this.shotRisk===true){
const rear=clamp((Math.abs(from.z)-3)/2.5),low=clamp((1.65-from.y)/.75);
threshold+=.14*rear+.12*low;
this.attackDrop=attackingDrop;
this.overhead=steep?{low:from.y<2.25,short:to.depthAim<-.3}:null;
}
const loose=attackingDrop?clamp((threshold-q)/.47):0;
if(loose){
const weight=loose*loose*(3-2*loose);
to.z=-side*mix(Math.max(.8,Math.abs(to.z)),3.12,weight);
to.x*=1-.45*weight;
to.clearance=(to.clearance??.09)+.51*weight;
}
if(!this.legacy)this.floated=loose>.44;
const drive=this.driveServe&&!this.rally&&kind==='serve';
const vel=solve(from,to,drive?'short':shot,q,side===1||this.shared?1:power,this);
if(this.boltServe&&!this.network&&this.format==='single'&&side===1&&!this.rally&&kind==='short'){
const factor=3.5;
vel.vx*=factor;vel.vy*=factor;vel.vz*=factor;
vel.boltGravity=gravity*factor*factor;
}
if(!steep&&q<.37&&shot!=='clear'&&!defence&&(this.legacy||shot!=='drop'))vel.vy-=(.37-q)*1.83;
const speed=Math.round(3.6*hypot(vel.vx,vel.vy,vel.vz));
if(this.clearFlight===true&&!this.network){
const rate=this.rate();
delete this.clearTempo;
if(shot==='clear'&&this.rally&&this.guide){
const strength=clamp((hypot(vel.vx,vel.vy,vel.vz)-16)/12);
if(strength)this.clearTempo={rate,horizontal:hypot(vel.vx,vel.vz),weight:strength*strength*(3-2*strength)};
}
}
this.ball={x:from.x,y:from.y,z:from.z,...vel};
this.skirt.wx+=side*(kind==='drop'?19:5);
this.skirt.wz+=.46*vel.vx;
this.decision=null;
this.last=side;this.age=0;this.rally++;this.best=Math.max(this.best,this.rally);
this.history=[{...this.ball,t:0}];this.cool=side===1&&!this.shared?.19:0;
if(this.whiffed)delete this.whiffed;
this.origin={...this.ball};this.originAge=0;
this.flight=predict(this.origin);
if(this.autoRival&&this.level&&side===1&&this.rally>1){
this.scout(shot);
if(shot==='clear'&&this.plan)this.settled=this.plan.slack>0.04?this.settled+1:0;
const settled=this.level===2&&this.rally>18&&this.settled>1&&shot==='clear';
this.attackLine=settled&&this.rng()<.54;
}
this.attack=shot==='smash'&&(from.y>1.7||!!to.drive);
if(!this.network){
this.leaveOut=side===1&&!this.shared&&this.level>0&&
gapToLine(this.flight.land,false)<-(this.level===2?.055:.14);
this.lastKind=kind==='smash'&&(!this.attack||to.drive)?(from.y<1.1?'lift':'drive'):kind;
}
if(this.doubles)this.assignPair(a,shot);
else this.plan=intercept(this.flight.path,receiver,side===1&&!this.shared,this.level,
side===1?2.43-.45*this.dropRead:undefined);
a.swing={kind,time:0,point:{x:from.x,y:from.y,z:from.z},q,
hand,velocity:[vel.vx,vel.vy,vel.vz],power:kind==='smash'&&from.y>1.82};
if(this.shotRisk===true){
a.swing.overhead=steep;
a.swing.shot=shot;
if(to.drive||to.flat)a.swing.drive=true;
if(to.push)a.swing.push=true;
if(block)a.swing.block=block;
}
a.swing.contact=Rig.contactFrame(this,a);
a.prep=null;
const hard=this.attack||speed>=180&&!(this.clearFlight&&shot==='clear');
a.brake=hard?.195:.125;
a.cancelAfter=hard?.16:kind==='drop'?.025:.055;
const level=this.doubles?this.pairLevel(this.receiver):this.level;
this.react=[.285,.232,.157][level]+(trick?[.23,.18,.14][level]:0);
if(!this.shared&&side===1&&this.level===2&&kind!=='serve'&&kind!=='short'){
const wrongWay=(to.x-receiver.x)*receiver.vx+(to.z-receiver.z)*receiver.vz< -1.4;
this.react+=(wrongWay?.044:0)+.027*this.rng();
}
this.pressure=clamp((speed-105)/120)*.2+(kind==='smash'?.155:kind==='drop'?.065:0);
if(to.body&&side===1&&!this.shared){
const at=from.x+(to.x-from.x)*(receiver.z-from.z)/(to.z-from.z);
this.pressure+=.095*q*clamp(1-Math.abs(at-receiver.x)/.55);
}
if(side===1&&!this.shared&&this.runLength>1&&kind==='smash'){
this.react-=Math.min(2,this.runLength-1)*.023;
this.pressure*=.82;
}
if(this.autoRival&&side===1&&this.level&&this.rally>1){
const repeat=clamp((this.runLength-1)*.5);
const seen=this.arcShot===true&&this.adapts&&this.level===1&&kind==='drop'?.015:0;
this.react=Math.max(.066,this.react-(this.level===2?.068:.054)-Math.max(seen,repeat*.043));
if(kind==='drop'&&this.dropRead>.5)this.react+=.085*clamp(Math.abs(this.flight.land.x-receiver.x)-1.6);
this.pressure*=this.level===2?.68:.81;
if(this.adapts&&kind==='smash'&&this.straightRun>=3)this.pressure*=.82;
}
if(trick){this.tricks++;this.ai.stumble=.36}
if(!this.shared&&side===1&&this.rally>1){
const lane=Math.abs(to.x)>.65?Math.sign(to.x):0;
this.priorLean=Math.abs(this.laneRun)>=2?this.laneRun*.21:0;
this.laneRun=lane&&Math.sign(this.laneRun)===lane?clamp(this.laneRun+lane,-3,3):lane;
}
if((this.arcade||this.augmented)&&this.rally>1){
const bits=side===1?'combo':'rivalCombo';
this[bits]|={clear:1,drop:2,smash:4}[kind];
const effects=[],againstAI=this.arcade&&side===1;
if(againstAI&&this.has('veil')&&this.held>.26){
this.react+=.105;this.veil=.46;effects.push('veil');
}
if(againstAI&&this.has('bolt')&&shot==='smash'&&from.y>1.7&&q>.55){
this.pressure+=.16;this.react+=.035;effects.push('bolt');
}
if(spin){
this.skirt.wx+=side*37;this.skirt.rate+=58;
if(againstAI)this.react+=.04;
effects.push('spin');
}
if(this.has('chain',side)&&this[bits]===7)effects.push('chain');
if(cross){
if(againstAI)this.react+=.06;
effects.push('cross');
}
this.proc=effects.join(' ');
if(againstAI)for(const id of effects)if(id!=='chain')this.activate(id);
}
this.held=0;
if(!trick)this.read=null;
if(side===1||this.shared&&!this.network)this.fastest=Math.max(speed,this.fastest);
this.emit({type:'hit',side,kind,q,speed,trick,p:{...from},rally:this.rally,
...(this.shotRisk===true&&this.doubles?{slot:a.slot}:{}),
...(this.shotRisk===true?{shot,...(push?{push:true}:{})}:{}),
grip:defence||(hand>.5?'back':'fore'),defence,...(to.drive||this.shotRisk===true&&to.flat?{drive:true}:{}),
...(to.body?{body:true}:{}),...(this.floated?{floated:true}:{}),
jump:a.body.hop>.14&&kind==='smash'&&from.y>2.14});
}
canAttackDrop(b){
if(this.shotRisk!==true||!this.attackDrop||b.y<1.65||b.y>=1.84)return false;
const p=this.doubles?this.receiver:this.last===1?this.ai:this.you;
const d=b.z*p.side;
return d>=.15&&d<=1.45&&fitness(p,b,true)>=.30;
}
canPush(b){
if(this.frontPush!==true)return this.canAttackDrop(b);
if(!this.pushWindow(b))return false;
const p=this.doubles?this.receiver:this.last===1?this.ai:this.you;
return fitness(p,b,true)>=this.tolerance;
}
pushWindow(b){
const d=-this.last*b.z;
return this.shotRisk===true&&this.frontPush===true&&!b.blocked&&
d>=.075&&d<=1.98&&b.y>=netHeight(b.x)+cork+.025&&b.y<1.84;
}
canDrive(b){
return this.canPush(b)||b.y>=.79&&b.y<1.84&&(this.attack&&Math.abs(b.z)>1.52||!!this.floated&&Math.abs(b.z)>.62);
}
target(kind,aim,b,q=1,depth=this.direction.z,allowBody=true){
const p=this.receiver,s=p.side,other=s===1?this.ai:this.you;
const straight=this.straightAim===true&&Math.abs(aim)<=.22&&
(this.doubles?!p.bot:this.duo||this.network||s===1);
const lane=straight?0:Math.abs(aim)>.22?Math.sign(aim):(this.read?.dir||(other.x>.1?-1:1));
const line=straight?clamp(b.x,-(this.doubles?2.6:2.3),this.doubles?2.6:2.3):0;
const jump=clamp((p.body.hop-.09)/.13)*clamp((b.y-2.08)/.39);
let deep=kind==='drop'?(Math.abs(b.z)<2?.86:1.28+.18*Math.max(0,Math.abs(b.z)-3)):
kind==='smash'?(b.y<1.67?4.85:3.84+.72*q*jump):6.17;
const planted=this.held>.13&&this.plan&&dist(p,this.plan)<.81;
if(planted){
const drive=-depth*s;
deep+=drive*(kind==='drop'?.45:kind==='smash'?.81:drive>0?.32:.93);
}
const clean=clamp((q-.5)/.3),lean=planted?clamp(-depth*s,-1,1):0,ends=Math.abs(lean);
const soft=this.softDrop===true&&kind==='drop'?clamp((Math.abs(b.z)-2)/1.2)*clean*clean*(3-2*clean):0;
if(soft){
const d=Math.abs(b.z)-2,pair=this.doubles;
const end=(lean>0?(pair?1.69:2.14):pair?.72:.80)+.045*d;
deep=mix(deep,mix(pair?1.10+.045*d:1.24+.09*d,end,ends),soft);
}
const to={x:straight?line:lane*(1.12+q*(this.doubles?1.5:.98)),z:-s*clamp(deep,.68,6.49)};
if(soft)to.clearance=.09+soft*mix(.03,lean>0?0:.06,ends);
const push=kind==='smash'&&this.pushWindow(b);
if(push||kind==='smash'&&this.canDrive(b)){
to.drive=true;to.z=-s*(5.49+.63*q);to.x=straight?line:lane*(1.61+.49*q);
if(push)to.push=true;
}
const steep=overhead(this,kind,b,to);
if(!this.legacy&&this.doubles){
const place=clamp((q-.48)/.47);
to.x+=lane*place*(to.drive?.70:.33);
if(!steep&&kind==='smash'&&!to.drive&&b.y>1.81)to.z+=s*1.56*place*clamp((b.y-1.81)/.55);
if(kind==='drop')to.z=-s*Math.max(.66,Math.abs(to.z)-mix(.39,.10,soft)*place);
}
if(steep){
const d=Math.abs(b.z);
const a=to.depthAim=planted?clamp(-depth*s,-1,1):0;
const pull=this.doubles?1.56*clamp((q-.48)/.47)*clamp((b.y-1.81)/.55)*clamp((2.6-d)/2):0;
to.z=-s*(3.84+a*(a>0?2.16:.8)-pull);
const edge=(this.doubles?3.05:half)-.16+.80*smashRisk(b,q);
to.x=mix(to.x,lane*edge,clamp((Math.abs(aim)-.65)/.35));
}
if(!this.network&&this.held>.13){
if(Math.abs(aim)>.82&&!steep)to.x=lane*(this.doubles?2.88:2.455);
if(allowBody&&kind==='smash'&&b.y>1.92&&Math.abs(aim)<.22&&depth*s<-.82&&
this.plan&&dist(p,this.plan)<.72&&p.speed<2.6){
to.body=true;to.z=-s*clamp(Math.abs(other.z)+1.94,4.82,6.32);
const fraction=clamp((other.z-b.z)/(to.z-b.z),.4,1);
to.x=clamp(b.x+(other.x-s*.13-b.x)/fraction,-2.32,2.32);
}
if(kind==='clear'&&Math.abs(depth)>.42&&this.plan&&dist(p,this.plan)<.81)
to.slope=depth*s<0?.57:1.07;
}
if(p.bot&&this.soloPair&&Number.isFinite(this.decision?.inside))to.x=this.decision.inside;
return to;
}
strike(){
const {kind,aim,depth,body}=this.pending;
const b=this.ball,p=this.receiver;
this.pending=null;p.prep=null;
const f=fitness(p,b,kind==='smash');
if(f<this.tolerance||!Rig.reachable(this,p,b,kind)){
const retry=this.doubles&&this.modern&&!this.whiffed;
if(this.doubles&&this.modern)this.whiffed=true;
this.cool=retry?.12:.26;this.read=null;
this.emit({type:'miss',early:b.y>2.68||this.plan?.t>this.age+.12,p:{...b},
...(this.shotRisk===true&&this.doubles?{slot:p.slot}:{})});
if(retry&&this.pairCover){
const next=this.coverWindow(p,false);
if(next){this.plan=next;this.decision=null}
this.coverCheck=0;
}
return;
}
const early=(this.plan?.t||this.age)-this.age;
const delta=Math.abs(early);
let q=clamp(.42+.65*clamp(f*1.43)-Math.min(.56,delta*1.76));
if(!this.network&&kind==='smash'&&p.body.hop>.14&&b.y>2.14){
const height=b.y-p.body.hop;
const extension=clamp((height-2.13)/.22);
q=clamp(q+.23*extension*(1-clamp(delta/.11)),0,.73+.27*extension);
}
const to=body||this.target(kind,aim,b,q,depth,false);
const line=!this.network&&Math.abs(to.x)>2.4;
const scatter=(1-q)*(1-q);
const trick=(this.read?.lock||this.read?.counter)&&
((this.read.explicit&&this.read.dir*to.x<0)||
(this.read.expected!==kind&&Math.abs(this.read.depth+to.z)>1.88));
if(!overhead(this,kind,b,to)){
to.x+=(this.rng()-.5)*(line?.045+.95*(1-q):scatter*1.95);
to.z+=(this.rng()-.5)*scatter*2.05;
}
if(this.shared&&!this.network&&this.held>.13&&p.swing.showing&&p.swing.showing!==kind)
this.tricks++; // successful shot changes, not an inferred human reaction
if(this.read){
const k=this.read.kind;
const disguised=k==='clear'&&kind==='drop';
this.habits[k]=clamp((this.habits[k]||0)+(disguised?.43:trick?.20:-.56));
}
if(!this.shared){
if(this.adapts)this.straightRun=Math.abs(aim)<=.22&&!body?
this.lastAttack===kind?(this.straightRun||0)+1:1:0;
this.runLength=this.lastAttack===kind?this.runLength+1:1;
this.lastAttack=kind;
const wide=(to.x-this.ai.x)*this.ai.vx<-1.25;
this.tactic=to.push?'전위 푸시':to.drive?'드라이브 역습':early>.067&&f>.48?'빠른 차단':this.chance&&kind==='smash'?'짧은 리턴 공략':trick?(this.read.counter?'예측 역이용':'페인트 성공'):
wide?'역동작 유도':Math.abs(to.z)-Math.abs(this.ai.z)>2.3?'후방 공략':
Math.abs(this.ai.z)-Math.abs(to.z)>2.2?'네트 앞 공략':'';
this.chance=false;
}
this.launch(p.side,b,to,kind,q,!!trick);
if(!this.shared&&early>.067&&f>.48)this.react+=Math.min(.094,early*.69);
}
assignPair(hitter,shot){
if(this.covered)this.covers++;
this.hitter=hitter.slot;this.covered=false;this.coverCheck=0;
this.teamShot=!!(this.teamPlay&&shot==='smash'&&this.ball.y>1.74&&this.ball.vy<0);
const players=this.roster;
let best=Infinity;
this.plan=null;
for(const p of players){
if(p.side===this.last||this.rally===1&&p.slot!==this.owner)continue;
const t=intercept(this.flight.path,p,p.bot,this.pairLevel(p));
if(!t)continue;
const backhand=(t.b.x-p.x)*p.side<-.12;
const delay=Math.max(0,(p.dazed||0)-t.t+.11);
const cost=dist(p,t.b)+(backhand?.36:0)+Math.max(0,-t.slack)*3+delay*9;
if(cost<best){best=cost;this.owner=p.slot;this.plan=t}
}
if(!this.plan&&this.receiver.side===this.last)this.owner=-this.last;
const attack=shot==='clear'||shot==='serve'?-this.last:this.last;
for(const p of players){
const mate=this.athlete(3*p.side-p.slot);
const front=Math.abs(p.z)<Math.abs(mate.z)||Math.abs(p.z)===Math.abs(mate.z)&&Math.abs(p.slot)===1;
const left=p.x<mate.x||p.x===mate.x&&Math.abs(p.slot)===1;
p.base=p.side===attack?{x:.12*this.ball.x,z:p.side*(front?1.92:4.93)}:
{x:left?-1.48:1.48,z:p.side*3.76};
}
}
coverWindow(p,transfer){
const notice=this.pairPace&&this.soloPair&&this.guide?.19:.25;
const offset=this.flight.offset||0;
const {top,accel,delay}=p.bot?partnerMotion(this,p):{top:runSpeed,accel:runAccel,delay:0};
const moveReady=Math.max(p.dazed||0,
p.bot?transfer?delay:Math.max(0,this.react+delay-this.age):transfer&&!this.autoPair&&!this.autoAll?notice:0);
const ready=Math.max(moveReady,transfer?(p.bot?0:notice):this.cool);
const wind=transfer?14*dt:this.windup();
let best=null,rank=Infinity,spare=0;
for(const sample of this.flight.path){
const at=sample.t+offset,left=at-this.age;
if(left<ready+wind||sample.y>2.58||sample.y<.28||sample.z*p.side<.075||sample.vy>1.3)continue;
const pos=station(sample,p);
const slack=left-moveReady-timeToStation(p,pos,top,accel);
if(slack<(transfer?.018:0))continue;
spare=Math.max(spare,Math.min(slack-(transfer?.018:0),left-ready-wind));
const cost=left*.21+dist(p,pos)*.08+Math.abs(sample.y-1.65)*.12;
if(cost<rank){best={...pos,b:sample,t:at,slack};rank=cost}
}
if(best&&transfer)best.spare=spare;
return best;
}
findCover(deflected){
const p=this.receiver,b=this.ball,s=p.side,mate=this.athlete(3*s-p.slot);
if(!b||b.vz*s<=0||mate.dazed>0||!deflected&&(b.z*s<.075||this.age<this.coverCheck))return;
const passed=(b.z-p.z)*s>.12&&(b.y>=2.69||fitness(p,b,true)<=.18);
if(!deflected&&!this.whiffed&&!passed&&!p.dazed)return;
this.coverCheck=this.age+.025;
const own=this.coverWindow(p,false);
if(own){
if(deflected||p.bot||!this.whiffed||this.hold||this.autoPair||this.autoAll||
p.stick.x||p.stick.z||this.cool>(this.pairPace&&this.soloPair&&this.guide?-.07:-.13)||
this.canHit()||this.canHit('smash'))return;
}
const plan=this.coverWindow(mate,true);
if(!plan||own&&plan.spare>.06)return;
this.handover(mate,plan);
if(mate.bot)this.react=this.age;
}
handover(mate,plan){
this.receiver.prep=null;this.hold=this.lastAim=this.decision=null;
this.held=this.cool=this.react=0;this.owner=mate.slot;this.plan=plan;
this.covered=true;if(this.whiffed)delete this.whiffed;
}
coverPair(deflected=false){
if(this.rally<2||this.covered||this.pending||this.phase!=='play')return;
if(this.pairCover===true)return this.findCover(deflected);
const p=this.receiver,s=p.side,b=this.ball,mate=this.athlete(3*s-p.slot);
if(!b||b.z*s<.075||b.vz*s<=0||mate.dazed>0||this.age<(this.coverCheck||0))return;
const passed=(b.z-p.z)*s>.12&&(mate.z-p.z)*s>.14;
const missed=this.cool>0||p.dazed>0;
if(!missed&&(!passed||b.y<2.69&&fitness(p,b,true)>.18))return;
this.coverCheck=this.age+.025;
const offset=this.flight.offset||0,earliest=this.age+this.windup(true)-dt;
let plan=null,best=Infinity;
for(const sample of this.flight.path){
const at=sample.t+offset;
if(at<earliest||sample.y>2.62||sample.y<.23||sample.z*s<.075)continue;
const left=at-this.age,d=dist(mate,sample);
if(d>1.44+left*runSpeed||(sample.z-mate.z)*s>left*runSpeed+.62)continue;
const pos=station(sample,mate),slack=left-dist(mate,pos)/runSpeed;
const rank=Math.max(0,-slack)*2+d*.14+Math.abs(sample.y-1.52)*.08;
if(rank<best){plan={...pos,b:sample,t:at,slack};best=rank}
}
if(!plan)return;
this.handover(mate,plan);
}
separateTeam(a,b,h){
const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz);
if(d>=.55)return;
const x=d>1e-6?dx/d:a.side,z=d>1e-6?dz/d:0;
const approach=Math.max(0,(a.vx-b.vx)*x+(a.vz-b.vz)*z);
const push=Math.min((.55-d)*.5,h*1.9);
for(const p of [a,b]){
const dir=p===a?-1:1;
p.x=clamp(p.x+dir*x*push,-3.18,3.18);
p.z=p.side*clamp((p.z+dir*z*push)*p.side,.43,7.04);
const bounce=dir*approach*.56;
p.vx+=x*bounce;p.vz+=z*bounce;p.speed=hypot(p.vx,p.vz);
if(approach>1.65&&!p.bump){p.bump=.32;p.stumble=Math.max(p.stumble,.19)}
}
}
teamContact(prev){
if(!this.teamShot)return;
const b=this.ball,s=this.last;
const mate=this.athlete(3*s-this.hitter);
const dx=b.x-prev.x,dz=b.z-prev.z;
const t=clamp(((mate.x-prev.x)*dx+(mate.z-prev.z)*dz)/(dx*dx+dz*dz||1));
const y=mix(prev.y,b.y,t)-mate.body.hop;
if(b.z*s<=0)this.teamShot=false;
if(y<.36||y>1.84||hypot(prev.x+t*dx-mate.x,prev.z+t*dz-mate.z)>(y>1.59?.19:.29))return;
this.teamShot=false;mate.dazed=.78;mate.stumble=.78;
mate.vx*=.18;mate.vz*=.18;
this.teamHits=(this.teamHits||0)+1;
}
pairCourse(p,t,kind,level){
const a=this.athlete(-p.side),b=this.athlete(-2*p.side);
if(!this.soloPair){
const lane=this.rng()<[.48,.67,.87][level]?Math.sign(-a.x-b.x)||1:this.rng()<.5?-1:1;
return {kind,lane};
}
const lead=[0,.09,.16][level],ax=a.x+lead*a.vx,bx=b.x+lead*b.vx;
const centre=clamp((ax+bx)*.5,-2.4,2.4),roll=this.rng();
const gap=Math.abs(ax-bx);
const seam=[.30,.22,.16][level]+.11*clamp((gap-2.45)/1.8);
const straight=seam+[.32,.25,.17][level];
if(roll<straight){
const inside=roll<seam?centre*.75:clamp(t.b.x,-2.48,2.48);
return {kind,lane:inside<0?-.5:.5,inside};
}
const depth=kind==='clear'?5.95:kind==='drop'?1.22:3.50;
const room=(d,u,lane)=>hypot(2.56*lane-u,depth+p.side*(d.z+lead*d.vz));
const space=lane=>Math.min(room(a,ax,lane),room(b,bx,lane));
const favour=clamp((space(1)-space(-1))*.55,-1,1)*[.12,.31,.45][level];
return {kind,lane:(roll-straight)/(1-straight)<.5+favour?1:-1};
}
movePairs(h){
this.coverPair();
const t=this.plan;
for(const p of this.roster){
if(p.bump)p.bump=Math.max(0,p.bump-h);
if(p.dazed>0){
p.dazed=Math.max(0,p.dazed-h);
move(p,0,0,0,32,h);continue;
}
const taking=p===this.receiver;
const auto=this.autoPair||this.autoAll;
const recover=this.autoBase||this.moveChoice&&auto;
if(!p.bot&&(taking||!recover||!auto&&(p.stick.x||p.stick.z))){
this.movePlayer(taking,h,p);continue;
}
if(!taking){
const mate=this.athlete(3*p.side-p.slot);
let base=p.base;
if(mate===this.receiver&&t&&dist(base,t)<1.42)
base={x:t.x>0?-1.52:1.52,z:base.z};
if(this.pairCover===true&&p.bot){
const motion=partnerMotion(this,p);
toward(p,base,Math.min(3.9,motion.top),Math.min(18,motion.accel),h);
}else toward(p,base,3.9,18,h);
continue;
}
const level=this.pairLevel(p);
const motion=partnerMotion(this,p);
const delay=this.legacy?0:motion.delay;
if(!t||this.age<this.react+delay)move(p,0,0,0,19,h);
else{
const dash=this.age<.52&&this.has('dash',p.side);
const pace=1-.14*clamp((this.rally-18)/24);
const speed=this.legacy?pairSpeed[level]*pace:motion.top;
toward(p,t,speed*(dash?1.15:1),this.legacy?pairAccel[level]*pace:motion.accel,h,!!this.hold);
}
if(!t||this.decision?.committed||this.pairCover&&this.cool>0)continue;
const left=t.t-this.age;
if(left<.32&&!this.decision){
const roll=this.rng();
const attack=this.floated?t.b.y>.83&&roll<[.38,.65,.84][level]:
t.b.y>1.72&&roll<[.15,.41,.64][level];
const kind=attack||this.canAttackDrop(t.b)?'smash':roll>.72?'drop':'clear';
this.decision=this.pairCourse(p,t,kind,level);
this.press(kind,p.slot);
}
if(this.hold&&left<=this.windup()+h*.5){
if(left>this.windup()-.045&&t.b.y<1.65&&dist(p,t)>.68)continue;
if(this.canAttackDrop(t.b))this.decision.kind='smash';
this.decision.committed=true;
this.setMove(this.decision.lane,0,p.slot);
this.release(this.decision.kind,p.slot);
this.setMove(0,0,p.slot);
}
}
if(this.teamPlay){
this.separateTeam(this.you,this.mate,h);
this.separateTeam(this.ai,this.rivalMate,h);
}
}
scout(shot){
const lane=Math.abs(this.flight.land.x)>1.42?Math.sign(this.flight.land.x):0;
const depth=shot==='drop'?-1:shot==='clear'?1:0;
const last=this.pattern;
const repeat=lane&&last?.lane&&depth&&depth===-last.depth;
const runs=repeat?Math.min(4,last.runs+1):0;
this.pattern={lane,depth,runs};
const late=clamp((this.rally-14)/14);
const chance=this.level===2?.18+.098*runs+late*.25:.08+.046*runs+late*.15;
this.scoutLean=runs&&this.rng()<chance?clamp((runs+1)/3):0;
}
tightReply(b){
return this.autoRival&&this.level&&(this.scoutLean||this.attackLine)&&this.rally>1&&b.y>1.73&&Math.abs(b.x)>0.68;
}
opening(){
return this.level!==2&&this.rally===1&&this.scores[0]+this.scores[1]<2;
}
receiveShort(r){
const atNet={net:.67,guard:.21,read:.43,rally:.38,rin:.42}[this.rival];
const shift=this.you.z<2.6?-.18:this.you.z>3.65?.24:0;
return r<clamp(atNet+shift,.12,.85)?'drop':'clear';
}
defence(b,r){
if(this.adapts&&this.lastAttack==='smash'&&this.straightRun>=3){
if(this.canDrive(b)&&this.you.z<4.2&&r<.68)return 'smash';
if(r<.85)return this.you.z<2.65?'clear':'drop';
}
const rush=this.you.z+.42*this.you.vz;
if((rush<3.54||this.you.vz< -2.65)&&this.canDrive(b)&&r<(this.level===2?.87:.69))return 'smash';
if(rush>4.08&&r<(this.rival==='net'?.91:.73))return 'drop';
return r<.43?'drop':'clear';
}
rivalShot(b,r){
if(this.canAttackDrop(b))return 'smash';
if(this.rally===1&&this.service==='short'&&this.level>0)return this.receiveShort(r);
if(b.y<.78)return 'clear';
if(this.floated&&r<[.24,.64,.83][this.level])return 'smash';
if(this.dropRead>.5){
if(this.canDrive(b)||b.y>1.9){
if(r<.65)return 'smash';
r=(r-.65)/.35;
}
return r<(this.you.z+this.you.vz*.18<3.1?.8:.2)?'clear':'drop';
}
if(this.adapts&&this.lastAttack==='drop'&&this.straightRun>=3){
if(this.canDrive(b)&&r<.65)return 'smash';
return this.you.z+this.you.vz*.18<3.1?'clear':'drop';
}
if(this.zones&&this.level>0&&r<.63){
const mask=this.claims[1];
if(mask===3&&this.you.z<4.65)return 'clear';
if(mask===12&&this.you.z>2.55)return 'drop';
}
if(this.tour){
if(this.rival==='net')return this.you.z<2.55?'clear':r<.66?'drop':b.y>1.9?'smash':'clear';
if(this.rival==='guard')return r<.58?'clear':r<.85?'drop':'smash';
if(this.rival==='read'&&b.y>1.96&&r<.46)return 'smash';
}
if(this.opening()&&(this.level===0||r>.21))return 'clear';
if(this.tightReply(b))return 'drop';
if(this.autoRival&&this.rally>1){
const deep=this.you.z+this.you.vz*.17;
const repeat=this.runLength>=2;
if(repeat&&this.lastAttack==='clear'&&this.level&&r<(this.rally>14?.84:.38)){
return deep<2.93?'clear':'drop';
}
if(this.level===0){
if(this.rally>5&&b.y>1.9&&r<.52)return 'smash';
}else{
if(b.y>1.94&&this.runLength>=2&&r<.57)return 'smash';
if(deep>4.32&&r<.68)return 'drop';
if(deep<2.52&&r<.73)return 'clear';
if(b.y>1.82&&r<(this.level===2?.56:.38)+(repeat?.19:0))return 'smash';
return r<.78?'drop':'clear';
}
}
if(this.level===0){
if(this.rally>3&&b.y>2.11&&r<.072)return 'smash';
return r<.33?'drop':'clear';
}
if(this.level===2){
const depth=this.you.z+.22*this.you.vz;
if(depth<2.46&&r>.15)return 'clear';
if(depth>4.66&&r>.21)return 'drop';
if(b.y>1.85&&r<.275)return 'smash';
return r<.602?'drop':'clear';
}
if(b.y>1.85&&r<.235)return 'smash';
return r<.555+(this.you.z>4.7?.17:0)?'drop':'clear';
}
reply(f){
const b=this.ball;
if(this.rally===1&&this.service==='short'&&this.level>0){
const kind=this.decision?.kind||this.receiveShort(this.rng());
const net=kind==='drop',opposite=this.you.x>.12?-1:this.you.x<-.12?1:this.rng()<.5?-1:1;
const lane=this.rng()<.74?opposite:-opposite;
const x=lane*(.65+(this.opening()?.54:1.46)*this.rng());
const z=net?(this.opening()?1.72:1.05)+this.rng()*.83:4.91+this.rng()*1.38;
this.launch(-1,b,{x,z},kind,clamp(.42+.54*f),false);return;
}
const braced=this.attack&&this.level>0&&f>.39&&this.ai.speed<3.85;
const stretched=!braced&&(f<.40&&this.ai.speed>3.45||f<.28||this.ai.body.extend>.62)&&
!this.opening()&&(this.runLength<2||f<.24);
if(stretched&&(!this.autoRival||!this.level||f<.31||this.runLength===1&&this.rng()<.37)){
const x=clamp(b.x*.45+(this.rng()-.5)*.83,-1.38,1.38);
this.chance=true;this.ai.stumble=.54;
this.launch(-1,b,{x,z:3.85+this.rng()*.68},'clear',.36,false);
this.ai.brake=.35;return;
}
const kind=f>.27&&b.y>.78?
this.decision?.kind||this.rivalShot(b,this.rng()):'clear';
const projected=this.you.x+(this.level===2?.23*this.you.vx:0);
const predictable=this.autoRival&&this.level&&Math.abs(this.you.x)<.24&&
this.lastAttack==='clear'&&this.runLength>1;
const wide=predictable?Math.sign(b.x)||1:projected>.28?-1:projected<-.28?1:this.rng()>.5?1:-1;
const q=clamp(.28+f*.84);
let lane=this.rng()<[.55,.77,.835][this.level]?wide:-wide;
if(this.zones&&this.level>0&&f>.4&&Math.abs(projected)<1.1){
const pair=(this.claims[1]>>(kind==='drop'?0:2))&3;
if((pair===1||pair===2)&&this.rng()<.7)lane=pair===1?1:-1;
}
const contest=this.autoRival&&!this.opening()&&(this.level>0||this.rally>6);
if(this.dropRead>.5&&f>.32){
if(kind==='drop'&&b.y>.95){
const x=this.rng()<.35?clamp(b.x+(this.rng()-.5)*.5,-2.38,2.38):wide*2.35;
this.launch(-1,b,{x,z:.76+.18*this.rng(),clearance:.062},kind,clamp(q+.15),false);return;
}
if(kind==='clear'&&Math.abs(b.z)<3.9){
const to=this.rng()<.5?{x:wide*2.35,z:6.19,slope:.57,quick:true}:{x:wide*2.2,z:6.19};
this.launch(-1,b,to,kind,q,false);return;
}
}
if(this.adapts&&this.straightRun>=3&&this.lastAttack!=='clear'&&f>.32){
if(kind==='drop'&&b.y>1.08){
this.launch(-1,b,{x:wide*2.35,z:.79+.18*this.rng(),clearance:.062},kind,q,false);return;
}
if(kind==='clear'&&Math.abs(b.z)<3.9){
this.launch(-1,b,{x:wide*2.35,z:6.19,slope:.14},kind,q,false);return;
}
}
if(kind==='drop'&&this.tightReply(b)&&f>.36){
const short={x:Math.sign(b.x)*(2.38+.09*this.rng()),z:.65+.057*this.rng(),
clearance:this.attackLine?.033:.052};
this.launch(-1,b,short,kind,clamp(q+.15),false);return;
}
if(contest&&kind==='smash'&&!this.canPush(b)&&b.y>1.74&&f>.34){
const x=(this.rng()<(this.level===2?.94:.88)?wide:-wide)*(2.23+.25*this.rng());
this.launch(-1,b,{x,z:4.38+this.rng()*1.46,flat:true},kind,clamp(q+.16),false);return;
}
const span=this.level===2?2.15:1.88;
const width=contest?span+this.rng()*(2.43-span):
this.opening()?.72:this.level===0?.53+this.rng()*.88:.85+this.rng()*.98+.16;
const x=lane*width;
if(kind==='smash'&&this.canDrive(b)){
this.launch(-1,b,{x:wide*(1.72+.43*q),z:5.58+.52*q,drive:true},kind,q,false);
return;
}
const z=kind==='clear'?(f<.34?4.12:5.32)+this.rng()*.93:kind==='drop'?(contest?.79:1.16)+this.rng()*.76:3.2+this.rng()*1.64;
if(contest&&this.level&&kind==='drop'&&this.lastAttack==='clear'&&this.runLength>=2){
this.launch(-1,b,{x:wide*2.38,z:.95,clearance:.061},kind,clamp(q+.14),false);return;
}
if(contest&&f>.28&&kind==='clear'&&this.you.z<3.93){
this.launch(-1,b,{x,z:6.28,slope:this.level===2?.12:.20},kind,q,false);return;
}
const error=Math.max(0,.45-f)*[2.1,1.45,.9][this.level];
this.launch(-1,b,{x:x+(this.rng()-.5)*error*2,z:z+(this.rng()-.5)*error*2},kind,q,false);
}
activate(id){
if(!this.activeCards.includes(id))this.activeCards.push(id);
}
outcome(reason){
if(this.shotRisk!==true)return {};
if(reason==='네트'&&this.overhead){
const detail=this.overhead.short?'너무 가파르게 눌렀어요':
this.overhead.low?'타점이 낮았어요':'타점이 빗나갔어요';
return {detail};
}
if(reason==='아웃'){
const gap=gapToLine(this.ball,this.network,this.doubles);
const side=(this.doubles?3.05:half)+cork+(this.network?0:.021)-Math.abs(this.ball.x);
const line=side===gap?'옆선':'뒷선',cm=Math.round(-gap*100);
return {line,detail:line+' '+(cm?cm+'cm':'1cm 미만')+' 밖'};
}
return {};
}
finish(winner,reason) {
this.rounds++;
const bonus=this.has('chain',winner)&&(winner===1?this.combo:this.rivalCombo)===7;
let amount=bonus?2:1;
if(bonus)reason='세 가지 샷 +2';
if(this.has('appeal',-winner)&&!(winner===1?this.rivalSpent:this.spent)){
if(winner===1)this.rivalSpent=true;
else{this.spent=true;if(this.arcade)this.activate('appeal')}
if(this.rng()<.5){amount=0;reason='우기기 성공'}
else reason='우기기 실패';
}
if(this.arcade){
if(bonus&&winner===1)this.activate('chain');
for(const id of this.activeCards){
const record=this.cardStats[id]??={rounds:0,won:0};
record.rounds++;if(winner===1)record.won++;
}
}
if(this.format==='single'&&winner===1&&this.last===1&&this.rally>1&&this.lastKind in this.winners&&reason==='인')
this.winners[this.lastKind]++;
const side=winner===1?0:1;
if(this.zones&&this.rally>1&&this.last===winner&&reason==='인'){
const bit=1<<((this.ball.x>=0?1:0)+(Math.abs(this.ball.z)>=3.35?2:0));
const before=this.claims[side];
const pairBefore=before&(before-1);
if(!(pairBefore&(pairBefore-1))&&!(before&bit)){
const next=before|bit,pair=next&(next-1);
const third=!!(pair&(pair-1));
this.claims[side]=next;
reason=third?'점령 완성  +2':(this.ball.x<0?'왼쪽 ':'오른쪽 ')+(bit<4?'앞':'뒤')+' 점령';
if(third)amount=2;
}
}
if(this.doubles&&winner===this.server&&amount%2)
this.right[side]=winner*3-this.right[side];
this.scores[side]+=amount;
if(amount)this.server=winner;
this.phase='point';this.wait=0;
this.hold=null;this.lastAim=null;this.pending=null;for(const p of this.roster)p.prep=null;
this.end={winner,reason,...this.outcome(reason)};
const [a,b]=this.scores;
this.done=gameOver(this,a,b);
this.emit({type:'point',...this.end,amount,rally:this.rally,done:this.done,p:{...this.ball}});
}
step(h=dt) {
if(this.draft)return;
const paced=this.pairPace&&this.soloPair&&this.guide&&this.phase==='play';
const prior=paced?this.rate():1;
this.advance(h);
if(this.pairPace)this.recoverClock(prior,h);
for(const p of this.roster)if(p.swing?.time!==0)Steps.update(p,this,h);
this.veil=Math.max(0,this.veil-h);
this.graze=Math.max(0,this.graze-h);
}
advance(h) {
this.clock+=h;this.wait+=h;
const p=this.you,c=this.ai;
if(this.doubles&&this.phase==='ready'&&this.serving.bot&&this.wait>.94&&!this.needsCard)
this.press(this.rng()<.74?'drop':'clear',this.serviceSlot);
if(!this.doubles&&!this.network&&(this.phase==='ready'||this.phase==='service')&&(this.duo||this.server===-1)){
const receiver=this.server===1?c:p;
const input=receiver===p?this.input:this.second;
move(receiver,0,this.phase==='ready'?input.z:0,2.32,20,h,2.5,4.66,true);
}
if(this.phase==='ready'||this.phase==='over')return;
if(this.phase==='service'){
const delay=this.shared||this.server===1?.23:.67;
if(this.wait>=delay)this.serve();
else{
const a=this.serving;
a.charge=clamp(this.wait/delay);
if(delay-this.wait<.13){
a.swing??={point:this.servePoint(),wind:.13,kind:this.service,hand:1};
a.swing.time=this.wait-delay;
}
}
return;
}
if(this.phase==='point'){
for(const a of this.roster){
if(a.dazed)a.dazed=Math.max(0,a.dazed-h);
if(a.bump)a.bump=Math.max(0,a.bump-h);
move(a,0,0,0,24,h);
}
if(this.ball.y>cork){
fly(this.ball,h);feathers(this,h);this.ball.y=Math.max(this.ball.y,cork);
}else{
const q=this.skirt;
const angle=Math.min(1,this.wait*9);
q.spin+=q.rate*h;q.rate*=Math.exp(-19*h);
const slope=Math.sin(angle*1.28),pitch=Math.cos(angle*1.28);
q.x=Math.sign(this.ball.vx||1)*slope*.6;q.y=pitch;q.z=this.last*slope*.8;
}
if(this.wait>1.53&&!this.reviewers){
if(this.done)this.phase='over';else this.ready();
}
return;
}
this.cool-=h;this.age+=h;
const {x}=this.input;
const t=this.plan, b=this.ball;
const incoming=this.last===-1;
if(incoming&&this.arcade){
if(this.has('dash')&&this.age<.52&&(x||this.input.z))this.activate('dash');
if(this.has('focus')&&this.scores[0]<=this.scores[1]&&t&&Math.abs(t.t-this.age)<.39)this.activate('focus');
}
if(this.hold){
this.held+=h;
if(!this.shared&&this.held>.135&&!this.read&&t&&t.t-this.age<.55) {
const memory=this.habits[this.hold]||0,guess=this.rng();
const counter=this.hold==='clear'&&memory>=(this.rival==='read'?.4:.77)&&
guess<[.47,.81,.94][this.level];
const lock=!counter&&guess>[.04,.12,.167][this.level]+memory*.71;
const expected=counter?'drop':this.hold;
this.read={lock,counter,expected,kind:this.hold,explicit:Math.abs(x)>.2,dir:Math.abs(x)>.2?Math.sign(x):c.x>.1?-1:1,
depth:expected==='drop'?1.22:expected==='clear'?5.86:3.52};
}
}
if(this.doubles)this.movePairs(h);
else this.movePlayer(incoming,h);
const lean=Math.abs(this.laneRun)>=2?this.laneRun*.21:0;
if(this.duo)this.movePlayer(!incoming,h,c);
if(!this.shared)this.moveRival(c,p,t,h,incoming,lean);
const prev={...b};
fly(b,h);feathers(this,h);
if(this.doubles&&this.teamPlay)this.teamContact(prev);
const crossingPoint=crossing(prev,b);
if(crossingPoint){
const {margin,x}=crossingPoint;
if(margin<.018&&(!this.network||this.shotRisk===true))this.grazeX=x;
if(margin<-.016){
if(this.shotRisk===true){b.x=x;b.y=netHeight(x)+cork+margin}
b.z=this.last*.035;b.vz*=-.09;b.vx*=.12;b.vy=-1;
this.graze=.21;this.finish(-this.last,'네트');return;
}else if(margin<.018){
this.graze=.21;
if(this.shotRisk===true)this.emit({type:'tape',rally:this.rally,side:this.last,p:{x,y:netHeight(x),z:0}});
deflect(b,margin);
this.skirt.wx+=this.last*28;
this.origin={...b};this.originAge=this.age;
this.flight=predict(b);
if(!this.network)this.leaveOut=false;
const next=intercept(this.flight.path,this.doubles?this.receiver:incoming?p:c,this.doubles?this.receiver.bot:!incoming&&!this.shared,
this.doubles?this.pairLevel(this.receiver):this.level);
if(next)next.t+=this.age;
this.plan=next;
this.flight.offset=this.age;
if(this.doubles&&this.pairCover)this.coverPair(true);
if(!this.shared&&!incoming&&next&&c.swing?.time<0){
c.swing.redirect={start:this.age,from:c.swing.point};
c.swing.time=this.age-next.t;c.swing.wind=Math.max(c.swing.wind,-c.swing.time);
}
}
}
if(b.y<=cork){
const f=clamp((prev.y-cork)/(prev.y-b.y));
b.x=mix(prev.x,b.x,f);b.z=mix(prev.z,b.z,f);b.y=cork;
if((this.doubles||!this.network)&&b.z*this.last>=0){this.finish(-this.last,'네트 미통과');return}
const gap=gapToLine(b,this.network,this.doubles),outside=gap<0;
if(!this.network&&this.rally>1&&Math.abs(gap)<.235)
this.lineCall={inside:!outside,cm:Math.round(Math.abs(gap)*100)};
const edge=this.network?cork:cork+.021;
const wrong=this.rally===1&&(Math.abs(b.z)<1.98-edge||b.x*this.court>edge||this.doubles&&Math.abs(b.z)>5.94+edge);
this.finish(outside||wrong?-this.last:this.last,outside?'아웃':wrong?'서비스 폴트':'인');return;
}
if(this.age-this.history.at(-1).t>=.008){
this.history.push({...b,t:this.age});
if(this.history.length>18)this.history.shift();
}
if((incoming||this.shared)&&this.pending){
this.receiver.swing.point=this.future(this.pending.left-h);
if((this.pending.left-=h)<1e-9)this.strike();
}else if(!this.shared&&!incoming&&!this.leaveOut&&!this.decision?.miss&&t&&this.age>=t.t-.115){
const f=fitness(c,b);
const threshold=(this.autoRival?[.21,.125,.067][this.level]:[.21,.167,.105][this.level])+this.pressure*[.76,.61,.46][this.level]
-(this.rival==='guard'?.052:0);
if(!c.swing?.attempt){
const time=Math.max(0,t.t-this.age);
const at={x:c.x+c.vx*time,z:c.z+c.vz*time,side:c.side};
const wait=fitness(at,t.b)<threshold?Math.min(this.attack?.043:.072,.022+.055*dist(at,t)):0;
c.swing={attempt:true,time:this.age-t.t-wait,wind:.115+wait,point:wait?this.future(time+wait):t.b,kind:c.prep};
}
if(c.swing.redirect){
const {start,from}=c.swing.redirect;
const u=clamp((this.age-start)/Math.max(h,t.t-start));
const k=u*u*(3-2*u);
c.swing.point={x:mix(from.x,t.b.x,k),y:mix(from.y,t.b.y,k),z:mix(from.z,t.b.z,k)};
}
if(c.swing.time>=-1e-8){
if(f>=threshold&&Rig.reachable(this,c,b,c.prep))this.reply(f);
else{
this.decision={miss:true};c.prep=null;
c.swing.time=0;c.swing.contact=Rig.contactFrame(this,c);
}
}
}
}
moveRival(c,p,t,h,incoming,lean){
if(incoming){
const commit=this.read?.lock||this.read?.counter;
const bias=this.autoRival&&this.level&&this.rally>=2?this.scoutLean:0;
const base=commit?{x:this.read.dir*1.12,z:-this.read.depth}:
{x:p.x*.125+lean,z:this.rival==='net'?-2.64:this.rival==='guard'?-3.98:-3.57};
if(this.arcShot===true&&this.adapts&&!commit){
const read=this.dropRead;
base.z+=.2+read;
base.x=mix(base.x,p.x*.5,read);
}
if(this.adapts&&this.straightRun>=2&&commit&&!this.read.explicit&&this.read.expected===this.lastAttack){
base.x=clamp((t?.b.x??p.x)*.92,-2.04,2.04);
if(this.lastAttack==='smash')base.z=-3.03;
}
if(bias&&!commit){
base.x-=this.pattern.lane*.79*bias;
base.z+=this.pattern.depth*1.04*bias;
}
if(!commit&&dist(c,base)<.21)move(c,0,0,0,21,h);
else{
const speed=this.autoRival?[3.32,4.32,5.22][this.level]:3.32;
toward(c,base,c.stumble>.2?1.91:commit?3.15:speed,c.brake?9:this.autoRival&&this.level?23:18,h);
}
}else if(this.leaveOut||this.decision?.miss){
move(c,0,0,0,18,h);
}else if(t) {
if(this.age<this.react){
if(this.read)toward(c,{x:this.read.dir*1.56,z:-this.read.depth},3.23,14,h);
else if(this.priorLean&&this.rally>1)toward(c,{x:this.priorLean,z:c.z},2.4,14,h);
else move(c,0,0,0,16,h);
}else{
this.read=null;
const pace=this.autoRival?[1,1.09,1.085][this.level]:this.rival==='guard'?1.073:this.rival==='net'&&t.z>-2.6?1.11:1;
const dash=this.age<.52&&this.has('dash',-1);
const chase=this.autoRival&&this.level;
const brake=!!c.prep&&(!chase||dist(c,t)<.51);
toward(c,t,botSpeed[this.level]*pace*(dash?1.13:1),botAccel[this.level]*(dash?1.24:chase?1.17:1),h,brake);
}
if(this.age>t.t-.34){
if(!this.decision)this.decision={kind:this.rivalShot(t.b,this.rng())};
if(this.canAttackDrop(t.b)&&!c.swing?.attempt)this.decision.kind='smash';
if(this.attack&&this.level>0&&!this.decision.committed&&t.t-this.age<.15){
this.decision={kind:this.defence(t.b,this.rng()),committed:true};
}
c.prep=this.decision.kind;
}
}
}
recoverClock(prior,h){
if(this.phase==='play'&&prior+.60*h<.78)this.pairClock=prior+.60*h;
else if(this.pairClock!==undefined)delete this.pairClock;
}
rate(){
if(this.phase!=='play')return 1;
const slow=this.has('focus')&&this.scores[0]<=this.scores[1];
if(!this.guide&&!slow)return 1;
const paced=this.pairPace===true&&this.soloPair&&this.guide;
const pace=paced?.78:this.doubles?.84:this.shared?.93:this.level===0?.74:this.level===1?.859:1;
let limit=pace;
const recovery=this.clearTempo;
if(recovery&&this.guide&&this.ball&&recovery.rate<pace){
const depth=Math.log(pace/recovery.rate)*recovery.weight;
const horizontal=hypot(this.ball.vx,this.ball.vz);
if(depth>0&&horizontal>0){
const t=clamp(Math.log(recovery.horizontal/horizontal)/(2*depth));
limit=pace*Math.exp(-depth*(1-t*t*(3-2*t)));
}
}
if(paced&&this.pairClock!==undefined)limit=Math.min(limit,this.pairClock);
if((!this.shared&&this.last===1)||!this.plan)return limit;
const delta=this.plan.t-this.age;
if(paced){
const start=.42+.10*(recovery?.weight||0);
const focus=clamp((start-delta)/.28);
return Math.min(limit,mix(pace,.5712,focus*focus*(3-2*focus)));
}
const focus=clamp((.39-Math.abs(delta))/ .25);
const assist=this.doubles?.32:this.shared?.27:this.level===0?.47:this.level===1?.381:.17;
return Math.min(limit,pace*(1-focus*(slow?Math.min(.54,assist+.115):assist)));
}
}
let portable;
function replayRules(){
return portable??=rules((...values)=>{
let length=0;
for(const x of values)length+=x*x;
return Math.sqrt(length);
});
}
return {grip,dt,drag,fly,transport,predict,solve,fitness,station,intercept,netHeight,Match,clamp,mix,dist,replayRules,configureOffline,matchLengths,targetOf,scoreCap,gameOver};
})(Math.hypot);
const Netplay=(()=>{
'use strict';
const R=Rally;
const version=11, tickMs=5, leadLimit=48;
const capabilities=Object.freeze({serveAim:true,straightAim:true,shotRisk:true,frontPush:true,inputTiming:true,scoreChoice:true,clearFlight:true,clearLoft:true,frontLift:true,pairCover:true,moveChoice:true,arcShot:true,softDrop:true});
const strokes=['clear','drop','smash'];
const codePattern=/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
function clean(value,max=40){
if(typeof value!=='string')return '';
return Array.from(value.replace(/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f]/gu,'').trim()).slice(0,max).join('');
}
function profile(value){
const name=clean(value?.name,12);
return name&&typeof value.id==='string'&&/^[a-f0-9]{32}$/.test(value.id)?{id:value.id,name}:null;
}
function layout(m){
const humans=m.mode==='team'?[1,2]:m.mode==='pairs'?[1,-1]:
m.mode==='three'?[1,-1,2]:m.mode==='four'?[1,-1,2,-2]:null;
const length=m.scoreChoice===true&&R.matchLengths.includes(m.targetPoints)?{targetPoints:m.targetPoints}:{};
const movement=m.moveChoice===true&&typeof m.autoAll==='boolean'?{autoAll:m.autoAll}:{};
return {humans,...length,...movement,level:[0,1,2].includes(m.level)?m.level:1,...(humans&&m.teamPlay===true?{teamPlay:true}:{})};
}
function create(seed,server=1,emit,{humans,level=1,teamPlay=false,serveAim=false,straightAim=false,shotRisk=false,frontPush=false,targetPoints,clearFlight=false,clearLoft=false,frontLift=false,pairCover=false,moveChoice=false,arcShot=false,softDrop=false,autoAll=false}={}){
const g=new R.Match(emit);
Object.defineProperty(g,'network',{value:true});
if(R.matchLengths.includes(targetPoints))g.targetPoints=targetPoints;
if(serveAim)g.serveAim=true;
if(straightAim)g.straightAim=true;
if(shotRisk===true)g.shotRisk=true;
if(shotRisk===true&&frontPush===true)g.frontPush=true;
if(pairCover===true&&straightAim===true&&humans)g.pairCover=true;
if(clearFlight===true)g.clearFlight=true;
if(clearFlight===true&&clearLoft===true)g.clearLoft=true;
if(g.clearLoft&&frontLift===true)g.frontLift=true;
if(g.frontLift&&arcShot===true)g.arcShot=true;
if(shotRisk===true&&softDrop===true)g.softDrop=true;
if(moveChoice===true){
g.moveChoice=true;g.autoBase=g.autoAll=autoAll===true;
}
g.reset(humans?'doubles':'duo');if(humans){g.humans=humans;g.level=level;g.teamPlay=teamPlay===true}g.server=server;g.ready();g.seed=seed;
g.rng=()=>((g.seed=Math.imul(g.seed,1664525)+1013904223>>>0)/4294967296);
return g;
}
function augment(g){
g.augmented=true;g.ready();
}
function pick(g,choices){
if(!g.draft||choices.length!==2||!g.draft.every((offer,i)=>offer.includes(choices[i])))return false;
g.cards.push(choices[0]);g.rivalCards.push(choices[1]);g.draft=null;
return true;
}
function apply(g,a){
if(g.draft)return;
const {op,side,kind}=a;
if(op==='move'){g.setMove(Math.sign(side)*a.x,Math.sign(side)*a.z,side);return}
if(op==='down'&&(g.phase==='play'||g.phase==='ready'))g.press(kind,side,a.drive===true);
if(op==='up')g.release(kind,side);
if(op==='cancel'&&g.hold&&side===(g.doubles?g.owner:-g.last)){g.hold=null;g.receiver.prep=null}
}
const inRally=g=>g.phase==='service'||g.phase==='play';
function neutral(g){
g.setMove(0,0);g.setMove(0,0,-1);
if(g.doubles){g.setMove(0,0,2);g.setMove(0,0,-2)}
if(g.hold&&!g.receiver.bot)apply(g,{op:'cancel',side:g.doubles?g.owner:-g.last});
}
function pack(g){
const {flight,rng,emit,history,...data}=g;
data.history=history.map(({x,y,z,t})=>({x,y,z,t}));
return data;
}
function restore(data,rules=R){
const g=Object.assign(create(data.seed),JSON.parse(JSON.stringify(data)));
if(rules!==R)Object.setPrototypeOf(g,rules.Match.prototype);
if(g.ball)g.flight={...rules.predict(g.origin||g.ball),offset:g.originAge||0};
return g;
}
const fields={
game:'clock wait age phase rounds rally server last owner hitter serviceSlot targetPoints doubles shotRisk clearFlight graze grazeX attack done clearLoft',
body:'support swingLeg drive sway hip torso look lookUp vx vz load coil low extend dx dz backhand bounce down air hop landing landTime split',
foot:'k x z yaw lift pitch solePitch',
player:'side slot x z vx vz run stride charge bot dazed bump',
swing:'kind time q hand power wind overhead push block shot drive',
skirt:'x y z wx wy wz spin rate',
ball:'x y z vx vy vz kAir clearFlight',
point:'x y z'
};
for(const k in fields)fields[k]=fields[k].split(' ');
function picture(g){
const number=v=>Math.round(v*1000)/1000;
const pick=(keys,p)=>p&&keys.map(k=>{
const v=p[k];
return typeof v==='number'?number(v):typeof v==='string'||typeof v==='boolean'?v:null;
});
const xyz=p=>pick(fields.point,p);
const actor=p=>{
const b=p.body,s=p.swing,c=s?.contact;
return [pick(fields.player,p),pick(fields.body,b),b.feet.map(f=>[...pick(fields.foot,f),!!f.step]),
b.flight&&[number(b.flight.height),!!b.flight.directed],
s&&[pick(fields.swing,s),xyz(s.point),s.velocity?.map(number),
c&&[c.origin.map(number),c.head.map(number)]]];
};
return {pose:pick(fields.game,g),scores:g.scores.slice(),right:g.right?.slice(),
actors:g.roster.map(actor),skirt:pick(fields.skirt,g.skirt),ball:pick(fields.ball,g.ball),
plan:g.plan&&[number(g.plan.t),xyz(g.plan.b)],winner:g.end?.winner};
}
function readPicture(data,seats){
const read=(keys,values)=>{
const out={};
keys.forEach((key,i)=>{if(values[i]!=null)out[key]=values[i]});
return out;
};
const actor=([p,b,feet,jump,sw])=>{
const body=read(fields.body,b);
body.feet=feet.map(row=>({...read(fields.foot,row),step:row[fields.foot.length]}));
if(jump)body.flight={height:jump[0],directed:jump[1]};
const swing=sw&&{...read(fields.swing,sw[0]),point:read(fields.point,sw[1]),velocity:sw[2],
contact:sw[3]&&{origin:sw[3][0],head:sw[3][1]}};
return {prep:null,...read(fields.player,p),body,swing,stick:{x:0,z:0}};
};
const g=Object.assign(Object.create(R.Match.prototype),read(fields.game,data.pose));
[g.you,g.ai,g.mate,g.rivalMate]=data.actors.map(actor);
Object.assign(g,{humans:seats,right:data.right,scores:data.scores,skirt:read(fields.skirt,data.skirt),
ball:data.ball&&read(fields.ball,data.ball),plan:data.plan&&{t:data.plan[0],b:read(fields.point,data.plan[1])},
end:data.winner?{winner:data.winner}:null,history:[],input:{x:0,z:0},second:{x:0,z:0},
format:g.doubles?'doubles':'duo',network:true,cards:[],rivalCards:[],court:1});
return g;
}
const tickOf=g=>Math.round(g.clock/R.dt);
const order=(a,b)=>a.t-b.t||b.side-a.side||a.n-b.n;
class Prediction {
constructor(side){
this.side=side;this.seq=0;this.rtt=50;this.local=[];
this.played=new Set();this.way=[];this.news=[{at:-Infinity,late:-4}];
}
impact(e,round){
const key=round+'/'+e.rally+'/'+e.side+'/'+(e.type||'hit');
if(this.played.has(key))return false;
this.played.add(key);return true;
}
sync(frame,now){
const reset=this.frame?.epoch!==frame.epoch;
if(reset&&frame.tick===0)this.played.clear();
if(reset)this.seen=null;
this.frame=frame;this.time=now;
this.index=frame.game.humans?.indexOf(this.side)??(this.side===1?0:1);
const ack=frame.ack[this.index];
this.seq=reset?ack:Math.max(this.seq,ack);
this.local=this.local.filter(a=>a.n>ack&&a.epoch===frame.epoch);
this.actions=frame.future;
this.rewind();
}
rewind(){
this.g=restore(this.frame.game);this.tick=this.frame.tick;
const n=tickOf(this.g);this.way=this.way.filter(p=>p.n<n);this.keep();
this.queue=[...this.actions,...this.local].sort(order);
}
accept(a){
if(a.side!==this.side&&this.seen!=null){
const {news}=this;news.push({at:this.time,late:this.seen-a.t});
while(news.length>24&&news[0].at<this.time-8000)news.shift();
}
const old=a.side===this.side?this.local.find(x=>x.n===a.n):null;
if(old)this.local.splice(this.local.indexOf(old),1);
this.actions.push(a);
if(old&&old.t===a.t&&!!old.drive===!!a.drive)return;
if(a.t<=this.tick||old){this.rewind();return}
this.queue.push(a);this.queue.sort(order);
}
sample(now){
const ahead=Math.min(205,32+this.rtt);
const steps=Math.floor((Math.max(0,now-this.time)+ahead)/tickMs);
const end=this.frame.tick+Math.min(steps,this.frame.game.phase==='ready'?540:180);
while(this.tick<end&&!this.g.draft&&this.g.phase!=='over'){
if(this.g.phase==='point'&&(this.frame.game.phase!=='point'||this.g.wait>=1.52))break;
++this.tick;
while(this.queue.length&&this.queue[0].t<=this.tick)apply(this.g,this.queue.shift());
this.step();
}
return this.g;
}
step(){this.g.step();this.keep()}
keep(){
const {ball,skirt}=this.g,n=tickOf(this.g),way=this.way;
if(!ball||way.length&&way.at(-1).n!==n-1)way.length=0;
if(ball)way.push({n,ball:{...ball},skirt:{...skirt}});
if(way.length>96)way.shift();
}
show(g){
const r=this.g,over=r.phase==='point',lead=Math.min(205,32+this.rtt)/tickMs;
this.seen=this.tick-lead;
if(!r.ball||r.phase!=='play'&&!over){this.wait=null;return g}
const now=tickOf(r),age=Math.round((r.age+(over?r.wait:0))/R.dt),id=[r.rounds-Number(over),r.rally,r.last].join();
const w=this.wait?.id===id?this.wait:this.wait={id,now:now-age,at:now-age,lag:0,wind:22,goals:[],late:Infinity};
if(r.doubles?r.owner===this.side:r.last!==Math.sign(this.side)){Object.assign(w,{now,at:now,lag:0});return g}
const passed=Math.max(0,now-w.now);
if(r.doubles&&!r.humans.includes(r.owner))w.goals=[];
else if(!over&&w.late){
const slack=Math.max(-6,Math.min(2,Math.max(...this.news.map(k=>k.late))+2)),most=Math.max(0,Math.min(lead+slack-11,(this.rtt-66)*.6));
const floor=r.flight.path.length*2+(r.flight.offset||0)/R.dt,meet=r.plan?r.plan.t/R.dt:floor,early=meet-Math.min(24,.15*meet);
const press=r.hold?age-r.held/R.dt:null;if(!r.hold||r.held<=.13)w.wind=r.windup()/R.dt;
const short=Math.max(0,most+11-w.wind);w.goals=[[short,early+short]];
if(r.hold)w.goals.push([most,Math.max(early,press+43)+most,press+43>early]);
w.late=Math.max(floor-meet<20?0:meet+18,floor-3*Math.max(w.lag,r.hold?most:short));
}
if(w.at-now+age>=w.late){w.goals=[];w.late=0}
const pace=passed*Math.max(0,Math.min(1,(age-12)/20));
let lag=w.goals.length?w.lag:Math.max(0,w.lag-passed/2);
for(const [goal,by,last] of w.goals){
const more=goal-w.lag,left=Math.max(0,by-age);
lag=Math.max(lag,w.lag+pace*Math.min(.5,last?(more-left/2)/Math.max(1,passed):more/Math.max(1,left+passed)));
}
const at=Math.min(now,Math.max(w.at,now-lag));
Object.assign(w,{now,at,lag:now-at});
if(at===now)return g;
const way=this.way,back=Math.max(0,at-way[0].n),i=Math.floor(back),a=way[i],b=way[i+1]||a;
const between=(p,q)=>{
const o={...p};
for(const k in o)if(typeof o[k]==='number')o[k]+=(q[k]-o[k])*(back-i);
return o;
};
const history=[];
for(let j=i;j>=0&&way[j].n>=now-age&&history.length<18;j-=2)history.unshift({...way[j].ball,t:(age-at+way[j].n)*R.dt});
return Object.assign(Object.create(g),{behind:(now-at)*R.dt,ball:between(a.ball,b.ball),skirt:between(a.skirt,b.skirt),history});
}
input(op,fields){
const a={op,...fields,side:this.side,t:this.tick+1,n:++this.seq,epoch:this.frame.epoch};
this.local.push(a);this.queue.push(a);this.queue.sort(order);
return a;
}
}
function turn(p){
if(!p)return p;
const q={...p};
for(const k of ['x','z','vx','vz','wx','wz','dx','dz','side','driftX','driftZ'])
if(k in q)q[k]=-q[k];
return q;
}
const vec=([x,y,z])=>[-x,y,-z];
function player(p,flip){
if(!flip)return p;
const v=turn(p),b=v.body=turn(p.body);
b.flight=turn(b.flight);b.feet=b.feet.map(f=>turn(f));
if(p.swing){
const s=v.swing={...p.swing,point:turn(p.swing.point)};
if(s.contact)s.contact={origin:vec(s.contact.origin),head:vec(s.contact.head)};
if(s.velocity)s.velocity=vec(s.velocity);
}
return v;
}
function event(e,side){
const mine=e.slot===side;
side=Math.sign(side);
const out={...e,p:side===1?e.p:turn(e.p)};
if(e.slot)out.slot=mine?1:e.slot*side>0?2:e.slot*side;
if(e.side)out.side*=side;
if(e.winner)out.winner*=side;
return out;
}
class View extends R.Match {
constructor(side,looks){
super();this.format='online';this.network=true;this.slot=side;this.seat=Math.sign(side);this.looks=looks;
}
target(kind,aim,b,q,depth){
const straight=this.straightAim===true&&!(this.doubles&&this.receiver?.bot);
if(this.seat===-1&&Math.abs(aim)<=.22&&!straight)aim=this.ai.x<-.1?1:-1;
return super.target(kind,aim,b,q,depth);
}
project(g,confirmed){
if(g.phase!==confirmed.phase&&['point','over','ready'].includes(g.phase))
g=restore(confirmed);
const s=this.seat,flip=s===-1;
for(const k of ['clock','wait','age','rally','targetPoints','phase','held','cool','whiffed','service','serveAim','straightAim','shotRisk','frontPush','clearFlight','clearLoft','frontLift','arcShot','softDrop','moveChoice','autoAll','autoBase','course','driveServe','rounds','best','done','lineCall','fastest','react','seed','draft','reviewers','teamPlay','covered','teamHits','covers','floated'])
this[k]=g[k];
this.doubles=g.doubles;
const actual=this.shotRisk===true?confirmed:g;
let ripple=Math.max(0,actual.graze-Math.max(0,g.clock-actual.clock));
const expiry=actual.graze>0?Math.round((actual.clock+actual.graze)/R.dt):null;
if(this.shotRisk===true&&!this.replaying&&expiry!==null&&expiry===this.rippleEnd)
ripple=Math.min(this.graze,ripple);
this.rippleEnd=expiry;this.graze=ripple;
this.grazeX=actual.grazeX==null?undefined:s*actual.grazeX;
this.attackDrop=actual.attackDrop&&actual.rally===g.rally;
this.overhead=actual.rally===g.rally&&actual.overhead;
if(this.shotRisk===true)this.floated=actual.rally===g.rally&&actual.floated;
this.court=s*g.court;
if(g.doubles){
this.mate??={};this.rivalMate??={};
const slots=[this.slot,-s,3*s-this.slot,-2*s];
const local=id=>[1,-1,2,-2][slots.indexOf(id)];
this.serviceSlot=local(g.serviceSlot);this.owner=local(g.owner);this.hitter=g.hitter&&local(g.hitter);
this.right=(flip?[...g.right].reverse():g.right).map(local);
for(const [i,p] of this.roster.entries()){
const slot=slots[i],v=player(g.athlete(slot),flip);
const sw=p.swing;
Object.assign(p,v,{slot:local(slot),bump:v.bump||0,dazed:v.dazed||0,stick:flip?turn(v.stick):v.stick,
outfit:this.looks[g.humans.indexOf(slot)],label:this.names?.[g.humans.indexOf(slot)]});
if(v.swing)p.swing=!this.replaying&&sw&&sw.time<0&&v.swing.time<0?Object.assign(sw,v.swing):{...v.swing};
}
}
this.attack=g.attack;this.augmented=g.augmented;this.proc=g.proc;
this.cards=flip?g.rivalCards:g.cards;this.rivalCards=flip?g.cards:g.rivalCards;
this.spent=flip?g.rivalSpent:g.spent;this.rivalSpent=flip?g.spent:g.rivalSpent;
this.server=s*confirmed.server;this.last=g.last&&s*g.last;
this.scores=flip?[...confirmed.scores].reverse():confirmed.scores;
this.end=actual.end&&{...actual.end,winner:actual.end.winner*s};
this.ball=flip?turn(g.ball):g.ball;this.behind=g.behind;
const skirt=flip?turn(g.skirt):g.skirt;
this.skirt={...skirt,axis:R.transport(skirt,g.phase==='ready'?undefined:this.skirt.axis)};
this.history=flip?g.history.map(turn):g.history;
if(this.source!==g.flight){
this.source=g.flight;
this.flight=flip&&g.flight?{path:g.flight.path.map(turn),land:turn(g.flight.land),offset:g.flight.offset}:g.flight;
}
this.plan=flip&&g.plan?{...turn(g.plan),b:turn(g.plan.b)}:g.plan;
this.input=g.doubles?this.you.stick:flip?turn(g.second):g.input;
this.lastAim=flip?turn(g.lastAim):g.lastAim;
this.hold=this.myTurn&&this.last===-1?g.hold:null;
this.pending=this.myTurn&&this.last===-1?g.pending:null;
if(!g.doubles)for(const [i,p] of [this.you,this.ai].entries()){
const v=player((i===0)!==flip?g.you:g.ai,flip);
const sw=p.swing;
Object.assign(p,v,{outfit:this.looks[i]});
if(v.swing)p.swing=!this.replaying&&sw&&sw.time<0&&v.swing.time<0?Object.assign(sw,v.swing):{...v.swing};
}
if(this.shotRisk===true&&g.rally!==actual.rally){
this.proc=null;
const hitter=g.doubles?this.athlete(this.hitter):this.last===1?this.you:this.ai;
if(hitter?.swing){
delete hitter.swing.block;
delete hitter.swing.push;
delete hitter.swing.overhead;
}
}
return this;
}
}
return {turn,player,inRally,clean,profile,layout,create,augment,pick,apply,neutral,pack,restore,picture,readPicture,Prediction,View,event,order,version,capabilities,codePattern,tickMs,leadLimit,strokes};
})();
const keymap={Space:'clear',KeyZ:'clear',KeyX:'drop',KeyC:'smash',KeyJ:'clear',KeyK:'drop',KeyL:'smash'};
const movement=[['KeyW','ArrowUp'],['KeyA','ArrowLeft'],['KeyS','ArrowDown'],['KeyD','ArrowRight']];
const directions=new Set(movement.flat());
const shotKey=key=>Object.hasOwn(keymap,key);
const known=key=>directions.has(key)||shotKey(key)||key==='KeyR'||key==='KeyG';
const defaultSeed=310319;
function generator(seed){
let state=seed>>>0;
return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
}
function preparePlayer(world,p){
const rig=Posture.pose(world,p);
p.swing??=null;
if(p.swing){p.swing.contact??=null;p.swing.velocity??=null}
p.pose={
pelvis:rig.center,head:rig.chest(0,.658,-.037),shoulder:rig.shoulder,
ankles:rig.feet.map(f=>f.foot),right:rig.R,up:rig.spine,back:rig.B,
hips:[rig.waist(-.103,-.03,0),rig.waist(.103,-.03,0)],
sole:rig.feet.map(f=>f.sole),reach:rig.reach,follow:rig.follow,high:rig.high
};
return p;
}
function decode(picture,local,side=1){
const world=Netplay.readPicture(picture,[1,-1]);
world.scores=world.scores.slice();
if(local){
world.network=!!local.network;world.format=local.format;
world.you.prep=world.network&&side===-1?null:local.you.prep;
world.ai.prep=world.network&&side===1?null:local.ai.prep;
}
for(const p of [world.you,world.ai])preparePlayer(world,p);
if(side===-1){
[world.you,world.ai]=[Netplay.player(world.ai,true),Netplay.player(world.you,true)];
for(const p of [world.you,world.ai]){
const q=p.pose,flip=v=>[-v[0],v[1],-v[2]];
for(const k of ['pelvis','head','shoulder','right','up','back'])q[k]=flip(q[k]);
for(const k of ['hips','ankles','sole'])q[k]=q[k].map(flip);
}
world.last=-(world.last||0);world.server=-world.server;
world.scores.reverse();
world.ball=Netplay.turn(world.ball);world.skirt=Netplay.turn(world.skirt);
if(world.plan)world.plan.b=Netplay.turn(world.plan.b);
}
const players=[world.you,world.ai];
const incoming=world.phase==='play'&&world.last===-1,server=world.server===-1?players[1]:players[0];
const hand={x:server.x-.14*server.side,y:1.1,z:server.z-.61*server.side,vx:0,vy:0,vz:0};
const dest=world.phase==='play'&&world.plan;
const station=dest&&Rally.station(dest.b,incoming?players[0]:players[1]);
const plan=dest?{...dest.b,eta:dest.t-world.age,
footX:local?.plan?side*local.plan.x:station.x,footZ:local?.plan?side*local.plan.z:station.z}:null;
const target=incoming?plan:null;
const serving=world.phase==='service';
const serveEta=serving?Math.max(0,(world.network||world.server*side===1?.23:.67)-(local?.wait??world.wait)):0;
const serveKind=serving?(local?.service??server.swing?.kind??null):null;
return {
time:world.clock,tick:Math.round(world.clock/Rally.dt),phase:world.phase,
rally:world.rally,last:world.last||0,score:world.scores,winner:picture.winner?picture.winner*side:0,
reason:local?.end?.reason??'',assist:!!local?.autoMove,done:!!world.done,
ball:world.ball||hand,players,target,plan,serveEta,serveKind,skirt:world.skirt,age:world.age,
incoming,canHit:false,shot:local?.lastKind??null,server:world.server??1,
pending:false,queued:null,held:null,rate:1
};
}
function strings(e,actor){
const defence=['body','back','fore'].includes(e.defence)?e.defence:null;
const speed=Math.hypot(actor?.vx||0,actor?.vz||0);
const rush=Math.max(0,Math.min(1,(speed-1.85)/4.25));
const bed=Math.max(0,Math.min(1,(e.q||0)-rush*(e.jump?.026:defence?.044:.083)));
const centre=e.type==='hit'&&['clear','smash','drop'].includes(e.kind)&&!e.floated&&
bed>=(defence?.85:e.kind==='smash'?(e.jump?.945:.958):.946);
return {centre,defence,bed};
}
const duelRules=Object.freeze({
straightAim:true,serveAim:true,shotRisk:true,frontPush:true,clearFlight:true,clearLoft:true,
frontLift:true,arcShot:true,softDrop:true,moveChoice:true,autoAll:true,targetPoints:7
});
const duelOver=(a,b)=>Math.max(a,b)>=7||(Math.max(a,b)>=5&&Math.abs(a-b)>=2);
function create(options={}){
const recording=options.recording||null;
const seed=(recording?.seed??options.seed??defaultSeed)>>>0;
const level=recording?.level??([0,1,2].includes(options.level)?options.level:1);
const duel=recording?.duel??options.duel===true;
const seat=side=>side===1?seats[0]:seats[1];
const seats=[1,-1].map(side=>({side,held:new Set(),assist:options.assist!==false}));
let match,tick,debt,packet,pressed,request,startAssist,inputLog,cursor,lastEvent,contact;
let disguised=false;
const lateSwitch=recording?recording.lateSwitch===true:true;
function event(e){
lastEvent={type:e.type,kind:e.kind??'',side:e.side??0,tick,
speed:e.speed??0,quality:e.q??0,jump:!!e.jump,early:!!e.early,shot:e.shot??e.kind??'',drive:!!e.drive};
if(e.type==='hit'){
Object.assign(lastEvent,strings(e,e.side===1?match.you:match.ai));
contact=lastEvent;
}
}
function invalidate(){
packet=null;
for(const s of seats)s.cached=null;
}
function begin(){
tick=0;debt=0;invalidate();inputLog=[];cursor=0;
pressed=null;request=null;lastEvent=null;contact=null;disguised=false;
for(const [i,s] of seats.entries()){
s.held.clear();
if(recording)s.assist=recording.assist[i];
}
startAssist=seats.map(s=>s.assist);
if(duel){
match=Netplay.create(seed,1,event,duelRules);
match.autoAll=seat(-1).assist;
}else{
match=new Rally.Match(event,generator(seed));
Rally.configureOffline(match,7);
match.autoMove=seat(1).assist;match.level=level;match.reset('single');
}
match.movePlayer=moveActor;
}
function steer(s){
const [up,left,down,right]=movement.map(pair=>Number(pair.some(code=>s.held.has(code))));
match.setMove((right-left)*s.side,(down-up)*s.side,s.side);
}
function release(){
if(match.hold)match.release(request||match.hold,-match.last);
request=null;pressed=null;
}
function accept(code,down,side){
const s=seat(side);
if(!known(code)||s.held.has(code)===down||(!duel&&side!==1)||(duel&&code==='KeyR'))return false;
if(!duel&&down&&(code==='KeyR'||(match.phase==='point'&&shotKey(code)&&match.wait>.32))){
begin();
if(code==='KeyR')return true;
}
if(!recording&&options.record!==false)inputLog.push([tick,code,Number(down),side]);
invalidate();
if(down)s.held.add(code);else s.held.delete(code);
if(directions.has(code)){steer(s);return true}
const incoming=match.phase==='play'&&match.last===-side;
if(code==='KeyG'&&down){
s.assist=!s.assist;
if(!duel)match.autoMove=s.assist;
else if(incoming)match.autoAll=s.assist;
if(incoming&&!s.assist&&request){
request=null;
if(!pressed)release();
}
return true;
}
if(!shotKey(code))return true;
const kind=keymap[code];
if(down){
if(match.phase==='ready'){
if(match.server===side)match.press(kind,side);
return true;
}
if(!incoming||match.pending||match.cool>0)return true;
if(s.assist&&request){
if(match.hold!==kind){
if(lateSwitch)disguised=true;
else {match.hold=match.receiver.prep=kind;if(kind==='smash')match.prepareSmash()}
}
}else match.press(kind,side);
if(!match.hold)return true;
pressed=code;
if(s.assist)request=kind;
}else if(pressed===code&&incoming){
pressed=null;
if(!s.assist||!match.plan||match.plan.t-match.age<=match.windup()||match.canHit(request||match.hold))release();
}
return true;
}
function key(code,down,side=1){
if(recording||(side!==1&&side!==-1)||typeof code!=='string')return false;
return accept(code,!!down,side);
}
function clearSeat(side){
const s=seat(side);
s.held.clear();match.setMove(0,0,side);
if(match.phase==='play'&&match.last===-side&&match.hold){
match.hold=null;match.receiver.prep=null;match.lastAim=null;
request=null;pressed=null;
}
invalidate();
}
function cancel(side=1){
if(recording||(side!==1&&(!duel||side!==-1)))return false;
if(options.record!==false)inputLog.push([tick,'Cancel',0,side]);
clearSeat(side);
return true;
}
function source(){
while(recording&&cursor<recording.inputs.length&&recording.inputs[cursor][0]===tick){
const [,code,down,side]=recording.inputs[cursor++];
if(code==='Cancel')clearSeat(side);else accept(code,!!down,side);
}
}
function moveActor(incoming,h,p=this.you){
const s=seat(p.side),input=p.side===1?this.input:this.second;
const direct=(input.x||input.z)&&!(incoming&&(request||match.hold||match.pending));
const auto=s.assist&&!direct;
const originalMove=this.autoMove,originalAll=this.autoAll;
if(duel)this.autoAll=auto;else this.autoMove=auto;
try{return Rally.Match.prototype.movePlayer.call(this,incoming,h,p)}
finally{this.autoMove=originalMove;this.autoAll=originalAll}
}
function advance(){
if(request&&match.hold){
const eta=match.plan?match.plan.t-match.age:0;
if(eta<=match.windup()+Rally.dt*.5&&(match.canHit(request)||eta<-.11||!match.plan))release();
}
const phase=match.phase;
tick++;
match.step();
if(duel){
if(match.phase==='point'&&phase!=='point')match.done=duelOver(...match.scores);
if(match.last)match.autoAll=seat(-match.last).assist;
}
if(match.phase!=='play'||(!match.hold&&!match.pending)){
pressed=null;request=null;
}
if(phase==='point'&&match.phase==='ready'){
for(const s of seats){s.held.clear();match.setMove(0,0,s.side)}
contact=null;lastEvent=null;
}
invalidate();
}
function picture(){return Netplay.picture(match)}
const eventView=(e,side)=>e&&({...e,side:e.side?e.side*side:0});
const rate=()=>duel?Rally.dt/.005:match.rate();
function frame(side=1){
if(side!==1&&side!==-1)throw RangeError('Expected side +1 or -1');
const s=seat(side);
if(s.cached)return s.cached;
const f=decode(packet??=picture(),match,side);
f.time=match.clock;f.tick=tick;f.rate=rate();f.assist=s.assist;
f.canHit=f.incoming&&!!match.canHit();f.pending=f.incoming&&!!match.pending;
f.queued=f.incoming?request:null;f.held=f.incoming?match.hold:null;
f.event=eventView(lastEvent,side);f.hit=eventView(contact,side);f.speed=contact?.speed||0;
f.shot=contact?.kind??null;
const input=side===1?match.input:match.second;
f.input={x:side*input.x||0,z:side*input.z||0};f.replay=!!recording;f.duel=duel;
f.ended=!!recording&&tick>=recording.ticks;
f.done=!!match.done;
f.wait=match.wait;
if(f.plan)f.plan.eta=match.plan.t-match.age;
return s.cached=f;
}
function step(deltaSeconds){
if(!Number.isFinite(deltaSeconds)||deltaSeconds<=0)return frame();
debt=Math.min(debt+deltaSeconds,.25);
while(!(recording&&tick>=recording.ticks)){
if(match.phase==='point'&&(!duel||match.done)&&match.wait>=1.4){debt=0;break}
const cost=Rally.dt/rate();
if(debt+1e-12<cost)break;
debt-=cost;advance();source();
}
return frame();
}
function tape(){
return {version:1,seed,assist:startAssist.slice(),duel,level,ticks:tick,...(disguised?{lateSwitch:true}:{}),
inputs:(recording?recording.inputs.slice(0,cursor):inputLog).map(row=>row.slice())};
}
function pack(side=1){
const f=frame(side);
const flags=(f.duel?1:0)|(f.assist?2:0)|(f.canHit?4:0)|(f.pending?8:0)|(f.replay?16:0)|(f.ended?32:0);
const own=f.players[0].prep,other=f.players[1].prep;
return [2,side,packet,flags,f.time,f.wait,f.rate,f.reason,f.queued,f.held,f.input.x,f.input.z,
own,other,f.serveKind,f.plan&&[f.plan.eta,f.plan.footX,f.plan.footZ],writeEvent(f.hit),
f.event&&f.event.type==='hit'?0:writeEvent(f.event)];
}
function reset(){begin();source();return frame()}
begin();source();
return {step,key,cancel,reset,frame,picture,pack,tape};
}
function replay(tape){
if(!tape||tape.version!==1||!Number.isSafeInteger(tape.ticks)||tape.ticks<0||!Array.isArray(tape.inputs)||
![0,1,2].includes(tape.level)||typeof tape.duel!=='boolean'||!Number.isInteger(tape.seed)||
!Array.isArray(tape.assist)||tape.assist.length!==2||!tape.assist.every(a=>typeof a==='boolean'))throw TypeError('Invalid rally tape');
let previous=0;
for(const item of tape.inputs){
if(!Array.isArray(item)||item.length!==4||!Number.isInteger(item[0])||item[0]<previous||item[0]>tape.ticks||
typeof item[1]!=='string'||(!known(item[1])&&item[1]!=='Cancel')||item[1]==='KeyR'||(item[2]!==0&&item[2]!==1)||
(item[3]!==1&&!(tape.duel&&item[3]===-1)))throw TypeError('Invalid rally input');
previous=item[0];
}
return create({recording:tape});
}
function writeEvent(e){
return e&&[e.type,e.kind,e.side,e.tick,e.speed,e.quality,Number(e.jump),Number(e.early),e.shot,Number(e.drive),...(e.type==='hit'?[Number(e.centre),e.defence,e.bed]:[])];
}
function readEvent(ev){
if(!ev)return null;
const [type,kind,side,tick,speed,quality,jump,early,shot,drive,centre,defence,bed]=ev;
return {type,kind,side,tick,speed,quality,jump:!!jump,early:!!early,shot,drive:!!drive,...(bed==null?{}:{centre:!!centre,defence,bed})};
}
function unpack(data){
if(!Array.isArray(data)||![1,-1].includes(data[1]))throw TypeError('Invalid rally packet');
if(data.length===6&&data[0]===1){
const [,side,picture,a,b,hud]=data;
const local={network:hud.duel,format:hud.duel?'duo':'single',you:{prep:a},ai:{prep:b},wait:hud.wait};
return {...decode(picture,local,side),...hud};
}
if(data.length!==18||data[0]!==2)throw TypeError('Invalid rally packet version');
const [,side,picture,flags,time,wait,rate,reason,queued,held,x,z,own,other,service,plan,contact,event]=data;
const duel=!!(flags&1);
const local={network:duel,format:duel?'duo':'single',wait,service,
you:{prep:side===1?own:other},ai:{prep:side===1?other:own}};
const f=decode(picture,local,side);
f.time=time;f.wait=wait;f.rate=rate;f.reason=reason;f.queued=queued;f.held=held;f.input={x,z};f.duel=duel;
f.assist=!!(flags&2);f.canHit=!!(flags&4);f.pending=!!(flags&8);f.replay=!!(flags&16);f.ended=!!(flags&32);
f.hit=readEvent(contact);f.event=event===0?f.hit:readEvent(event);f.speed=f.hit?.speed||0;f.shot=f.hit?.kind??null;
if(f.plan&&plan)[f.plan.eta,f.plan.footX,f.plan.footZ]=plan;
return f;
}
const api=Object.freeze({create,replay,unpack,strings,decode:(packet,side=1)=>decode(packet,null,side),dt:Rally.dt,protocol:11});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.ShuttleBridge=api;
(function (root) {
'use strict';
const N=Netplay;
const labels={
accountExpired:'셔틀비트에서 다시 로그인해 주세요.',
rankTimeout:'3분 동안 맞는 선수를 찾지 못했습니다. 다시 신청할 수 있습니다.',
rankLimit:'랭크전의 서브 또는 일시정지 대기 시간이 끝났습니다.',
already:'같은 계정이 이미 다른 경기에 참가 중입니다.',
missing:'찾을 수 없는 방입니다. 코드 여섯 자리를 확인하세요.',
invalidCode:'초대 링크 또는 영문과 숫자로 된 방 코드 여섯 자리를 확인하세요.',
unsupported:'비공개 일반 단식 초대방만 이용할 수 있습니다.',
locked:'비밀번호가 없는 비공개 단식방을 이용해 주세요.',
full:'이미 두 선수가 입장한 방입니다.',
expired:'복귀 시간이 끝났습니다. 새 초대방에서 다시 만나세요.',
occupied:'다른 창에서 이 자리를 사용 중입니다. 먼저 연 창에서 계속하세요.',
left:'친구가 방에서 나갔습니다.',idle:'활동이 없어 방이 닫혔습니다.',
busy:'대전방이 혼잡합니다. 잠시 뒤 다시 시도하세요.',
length:'7점 단식 초대방에만 입장할 수 있습니다. 방 길이를 확인하세요.',
version:'서버와 게임 버전이 다릅니다. 새로고침해 주세요.',
invalid:'경기 연결을 유지하지 못했습니다. 방에 다시 입장하세요.',
failed:'대전 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.',
endpoint:'대전 서버 주소가 설정되지 않았습니다.',
entryUnknown:'입장 신청을 확인할 수 없습니다. 잠시 뒤 다시 시도하세요.',
closed:'대전방에서 나왔습니다.'
};
function parse(value){
let raw=String(value??'').trim();
if(!raw||raw.length>2048)return '';
if(/^(?:https?:\/\/|[?#])/i.test(raw)){
let page;
try{page=new URL(raw,root.location.href)}catch{return ''}
if(page.username||page.password)return '';
const all=[...page.searchParams.getAll('room'),...new URLSearchParams(page.hash.slice(1)).getAll('room')];
const list=all.map(x=>x.toUpperCase().replace(/[-\s]+/g,''));
if(!list.length||new Set(list).size!==1)return '';
raw=list[0];
}
const id=raw.toUpperCase().replace(/[-\s]+/g,'');
return N.codePattern.test(id)?id:'';
}
function safeEndpoint(value){
let url;
try{url=new URL(value)}catch{return ''}
const local=['127.0.0.1','localhost','[::1]'];
if(url.protocol!=='wss:'&&!(url.protocol==='ws:'&&local.includes(url.hostname)&&local.includes(root.location.hostname)))return '';
if(url.username||url.password||url.hash||url.search)return '';
return url.href;
}
function seatRecord(id,target){
if(!id||!target)return;
try{
const data=JSON.parse(root.sessionStorage.getItem('shuttlebeat.webcourt.v11.'+id));
if(data&&data.code===id&&data.target===target&&Number.isFinite(data.until)&&Date.now()<data.until&&
[1,-1].includes(data.seat)&&typeof data.ticket==='string'&&/^[A-Za-z0-9_-]{32}$/.test(data.ticket))return data;
}catch{}
}
function canRestore({endpoint,code}={}){
return !!seatRecord(parse(code),safeEndpoint(endpoint));
}
function create({endpoint,code='',onStatus=()=>{},autoAll=true,assist=true,inviteUrl,restore=false,ranked=false,token,bestOf=1}={}){
const target=safeEndpoint(endpoint),asked=code!=='';
const now=()=>root.performance.now();
const visible=()=>!root.document?.hidden;
const fresh=()=>({peak:0,high:0,smashed:0,jumps:0});
let id=parse(code),seat=0,ticket='',matchId='',hold=0;
let socket=null,check=null,timeout=0,pulse=0,retry=0,tries=0,deadline=0,quiet=0,lastBeat=0,probe=-1,rtt=50;
let stopped=false,suspended=false,newJoin=true,requested=false,claim='',seated=false;
let pred=null,view=null,old=null,fell=null,soon=0,spoke=-Infinity;
let roomAuto=autoAll!==false,help=assist!==false,count=0,points=7;
let stats=fresh(),lastEvent=null,lastHit=null,predicted=null,lastContact='',vote='',messageUntil=0;
let displayTime=0,competition=null,warning='',warnUntil=0,gameNo=0;
const freshMarks=()=>({centre:[0,0],saves:[0,0]});
let precision=freshMarks();
let latest=api.create({duel:true,record:false}).frame();
let selected=null,pressed=null,waitingMove=null,priorMove='',sentAt=-Infinity;
const down=new Set();
let state=Object.freeze({state:'connecting',ranked,bestOf,side:0,code:id,invite:'',players:0,autoAll:roomAuto,assist:help,
targetPoints:7,scoreCap:11,rematch:false,peerRematch:false,pausedByMe:false,peerLeft:false,detached:false,stats:Object.freeze(fresh()),
message:'초대 코트에 연결하고 있습니다.'});
const index=()=>seat===1?0:1;
const owned=()=>pred?.g?.phase==='play'&&pred.g.last===-seat;
const active=()=>!stopped&&!suspended&&seated&&state.state==='live'&&!!pred&&socket?.readyState===1;
function invitation(){
if(!id||!ticket||ranked)return '';
try{
const page=new URL(root.location.href);
if(inviteUrl){
const link=new URL(inviteUrl(id),page);
return ['https:','http:'].includes(link.protocol)&&!link.username&&!link.password?link.href:'';
}
page.search='';page.hash='room='+id;
return page.href;
}catch{return ''}
}
function update(values,notify=true){
state=Object.freeze({...state,code:id,side:seat,ranked,bestOf,competition,precision,gameNo,invite:invitation(),players:count,
assist:help,autoAll:roomAuto,targetPoints:points,scoreCap:Rally.scoreCap({targetPoints:points}),
stats:Object.freeze({...stats}),...values});
if(notify)onStatus(state);
}
function transient(message){
messageUntil=now()+2000;update({message});
}
const storage=()=> 'shuttlebeat.webcourt.v11.'+id;
function remember(){
if(!ticket||!id)return;
try{
root.sessionStorage.setItem(storage(),JSON.stringify({code:id,target,seat,ticket,matchId,vote,ranked,bestOf,
stats,lastContact,lastHit,help,hold,until:Date.now()+(hold||30000)}));
}catch{}
}
function forget(){
if(!id||!ticket)return;
try{
const data=JSON.parse(root.sessionStorage.getItem(storage()));
if(data?.ticket===ticket&&data.target===target)root.sessionStorage.removeItem(storage());
}catch{}
}
function restoreSeat(){
if(!id)return;
try{
const nav=root.performance.getEntriesByType?.('navigation')?.[0]?.type;
if(!restore&&nav!=='reload'&&nav!=='back_forward')return;
const data=seatRecord(id,target);if(!data)return;
ranked=data.ranked===true;bestOf=data.bestOf===3?3:1;
ticket=data.ticket;seat=data.seat;matchId=data.matchId||'';vote=data.vote||'';
if(data.stats&&Object.keys(stats).every(k=>Number.isSafeInteger(data.stats[k])&&data.stats[k]>=0))
for(const k of Object.keys(stats))stats[k]=data.stats[k];
lastContact=data.lastContact||'';lastHit=data.lastHit||null;
help=data.help!==false;hold=data.hold||0;
}catch{}
}
function send(value){
if(stopped||suspended||socket?.readyState!==1)return false;
try{socket.send(JSON.stringify(value));return true}catch{return false}
}
function beat(){
if(!ticket||!seated)return;
lastBeat=probe=now();send({op:'ping',away:!visible()});remember();
}
function stopLines(){
clearInterval(pulse);clearTimeout(timeout);clearTimeout(retry);
const sockets=[socket,check];socket=null;check=null;seated=false;
for(const ws of sockets)if(ws&&ws.readyState<2){try{ws.close(1000)}catch{}}
}
function neutral(){
down.clear();selected=null;pressed=null;waitingMove=null;priorMove='';sentAt=-Infinity;
}
function discard(){
stopLines();stopped=true;neutral();
root.removeEventListener('blur',release);
root.removeEventListener('pagehide',hide);root.removeEventListener('pageshow',show);
root.removeEventListener('online',online);
root.document?.removeEventListener('visibilitychange',visibility);
}
function fail(why){
if(stopped)return;
const finished=state.state==='finished'||latest.done&&pred?.frame?.game?.phase==='over';
forget();discard();ticket='';count=0;
update({state:finished?'finished':'error',reason:why,invite:'',players:0,
detached:finished,rematch:false,peerRematch:false,peerLeft:why==='left',
message:competition?.forfeit?(competition.winner===1?'상대 기권 · 승리':'시간 초과 · 기권패'):labels[why]||labels.failed});
}
function close(){
if(stopped)return;
if(ticket||ranked)send({op:'leave'});
forget();discard();ticket='';count=0;
update({state:'closed',message:labels.closed,invite:'',players:0});
}
function leaveUnsupported(){
send({op:'leave'});fail('unsupported');
}
function hide(){
if(stopped)return;
release();remember();suspended=true;stopLines();
}
function show(e){
if(!stopped&&suspended&&e.persisted){suspended=false;deadline=0;tries=0;connect()}
}
function online(){if(!stopped&&!suspended&&!socket&&ticket){clearTimeout(retry);connect()}}
function visibility(){
if(stopped||suspended)return;
if(!visible()){release();if(soon&&old?.lost?.[index()])send({op:'soon',on:false})}
if(ticket)beat();else if(ranked&&state.state==='queued')send({op:'ping',away:!visible()});
if(visible()&&ticket&&(!socket||now()-quiet>7600))lostLine();
}
function lostLine(){
if(stopped||suspended)return;
stopLines();neutral();
const budget=ticket?hold||30000:claim&&requested?17500:5000;
if(!ticket&&requested&&!claim)return fail('entryUnknown');
if(!deadline)deadline=Date.now()+budget;
const delay=Math.min(2600,250*2**Math.min(tries++,4));
if(Date.now()+delay>=deadline)return fail(ticket?'expired':requested?'entryUnknown':'failed');
update({state:'reconnecting',message:'연결이 끊겨 자리를 복구하고 있습니다.'});
if(!stopped)retry=setTimeout(connect,delay);
}
function localInput(op,args={}){
if(!active())return false;
const neutral=op==='cancel'||op==='up'||op==='move'&&!args.x&&!args.z;
if(pred.local.length>=(neutral?40:32))return false;
const action=pred.input(op,args);
if(!send(action)){lostLine();return false}
return true;
}
function flush(force=false){
if(!waitingMove)return;
if(!active()){waitingMove=null;return}
if(!force&&(now()-sentAt<32||pred.local.length>=16))return;
const {x,z}=waitingMove,sig=x+','+z;
if(sig!==priorMove){
if(!localInput('move',{x,z}))return;
sentAt=now();priorMove=sig;
}
waitingMove=null;
}
function steer(){
const [w,a,s,d]=movement.map(group=>Number(group.some(k=>down.has(k))));
waitingMove={x:d-a,z:s-w};flush(!waitingMove.x&&!waitingMove.z);
}
function release(){
if(active()){
if(priorMove&&priorMove!=='0,0')localInput('move',{x:0,z:0});
if(selected||pressed||owned()&&pred.g.hold)localInput('cancel');
}
neutral();
}
function letGo(kind){
flush(true);const sent=localInput('up',{kind});selected=null;pressed=null;return sent;
}
function dispatch(){
if(!selected||!active())return;
const g=pred.g;
if(!owned()||selected.rally!==g.rally||selected.round!==g.rounds){selected=null;pressed=null;return}
if(!g.hold||g.pending)return;
const eta=g.plan?g.plan.t-g.age:0;
if(eta<=g.windup()+.009&&(g.canHit(selected.kind,true)||!g.plan||eta<-.105))letGo(selected.kind);
}
function pause(){
if(!seated||!pred)return false;
if(state.state==='paused'){
return state.pausedByMe&&send({op:'continue'});
}
if(!active())return false;
if(N.inRally(pred.g)||N.inRally(pred.frame.game)){
transient('서브 전이나 득점 직후에 멈출 수 있습니다.');return false;
}
release();return send({op:'pause'});
}
function reset(){
if(seated&&state.state==='finished'&&!state.rematch&&!state.detached&&vote!==matchId){
vote=matchId;remember();send({op:'again',matchId});
}
return frame();
}
function key(name,isDown){
if(name==='KeyP'){if(isDown)pause();return true}
if(name==='KeyR'){if(isDown)reset();return true}
if(!active()||!known(name)||down.has(name)===!!isDown)return false;
if(isDown)down.add(name);else down.delete(name);
if(directions.has(name)){steer();return true}
if(name==='KeyG'){
if(isDown){
help=!help;
if(!help&&selected){localInput('cancel');selected=null;pressed=null}
remember();transient(help?'미리 누른 타구의 타이밍을 보조합니다.':'타점에 맞춰 샷 키를 놓으세요.');
}
return true;
}
if(!shotKey(name))return false;
current(now());
const g=pred.g,kind=keymap[name];
if(isDown){
if(g.phase==='ready'&&g.server===seat){flush(true);return localInput('down',{kind})}
if(!owned()||g.pending||g.cool>0)return false;
flush(true);
if(!selected){
if(!localInput('down',{kind}))return false;
}
pressed=name;
if(help)selected={kind,rally:g.rally,round:g.rounds};
return true;
}
if(pressed!==name)return true;
pressed=null;
if(!owned())return true;
if(!help||!g.plan||g.plan.t-g.age<=g.windup()||g.canHit(kind,true))return letGo(kind);
return true;
}
function current(now){
let g=pred.sample(now);
const {game,tick}=pred.frame,stroke=Math.round((g.clock-g.age-(g.phase==='point'?g.wait:0))/Rally.dt);
if(fell?.stroke===stroke&&g.phase==='play')g=pred.sample(now+(fell.clock-g.clock)/Rally.dt*Netplay.tickMs+.01);
if(g.phase!=='point'||game.phase==='point'){fell=null;return g}
const ahead=Math.floor((Math.max(0,now-pred.time)+Math.min(205,32+pred.rtt))/Netplay.tickMs);
const end=tick+Math.min(ahead,game.phase==='ready'?540:180)-pred.tick;
while(g.wait<1.5&&(Math.round(g.wait/Rally.dt)<end||fell?.stroke===stroke&&g.clock<fell.clock-1e-6))pred.step();
fell={stroke,clock:g.clock};
return Object.assign(Object.create(g),{phase:'play',rounds:g.rounds-1,age:g.age+g.wait,plan:null,end:null,done:false,
right:game.right,spent:game.spent,rivalSpent:game.rivalSpent,graze:Math.min(g.graze,game.graze)});
}
const strokeRound=g=>g.rounds-Number(g.phase==='point'||g.phase==='over');
const matches=(h,round,rally,side)=>h&&h.round===round&&h.rally===rally&&h.side===side;
function contact(e,g,round,tick,confirmed){
const local=N.event(e,seat),actor=e.side===1?g.you:g.ai;
const launch=actor.swing?.velocity;
const velocity=launch?[seat*launch[0],launch[1],seat*launch[2]]:null;
const first=[lastHit,predicted,latest.hit].find(h=>matches(h,round,e.rally,local.side));
const point=local.p&&{x:local.p.x,y:local.p.y,z:local.p.z};
return {type:'hit',round,rally:e.rally,side:local.side,tick:first?.tick??tick,confirmed,
kind:e.kind,shot:e.shot||e.kind,speed:e.speed,quality:e.q??0,jump:!!e.jump,
early:!!e.early,drive:!!e.drive,point,velocity,...(confirmed&&e.mark||strings(e,actor))};
}
function preview(e){
if(e.type==='hit')predicted=contact(e,pred.g,pred.g.rounds,pred.tick,false);
}
function contactOf(v){
if(!v.rally)return null;
const round=strokeRound(v);
if(matches(lastHit,round,v.rally,v.last))return lastHit;
if(matches(predicted,round,v.rally,v.last))return predicted;
const s=(v.last===1?v.you:v.ai).swing;
if(s?.point&&s.velocity&&s.time>=0){
return lastHit={type:'hit',round,rally:v.rally,side:v.last,tick:Math.max(0,pred.tick-Math.round(s.time/Rally.dt)),
confirmed:true,kind:s.kind,shot:s.shot||s.kind,speed:Math.round(3.6*Math.hypot(...s.velocity)),
quality:s.q??0,jump:false,early:false,drive:!!s.drive,point:{...s.point},velocity:s.velocity.slice(),
restored:true,centre:false,defence:s.block||null,bed:s.q||0};
}
return null;
}
function recap(packet){
const g=packet.game,end=g.phase==='point'||g.phase==='over';
const round=strokeRound(g);
if(g.phase==='ready'){lastEvent=null;lastHit=predicted=null}
stats.high=Math.max(stats.high,g.best||0,g.rally||0);
stats.peak=Math.max(stats.peak,Math.round(g.fastest||0));
for(const line of packet.lines||[]){
stats.high=Math.max(stats.high,line.rally||0);
stats.peak=Math.max(stats.peak,Math.round(line.fastest||0));
}
for(const source of packet.events||[]){
if(['hit','tape','point'].includes(source.type)&&!pred.impact(source,round))continue;
const e=N.event(source,seat);
if(e.type==='miss'&&e.side!==1)continue;
lastEvent={type:e.type,kind:e.kind??'',side:e.side??0,tick:packet.tick,
speed:e.speed??0,quality:e.q??0,jump:!!e.jump,early:!!e.early,shot:e.shot??e.kind??'',drive:!!e.drive};
if(e.type!=='hit')continue;
const stamp=[round,e.rally,e.side].join('/');
lastHit=lastEvent=contact(source,g,round,packet.tick,true);
if(lastContact!==stamp){
lastContact=stamp;
const i=e.side===1?0:1;
if(lastHit.centre)precision.centre[i]++;
if(lastHit.defence)precision.saves[i]++;
stats.peak=Math.max(stats.peak,Math.round(e.speed||0));
stats.high=Math.max(stats.high,e.rally||0);
if(e.jump)stats.jumps++;
if(e.kind==='smash')stats.smashed++;
}
}
if(packet.summary)stats.smashed=Math.max(stats.smashed,
packet.summary.reduce((sum,p)=>sum+(p.shots?.smash||0),0));
if(end||packet.events?.length)remember();
update({},false);
}
function render(g,predict){
const confirmed=pred.frame.game;
const canHit=predict&&!fell&&owned()&&g.canHit(g.hold||'clear',true);
view.project(predict?pred.show(g):g,confirmed);
const round=strokeRound(view);
if(predict&&view.phase==='play'&&latest.phase==='play'&&latest.round===round&&view.rally<latest.rally&&
latest.hit&&!latest.hit.confirmed&&pred.frame.tick<=latest.hit.tick)return latest;
const f=decode(N.picture(view),view);f.round=round;
f.phase=view.phase==='over'?'point':view.phase;
f.time=displayTime=Math.max(displayTime,view.clock);f.tick=Math.round(f.time/Rally.dt);f.wait=view.wait;f.rate=Rally.dt*1000/N.tickMs;
f.assist=help;f.autoAll=roomAuto;f.targetPoints=points;f.scoreCap=Rally.scoreCap({targetPoints:points});
f.duel=true;f.replay=false;f.ended=false;
f.canHit=f.incoming&&!!canHit;f.pending=f.incoming&&!!view.pending;f.queued=f.incoming?selected?.kind??null:null;
f.held=f.incoming?view.hold:null;f.input={x:view.input?.x||0,z:view.input?.z||0};
f.hit=contactOf(view);f.event=f.hit&&!f.hit.confirmed?f.hit:lastEvent;
f.speed=f.hit?.speed||0;f.shot=f.hit?.kind??null;
f.done=!!confirmed.done;
if(f.plan&&view.plan)f.plan.eta=view.plan.t-view.age;
return latest=f;
}
function frame(){return latest}
function step(){
if(!active())return latest;
flush();
if(!active())return latest;
const g=current(now());
dispatch();
return render(g,true);
}
function describe(){
if(!old||!pred||!seated)return;
const i=index(),g=pred.frame.game;
const offline=old.offline.some(Boolean),paused=old.paused.some(Boolean);
const rematch=!!old.again[i],peerRematch=!!old.again[1-i];
const pausedByMe=!!old.paused[i]&&!old.lost?.[i];
const waiting=offline&&!N.inRally(g);
const phase=g.phase==='over'?'finished':waiting||paused?'paused':'live';
const seconds=soon?Math.max(1,Math.ceil((soon-now())/1000)):0;
let message='';
if(phase==='finished')message=offline?'친구의 복귀를 기다리고 있습니다.':
rematch?'친구의 재경기 동의를 기다리고 있습니다.':
peerRematch?'친구가 재경기를 신청했습니다. R로 다시 시작하세요.':'R로 재경기를 신청할 수 있습니다.';
else if(waiting)message='친구의 재접속을 기다리고 있습니다.';
else if(paused)message=pausedByMe?'P를 눌러 경기를 이어가세요.':
seconds?seconds+'초 후 다시 시작합니다.':old.lost?.some(Boolean)?'두 선수가 돌아오면 경기를 이어갑니다.':'친구가 잠시 멈췄습니다.';
else if(offline)message='친구가 연결을 복구하고 있습니다. 이번 랠리는 계속됩니다.';
else if(messageUntil>now()&&state.state===phase)message=state.message;
count=old.offline.filter(v=>!v).length;
if(phase==='paused'&&warning&&now()<warnUntil&&!offline&&!seconds)message=warning;
const values={state:phase,rematch,peerRematch,pausedByMe,players:count,message,seconds,
peerLeft:false,detached:false,reason:''};
if(Object.keys(values).some(k=>state[k]!==values[k]))update(values);
}
function countIn(){
if(!seated||!old||state.state!=='paused')return;
const t=now();
if(soon&&t>=soon+2000)soon=0;
describe();
if(!old.lost?.[index()]||!visible()||old.offline.some(Boolean)||t-spoke<600)return;
if(old.paused.some((p,j)=>p&&!old.lost[j]))return;
if(soon&&t<soon)return;
spoke=t;send(soon?{op:'continue',count:true}:{op:'soon',on:true});
}
function sync(packet,full){
if(!pred||!view||!packet?.game||packet.game.doubles||packet.game.augmented)return leaveUnsupported();
if(pred.frame&&pred.frame.epoch!==packet.epoch){neutral();fell=null}
pred.sync(packet,now());pred.g.emit=preview;
recap(packet);
if(full||state.state!=='live'||packet.game.phase==='over')render(pred.g,false);
if(full||packet.game.phase==='over')describe();
if(full){
if(vote===matchId&&packet.game.phase==='over'){
if(old.again[index()])vote='';else send({op:'again',matchId});
}
remember();countIn();
}
}
function claimSeat(m){
if(!N.codePattern.test(m.code)||id&&m.code!==id||m.mode!=='single'||m.count!==2||
m.listed||m.locked||m.teamPlay||m.augmented||m.watchable||(m.ranked===true)!==ranked||
(m.verified!==undefined&&m.verified!==true)||Rally.targetOf(m)!==7||
![1,-1].includes(m.side)||ticket&&m.side!==seat||!/^[A-Za-z0-9_-]{32}$/.test(m.resume))return leaveUnsupported();
clearTimeout(timeout);
seated=true;requested=false;claim='';tries=0;deadline=0;
seat=m.side;id=m.code;ticket=m.resume;count=m.size;bestOf=m.bestOf===3?3:1;token=undefined;
points=Rally.targetOf(m);roomAuto=m.autoAll===true;hold=m.waiting?m.hold||150000:0;
neutral();pred=view=old=fell=null;soon=0;spoke=-Infinity;
remember();beat();
if(m.waiting&&!ranked)update({state:'waiting',message:'친구에게 초대 링크나 방 코드를 알려주세요.'});
}
function receive(m){
quiet=now();
if(m.type==='error'){
if(m.reason==='occupied'&&ticket&&tries<4)return lostLine();
if(m.reason==='version'&&!ticket&&id)return fail('length');
return fail(m.reason);
}
if(m.type==='queued'&&ranked&&!ticket){
clearTimeout(timeout);
if(state.state!=='queued'){lastBeat=now();send({op:'ping',away:!visible()})}
return update({state:'queued',rating:m.rating,wait:m.wait,range:m.range,
message:'단식 '+m.rating+'점　·　'+(m.range==null?'전체 구간':'±'+m.range+'점')+'　·　'+m.wait+'초'});
}
if(m.type==='seat'){warnUntil=0;return claimSeat(m)}
if(m.type==='competition'&&seated&&m.matchId===matchId){
const {type,matchId:unused,precision:marks,...table}=m;
competition=Object.freeze(table);
if(marks)precision=marks;
return update({});
}
if(!seated)return;
if(m.type==='rankTime'&&ranked){
warning=(m.side===seat?'내 ':'상대 ')+(m.recovery?'복귀':m.paused?'일시정지':'서브')+' 제한까지 '+m.seconds+'초';
warnUntil=now()+1310;transient(warning);
return;
}
if(m.type==='pong'){
if(probe>=0){rtt=Math.max(1,Math.min(500,now()-probe));probe=-1;if(pred)pred.rtt=rtt}
}else if(m.type==='waiting'){
if(m.count!==2||m.listed)return leaveUnsupported();
count=m.size;
update({state:'waiting',message:count<2?'친구에게 초대 링크나 방 코드를 알려주세요.':'친구의 접속을 확인하고 있습니다.'});
}else if(m.type==='state'){
warnUntil=0;
const changed=!!matchId&&m.matchId!==matchId;
if(changed){gameNo++;competition=null;precision=freshMarks();displayTime=0;stats=fresh();lastEvent=lastHit=predicted=null;lastContact=vote='';messageUntil=0}
if(!pred||changed){
pred=new N.Prediction(seat);pred.rtt=rtt;
view=new N.View(seat,[{},{}]);neutral();fell=null;
}
hold=0;old={offline:m.offline,paused:m.paused,again:m.again,lost:m.lost};matchId=m.matchId;
soon=m.soon>0?quiet+m.soon:0;spoke=-Infinity;
sync(m.frame,true);
}else if(m.type==='frame'&&pred)sync(m,false);
else if(m.type==='action'&&pred&&m.a.epoch===pred.frame.epoch){pred.accept(m.a);pred.g.emit=preview}
else if(m.type==='soon'&&pred){soon=m.soon>0?quiet+m.soon:0;countIn()}
else if(m.type==='pauseLimit'){
transient(m.left?'다시 멈추려면 '+Math.ceil(m.wait/1000)+'초를 기다리세요.':'이번 경기의 일시정지를 모두 사용했습니다.');
}
}
function poll(){
if(!seated){
if(state.state==='queued'){
if(now()-quiet>7500)return lostLine();
if(now()-lastBeat>=2000){lastBeat=now();send({op:'ping',away:!visible()})}
}
return;
}
const t=now();
if(t-quiet>7500)return lostLine();
if(t-lastBeat>=2000)beat();
if(messageUntil&&messageUntil<=t){messageUntil=0;describe()}
countIn();
}
function checkRoom(){
let ws;
try{ws=check=new root.WebSocket(target)}catch{return fail('failed')}
timeout=setTimeout(lostLine,5200);
ws.onerror=()=>{};
ws.onopen=()=>{
if(check===ws)ws.send(JSON.stringify({v:N.version,op:'community',action:'rooms',includeLive:true}));
};
ws.onclose=()=>{if(check===ws)lostLine()};
ws.onmessage=({data})=>{
if(check!==ws)return;
let answer;
try{answer=JSON.parse(data)}catch{return fail('invalid')}
if(answer?.type==='error')return fail(answer.reason);
if(answer?.type!=='community'||!answer.ok||!Array.isArray(answer.rooms))return fail(answer.reason==='limit'?'busy':'failed');
if(answer.rooms.some(r=>r.code===id)||answer.courts?.some(r=>r.code===id))return fail('unsupported');
clearTimeout(timeout);check=null;ws.close(1000);
newJoin=false;connect();
};
}
function connect(){
if(stopped||suspended||check||socket)return;
if(deadline&&Date.now()>=deadline)return fail(ticket?'expired':requested?'entryUnknown':'failed');
if(id&&!ticket&&newJoin)return checkRoom();
let ws;
try{ws=socket=new root.WebSocket(target)}catch{return fail('failed')}
timeout=setTimeout(lostLine,Math.min(6500,deadline?Math.max(1,deadline-Date.now()):6500));
ws.onerror=()=>{};
ws.onclose=()=>{if(socket===ws)lostLine()};
ws.onopen=()=>{
if(socket!==ws)return;
const op=ticket||requested&&claim?'resume':ranked?'rank':id?'join':'create';
if(op==='join'){
const bytes=new Uint8Array(24);
root.crypto.getRandomValues(bytes);
claim=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
const request={v:N.version,op,...N.capabilities,competition:true};
if(op==='rank')request.token=token;
if(op==='create'&&bestOf===3)request.bestOf=3;
if(id)request.code=id;
if(id&&!ticket)request.scoreChoice=false;
if(op==='join')request.privateSingles=true;
if(ticket){request.resume=ticket;request.restore=true}
else if(claim)request.entry=claim;
if(op==='create')Object.assign(request,{mode:'single',venue:'indoor',listed:false,allowWatch:false,
augmented:false,autoAll:roomAuto,targetPoints:7});
requested=true;
if(!send(request))return lostLine();
pulse=setInterval(poll,160);
};
ws.onmessage=({data})=>{
if(socket!==ws||typeof data!=='string')return;
if(data.startsWith('{"type":"recording"'))return;
let m;
try{m=JSON.parse(data)}catch{return fail('invalid')}
if(!m||typeof m.type!=='string')return fail('invalid');
receive(m);
};
}
root.addEventListener('blur',release);
root.addEventListener('pagehide',hide);root.addEventListener('pageshow',show);
root.addEventListener('online',online);
root.document?.addEventListener('visibilitychange',visibility);
queueMicrotask(()=>{
if(stopped)return;
if(asked&&!id)return fail('invalidCode');
if(!target)return fail('endpoint');
restoreSeat();update({});connect();
});
return Object.freeze({key,release,reset,pause,close,step,frame,status:()=>state,stats:()=>({...stats})});
}
root.ShuttleOnline=Object.freeze({create,parse,canRestore});
})(root);

})(typeof window==='object'?window:globalThis);

window.WebCourtOptions=Object.freeze({endpoint:"wss://43-201-142-241.sslip.io/play",home:"../"});
