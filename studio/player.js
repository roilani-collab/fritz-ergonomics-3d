'use strict';
(()=>{
const $=id=>document.getElementById(id);
const {screens,cues}=lessonData, stage=$('stage');
const localKey='FRITZ_ERGO_STUDIO_02_01';
const partIntro={2:'ch0',7:'ch1',13:'ch2'};
function findAPI(start){
  let w=start;
  for(let i=0;w&&i<40;i++){
    try{if(w.API)return w.API;if(w===w.parent)break;w=w.parent}catch{break}
  }
}
const api=window.scormEdition&&(findAPI(window)||findAPI(window.opener));
let connected=false,prior=false;
function connect(){
  try{
    connected=!!api&&String(api.LMSInitialize(''))==='true';
    if(connected)prior=['passed','completed'].includes(api.LMSGetValue('cmi.core.lesson_status'));
  }catch{connected=false}
}
connect();
let state={index:0,answers:{},completed:false},closed=false;
try{
  const saved=JSON.parse(connected?api.LMSGetValue('cmi.suspend_data'):localStorage.getItem(localKey));
  if(saved&&!prior&&!saved.completed){
    for(const s of screens)if(s.options&&[0,1].includes(saved.answers?.[s.id]))state.answers[s.id]=saved.answers[s.id];
    const pending=screens.findIndex(s=>s.options&&!Number.isInteger(state.answers[s.id]));
    if(Number.isInteger(saved.index))state.index=Math.max(0,Math.min(saved.index,pending<0?18:pending));
  }
}catch{}
function save(){
  if(closed)return false;
  if(window.scormEdition&&!connected)connect();
  if(window.scormEdition&&!connected)return false;
  if(connected){
    const complete=prior||state.completed;
    try{
      const set=(key,value)=>String(api.LMSSetValue(key,value))==='true';
      if(!set('cmi.core.lesson_location',screens[complete?0:state.index].id)||
         !set('cmi.suspend_data',complete?'':JSON.stringify(state))||
         !set('cmi.core.exit',complete?'':'suspend')||
         !set('cmi.core.lesson_status',complete?'completed':'incomplete'))return false;
      return String(api.LMSCommit(''))==='true';
    }catch{return false}
  }else{
    try{const payload=JSON.stringify(state.completed?{completed:true}:state);localStorage.setItem(localKey,payload);return localStorage.getItem(localKey)===payload}catch{return false}
  }
}
window.addEventListener('pagehide',()=>{if(closed)return;if(track)save();closed=true;if(connected)api.LMSFinish('')});
window.addEventListener('pageshow',event=>{
  if(event.persisted){closed=false;if(connected)api.LMSInitialize('')}
});

const videos=[$('v0'),$('v1')], reduce=matchMedia('(prefers-reduced-motion: reduce)');
const classes=document.documentElement.classList;
const parts=Array.from($('chapters').children), topics=Array.from($('topics').children);
const chapter=()=>state.index<6?0:state.index<12?1:2, screen=()=>screens[state.index], answered=()=>Number.isInteger(state.answers[screen().id]);
const answeredTrack=()=>String(state.index+1)+(answered()?'-'+state.answers[screen().id]:'');
const trackFor=(n,chapterIntro=false)=>chapterIntro&&partIntro[n]?partIntro[n]:String(n)+(Number.isInteger(state.answers[screens[n-1].id])?'-'+state.answers[screens[n-1].id]:'');
let track='',active,shown,ready=false,muted=false,cc=false,waiting=false,prepared=false,submitted=false,interrupted=false;
let generation=0,raf,timeout,position='',width,height;
const automatic=()=>({1:'topics',topics:'ch0',ch0:'2',ch1:'7',ch2:'13'})[track];
function setIcon(id,icon,label){
  $(id).querySelector('use').setAttribute('href','#'+icon);
  if(label){$(id).setAttribute('aria-label',label);$(id).title=label}
}
function animate(el,distance=7,duration=.42){
  if(reduce.matches||!window.Motion?.animate)return;
  el.getAnimations().forEach(x=>x.cancel());
  Motion.animate(el,{opacity:[.14,1],transform:['translateY('+distance+'px)','translateY(0)']},{duration,ease:[.19,1,.42,1]});
}
function fit(){
  const s=$('card'), limit=$('rail').offsetHeight;
  if(!limit)return;
  const quiz=!!screen().options, base=Math.min(33,Math.max(width*(quiz?.0149:.0167),width<660?13.5:15));
  let value=base;
  s.style.setProperty('--size',value+'px');
  while(value>12.25&&s.scrollHeight>limit+1)s.style.setProperty('--size',(value-=.45)+'px');
}
function frame(){
  if(!track||!scenes[track])return;
  const area=$('field'),h=area.clientHeight,w=area.clientWidth;
  if(!h||!w)return;
  const [x0,y0,x1,y1]=scenes[track].box||[.03,.065,.60,.935],a=1536/792;
  // Extend the scene behind the glass. Content bounds must clear the controls.
  const bar=$('topbar').offsetHeight, margin=Math.max(3,h*.008);
  const maxX=$('rail').offsetLeft/w-.012;
  const target=Math.min(w*1.075,Math.max(h*a,Math.min(w*1.013,h*a*1.068)));
  const vw=Math.min(target,(maxX-.012)*w/Math.max(.02,x1-x0),(h-bar-2*margin)*a/Math.max(.01,y1-y0));
  const vh=vw/a,top=Math.max(bar+margin-y0*vh,Math.min(h-margin-y1*vh,(h-vh)*.5));
  area.style.setProperty('--vt',top+'px');
  const vl=Math.min(maxX*w-x1*vw,Math.max(.011*w-x0*vw,Math.min(0,.315*w-.318*vw)));
  area.style.setProperty('--image','url("'+(window.posters?.[track]||'media/'+track+'.jpg')+'")');
  area.style.setProperty('--vw',vw+'px');area.style.setProperty('--vh',vw/a+'px');area.style.setProperty('--vl',vl+'px');
}
function resize(){
  // Mobile browsers can include transformed overflow in innerWidth on first load.
  const {clientWidth:w,clientHeight:h}=document.documentElement;
  const portrait=h>w;
  classes.toggle('sideways',portrait);width=portrait?h:w;height=portrait?w:h;
  classes.toggle('short',height<525||width/height>2.13);classes.toggle('tiny',width<665);
  stage.style.setProperty('--u',width/100+'px');stage.style.setProperty('--v',height/100+'px');
  frame();fit();
}
addEventListener('resize',resize);resize();document.fonts.ready.then(resize);
const fsOn=()=>document.fullscreenElement||document.webkitFullscreenElement;
function reflectFull(){setIcon('fs',fsOn()?'shrink':'expand',fsOn()?'יציאה ממסך מלא':'מסך מלא');resize()}
function fullscreen(){
  try{
    const el=document.documentElement;
    const r=fsOn()?(document.exitFullscreen||document.webkitExitFullscreen)?.call(document):(el.requestFullscreen||el.webkitRequestFullscreen)?.call(el);
    r?.then(reflectFull).catch(()=>{reflectFull()});
  }catch{resize()}
}
document.addEventListener('fullscreenchange',reflectFull);
document.addEventListener('webkitfullscreenchange',reflectFull);
$('fs').onclick=fullscreen;
if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)$('fs').hidden=true;
for(const b of document.querySelectorAll('#tools button'))b.title=b.getAttribute('aria-label');
function gate(){
  const s=screen(),quiz=!!s.options,ended=ready&&!waiting&&!interrupted;
  $('next').disabled=!ended||!!automatic()||quiz&&!answered()||state.index>=18;
  $('back').disabled=state.index===0||waiting||submitted||state.completed;
  $('nav').hidden=state.completed||!!automatic()&&state.index===0;
  $('next').hidden=state.index===18;
  $('approve').disabled=!ended||submitted||state.completed||!$('signature').value.trim();
  for(const b of $('options').children)b.disabled=!ended||answered();
  $('pauseBtn').disabled=ready||!prepared||interrupted;
  $('replay').disabled=waiting||submitted;
  setIcon('pauseBtn',active?.paused&&!ready?'play':'pause',active?.paused&&!ready?'המשך צפייה':'השהיה');
  $('rail').setAttribute('aria-busy',String(waiting||submitted));
}
function clearView(on){
  stage.classList.toggle('clear',on);$('rail').inert=on;
  $('viewBtn').setAttribute('aria-pressed',String(on));
  setIcon('viewBtn',on?'hiddenEye':'eye',on?'החזרת הטקסט':'הצגת ההדגמה בלי טקסט');
}
$('viewBtn').onclick=()=>clearView(!stage.classList.contains('clear'));
function section(){
  clearView(false);$('viewBtn').disabled=!!screen().options||state.index===18;
  const s=screen(),n=chapter(),quiz=!!s.options,success=track==='done',part=track.startsWith('ch'),intro=state.index===0;
  $('rail').className=success?'done':quiz?'quiz':track==='19'?'finish':'';
  $('options').replaceChildren();$('feedback').hidden=true;$('bodyText').textContent='';
  $('options').hidden=!quiz||part;$('topics').hidden=track!=='topics';
  $('completion').hidden=track!=='19';$('credits').hidden=!success;
  $('validation').textContent='';
  if(track!=='19')$('signature').value='';
  for(const e of topics)e.style.visibility='hidden';
  const heading=success?'הלמידה הושלמה':part?parts[n].textContent:track==='topics'?'מה נלמד יחד':intro?'ארגונומיה בעמדת המחשב':s.title.replace('תרגול - ','');
  $('heading').textContent=heading;
  $('label').textContent=success?'אישור נשמר':track==='19'?'סיום הלומדה':part?'הפרק '+['הראשון','השני','השלישי'][n]:quiz?'תרגול':intro?'ברוכים הבאים':s.chapter;
  setIcon('kicker',success?'ok':['chair','desk','clock'][n]);
  parts.forEach((el,i)=>{if(i===n&&!intro)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
  $('progress').style.setProperty('--p',(state.index+(success?1:0))/19);
  if(quiz&&!part)s.options.forEach((text,i)=>{
    const b=document.createElement('button');b.textContent=text;b.disabled=true;b.hidden=!answered();
    if(answered()){
      const picked=state.answers[s.id]===i;
      b.className='graded'+(picked?' picked':'')+(s.correct===i?' correct':picked?' wrong':'');
      b.setAttribute('aria-label',(picked?'התשובה שבחרת. ':'')+(s.correct===i?'תשובה נכונה. ':'')+text);
    }else b.onclick=()=>{
      if(b.disabled||!ready||waiting||answered())return;
      state.answers[s.id]=i;save();playTrack(answeredTrack());
    };
    $('options').append(b);
  });
  $('card').scrollTop=0;
  position='';paint(0);frame();gate();
  animate($('lesson'),9,.45);$('heading').focus({preventScroll:true});
}
function paint(t){
  if(!prepared)return;
  const info=scenes[track],s=screen(),part=track.startsWith('ch');
  const blocks=cc?info.cc:info.copy;
  let line=blocks.filter(([at])=>at<=t+.018).at(-1)?.[1]||'';
  if(track==='topics'){
    topics.forEach((item,j)=>{
      const open=cc||t>=info.reveal[j];
      if(open&&item.style.visibility==='hidden')animate(item);
      item.style.visibility=open?'visible':'hidden';
    });
    line=cc?'בלומדה זו נלמד על הנושאים הבאים.':'';
  }
  if(part&&!cc)line='';
  if(track==='1'&&!cc&&t<5.75)line='סביבת עבודה נוחה, בריאה ובטוחה';
  if(track==='19')line=info.cc[0][1]+(t>=info.cc[1][0]?'\n'+info.cc[1][1]:'');
  if(s.options&&!part&&!answered()){
    const count=info.choices.filter(at=>t>=at).length;
    Array.from($('options').children).forEach((b,i)=>{
      if(i<count&&b.hidden)animate(b);b.hidden=i>=count;
    });
    if(count>0)line=blocks.at(-1)[1];
  }
  const fb=track.includes('-'),el=fb?$('feedback'):$('bodyText');
  if(fb){el.hidden=false;el.className=state.answers[s.id]===s.correct?'':'error'}
  const marker=line+'|'+info.choices.filter(at=>t>=at).length;
  if(position!==marker){
    if(el.textContent!==line){el.textContent=line;animate(el)}
    position=marker;fit();
  }
}

function source(video,key){
  if(video.dataset.track===key&&!video.error)return;
  video.dataset.track=key;
  video.poster=window.posters?.[key]||'media/'+key+'.jpg';
  video.src=window.movies?.[key]||'media/'+key+'.mp4';video.load();
}
function preload(){
  const key=automatic()||(!screen().options||answered()?state.index<18?trackFor(state.index+2,true):track==='19'?'done':null:null);
  const other=videos.find(x=>x!==active);
  if(key&&other&&!other.className)source(other,key);
}
function tick(){
  if(!active||!prepared||active.paused)return;
  paint(active.currentTime);raf=requestAnimationFrame(tick);
}
function notice(msg){(shown?$('status'):$('homeNotice')).textContent=msg}
function clearNotice(){clearTimeout(timeout);$('homeNotice').textContent=$('status').textContent='';$('retry').hidden=true}
function interrupt(gen){
  if(generation!==gen||ready)return;
  clearView(false);
  clearNotice();waiting=false;interrupted=true;
  notice(active.error?'הקטע לא נטען. בדקו את החיבור ונסו שוב.':'ההפעלה נעצרה. לחצו להמשך.');
  $('retry').hidden=!shown;$('start').disabled=false;gate();fit();
}
function playTrack(key){
  if(!scenes[key])return;
  const gen=++generation;
  cancelAnimationFrame(raf);clearNotice();
  for(const v of videos){
    v.onended=v.onplaying=v.onpause=v.onerror=v.onwaiting=v.onseeked=null;
    v.pause();v.className=v===shown?'live':'';
    v.getAnimations().forEach(a=>a.cancel());
  }
  ready=false;prepared=false;waiting=true;interrupted=false;track=key;
  active=videos.find(v=>v.dataset.track===key)||videos.find(v=>v!==shown);
  const v=active;gate();
  source(v,key);
  if(v.currentTime!==0)v.currentTime=0;
  v.muted=muted;
  timeout=setTimeout(()=>{if(gen===generation&&!prepared)notice('טוענים את ההדגמה.')},1200);
  v.onplaying=()=>{
    if(gen!==generation)return;
    interrupted=false;clearNotice();waiting=false;
    if(!prepared){
      prepared=true;
      const last=shown;shown=v;
      const wasHome=!$('home').hidden;
      $('topbar').hidden=$('rail').hidden=false;
      v.className='live';
      if(last&&last!==v)last.className='under';
      section();
      const finish=()=>{if(gen!==generation)return;if(last&&last!==v)last.className='';preload()};
      if(wasHome){
        if(!reduce.matches)$('home').animate([{opacity:1},{opacity:0}],{duration:350,fill:'none'}).finished.then(()=>$('home').hidden=true);
        else $('home').hidden=true;
        $('home').inert=true;finish();
      }else if(last!==v&&!reduce.matches){
        v.animate([{opacity:0},{opacity:1}],{duration:235,easing:'ease-out'}).finished.then(finish,()=>{});
      }else finish();
    }
    gate();cancelAnimationFrame(raf);tick();
  };
  v.onpause=()=>{if(gen===generation&&prepared){cancelAnimationFrame(raf);gate()}};
  v.onwaiting=()=>{
    clearTimeout(timeout);
    timeout=setTimeout(()=>{if(gen===generation&&!v.ended)notice('טוענים את ההדגמה.')},1250);
  };
  v.onseeked=()=>{if(gen===generation)paint(v.currentTime)};
  v.onerror=()=>interrupt(gen);
  v.onended=()=>{
    if(gen!==generation||!v.ended||ready)return;
    cancelAnimationFrame(raf);clearNotice();paint(v.duration);ready=true;clearView(false);
    const follow=automatic();
    if(follow){if(track==='ch0'){state.index=1;save()}playTrack(follow);return}
    gate();fit();$('progress').style.setProperty('--p',(state.index+(state.index===18&&!state.completed?0:1))/19);
  };
  v.play().catch(()=>interrupt(gen));
}
function begin(){
  if(waiting||shown)return;
  $('start').disabled=true;
  if(!fsOn())fullscreen();
  playTrack(track||answeredTrack());
}
$('start').onclick=begin;
$('retry').onclick=()=>playTrack(track);
$('replay').onclick=()=>{if(!waiting&&!submitted)playTrack(track)};
$('pauseBtn').onclick=()=>{
  if(!active||ready||waiting)return;
  if(!active.paused)active.pause();else{const gen=generation;active.play().catch(()=>interrupt(gen))}
};
$('soundBtn').onclick=()=>{
  muted=!muted;for(const v of videos)v.muted=muted;
  $('soundBtn').setAttribute('aria-pressed',String(muted));setIcon('soundBtn',muted?'silent':'volume',muted?'הפעלת קול':'השתקה');
};
$('cc').onclick=()=>{
  clearView(false);cc=!cc;$('cc').setAttribute('aria-pressed',String(cc));position='';paint(active.currentTime);
};
function move(delta){
  if(waiting||submitted||state.completed||delta>0&&$('next').disabled||delta<0&&$('back').disabled)return;
  state.index=Math.max(0,Math.min(18,state.index+delta));save();
  playTrack(trackFor(state.index+1,delta===1));
}
$('next').onclick=()=>move(1);$('back').onclick=()=>move(-1);
document.addEventListener('keydown',e=>{
  if(stage.classList.contains('clear')){if(e.key==='Escape')clearView(false);return}
  if(!shown||e.target.tagName==='INPUT'||$('credit-sheet').open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  const id=e.key==='ArrowLeft'?'next':e.key==='ArrowRight'?'back':'';
  if(id&&!$('nav').hidden&&!$(id).hidden&&!$(id).disabled){e.preventDefault();$(id).click()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&prepared&&!active.paused)active.pause()});
$('signature').oninput=()=>{$('validation').textContent=$('signature').value.trim()?'':'יש להזין שם מלא לאישור.';gate();fit()};
$('completion').onsubmit=event=>{
  event.preventDefault();gate();if($('approve').disabled)return;
  submitted=true;$('signature').readOnly=true;$('approve').textContent='שומרים את האישור';gate();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    state.completed=true;
    const success=save();
    if(!success){
      state.completed=false;save();
      $('validation').textContent='האישור לא נשמר. בדקו את החיבור ואת הרשאות השמירה ונסו שוב.';
    }
    submitted=false;$('signature').readOnly=false;$('approve').textContent='אישור';
    if(success){$('signature').value='';playTrack('done')}else{gate();fit()}
  }));
};
$('credits').onclick=()=>$('credit-sheet').showModal();
$('close-credits').onclick=()=>$('credit-sheet').close();
$('credits-text').textContent=window.creditsText;
window.lessonPreview=Object.freeze({getState:()=>JSON.parse(JSON.stringify(state)),getTrack:()=>track});
source(videos[0],answeredTrack());
})();
