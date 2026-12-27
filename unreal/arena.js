(()=>{
 const root=document.createElement('div');root.id='sb';
 root.hidden=true;
 root.innerHTML=`
 <div id="sb-lights" aria-hidden="true"></div>
 <canvas id="sb-glow" aria-hidden="true"></canvas>
 <section class="sb-head">
  <div class="sb-brand"><img src="logo.svg" alt=""><div>SHUTTLEBEAT</div><span id="sb-kind">한 랠리</span></div>
  <div id="sb-scores"><div class="sb-me"><i></i><span>나</span><b id="sb-p1">0</b></div><div class="sb-them"><i></i><span id="sb-name">CPU</span><b id="sb-p2">0</b></div></div>
  <div id="sb-long"></div>
 </section>
 <div class="sb-tools">
  <button id="sb-friend" class="sb-duo"><svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3.4"/><path d="M2 20v-1a7 7 0 0 1 14 0v1M16 5a3 3 0 0 1 0 6m2 2q4 1 4 7"/></svg><span>친구 대전</span></button>
  <button id="sb-view" title="시점 바꾸기 (V)" aria-label="시점 바꾸기"><svg viewBox="0 0 24 24"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg></button>
  <button id="sb-pause" aria-label="일시정지" title="일시정지 (P)"><svg viewBox="0 0 24 24"><path class="sb-stop" d="M8 5v14m8-14v14"/><path class="sb-resume" d="M6 4l13 8-13 8Z"/></svg></button>
  <button id="sb-audio" aria-label="소리 끄기" title="소리 (M)"><svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3Z"/><path class="sb-wave" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="sb-mute" d="m16 9 6 6m0-6-6 6"/></svg></button>
  <button id="sb-fs" title="전체 화면 (F)" aria-label="전체 화면"><svg viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg></button>
  <button id="sb-menu" title="메뉴 (Esc)" aria-label="경기 메뉴"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
 </div>
 <div class="sb-speed" hidden><div id="sb-velocity"></div><em>km/h</em><span id="sb-stroke"></span><strong id="sb-touch" hidden></strong></div>
 <div id="sb-prompt" aria-live="polite"></div><div id="sb-note" role="status" hidden></div>
 <div class="sb-dock">
  <div class="sb-help"><span class="sb-keys">← ↑ ↓ →</span><span id="sb-motion">이동 · 조준</span><button id="sb-assist" type="button">G &nbsp;보조 켬</button></div>
  <div class="sb-shots">
   <button data-hit="KeyZ"><kbd>Z</kbd><span>긴 서브</span></button>
   <button data-hit="KeyX"><kbd>X</kbd><span>짧은 서브</span></button>
   <button data-hit="KeyC"><kbd>C</kbd><span>스매시</span></button>
  </div>
  <button id="sb-hint">조작법 <kbd>?</kbd></button>
 </div>
 <div id="sb-end" hidden><span id="sb-end-type"></span><h2></h2><p></p><div id="sb-record"></div><div id="sb-grades"></div><div id="sb-series"></div><div id="sb-end-actions"><button id="sb-again" class="sb-main">한 번 더</button><button id="sb-watch">다시보기</button></div></div>
 <div id="sb-overlay" hidden>
   <section role="dialog" aria-modal="true" aria-labelledby="sb-title">
    <div class="sb-card-title"><div><small>SHUTTLEBEAT</small><h2 id="sb-title"></h2></div>
    <button id="sb-close" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div>
    <div id="sb-main"></div>
   </section>
 </div>`;
 document.body.append(root);
 if(window.WebCourtOptions?.home){
   const home=document.createElement('a');home.id='sb-switch';home.href=window.WebCourtOptions.home;home.title='웹 코트로 돌아가기';home.textContent='웹 코트 ↗';
   root.querySelector('.sb-brand').append(home);
   const back=document.createElement('a');
   const invite=window.ShuttleOnline?.parse(location.href);
   back.href=window.WebCourtOptions.home+(invite?'#room='+invite:'');
   back.textContent=invite?'같은 방을 웹 코트에서 열기':'웹 코트로 돌아가기';back.id='sb-home-loading';
   document.body.append(back);
   addEventListener('ue-ready',()=>back.remove(),{once:true});
 }
 document.documentElement.lang='ko';
 window.CourtUI={root,id:k=>document.getElementById('sb-'+k)};
})();
// Keep the platform's real progress, gates and recovery cards. Localize only
// the ready path, with no extra network dependency or fabricated percentage.
(()=>{
 const box=document.getElementById('cover'),art=document.getElementById('art');
 const heading=document.getElementById('cover-title'),bar=document.getElementById('progressbar'),loader=document.getElementById('loader');
 if(!box||!heading||!bar||!loader)return;
 heading.textContent='SHUTTLEBEAT';bar.setAttribute('aria-label','코트 불러오기');
 const status=document.createElement('div');status.id='sb-loading';status.setAttribute('role','status');
 const hint=document.createElement('div');hint.id='sb-loading-hint';
 const isFriend=new URL(location.href).searchParams.has('room')||new URLSearchParams(location.hash.slice(1)).has('room');
 hint.textContent=isFriend?'두 선수가 모두 입장하면 경기가 시작됩니다.':'스페이스로 서브를 시작하고, Z · X · C로 다음 샷을 고르세요.';
 loader.append(status,hint);
 let init=false;
 function sync(){
   const n=Math.min(100,Math.max(0,parseInt(bar.getAttribute('aria-valuenow'),10)||0));
   const label=init?'선수 동작을 준비하고 있습니다':n>82?'조명과 코트 재질을 준비하고 있습니다':n>16?'경기장을 불러오고 있습니다':'코트를 준비하고 있습니다';
   const text=label+(n&&n<100?'　'+n+'%':'');
   if(status.textContent!==text)status.textContent=text;
 }
 const observer=new MutationObserver(sync);observer.observe(bar,{attributes:true,attributeFilter:['aria-valuenow']});sync();
 addEventListener('ue-first-frame',()=>{init=true;sync()});
 addEventListener('ue-ready',()=>{observer.disconnect();status.textContent='곧 코트에 입장합니다';});
 addEventListener('shuttle-error',()=>{
   const c=window.courtInitError;
   const detail=['코트','선수 모델','경기장 재질','경기복','선수 모션','표정','문자','네트','신발'][c]||'선수';
   const panel=document.createElement('div');panel.id='sb-load-failed';panel.setAttribute('role','alert');
   const msg=document.createElement('p');msg.textContent=detail+' 데이터를 불러올 수 없습니다. ('+c+')';
   const btn=document.createElement('button');btn.textContent='다시 시도';btn.onclick=()=>location.reload();
   panel.append(msg,btn);document.body.append(panel);
 });
})();
// Supply the platform localization table before wasm-strings.js starts its checks.
(()=>{
 const strings=window.ueStrings??={};
 strings.ko={...strings.ko,
  'Turn your phone sideways to play':'기기를 가로로 돌려 주세요',
  'Click or press a key for sound':'화면을 클릭하거나 키를 누르면 소리가 켜집니다.',
  'The game stopped.':'경기 실행이 멈췄습니다',
  'The game stopped with an error.':'오류로 경기가 중단됐습니다. 다시 불러와 주세요.',
  'The connection was lost.':'코트 연결이 끊겼습니다',
  'The connection to the game server was lost while the game was downloading. Reload to continue the download.':'게임을 내려받는 중에 연결이 끊겼습니다. 다시 불러오면 이어서 받을 수 있습니다.',
  'Checking the browser':'브라우저 확인',
  'Finding the graphics card':'그래픽 장치 확인',
  'Picking the settings':'화질 설정',
  'Downloading the game':'경기 파일 받기',
  'Starting the engine':'언리얼 엔진 준비',
  'Loading the level':'코트 열기',
  'not supported':'지원되지 않음',
  'Loading':'불러오는 중',
  'Ready':'준비 완료',
  'Reload':'다시 불러오기',
  'Download the log':'진단 기록 저장',
  'Copy the link for Chrome':'Chrome용 링크 복사',
  'Get Chrome':'Chrome 받기',
  'Play again':'다시 플레이',
  'Thanks for playing':'함께해 주셔서 감사합니다',
  "%s can't run in this browser":'이 브라우저에서는 언리얼 코트를 열 수 없습니다',
  "%s can't run on this GPU":'이 그래픽 장치에서는 언리얼 코트를 열 수 없습니다',
  "%s can't run on this device":'이 기기에서는 언리얼 코트를 열 수 없습니다',
  "%s can't run on this site":'언리얼 코트를 불러오지 못했습니다',
  "%s can't use the GPU in this browser":'브라우저에서 그래픽 장치를 사용할 수 없습니다',
  "%s needs the browser's hardware acceleration":'언리얼 코트에는 브라우저의 그래픽 가속이 필요합니다',
  'This browser has no WebGPU.':'이 브라우저에서 WebGPU를 사용할 수 없습니다.',
  'This browser has no WebGPU. Update Chrome to the current version.':'언리얼 코트에는 WebGPU가 필요합니다. Chrome을 업데이트하거나 웹 코트에서 플레이해 주세요.',
  'This browser has no WebGPU. Try it in Chrome.':'이 브라우저에서는 WebGPU를 쓸 수 없습니다. Chrome이나 웹 코트에서 다시 시도해 주세요.',
  'This game needs a desktop or laptop computer: phones and tablets are not supported.':'키보드가 있는 PC에서 플레이해 주세요. 휴대전화와 태블릿에서는 웹 코트로 입장할 수 있습니다.'
 };
 const card=document.getElementById('error'),fallback=document.getElementById('sb-home-loading');
 if(!card||!fallback)return;
 const show=()=>{
   if(!card.getClientRects().length)return;
   const message=document.getElementById('error-text'),key=message?.textContent?.trim();
   const translated=Object.hasOwn(strings.ko,key)?strings.ko[key]:null;
   if(message&&translated&&message.textContent!==translated)message.textContent=translated;
   if(card.contains(fallback))return;
   const alt=fallback;
   if(!alt.href.includes('#room='))alt.textContent='웹 코트에서 플레이';
   const row=card.querySelector('#reload')?.parentNode;
   if(row)row.prepend(alt);else card.append(alt);
   fallback.classList.add('sb-at-stop');
 };
 const observer=new MutationObserver(show);
 observer.observe(document.getElementById('cover'),{attributes:true,attributeFilter:['class','style','hidden'],childList:true,subtree:true});
 addEventListener('ue-ready',()=>observer.disconnect(),{once:true});
})();
// Keep native HTML focus and activation above Unreal's canvas keyboard lock.
(()=>{
 const {id,root}=CourtUI,overlay=id('overlay'),canvas=document.getElementById('canvas');
 const items=()=>[...overlay.querySelectorAll('button:not(:disabled),input,a[href]')].filter(x=>x.getClientRects().length);
 function visit(el){
   el?.focus({preventScroll:true});
   el?.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function first(){
   if(overlay.hidden)return;
   const options=items(),primary=options.find(x=>x.classList.contains('sb-main'));
   visit(primary||options.find(x=>x!==id('close'))||options[0]);
 }
 CourtUI.panelFocus=()=>{
   const pane=overlay.querySelector('section');pane.scrollTop=0;
   for(const el of root.children)if(el!==overlay)el.inert=true;
   queueMicrotask(first);
 };
 CourtUI.releaseFocus=()=>{for(const el of root.children)el.inert=false};
 function nav(e){
   if(root.hidden)return;
   const tab=e.key==='Tab'&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
   const control=root.contains(e.target)&&e.target.closest?.('a,button,input');
   if(tab){
     e.stopImmediatePropagation();
     if(e.type!=='keydown')return;
     if(!overlay.hidden){
       e.preventDefault();
       const nodes=items(),i=nodes.indexOf(document.activeElement);
       if(i===-1){first();return}
       visit(nodes[(i+(e.shiftKey?-1:1)+nodes.length)%nodes.length]);
     }else if(!id('end').hidden&&document.activeElement===canvas){
       const endButtons=[...id('end').querySelectorAll('button:not(:disabled)')].filter(x=>x.getClientRects().length);
       if(endButtons.length){e.preventDefault();visit(e.shiftKey?endButtons.at(-1):endButtons[0])}
     }
     return;
   }
   const activate=e.code==='Space'||e.key==='Enter';
   if(!overlay.hidden&&e.key!=='Escape'||activate&&control){
     e.stopImmediatePropagation();
     if(activate&&e.type==='keydown'&&e.target!==id('audio'))CourtUI.input?.();
     if(activate&&e.repeat&&e.target.tagName!=='INPUT')e.preventDefault();
     if(e.type==='keydown'&&e.code==='Space'&&control?.tagName==='A'){e.preventDefault();if(!e.repeat)control.click()}
   }
 }
 for(const name of ['keydown','keyup'])window.addEventListener(name,nav,true);
 for(const name of ['copy','cut','paste'])window.addEventListener(name,e=>{
   if(!overlay.hidden&&overlay.contains(e.target))e.stopImmediatePropagation();
 },true);
 window.addEventListener('focusin',e=>{
   if(!root.hidden&&!overlay.hidden&&!overlay.contains(e.target))first();
 },true);
 root.addEventListener('click',e=>{
   if(e.detail&&overlay.hidden&&e.target.closest?.('button'))canvas.focus({preventScroll:true});
 });
})();
