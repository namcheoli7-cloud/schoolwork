'use strict';
(function(root){
 const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const week=(d=new Date())=>{const t=new Date(d);t.setDate(t.getDate()-(t.getDay()+6)%7);return iso(t)};
 const day=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)};
 const monthEnd=s=>iso(new Date(+s.slice(0,4),+s.slice(5,7),0));
 const dateOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T12:00:00'));
 const blank=()=>Array.from({length:5},()=>Array(7).fill(''));
 const text=(v,max=100)=>{if(typeof v!=='string'||v.length>max)throw Error('시간표 셀 형식 오류');return v.trim()};
 function grid(v){if(!Array.isArray(v)||v.length!==5||v.some(x=>!Array.isArray(x)||x.length!==7))throw Error('시간표는 월~금 5일, 하루 7교시 형식이어야 합니다.');return v.map(x=>x.map(y=>text(y)));}
 function tsv(raw){const rows=String(raw).replace(/(?:\r?\n)+$/,'').split(/\r?\n/).map(x=>x.split('\t'));if(rows.length===8&&rows[0].slice(-5).join('')==='월화수목금')rows.shift();if(rows.length!==7||rows.some(x=>x.length!==5&&x.length!==6))throw Error('7행 × 5열 표를 붙여넣으세요. 첫 열 교시 번호는 선택 사항입니다.');if(rows.some(x=>x.length===6)&&!rows.every((x,i)=>x.length===6&&new RegExp('^'+(i+1)+'(?:교시)?$').test(x[0].trim())))throw Error('첫 열의 교시 번호를 확인하세요.');return grid(Array.from({length:5},(_,i)=>rows.map(r=>r[r.length-5+i].trim())));}
 const validHome=s=>typeof s==='string'&&/^\d{4}-[1-3]-\d{1,3}$/.test(s);
 function snapshot(x){if(!x||x.school!=='마석중학교'||!dateOk(x.week)||week(new Date(x.week+'T12:00:00'))!==x.week||!(x.home===''||validHome(x.home))||!['컴시간알리미(가져오기)','컴시간알리미(승인 파일)','나이스','직접 입력'].includes(x.classSource)||!['컴시간알리미(가져오기)','컴시간알리미(승인 파일)','직접 입력'].includes(x.teacherSource))throw Error('학교 정보 형식 오류');const validStamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));if(!validStamp(x.updated))throw Error('갱신 시각 오류');const out={school:x.school,week:x.week,home:x.home,teacher:grid(x.teacher),class:grid(x.class),classSource:x.classSource,teacherSource:x.teacherSource,updated:x.updated,teacherReady:x.teacherReady===true,classReady:x.classReady===true,meals:{},events:{}};for(const [k,v] of Object.entries(x.meals||{})){if(!dateOk(k)||!Array.isArray(v)||v.length>50)throw Error('급식 형식 오류');out.meals[k]=v.map(y=>text(y,300));}for(const [k,v] of Object.entries(x.events||{})){if(!dateOk(k)||!Array.isArray(v)||v.length>50)throw Error('학사일정 형식 오류');out.events[k]=v.map(y=>text(y,300));}return out;}
 function fresh(home='',w=week()){return {school:'마석중학교',week:w,home,teacher:blank(),class:blank(),teacherReady:false,classReady:false,classSource:'컴시간알리미(가져오기)',teacherSource:'컴시간알리미(가져오기)',updated:new Date().toISOString(),meals:{},events:{}};}
 function slot(now=new Date()){const h=now.getHours();return h>=13?iso(now)+'-13':h>=8?iso(now)+'-08':iso(now)+'-start';}
 function importApproved(raw,home,w){const j=JSON.parse(raw);if(j.school!=='마석중학교'||j.week!==w||j.home!==home||!validHome(home))throw Error('학교·주차·담임반이 현재 설정과 일치하지 않습니다.');const t=grid(j.teacher),c=grid(j.class);if(!t.flat().some(Boolean)||!c.flat().some(Boolean))throw Error('빈 시간표는 자동 반영하지 않습니다.');return {teacher:t,class:c,teacherReady:true,classReady:true,teacherSource:'컴시간알리미(승인 파일)',classSource:'컴시간알리미(승인 파일)'};}
 root.SWSchool={iso,week,day,monthEnd,blank,grid,tsv,snapshot,fresh,slot,validHome,importApproved};if(typeof module!=='undefined')module.exports=root.SWSchool;
})(globalThis);
