'use strict';
(()=>{
const $=id=>document.getElementById(id);
const {screens,cues}=lessonData, player=$('sound'), stage=$('stage');
const localKey='FRITZ_ERGO3D_02_20261217';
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
    try{if(state.completed)localStorage.removeItem(localKey);else localStorage.setItem(localKey,JSON.stringify(state));return true}catch{return false}
  }
}
window.addEventListener('pagehide',()=>{if(closed)return;save();closed=true;if(connected)api.LMSFinish('')});
window.addEventListener('pageshow',event=>{
  if(event.persisted){closed=false;if(connected)api.LMSInitialize('')}
});
let track,playing=false,ready=false,run=0,raf,blocks=[];
const mobile=/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<620);
function resize(){
  document.documentElement.classList.toggle('sideways',mobile&&innerHeight>innerWidth);
}
window.addEventListener('resize',resize);resize();
function paint(t){
  const duration=player.duration||((cues[track]?.flat()?.at(-1)?.[1]||0)+.55);
  $('timeline').firstElementChild.style.width=Math.min(100,t/duration*100)+'%';
  $('duration').textContent=Math.ceil(Math.max(0,duration-t))+' שניות';
}
function words(target,group,asSentences=false){
  const paragraphs=[];
  let line=[];
  for(const entry of group){
    line.push(entry);
    if(asSentences&&entry[0].endsWith('.')){paragraphs.push(line);line=[]}
  }
  if(line.length)paragraphs.push(line);
  const block={target,paragraphs,showing:-1,words:[]};
  blocks.push(block);
}
function followTime(t){
  for(const block of blocks){
    const gs=block.paragraphs;
    let index=0;
    while(index+1<gs.length&&t>=gs[index+1][0][1])index++;
    if(block.showing!==index){
      block.showing=index;block.target.replaceChildren();
      block.words=gs[index].map(([text,at])=>{
        const element=document.createElement('span');
        element.className='word waiting';element.textContent=text;
        block.target.append(element,document.createTextNode(' '));
        return {element,at};
      });
    }
    for(const w of block.words)w.element.classList.toggle('waiting',t<w.at);
  }
}
function tick(){
  if(!track||!playing)return;
  const time=player.currentTime;
  followTime(time);
  paint(time);
  raf=requestAnimationFrame(tick);
}
function gate(){
  const s=screens[state.index];
  const answered=Number.isInteger(state.answers[s.id]);
  $('next').disabled=!ready||s.number===19||!!(s.options&&!answered);
  $('back').disabled=state.index===0;
  $('start').hidden=!ready||track!=='topics';
  $('approve').disabled=!ready||state.completed||!$('signature').value.trim()||!screens.every(s=>!s.options||Number.isInteger(state.answers[s.id]));
  for(const b of $('options').children)b.disabled=!ready||answered;
}
function render(){
  const s=screens[state.index],intro=s.number===1,finish=s.number===19,done=state.completed;
  const chosen=state.answers[s.id],answered=Number.isInteger(chosen);
  const transition=track.startsWith('ch');
  stage.className=intro?'intro':finish?'finish'+(done?' done':''):s.options&&!transition?'quiz':'';
  $('category').textContent=intro?'לומדה 02':finish?'ארגונומיה בעמדת המחשב':transition?'פרק '+(Number(track[2])+1):s.options?'תרגול '+([6,8,11,15].indexOf(s.number)+1)+' מתוך 4':s.chapter;
  if(s.number===2&&!transition)$('category').textContent='ישיבה בסביבת העבודה';
  $('validation').textContent='';
  $('nav').hidden=intro||done;
  $('heading').textContent=intro?'ארגונומיה בעמדת המחשב':done?'סיום הלומדה':transition?['ישיבה בסביבת העבודה','סידור סביבת העבודה','הרגלים לאורך היום'][track[2]]:s.options?'תרגול':s.title;
  $('progress').textContent='מסך '+s.number+' מתוך '+screens.length;
  const chapter=s.number<2?-1:s.number<=6?0:s.number<=12?1:2;
  Array.from($('chapter').children).forEach((item,i)=>{
    item.setAttribute('aria-current',i===chapter?'step':'false');
    item.style.setProperty('--completion',(i<chapter?100:i>chapter?0:100*(s.number-[1,6,12][i])/[5,6,7][i])+'%');
  });
  $('topics').hidden=track!=='topics';
  $('completion').hidden=!finish||done;
  $('credits').hidden=!done;
  $('narration').hidden=track==='topics';
  $('narration').textContent='';$('options').replaceChildren();
  $('feedback').hidden=!answered;
  const groups=cues[track];blocks=[];
  if(track==='topics'){
    [...document.querySelectorAll('#topics strong,#topics li')].forEach((el,i)=>words(el,groups[i]));
  }else if(answered){
    $('narration').textContent=cues[s.number][0].map(w=>w[0]).join(' ');
    words($('feedback'),groups[0]);
  }else{
    words($('narration'),groups[0],!s.options&&!finish);
    if(finish&&!done)words(document.querySelector('label[for=signature]'),groups[1]);
  }
  if(s.options){
    s.options.forEach((option,i)=>{
      const b=document.createElement('button');
      b.setAttribute('aria-pressed',String(i===chosen));
      if(!answered){
        words(b,groups[i+1]);
        b.onclick=()=>{
          if(!ready||Number.isInteger(state.answers[s.id]))return;
          state.answers[s.id]=i;save();playTrack(s.number+'-'+i);
        };
      }else{
        if(i===s.correct||i===chosen){
          b.className='marked '+(i===s.correct?'correct':'incorrect');
          const mark=document.createElement('span');mark.className='mark';
          mark.textContent=i===s.correct?'תשובה נכונה':'תשובה לא נכונה';
          b.append(mark);
        }
        b.append(document.createTextNode(option));
      }
      $('options').append(b);
    });
  }
  followTime(0);gate();

}
function resume(){
  const ticket=run;
  player.play().catch(()=>{if(ticket===run&&!player.ended)$('listen').hidden=false});
}
function playTrack(id){
  ++run;cancelAnimationFrame(raf);player.pause();playing=ready=false;
  track=id;
  $('listen').hidden=true;
  player.poster=window.posters?.[id]||'media/'+id+'.jpg';
  player.src=window.movies?.[id]||'media/'+id+'.mp4';
  render();paint(0);
  const ticket=run;
  player.onended=()=>{
    if(run!==ticket||!player.ended)return;
    playing=false;cancelAnimationFrame(raf);
    followTime(Infinity);paint(player.duration);
    if(track==='1')return playTrack('topics');
    if(track.startsWith('ch'))return playTrack(String(screens[state.index].number));
    ready=true;gate();
  };
  resume();
}
function current(){
  const s=screens[state.index],chosen=state.answers[s.id];
  return state.completed?'done':Number.isInteger(chosen)?s.number+'-'+chosen:partIntro[s.number]||String(s.number);
}
function move(delta){
  state.index=Math.max(0,Math.min(screens.length-1,state.index+delta));
  save();playTrack(current());$('heading').focus({preventScroll:true});
}
player.onplaying=()=>{playing=true;$('listen').hidden=true;cancelAnimationFrame(raf);tick()};
player.onpause=()=>{if(!player.ended&&player.paused&&playing){playing=false;$('listen').hidden=false}};
player.onseeked=()=>{followTime(player.currentTime);paint(player.currentTime)};
$('listen').onclick=resume;
$('replay').onclick=()=>playTrack(current());
$('start').onclick=()=>move(1);
$('next').onclick=()=>move(1);
$('back').onclick=()=>move(-1);
$('signature').oninput=()=>{
  $('validation').textContent=$('signature').value.trim()?'':'יש להזין שם מלא לאישור.';
  gate();
};
$('signature').onblur=()=>{if(!$('signature').value.trim()&&!state.completed)$('validation').textContent='יש להזין שם מלא לאישור.'};
document.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT'||$('credit-sheet').open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  const id=e.key==='ArrowLeft'?'next':e.key==='ArrowRight'?'back':'';
  if(id&&!$('nav').hidden&&!$(id).disabled){e.preventDefault();$(id).click()}
});
$('completion').onsubmit=event=>{
  event.preventDefault();gate();
  if($('approve').disabled)return;
  state.completed=true;
  if(!save()&&window.scormEdition){
    state.completed=false;
    $('validation').textContent='האישור לא נשמר במערכת. בדקו את החיבור ולחצו שוב על אישור.';
    gate();return;
  }
  $('signature').value='';playTrack('done');
};
$('credits').onclick=()=>$('credit-sheet').showModal();
$('close-credits').onclick=()=>$('credit-sheet').close();
$('credits-text').textContent=window.creditsText;
window.lessonPreview={screens,getState:()=>JSON.parse(JSON.stringify(state)),getTrack:()=>track};
async function start(){
  save();
  player.onloadeddata=()=>{$('loading').hidden=true};
  player.onerror=()=>{playing=false;cancelAnimationFrame(raf);$('loading').hidden=true;$('listen').textContent='לטעינה חוזרת';$('listen').hidden=false};
  $('listen').onclick=()=>player.error?playTrack(current()):resume();
  playTrack(current());
}
start();
})();
