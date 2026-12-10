'use strict';
(()=>{
const C=SWCore, mobile=!!window.schoolworkMobile, btn=$('#driveTestButton'), status=$('#syncStatus');
let busy=false, draft=false, kickTimer=null, rerun=false;
const origSave=save, origRender=render;
const meta=()=>db._swDrive;
function setStatus(t){status.textContent=t;}
function writeLocal(next){const r=native.write(JSON.stringify(next));if(!r.ok)throw Error(r.error);db=next;storageOk=true;}
function safe(){const active=document.activeElement,emptyQuick=['taskTitle','brief조례','brief종례'].includes(active?.id)&&!active.value;return !draft&&!$('#dialog').open&&(!active?.matches('input:not([type=checkbox]):not([type=radio]),textarea,select')||emptyQuick);}
function kick(delay=250){if(!meta())return;clearTimeout(kickTimer);kickTimer=setTimeout(()=>{kickTimer=null;if(busy){rerun=true;return;}void sync();},delay);}
function call(a){return native.driveTest(a).then(r=>{if(!r.ok)throw Error(r.error);return r;});}
function checkData(d){const r=native.validate(JSON.stringify(d));if(!r.ok)throw Error(r.error);}
let last=C.data(db);
render=function(){draft=false;origRender();if(mobile){$('#main').inert=!meta();$('#nav').inert=!meta();}};
document.addEventListener('input',e=>{if(e.target.matches('input:not([type=checkbox]):not([type=radio]),textarea,select')&&e.target.closest('#main')&&!['pageDate','classSelect','behaviorSearch'].includes(e.target.id)&&!e.target.dataset.act)draft=true;});
document.addEventListener('change',e=>{if(e.target.matches('input:not([type=checkbox]):not([type=radio]),textarea,select')&&e.target.closest('#main')&&!e.target.dataset.act&&!['pageDate','classSelect','behaviorSearch'].includes(e.target.id))draft=true;});
save=function(){let m=meta();if(m){const ops=C.diff(last,C.data(db));if(ops.length){m.pending.push(C.batch(m.dataset,ops));last=C.data(db);}const ok=origSave();if(ok){setStatus(m.pending.length?'로컬 저장 · '+m.pending.length+'건 전송 대기':'로컬 저장 · 동기화 준비');if(m.pending.length)kick();}return ok;}const ok=origSave();if(ok)last=C.data(db);return ok;};
const origAction=action;action=async e=>{const a=e.target.closest('[data-act]')?.dataset.act;if((meta()||mobile)&&['restore','reset'].includes(a)){toast('동기화 사용 중에는 초기화 및 백업 복원을 제한합니다.');return;}return origAction(e);};
function statusText(){return meta()?`${meta().pending.length}건 전송 대기 · 20초마다 확인`:'아직 업무 동기화를 시작하지 않았습니다.';}
async function sync(mode='normal'){
 if(busy||(!meta()&&mode==='normal'))return;
 if(!native.authStatus().connected){checkAuth();return;}
 if(mode==='normal'&&!safe()&&!meta()?.pending.length)return;
 if(!storageOk){setStatus('로컬 저장 실패 · 동기화 중단');return;}
 busy=true;setStatus('Drive 확인 중…');
 try{
  let rows=(await call({kind:'syncList'})).rows;let m=meta();
  if(mode==='start'){
   if(m)throw Error('이미 동기화가 시작되었습니다.');if(rows.length)throw Error('이미 Drive에 데이터가 있습니다. 기존 데이터 보호를 위해 새 PC 초기화는 중단합니다.');if(!safe())throw Error('작성 중인 내용을 저장한 후 다시 시도하세요.');
   const dataset=C.uuid();const next={...db,_swDrive:{dataset,known:[],pending:[C.batch(dataset,C.diff(null,C.data(db)),true)]}};writeLocal(next);m=meta();
  }
  if(mode==='join'){
   if(m)throw Error('이미 연결한 기기입니다.');const merged=C.replay(rows);checkData(merged.data);if(!safe())throw Error('작성 중인 내용을 저장한 후 다시 시도하세요.');writeLocal({...merged.data,_swDrive:{dataset:merged.dataset,known:merged.known,pending:[]}});last=C.data(db);behaviorType=db.behaviorTypes[0];render();setStatus('Drive 연결 완료');return;
  }
  if(!m)return;
  const existing=new Set(rows.map(r=>r.batch.id));if(m.known.some(id=>!existing.has(id)))throw Error('기존 서버 기록이 보이지 않습니다. 계정·연결을 확인하세요. 자동 변경을 중단합니다.');
  if(rows.length){C.replay(rows,[],m.dataset);}else if(!m.pending.some(b=>b.genesis))throw Error('Drive 원본이 확인되지 않습니다.');
  let wrote=false;for(const b of [...m.pending]){if(existing.has(b.id))continue;const r=await call({kind:'syncWrite',batch:b});rows.push(r.row);existing.add(b.id);wrote=true;}
  // A fresh list is needed to see independent writes from the other device.
  if(wrote){const fresh=(await call({kind:'syncList'})).rows;const listed=new Set(fresh.map(r=>r.batch.id));if([...existing].some(id=>!listed.has(id)))throw Error('Drive 기록 반영 대기 중 · 다음 확인에서 재시도');rows=fresh;}const ids=new Set(rows.map(r=>r.batch.id));
  if(!safe()||!storageOk){setStatus('전송 확인 중 · 입력 종료 후 다시 반영');return;}
  m=meta();const remaining=m.pending.filter(b=>!ids.has(b.id));const merged=C.replay(rows,remaining,m.dataset);checkData(merged.data);const changedView=C.diff(C.data(db),merged.data).length>0;
  const next={...merged.data,_swDrive:{dataset:m.dataset,known:merged.known,pending:remaining}};if(!C.eq(db,next))writeLocal(next);last=C.data(db);if(!db.behaviorTypes.includes(behaviorType))behaviorType=db.behaviorTypes[0];if(changedView)render();setStatus(remaining.length?'전송 대기 '+remaining.length+'건':'Drive 동기화 완료');
 }catch(e){setStatus('동기화 보류 · '+e.message);if(mode!=='normal')toast(e.message);}finally{busy=false;if(rerun){rerun=false;kick();}}
}
btn.textContent='구글 동기화';btn.onclick=()=>{
 modal('구글 드라이브 동기화',`<div class="stack"><p>명렬·출결·누가기록·생활지도·할 일·조종례·설정을 Drive 앱 전용 공간에 저장합니다. 학교에서 허용한 정보만 동기화하세요.</p><p id="dsStatus" class="pre" role="status"></p><button id="dsConnect" class="primary">${mobile?'구글 계정 연결':'구글 계정 다시 연결 (필요할 때만)'}</button><button id="dsStart" ${meta()?'disabled':''}>${mobile?'PC 데이터 처음 불러오기':'이 PC 데이터로 동기화 시작'}</button><button id="dsNow" ${meta()?'':'disabled'}>지금 동기화</button><p class="muted">${mobile?'토큰 만료 또는 앱 재실행 시 구글 연결이 필요할 수 있습니다. 브라우저 저장소를 삭제하면 미전송 기록이 유실될 수 있습니다.':'동기화 시작 후 초기화·백업 복원은 제한됩니다. 기존 로컬 저장 및 백업은 유지됩니다.'}</p></div>`);
 $('#dsStatus').textContent=statusText();$('#dsConnect').onclick=async()=>{try{const r=await call('connect');if($('#dsStatus'))$('#dsStatus').textContent=r.message;if(meta())kick();}catch(e){if($('#dsStatus'))$('#dsStatus').textContent=e.message;}};
 function launch(mode){if(draft&&!confirm('아직 저장하지 않은 입력이 있을 수 있습니다. 화면을 새로 불러올까요?'))return;$('#dialog').close();draft=false;render();document.activeElement?.blur();void sync(mode);}
 $('#dsStart').onclick=()=>{if(!confirm(mobile?'PC에서 등록한 데이터를 불러올까요?':'이 PC의 데이터를 Google Drive에 저장할까요? 학교에서 허용한 정보만 동기화하세요.'))return;launch(mobile?'join':'start');};$('#dsNow').onclick=()=>launch('normal');
 };
 if(mobile&&!meta()){setStatus('구글 연결 후 PC 데이터 불러오기');$('#main').inert=true;$('#nav').inert=true;}else setStatus(statusText());
 setInterval(()=>{if(meta()&&(!mobile||document.visibilityState==='visible'))kick(0);},20000);
 window.addEventListener('online',()=>kick(0));
 window.addEventListener('focus',()=>kick(250));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')kick(0);});
 if(meta()&&!mobile)kick(0);
// Authentication reminder is separate from record editors; it never discards pending data.
 const reminder=$('#authReminder'), loginButton=$('#authReminderLogin'), laterButton=$('#authReminderLater'), loginError=$('#authReminderError');
 let wasConnected=null, notified=false, dismissedAt=0, connecting=false;
 function checkAuth(foreground=false){
  const connected=native.authStatus().connected;
  if(connected){wasConnected=true;notified=false;dismissedAt=0;btn.classList.remove('auth-needed');btn.textContent='구글 동기화';if(reminder.open)reminder.close();return;}
  if(wasConnected===true){notified=false;dismissedAt=0;}wasConnected=false;btn.classList.add('auth-needed');btn.textContent='구글 재연결';setStatus('구글 연결 필요 · 기기 저장 유지');
  if(foreground&&dismissedAt&&Date.now()-dismissedAt>=120000)notified=false;
  if(document.visibilityState!=='visible'||$('#dialog').open||reminder.open||connecting||notified)return;
  loginError.textContent='';reminder.showModal();notified=true;
 }
 function dismissAuth(){dismissedAt=Date.now();if(reminder.open)reminder.close();}
 laterButton.onclick=dismissAuth;reminder.addEventListener('cancel',e=>{e.preventDefault();dismissAuth();});
 loginButton.onclick=async()=>{if(connecting)return;connecting=true;loginButton.disabled=true;loginError.textContent='';try{const r=await call('connect');checkAuth();setStatus(r.message);if(meta())kick(0);else btn.click();}catch(e){loginError.textContent=e.message;}finally{connecting=false;loginButton.disabled=false;}};
 const openSettings=btn.onclick;btn.onclick=()=>{if(!native.authStatus().connected){if(!reminder.open){loginError.textContent='';reminder.showModal();notified=true;}return;}openSettings();};
 window.addEventListener('schoolwork-auth-change',()=>checkAuth());
 window.addEventListener('focus',()=>checkAuth(true));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkAuth(true);});
 setInterval(()=>checkAuth(),5000);checkAuth();if(meta()&&native.authStatus().connected)kick(0);
})();
