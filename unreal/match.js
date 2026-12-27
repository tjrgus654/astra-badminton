(()=>{
'use strict';
const {root,id}=window.CourtUI, rig=CourtRig.create(), fx=CourtFX.graphics(id('glow')),speaker=CourtFX.sound();
const canvas=document.getElementById('canvas'), bank=window.ShuttleBridge;
const online=window.WebCourtOptions?.endpoint&&window.ShuttleOnline,webHome=window.WebCourtOptions?.home;
let roomAssist=true,needsSound=false,soloAssist=true;
const controls=[...root.querySelectorAll('[data-hit]')],read=e=>e.currentTarget.dataset.hit;
const names={clear:'클리어',drop:'드롭',smash:'스매시',serve:'긴 서브',short:'짧은 서브'};
const views=['표준 시점','넓은 시점','1인칭 시점','옆에서 보기'];
const keys=new Set(['Space','KeyZ','KeyX','KeyC','KeyJ','KeyK','KeyL','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyG','KeyH','KeyP','KeyR','KeyV','KeyM','KeyF','KeyT','KeyB','Escape','Digit1','Digit2','Digit3','Digit4','Slash']);
let mode='solo',sim=bank.create(),frame=sim.frame(),view=0,round=1,ready=false,started=false,dialog='',duel=null,menuWasPaused=false;
let halted=false,prev=performance.now(),newest=0,shownTime=0,liveInfo=null,noticeTimer=0,beat=-1,speedTime=0,motion=0;
let lastUi='',endLabel='',lastTape=null,roomFromLink=online?online.parse(location.href):new URLSearchParams(location.search).get('room'),lastEnd=false;
let deliveries=0,skips=0,allFrames=0,showClock=0,looks=0,wasWatch=false;
let report=CourtReel.create(),back=null,level=1,training=true,replayRate=1,lastPaint=0;
const titleLevel=['입문','보통','상급'];
const channel='BroadcastChannel' in window?new BroadcastChannel('shuttlebeat-room-focus'):null;
function localEar(){
 speaker.listener(false);
 if(mode==='duel'&&duel?.code&&document.hasFocus())channel?.postMessage({room:duel.code});
}
window.addEventListener('focus',localEar);
channel?.addEventListener('message',e=>{
 if(mode==='duel'&&duel?.code&&e.data?.room===duel.code&&!document.hasFocus())speaker.listener(true);
});
function guides(){training=!training;ping(training?'리시브 위치 표시 켬':'리시브 위치 표시 끔')}
function replaySpeed(){
 if(mode!=='replay')return;
 replayRate=replayRate===1?.5:replayRate===.5?.25:1;
 ping(replayRate+'배속'); lastUi='';
}
function tune(){
 const d=panel('tune','경기 설정');
 const line=para('리시브 표시와 소리를 바꿔도 점수와 타격 판정은 유지됩니다.','sb-faint');
 const draw=()=>training?'리시브 위치 표시　켬':'리시브 위치 표시　끔';
 const aid=btn(draw(),()=>{guides();text(aid,draw())});
 const volume=()=>speaker.state.muted?'경기 소리　끔':'경기 소리　켬';
 const audio=btn(volume(),()=>{voice();text(audio,volume())});
 const power=()=> '타격 효과　'+['최소','실전','하이라이트'][fx.level()];
 const look=btn(power(),()=>{fx.toggle();text(look,power());
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)ping('시스템의 동작 줄이기 설정을 따릅니다.')});
 d.append(aid,audio,look,line);
 if(mode==='solo'){
    const item=btn('연습 상대　'+titleLevel[level],()=>{
      level=(level+1)%3;text(item,'연습 상대　'+titleLevel[level]);
    });
    d.append(item,para('난이도는 새 랠리부터 적용됩니다.','sb-faint'));
 }
 if(online){const credit=document.createElement('a');credit.href='credits.txt';credit.target='_blank';credit.rel='noopener';credit.textContent='선수 모션과 제작 정보';credit.className='sb-credit';d.append(credit)}
 d.append(btn('돌아가기',()=>{const keep=menuWasPaused;dialog='';halted=keep;settings()}));
}
function freeReplay(){
 if(back){back.sim.close?.();back=null}
}
let repeatLook=0;
function otherAngle(){
 if(!back||!report.available)return;
 const angles=[3,1,0,2];let angle=angles[repeatLook++%4];
 if(view===angle)angle=angles[repeatLook++%4];
 view=angle;sim=report.play(true);setPlayback();ping('결정타　·　'+views[view],1100);
}
function clip(){
 repeatLook=0;
 const player=report.play();
 if(!player)return;
 release();
 back={sim,mode,view,duel};
 mode='replay';sim=player;duel=null;setPlayback();
}
function setPlayback(){
 halted=false;replayRate=1;updated();
}
function winnerBack(){
 if(!back)return false;
 const save=back;back=null;sim=save.sim;mode=save.mode;view=save.view;duel=save.duel;
 halted=false;updated();return true;
}
function pointCall(f){
 const [us,them]=f.score;
 if(f.done)return '';
 const goal=f.targetPoints||duel?.targetPoints||5,cap=f.scoreCap||duel?.scoreCap||7;
 if(us===cap-1&&them===cap-1)return '마지막 한 점';
 if(us===them&&us>=goal-1)return '듀스';
 if(Math.max(us,them)>=goal-1&&us!==them)return '매치 포인트';
 return '';
}
function nameHit(f){
 const h=f.hit||{};
 if(h.kind==='smash'&&h.jump)return '점프 스매시';
 if(h.drive&&h.kind==='smash')return '드라이브';
 return names[h.kind]||'리턴';
}
const text=(el,s)=>{s=String(s);if(el.textContent!==s) el.textContent=s};
function ping(message,ms=1700){
 clearTimeout(noticeTimer);
 text(id('note'),message);id('note').hidden=false;
 noticeTimer=setTimeout(()=>{id('note').hidden=true},ms);
}
function release(){
 if(sim.release)sim.release();
 else if(sim.cancel){sim.cancel(1);if(mode==='couch')sim.cancel(-1)}
}
function localUrl(room=''){
 const url=new URL(location.href); if(online)url.hash="";
 if(room&&online){url.searchParams.delete('room');url.hash='room='+room}else if(room)url.searchParams.set('room',room);else url.searchParams.delete('room');
 history.replaceState(null,'',url.href);
}
// Keep the highlight private and in memory across short socket outages.
 // A new opponent or a new game, even in the same room, starts a fresh reel.
let reelOwner=null,reelGame=-1;
function updated(resuming=false){
 const same=mode==='duel'&&reelOwner===sim&&reelGame===(duel?.gameNo??0);
 if(mode!=='replay'){
   if(mode==='duel'?!same:!sim.frame().done)report.reset();
   reelOwner=mode==='duel'?sim:null;
   reelGame=duel?.gameNo??0;
 }
 if(mode!=='duel')speaker.listener(false);else localEar();
 round++;liveInfo=null;newest=0;lastUi='';endLabel='';speedTime=0;lastEnd=false;
 prev=performance.now();beat=-1;id('end').hidden=true;fx.reset();
 if(!same||!resuming)speaker.reset();
 frame=sim.frame();rig.render(frame,view,round,training&&mode!=='replay',mode==='couch');
}
function closeMenu(refocus=true){
 if(dialog&&mode!=='duel')halted=menuWasPaused;
 dialog='';id('overlay').hidden=true;CourtUI.releaseFocus();id('main').replaceChildren();prev=performance.now();
 if(refocus)canvas.focus({preventScroll:true});
}
function solo(){
 freeReplay();closeMenu();const prevSim=sim;mode='solo';duel=null;sim=bank.create({level});prevSim.close?.();view=0;
 localUrl();halted=false;lastTape=null;updated();
}
function pair(){
 freeReplay();closeMenu();const before=sim;mode='couch';duel=null;sim=bank.create({duel:true});before.close?.();
 localUrl();halted=false;lastTape=null;view=1;updated();ping('1P 하단 · WASD / Z X C　　　 2P 상단 · 방향키 / J K L',3900);
}
function startReplay(){
 if(mode==='replay'){otherAngle();return}
 if(mode==='duel'||mode==='couch'){clip();return}
 if(mode!=='solo'||!lastTape)return;
 soloAssist=sim.frame().assist;closeMenu();mode='replay';sim=bank.replay(lastTape);setPlayback();
}
function leaveReplay(){
 if(winnerBack())return;
 mode='solo';sim=bank.create({level,assist:soloAssist});halted=false;lastTape=null;updated();
}
function togglePause(){
 if(dialog)return;
 if(mode==='duel'){
   if(!sim.pause()&&duel?.message)ping(duel.message);return;
 }
 if(frame.phase==='point'&&mode!=='replay')return;
 release();halted=!halted;prev=performance.now();lastUi='';
}
function voice(){
 const muted=speaker.toggle();
 id('audio').classList.toggle('muted',muted);
 id('audio').setAttribute('aria-label',muted?'소리 켜기':'소리 끄기');ping(muted?'음소거':'소리 켬');
}
function camera(n){
 view=(n+4)%4;fx.reset();ping(views[view]);lastUi='';
}
async function expand(){
 try{
 if(document.fullscreenElement)await document.exitFullscreen();
 else await document.documentElement.requestFullscreen();
 }catch{ping('이 창에서는 전체 화면을 사용할 수 없습니다')}
}
function btn(caption,fn,preferred=false){
 const b=document.createElement('button');b.type='button';b.textContent=caption;
 if(preferred)b.className='sb-main';b.onclick=fn;return b;
}
function para(msg,cls=''){
 const p=document.createElement('p');p.textContent=msg;p.className=cls;return p;
}
function panel(which,title){
 if(!dialog){menuWasPaused=halted;release()}
 dialog=which;if(mode!=='duel')halted=true;
 id('overlay').hidden=false;id('close').hidden=false;text(id('title'),title);id('main').replaceChildren();CourtUI.panelFocus();
 return id('main');
}
function rules(){
 const d=panel('rules','조작법');
 if(mode==='couch'){
   const rows=document.createElement('dl');rows.className='sb-how';
   for(const [k,v] of [['1P · 하단','WASD로 이동 · 조준'],['Z · X · C','클리어 · 드롭 · 스매시'],['G',sim.frame(1).assist?'1P 보조 켬':'1P 직접 조작'],['2P · 상단','방향키로 이동 · 조준'],['J · K · L','클리어 · 드롭 · 스매시'],['H',sim.frame(-1).assist?'2P 보조 켬':'2P 직접 조작'],['P · V','일시정지 · 시점 전환']]){
    const kbd=document.createElement('dt'),line=document.createElement('dd');kbd.textContent=k;line.textContent=v;rows.append(kbd,line);
   }
   d.append(rows,para('긴 서브는 Z 또는 J, 짧은 서브는 X 또는 K입니다. G와 H로 각자의 보조를 바꿉니다. 직접 칠 때는 타점에서 키를 놓으세요.','sb-faint'),btn('코트로 돌아가기',()=>closeMenu(),true));return;
 }
 const net=mode==='duel'&&online,auto=net?duel?.autoAll:frame.assist;
 const how=document.createElement('dl');how.className='sb-how';
 for(const [k,desc] of [['Space · Z','긴 서브 / 높게 보내는 클리어'],['X','짧은 서브 / 네트 앞 드롭'],['C','높은 공에 스매시'],['Z → X · C','페인트　스윙 전 예약 바꾸기'],['정타','알맞은 거리에서 균형을 잡고 타이밍 맞추기'],['방향키 · WASD',net&&auto?'자동 이동 중 샷 방향 조준':'이동 · 샷 방향 조준'],['G',net?'예약 타격 켜기 · 끄기':'이동과 타이밍 보조 전환'],['V · 1~4','시점 변경'],['P · M · F','일시정지 · 소리 · 전체 화면'],['T','리시브 위치 표시 켜기 · 끄기'],['B','다시보기 배속 바꾸기'],['R','새 랠리 / 대전 종료 후 재경기 동의']]){
   const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=desc;how.append(a,b);
 }
 d.append(how,para((net?'이 방의 두 선수는 '+(auto?'자동':'직접')+' 이동을 사용합니다. ':mode==='solo'&&auto?'샷을 예약하기 전에는 보조를 켜도 직접 움직일 수 있어요. ':'')+'보조가 켜져 있으면 상대가 친 뒤 샷을 한 번 누르세요. 직접 칠 때는 샷 키를 누르고 있다가 타점에 맞춰 놓으세요.','sb-faint'),btn('코트로 돌아가기',()=>closeMenu(),true));
}
function resume(){
 if(mode==='duel'&&duel?.pausedByMe)sim.pause();
 if(mode!=='duel')menuWasPaused=false;
 closeMenu()
}
function goHome(){
 if(mode==='duel'||back?.mode==='duel'){
    const d=panel('home','웹 코트로 돌아갈까요?');
    d.append(para(duel?.ranked&&!frame.done?'랭크전 첫 서브 타격 후 나가면 기권패로 기록됩니다.':'현재 대전에서 나가고 셔틀비트 홈으로 돌아갑니다.'),btn('계속하기',()=>closeMenu(),true),btn('웹 코트로 돌아가기',()=>{freeReplay();sim.close?.();location.assign(webHome)}));
 }else location.assign(webHome);
}
function settings(){
 if(dialog){closeMenu();return}
 const d=panel('options',mode==='duel'?'대전 메뉴':'경기 메뉴');
 d.append(btn('계속하기',resume,true),btn('조작법',rules),btn('경기 설정',tune));
 if(mode==='replay'){d.append(btn('다시보기 종료',()=>{closeMenu();leaveReplay()}));return}
 if(mode==='duel'){
   d.append(btn('대전 정보',roomCard),btn('이 방에서 나가기',confirmLeave));
 }else{
   d.append(btn('새 랠리',solo),btn('한 화면 2인전',pair),btn('대전 방 열기',()=>friends(true)));
 }
 if(webHome)d.append(btn('웹 코트로 돌아가기',goHome));
 d.append(para(mode==='duel'?online?'메뉴를 열어도 경기는 계속됩니다. 서브 전이나 득점 직후 P로 멈출 수 있습니다.':'메뉴를 열어도 경기는 계속됩니다. P로 일시정지할 수 있습니다.':'상대 타구마다 클리어, 드롭, 스매시 중 하나를 선택하세요.','sb-faint'));
}
function confirmLeave(){
 const d=panel('leave','대전에서 나갈까요?');
 d.append(para(duel?.ranked?'첫 서브 타격 이후에는 기권패로 기록됩니다.':'진행 중인 경기가 끝나고 혼자 연습할 수 있는 코트로 돌아갑니다.'),
 btn('코트로 돌아가기',()=>closeMenu(),true),btn('나가기',solo));
}
// Reuse the existing singles account only on explicit ranked entry. Invitations
// stay guest sessions. Never write credentials to the URL, telemetry or storage.
let rankedUser=null,seriesLength=1;
function membership(fields){
 return new Promise(resolve=>{
  let wire,finished=false,timer;
  function finish(reply){
   if(finished)return;finished=true;clearTimeout(timer);
   if(wire&&wire.readyState<2)wire.close();
   resolve(reply?.type==='community'?reply:{ok:false});
  }
  try{
   const target=new URL(window.WebCourtOptions.endpoint);
   if(target.protocol!=='wss:'&&!(target.protocol==='ws:'&&target.host===location.host&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)))return finish();
   wire=new WebSocket(target.href);
   timer=setTimeout(()=>finish(),10000);
   wire.onopen=()=>{wire.send(JSON.stringify({v:11,op:'community',...fields}));fields=null};
   wire.onmessage=e=>{try{finish(JSON.parse(e.data))}catch{finish()}};
   wire.onclose=wire.onerror=()=>finish();
  }catch{finish()}
 });
}
function rankCard(){
 const d=panel('rank','단식 랭크전');
 const desc=para('비슷한 단식 점수의 선수를 찾습니다. 7점 단판으로 두 선수 모두 자동 이동합니다.','sb-faint');
 const limits=para('첫 서브 타격 후 퇴장하거나 복귀 30초, 서브·일시정지 45초를 넘기면 기권패입니다. 같은 상대와는 한 시간에 세 판까지 점수가 반영됩니다.','sb-faint');
 d.append(desc);
 if(rankedUser){
  const name=para(rankedUser.name+'　·　단식 '+rankedUser.rating+'점','sb-rating');
  d.append(name,btn('상대 찾기',()=>join('',true),true),limits,btn('로그아웃',()=>{
   membership({action:'logout',token:rankedUser.token});rankedUser=null;rankCard()
  }));
 }else{
  const form=document.createElement('form'),error=para('','sb-alert');
  form.className='sb-auth';error.hidden=true;error.setAttribute('role','alert');
  const field=(type,title,auto,n)=>{
   const label=document.createElement('label'),input=document.createElement('input');
   label.textContent=title;input.type=type;input.required=true;input.maxLength=n;
   input.autocomplete=auto;input.autocapitalize='none';input.spellcheck=false;
   label.append(input);form.append(label);return input;
  };
  const who=field('text','셔틀비트 닉네임','username',12),password=field('password','비밀번호','current-password',192);
  const start=btn('로그인 후 상대 찾기');start.type='submit';
  form.append(error,start);
  form.onsubmit=async event=>{
   event.preventDefault();
   if(start.disabled)return;
   error.hidden=true;start.disabled=true;text(start,'로그인 중…');
   const result=membership({action:'login',name:who.value.trim(),password:password.value});
   password.value='';
   const account=await result;
   if(!form.isConnected){
    if(account.ok)membership({action:'logout',token:account.token});
    return;
   }
   if(!account.ok){
    start.disabled=false;text(start,'로그인 후 상대 찾기');
    text(error,({incorrect:'닉네임과 비밀번호를 확인하세요.',name:'한글, 영문, 숫자 또는 밑줄로 2~12자를 입력하세요.',password:'비밀번호를 확인하세요.',limit:'요청이 많습니다. 잠시 후 다시 시도하세요.',busy:'다른 로그인이 처리 중입니다. 잠시 후 다시 시도하세요.'})[account.reason]||'로그인 서버에 연결하지 못했습니다.');
    error.hidden=false;password.focus();return;
   }
   rankedUser={name:account.player.name,rating:account.stats.rating.single.value,token:account.token};
   join('',true);
  };
  d.append(form,limits);
  if(webHome){const a=document.createElement('a');a.href=webHome;a.target='_blank';a.rel='noopener';a.textContent='처음이라면 웹 코트에서 가입하기';d.append(a)}
 }
 d.append(btn('친구 대전으로 돌아가기',()=>friends(true)));
}
function competitionLine(t,playing=false){
 if(!t)return '';
 const series=t.bestOf===3?'3판 2선승　'+t.series.join(' – '):'';
 const rival=(t.ranked?t.rival+'전':'이 방 전적')+' '+t.wins+'승 '+t.losses+'패';
 const run=Math.abs(t.streak)>1?Math.abs(t.streak)+(t.streak>0?'연승':'연패'):'';
 const rank=t.ranked?'단식 '+t.rating+'점'+(t.winner?(t.rated?' ('+(t.delta>0?'+':'')+t.delta+')':' (점수 미반영)'):''):'';
 return [series,rank,!playing||t.wins+t.losses?rival:'',run].filter(Boolean).join('　·　');
}
function friends(fromSettings=false){
 if(mode==='replay'){settings();return}
 if(mode==='duel'){roomCard();return}
 if(mode==='couch'&&fromSettings!==true){settings();return}
 const d=panel('friends','친구 대전');
 if(online){
   const line=document.createElement('div');line.className='sb-main-line';
   const set=()=>roomAssist?'자동 이동':'직접 이동';
   const meaning=()=>roomAssist?'방향키로 조준합니다. 직접 뛰려면 ‘자동 이동’을 눌러 바꾸세요.':'두 선수 모두 방향키나 WASD로 움직이고 조준합니다.';
   const hint=para(meaning(),'sb-faint');hint.id='sb-assist-choice';hint.setAttribute('aria-live','polite');
   const how=btn(set(),()=>{roomAssist=!roomAssist;text(how,set());text(hint,meaning());how.setAttribute('aria-pressed',String(roomAssist))});
   how.setAttribute('aria-describedby',hint.id);
   how.title='두 선수의 이동 방식 바꾸기';how.setAttribute('aria-pressed',String(roomAssist));
   const sets=()=>seriesLength===3?'3판 2선승':'단판';
   const format=btn(sets(),()=>{seriesLength=seriesLength===3?1:3;text(format,sets());format.setAttribute('aria-pressed',String(seriesLength===3))});
   format.title='단판 또는 3판 2선승으로 바꾸기';format.setAttribute('aria-pressed',String(seriesLength===3));
   line.append(para('초대 단식 · 7점'),format,how);
   d.append(line,hint,btn('초대 방 만들기',()=>join(''),true));
 }else d.append(para('5점 선취 · 2점 차 승리 · 7점 상한'),btn('한 화면에서 둘이 하기',pair,true),para('1P　WASD + Z X C　　2P　방향키 + J K L','sb-faint'),document.createElement('hr'),btn('두 창으로 대전 방 만들기',()=>join('')));if(!online)d.querySelector('hr').className='sb-line';
 const form=document.createElement('form');form.className='sb-join';
 const code=document.createElement('input');code.placeholder=online?'방 코드 또는 초대 링크':'방 코드 6자리';code.maxLength=online?2048:7;code.autocomplete='off';code.autocapitalize='characters';code.setAttribute('aria-label','방 코드');
 const alert=para('','sb-alert'),go=btn('참가',null);
 go.type='submit';form.append(code,go);
 form.onsubmit=e=>{e.preventDefault();const room=online?online.parse(code.value):code.value.toUpperCase().replace(/[-\s]/g,'');
   if(!/^[A-Z0-9]{6}$/.test(room)){text(alert,'방 코드 여섯 자리를 확인해 주세요.');code.focus();return}join(room)};
 d.append(form,alert);alert.hidden=true;
 form.addEventListener('submit',()=>{alert.hidden=!alert.textContent});
 if(online){
   const line=document.createElement('hr');line.className='sb-line';
   d.append(para('웹 코트 친구도 참가할 수 있어요. 비밀번호 없는 비공개 단식으로 2점 차 승리, 11점 상한입니다.','sb-faint'),line);
   const actions=document.createElement('div');actions.className='sb-routes';
   actions.append(btn('단식 랭크전',rankCard),btn('한 화면에서 둘이 하기',pair));
   d.append(actions,para('로컬 5점전　·　1P WASD + Z X C / 2P 방향키 + J K L','sb-faint'));
 }else d.append(para('이 PC에서 한 화면이나 두 창으로 플레이할 수 있습니다.','sb-faint'));
}
async function copyRoom(){
 try{await navigator.clipboard.writeText(duel.invite);ping('초대 링크를 복사했습니다')}
 catch{const input=document.createElement('input');input.readOnly=true;input.value=duel.invite;id('main').append(input);input.select()}
}
function roomCard(){
 if(duel?.state==='queued'&&dialog==='room'&&id('queue')){
  text(id('queue'),duel.message);return;
 }
 const d=panel('room',duel?.state==='queued'?'랭크 상대를 찾는 중':duel?.state==='waiting'?'친구를 기다리는 중':'대전 정보');
 if(!duel)return;
 const s=duel;
 if(s.state==='queued'){
   const progress=para(s.message,'sb-rating');progress.id='sb-queue';
   d.append(progress,para('시간이 지나면 검색 범위가 넓어집니다. 두 선수가 이 화면에 있을 때 경기가 열립니다.','sb-faint'),
    btn('검색 취소',()=>{solo();rankCard()},true));
   id('close').hidden=true;return;
 }
 if(s.code&&!s.ranked){
   const code=para(s.code,'sb-code');code.id='sb-room-id';d.append(code);
 }
 d.append(para(s.message||(s.state==='live'?(s.targetPoints||5)+'점 경기 · '+(s.autoAll===false?'직접 이동':'이동 보조'):'경기 준비 중')));
 if(s.ranked&&s.competition)d.append(para(competitionLine(s.competition,true),'sb-rating'),
   para('서브와 일시정지 대기 시간은 각각 45초입니다. 첫 서브 후 시간 초과나 퇴장은 기권패입니다.','sb-faint'));
 if(s.state==='waiting'&&s.bestOf===3)d.append(para('3판 2선승　·　매 경기 두 선수가 동의하면 다음 판이 열립니다.','sb-faint'));
 if(!s.ranked&&s.competition)d.append(para(competitionLine(s.competition),'sb-rating'));
 if(s.state==='waiting'){
   if(online) d.append(btn('초대 링크 복사',copyRoom,true),para('친구는 초대 링크에서 코트를 고를 수 있어요. 언리얼은 한 번 눌러 예약하고, 웹은 샷 키를 누른 뒤 타점에 맞춰 놓습니다.','sb-faint'));
   else d.append(btn('상대 창 열기',()=>{window.open(s.invite,'_blank','noopener,popup,width=1120,height=680')},true),
     btn('초대 링크 복사',copyRoom),para('이 PC에서 별도 창으로 참가하세요. 한 창의 두 탭을 번갈아 쓰면 경기가 정지됩니다.','sb-faint'));
 }
 if(s.state==='live'||s.state==='paused')d.append(btn('계속하기',resume,true));
 if(s.state==='error'&&s.ranked)d.append(btn('랭크전으로 돌아가기',()=>{solo();rankCard()},true));
 else if(s.state==='error')d.append(btn('다른 방 찾기',()=>{solo();friends()},true));
 d.append(btn('나가기',()=>s.state==='live'||s.state==='paused'?confirmLeave():solo()));
 id('close').hidden=['error','waiting','connecting','reconnecting'].includes(s.state);
}
function invited(code){
 if(['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)&&online.canRestore?.({endpoint:window.WebCourtOptions.endpoint,code})){needsSound=!speaker.state.unlocked;if(needsSound){id('audio').classList.add('activate');id('audio').setAttribute('aria-label','소리 켜기')}join(code);return}
 const d=panel('invited','친구의 단식 초대');
 d.append(para(code,'sb-code'),para('비밀번호 없는 비공개 7점 단식에 게스트로 입장합니다.'),btn('대전 참가',()=>join(code),true),para('언리얼은 샷 키를 한 번 눌러 예약합니다. G를 누르면 직접 타이밍을 맞출 수 있어요.','sb-faint'),btn('웹 코트에서 참가',()=>location.assign(webHome+'#room='+code)),para('웹 코트는 샷 키를 누르고 있다가 타점에 맞춰 놓으세요.','sb-faint'),btn('혼자 연습',solo));
 id('close').hidden=true;
}
function join(code,ranked=false){
 const old=sim;mode='duel';duel=null;old.close?.();halted=false;closeMenu(false);
 let client;
 client=(online||ShuttleDuel).create({code,endpoint:window.WebCourtOptions?.endpoint,autoAll:ranked||roomAssist,
   ranked,token:ranked?rankedUser?.token:undefined,bestOf:!ranked&&!code?seriesLength:1,onStatus:s=>{
   if(s.ranked&&s.reason==='accountExpired')rankedUser=null;
   if(s.ranked&&rankedUser&&s.competition?.rating!=null)rankedUser.rating=s.competition.rating;
   if(client===back?.sim){
     back.duel=s;
     if(s.state==='finished')return;
     closeMenu(false);winnerBack();
   }
   if(client!==sim)return;
   const oldState=duel?.state;duel=s;
   if((s.invite||s.ranked)&&s.code)localUrl(s.code);
   if(['waiting','queued','connecting','reconnecting','error'].includes(s.state))roomCard();
   else if(s.state==='live'||s.state==='paused'||s.state==='finished'){
      if(['waiting','queued','connecting','reconnecting'].includes(oldState)&&dialog==='room')closeMenu();
      if(oldState==='live'&&s.state==='live'&&s.message)ping(s.message);
      if(oldState==='finished'&&s.state==='finished'){lastUi='';return}
      if(oldState==='waiting'||oldState==='queued'||oldState==='connecting'||oldState==='finished'||oldState==='reconnecting'){
         updated(oldState==='reconnecting');if(s.state==='live')ping(oldState==='reconnecting'?'경기에 다시 연결했습니다':s.autoAll===false?'두 선수 입장 완료 · 직접 이동':'두 선수 입장 완료',1450);
      }
   }
   lastUi='';endLabel='';
 }});
 sim=client;duel=sim.status();updated();roomCard();
}
function reset(){
 if(mode==='duel'){if(duel?.detached){const rank=duel.ranked;solo();if(rank)rankCard();else friends();return}if(duel?.state==='finished')sim.reset();else ping('진행 중인 대전은 초기화할 수 없습니다');return}
 if(mode==='replay'){leaveReplay();return}
 if(mode==='solo'){const was=sim.frame().assist;sim=bank.create({level,assist:was});halted=false;lastTape=null;updated();return}
 if(mode==='couch'&&!frame.done){ping('대전 중입니다. 나가려면 Esc를 누르세요');return}
 sim.reset();halted=false;lastTape=null;updated();
}
function enter(key,down){
 if(!ready||dialog)return;
 if(down){
   switch(key){
    case 'KeyT':guides();return;case 'KeyB':replaySpeed();return;
    case 'Escape':if(mode==='replay')leaveReplay();else settings();return;
    case 'KeyF':expand();return;case 'KeyP':togglePause();return;
    case 'KeyM':voice();return;case 'KeyV':camera(view+1);return;
    case 'KeyR':reset();return;case 'Slash':rules();return;
    case 'Digit1':case 'Digit2':case 'Digit3':case 'Digit4':camera(Number(key.at(-1))-1);return;
   }
 }
 if(halted||mode==='replay')return;
 if(mode==='solo'&&frame.phase==='point'&&down&&['Space','KeyZ','KeyX','KeyC','KeyJ','KeyK','KeyL'].includes(key)&&frame.wait>.32){
    const was=sim.frame().assist;sim=bank.create({level,assist:was});lastTape=null;updated();
 }
 if(mode==='couch'){
  const map={KeyJ:'KeyZ',KeyK:'KeyX',KeyL:'KeyC',ArrowUp:'ArrowDown',ArrowDown:'ArrowUp',ArrowLeft:'ArrowRight',ArrowRight:'ArrowLeft',KeyH:'KeyG'};
  const who=Object.hasOwn(map,key)?-1:1;
  sim.key(map[key]||key,down,who);
  if(down&&(key==='KeyH'||key==='KeyG'))ping((who===1?'1P ':'2P ')+(sim.frame(who).assist?'보조 켬':'수동 조작'));
  return;
 }
 sim.key(key,down);
 if(key==='KeyG'&&down&&mode==='solo')ping(sim.frame().assist?'이동 · 타이밍 보조 켬':'수동 조작 · 셔틀 아래로 이동해 키를 놓으세요');
}
function rawKey(e){
 if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!keys.has(e.code))return;
 if(!ready)return;
 if(dialog){
   if(e.code==='Escape'&&e.type==='keydown'&&!id('close').hidden){e.preventDefault();e.stopImmediatePropagation();closeMenu()}
   return;
 }
 e.preventDefault();e.stopImmediatePropagation();
 if(e.repeat)return;
 if(e.type==='keydown'){
   unlockSound();
   if(e.code.startsWith('Arrow'))text(root.querySelector('.sb-keys'),'← ↑ ↓ →');
   if(['KeyA','KeyD','KeyS','KeyW'].includes(e.code))text(root.querySelector('.sb-keys'),'W A S D');
   const shots=['KeyJ','KeyK','KeyL'].includes(e.code)?'JKL':['KeyZ','KeyX','KeyC'].includes(e.code)?'ZXC':'';
   if(shots)controls.forEach((b,i)=>text(b.querySelector('kbd'),shots[i]));
 }
 enter(e.code,e.type==='keydown');
}
window.addEventListener('keydown',rawKey,true);window.addEventListener('keyup',rawKey,true);
function unlockSound(){
 speaker.unlock();
 if(needsSound){needsSound=false;id('audio').classList.remove('activate');id('audio').setAttribute('aria-label','소리 끄기')}
}
CourtUI.input=unlockSound;
window.addEventListener('pointerdown',e=>{if(!needsSound||!id('audio').contains(e.target))unlockSound()},true);
window.addEventListener('blur',()=>{release();prev=performance.now()});
document.addEventListener('visibilitychange',()=>{prev=performance.now();if(document.hidden)release();else fx.reset()});
for(const b of controls){
 const code=b.dataset.hit;
 b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);enter(code,true)});
 const up=e=>{if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);enter(code,false)};
 b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);
 b.addEventListener('click',e=>{if(e.detail===0){enter(code,true);enter(code,false)}});
}
id('friend').onclick=friends;id('view').onclick=()=>camera(view+1);
if(id('switch'))id('switch').onclick=e=>{e.preventDefault();goHome()};
id('pause').onclick=togglePause;id('audio').onclick=()=>{if(needsSound){unlockSound();ping('소리 켬')}else voice()};id('menu').onclick=settings;id('fs').onclick=expand;
id('hint').onclick=rules;id('close').onclick=()=>closeMenu();
id('assist').onclick=()=>{enter('KeyG',true);enter('KeyG',false)};
id('again').onclick=reset;id('watch').onclick=startReplay;
const cue=id('prompt'),end=id('end'),speed=root.querySelector('.sb-speed');
const me=root.querySelector('.sb-me'),other=root.querySelector('.sb-them');
function renderUI(f,now){
 const phase=f.phase,couch=mode==='couch',duo=mode==='duel',isReplay=mode==='replay',inPlay=phase==='play';
 let prompt='',type='',waiting=duo&&duel?.state!=='live';
 if(halted)prompt='일시정지　·　P를 눌러 계속';
 else if(duo&&duel?.state==='paused')prompt=duel.message;
 else if(isReplay)prompt=f.ended?'다시보기 종료':'B　'+replayRate+'배속　·　V 시점　·　Esc 나가기';
 else if(!waiting&&phase==='ready'){
  if(f.server===1){type='ready';prompt='서브하기'}
  else prompt='상대 서브를 기다리는 중';
 }else if(!waiting&&inPlay&&f.incoming){
  if(f.pending)prompt='스윙';
  else if(f.queued){prompt=(f.held&&f.held!==f.queued?'페인트 · ':'')+(names[f.queued]||'샷')+' 예약　·　방향키로 조준';type='queued'}
  else if(f.canHit){prompt=f.assist?'지금 치세요':'키를 놓으세요';type='now'}
  else if(!f.assist)prompt=f.held?'타이밍에 맞춰 키 놓기':'셔틀 아래로 이동';
  else prompt='받을 샷을 고르세요';
 }else if(!waiting&&inPlay&&f.rally===1)prompt='상대가 친 뒤 Z · X · C 중 하나를 누르세요';
 if(couch&&!halted){
    type='';
    if(phase==='ready')prompt=f.server===1?'1P 서브　·　Z 길게 / X 짧게':'2P 서브　·　J 길게 / K 짧게';
    if(inPlay){
     const rec=f.incoming?f:sim.frame(-1),p=f.incoming?'1P　':'2P　';
     if(rec.pending)prompt=p+'스윙';
     else if(rec.queued){prompt=p+(rec.held&&rec.held!==rec.queued?'페인트 · ':'')+(names[rec.queued]||'샷')+' 예약　·　'+(f.incoming?'WASD':'방향키')+'로 조준';type='queued'}
     else if(rec.canHit){prompt=p+(rec.assist?'지금 치세요':'키를 놓으세요');type='now'}
     else if(rec.held)prompt=p+'타이밍에 맞춰 키 놓기';
     else prompt=p+(f.incoming?'Z 클리어　X 드롭　C 스매시':'J 클리어　K 드롭　L 스매시');
    }
    if(phase==='point'&&!f.done)prompt=(f.winner===1?'1P':'2P')+' 득점　·　'+(f.reason||'');
 }
 const point=phase==='point',showEnd=point&&!dialog&&((duo&&duel?.state==='finished')||(couch&&f.done)||(!duo&&!couch&&!isReplay&&f.wait>.46)||(isReplay&&f.ended));
 const stat=[mode,phase,f.rally,f.last,f.server,f.score[0],f.score[1],+f.assist,f.held,f.queued,prompt,type,+showEnd,duel?.state,duel?.rematch,duel?.peerRematch,duel?.code,dialog].join('|');
 if(lastUi!==stat){
   lastUi=stat;
   root.dataset.phase=phase;root.dataset.mode=mode;root.dataset.view=String(view);
   const tag=duo||couch?pointCall(f):'';
   const paused=halted||duo&&duel?.pausedByMe;
   id('pause').classList.toggle('resume',!!paused);id('pause').disabled=showEnd||!!dialog||(point&&!duo)||!!(duo&&waiting&&!paused);
   id('pause').setAttribute('aria-label',paused?'계속하기':'일시정지');
   id('pause').title=(paused?'계속하기':'일시정지')+' (P)';
   id('long').classList.toggle('match-point',!!tag);
   root.dataset.lights=!tag?'':tag==='듀스'?'even':tag==='마지막 한 점'?'last':f.score[0]>f.score[1]?'lead':'chase';
   const table=duo?duel?.competition:null;
   text(id('kind'),isReplay?'다시보기':couch?'로컬 2인전':duo?duel.ranked?'랭크전':duel.bestOf===3?'3판 2선승 '+(table?.series.join('–')||'0–0'):(duel?.targetPoints||5)+'점 대전':'한 랠리');
   text(id('p1'),f.score[0]);text(id('p2'),f.score[1]);text(me.querySelector('span'),couch?'1P':'나');text(id('name'),couch?'2P':duo?'상대':'CPU');
   me.classList.toggle('serve',f.server===1);other.classList.toggle('serve',f.server===-1);
   text(id('long'),(tag?tag+(f.rally?'　·　':''):'')+(f.rally>0?f.rally+'타 랠리':!tag&&(duo||couch)?(duel?.targetPoints||5)+'점 선취 · '+(duel?.scoreCap||7)+'점 상한':''));
   text(id('friend').querySelector('span'),isReplay?'다시보기 메뉴':couch?'대전 메뉴':duo?duel.ranked?'랭크전':duel?.code||'대전 정보':'친구 대전');
   text(id('motion'),(duo&&online?duel?.autoAll:!!(f.incoming&&(f.queued||f.held||f.pending)))?'조준':'이동 · 조준');
   text(id('assist'),duo&&online?(f.assist?'G　예약 켬':'G　직접 타격'):f.assist?'G　보조 켬':'G　수동');id('assist').classList.toggle('off',!f.assist);
   text(cue,prompt);cue.dataset.mode=type;cue.hidden=!!dialog||showEnd;
   controls.forEach((el,i)=>{
     const serve=phase==='ready'||phase==='service',kind=['clear','drop','smash'][i];
     text(el.querySelector('span'),serve?['긴 서브','짧은 서브','스매시'][i]:names[kind]);
     el.classList.toggle('active',(f.queued||f.held)===kind);
     el.disabled=!!dialog||isReplay||waiting||halted||(serve&&(i===2||f.server===-1))||showEnd;
   });
   id('assist').disabled=!!dialog||isReplay||waiting||halted;
   end.hidden=!showEnd;root.querySelector('.sb-dock').hidden=!!dialog||showEnd||couch;
   if(showEnd){
     const won=f.winner===1;
     end.classList.toggle('lost',!won);
     const sets=table?.bestOf===3;
     text(id('series'),competitionLine(table));
     text(id('end-type'),isReplay?'REPLAY':sets&&table.final?'SERIES RESULT':duo||couch?'MATCH RESULT':won?'POINT WON':'POINT LOST');
     text(end.querySelector('h2'),isReplay?'다시보기 종료':couch?(won?'1P 승리':'2P 승리'):duo?sets&&table.final?won?'시리즈 승리':'시리즈 패배':won?'경기 승리':'경기 패배':won?'득점':'상대 득점');
     const summary=couch||duo?f.score.join('  –  '):f.rally+'타 랠리'+(f.reason?'　·　'+f.reason:'');
     text(end.querySelector('p'),summary+(duo&&duel.detached?'　·　친구가 나갔습니다':duo&&duel.peerRematch?'　·　상대가 재경기를 원합니다':''));
     const hs=duo?sim.stats?.()||duel?.stats||report.stats:report.stats;
     text(id('record'),!isReplay&&hs.high?((duo||couch?'최장 '+hs.high+'타　·　':'')+'최고 '+hs.peak+' km/h'+(hs.jumps?'　·　점프 '+hs.jumps+'회':'')):'');
     const totals=duo&&duel.precision||report.precision;
     const details=totals.centre.map((n,j)=>'정타 '+n+' · 수비 '+totals.saves[j]);
     text(id('grades'),isReplay?'':(couch?'1P  ':'나  ')+details[0]+(duo||couch?'　 /　'+(couch?'2P  ':'상대  ')+details[1]:''));
     text(id('watch'),isReplay?'결정타 다른 각도':duo||couch?'하이라이트':'다시보기');
     text(id('again'),isReplay&&back?'결과로 돌아가기':couch?'재경기　R':duo?duel.detached?'새 대전':duel.rematch?'상대 동의 대기 중':sets?table.final?'새 시리즈　R':'다음 경기　R':'재경기　R':'새 랠리　R');
     id('again').disabled=!!(duo&&duel.rematch);id('watch').hidden=isReplay?(!back||!report.available):((duo||couch)?(!report.available||duel?.rematch):!lastTape);
   }
   if(point&&!showEnd&&duo&&!waiting){text(cue,(f.winner===1?'내 득점':'상대 득점')+(f.reason?'　·　'+f.reason:''));cue.dataset.mode=f.winner===1?'now':''}
 }
 speed.hidden=!!dialog||showEnd||now>speedTime;
 if(!speed.hidden&&f.hit){
   const h=f.hit,tag=id('touch'),grade=h.confirmed===false||h.restored?'':h.centre?(h.defence?'정타 · 블록':'정타'):'';
   const guard=({body:'몸쪽 수비',back:'백핸드 수비',fore:'포핸드 수비'})[h.defence];
   const stamp=grade||guard||'';
   if(tag.textContent!==stamp){text(tag,stamp);tag.hidden=!stamp;tag.classList.toggle('guard',!!guard)}
   text(id('velocity'),Math.round(f.speed));text(id('stroke'),(couch?(f.hit.side===1?'1P':'2P'):(f.hit.side===1?'나':'상대'))+' · '+nameHit(f))}
}
function loop(now){
 if(lastPaint&&now-lastPaint<7.6){requestAnimationFrame(loop);return}
 lastPaint=now;
 const dt=Math.max(0,Math.min(.075,(now-prev)/1000));prev=now;
 if(!ready){requestAnimationFrame(loop);return}
 const canMove=!halted&&!document.hidden;
 const wasPoint=frame.phase==='point';
 if(canMove)frame=sim.step(dt*(mode==='replay'?replayRate:1));else frame=sim.frame();
 if(mode!=='replay'&&(!duel||duel.state==='live'||duel.state==='finished'))report.read(frame);
 if(!wasPoint&&frame.phase==='point'&&mode==='solo')lastTape=sim.tape?.();
 if(frame.phase==='point'&&mode==='solo'&&frame.wait>1.3&&!lastEnd){lastTape=sim.tape?.();lastEnd=true}
 if(frame.phase!=='point')lastEnd=false;
 let fresh=rig.render(frame,view,round,training&&mode!=='replay',mode==='couch');
 if(fresh){
   liveInfo=rig.out;newest=now;deliveries++;
 }else skips++;
 const impact=speaker.handle(frame,fresh?liveInfo:null,halted||duel?.state==='paused'||duel?.state==='waiting');
 if(impact){speedTime=now+1230;speed.classList.toggle('power',frame.hit?.kind==='smash'&&frame.speed>95)}
 fx.draw(frame,liveInfo,now,impact,view);renderUI(frame,now);
 ++allFrames;
 requestAnimationFrame(loop);
}
function activate(){
 if(ready||!started||typeof window.shuttlePresent!=='function')return;
 ready=true;root.hidden=false;updated();canvas.focus({preventScroll:true});
 if(roomFromLink){const code=roomFromLink;roomFromLink=null;online?invited(code):join(code)}
}
window.addEventListener('shuttle-ready',activate);
window.addEventListener('ue-ready',()=>{started=true;activate()});
window.addEventListener('ue-first-frame',()=>{document.title='셔틀비트 · SHUTTLEBEAT'});
window.addEventListener('ue-exit',()=>{ready=false;root.hidden=true});
window.courtStatus=()=>({ready,started,mode,view,dialog,paused:halted,duel,round,deliveries,skips,frames:allFrames,
 lastDraw:Math.round(performance.now()-newest),state:frame,info:liveInfo?Array.from(liveInfo):null,
 intensity:fx.level(),precision:duel?.precision||report.precision,audio:speaker.state,stats:sim.stats?.()||duel?.stats||report.stats,highlight:report.available,training,replayRate,level,wire:Array.from(rig.packet)});
requestAnimationFrame(loop);
})();
