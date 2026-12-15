'use strict';
const {scenes}=window.collection;
const $=id=>document.getElementById(id);
const el=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node};
const params=new URLSearchParams(location.search);
let index=Math.max(0,scenes.findIndex(s=>s.id===params.get('card')));
const trio=scenes.filter(s=>s.set==='tram');
const main=scenes.filter(s=>s.set!=='tram');
const position=s=>s.set==='tram'?'Вагон '+(trio.indexOf(s)+1)+' из '+trio.length:'Открытка '+(main.indexOf(s)+1)+' из '+main.length;
let zoomed=false, showingStrip=false;
const dialog=$('viewer'), stage=$('stage-art'), strip=$('thumbnails');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const scrollStyle=()=>reduce.matches?'instant':'smooth';
function urlFor(s) {
  const u=new URL(location.href);
  u.searchParams.set('card',s.id);
  u.searchParams.delete('shop');
  return u;
}
function paint(node,s,thumb=false) {
  node.style.aspectRatio=s.trim.join(' / ');
  let base=node.querySelector('.base');
  const src='art/'+s.id+(thumb?'-sm':'')+'.webp?v='+(s.id==='02-market'?'w5':'w4');
  if(!base){base=el('img','base');base.alt='';base.decoding='async';base.loading=thumb?'lazy':'eager';node.prepend(base)}
  if(!thumb)base.alt=s.desc;
  base.width=s.trim[0];base.height=s.trim[1];
  if(base.getAttribute('src')!==src)base.src=src;

}
const thumbnails=scenes.map((scene,i)=>{
  const button=el('button','thumbnail');button.type='button';button.setAttribute('aria-label','Выбрать «'+scene.title+'»');
  const art=el('span','painting');const label=el('span','thumb-name');label.textContent=scene.title;button.append(art,label);
  button.classList.toggle('landscape',scene.trim[0]>scene.trim[1]);
  (scene.set==='tram'?$('trio'):strip).append(button);
  button.addEventListener('click',()=>jumpToCard(i));
  return {button,art};
});
function resetDraft(){
  $('note-result').hidden=true;$('note-form').querySelector('.note-actions').hidden=false;$('comment').hidden=false;$('note-status').textContent='';
}
function refresh(save=true){
  const scene=scenes[index];
  $('counter').textContent=position(scene);
  $('set-jump').hidden=!scene.set;
  $('return-to-tram').hidden=scene.set!=='tram';
  $('cut').textContent=scene.size.join(' × ')+' мм';$('bleed').textContent=scene.padded.join(' × ')+' мм';
  document.querySelector('.selected').classList.toggle('landscape',scene.trim[0]>scene.trim[1]);
  $('scene-title').textContent=scene.title;$('scene-desc').textContent=scene.desc;
  $('res').textContent=scene.source.join(' × ')+' px';$('ppi').textContent='≈ '+Math.round(scene.ppi)+' ppi';
  $('note-about').textContent='«'+scene.title+'»';
  $('open-art').setAttribute('aria-label','Увеличить «'+scene.title+'»');
  paint(stage,scene);
  thumbnails.forEach(({button,art},i)=>{paint(art,scenes[i],true);button.setAttribute('aria-pressed',String(i===index))});
  if(dialog.open)updateViewer();
  if(save || params.has('shop') || (params.has('card')&&params.get('card')!==scene.id)) history.replaceState(null,'',urlFor(scene));
  resetDraft();
}
function select(i) {
  index=(i+scenes.length)%scenes.length;zoomed=false;refresh();
}
function jumpToCard(i) {
  select(i);
  const u=urlFor(scenes[index]);u.hash='collection';history.replaceState(null,'',u);
  $('collection').scrollIntoView({behavior:scrollStyle()});
}
function step(delta){
  const s=scenes[index], group=s.set==='tram'?trio:main;
  select(scenes.indexOf(group[(group.indexOf(s)+delta+group.length)%group.length]));
}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
document.querySelectorAll('[data-jump]').forEach(a=>{
  a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();jumpToCard(scenes.findIndex(s=>s.id===a.dataset.jump))});
});
function fitViewer() {
  if(!dialog.open)return;const area=$('view-scroll');
  const [w,h]=showingStrip?[3072,1536]:scenes[index].trim;
  const fit=Math.floor(Math.min(area.clientWidth,area.clientHeight*w/h,w));
  $('view-art').style.setProperty('--fit',fit+'px');
  $('view-art').style.setProperty('--native',w+'px');
  $('view-art').style.setProperty('--v-space',zoomed?'0px':Math.max(0,Math.floor((area.clientHeight-fit*h/w)/2))+'px');
}
function updateViewer(){
  const scene=scenes[index],area=$('view-scroll');
  $('viewer-title').textContent=showingStrip?'Последний трамвай':scene.title;
  $('viewer-count').textContent=showingStrip?'Три открытки · 30 × 15 см':position(scene);
  const view=$('view-art');
  view.setAttribute('role','img');view.setAttribute('aria-label',(showingStrip?'Три вагона на зимней улице':scene.desc));
  view.classList.toggle('pan-view',showingStrip);
  if(showingStrip){
    view.style.aspectRatio='2 / 1';
    if(!view.firstChild)trio.forEach(s=>{const part=el('span','painting');view.append(part);paint(part,s)});
  }else paint(view,scene);
  area.classList.toggle('zoomed',zoomed);
  $('zoom-toggle').setAttribute('aria-pressed',String(zoomed));$('zoom-toggle').lastElementChild.textContent=zoomed?'Целиком':'Крупнее';fitViewer();
  if(!zoomed){area.scrollTop=0;area.scrollLeft=0}
}
function openViewer(pan=false){showingStrip=pan;zoomed=false;dialog.showModal();document.body.classList.add('has-dialog');updateViewer();$('viewer-close').focus({preventScroll:true})}
$('open-art').onclick=$('open-art-label').onclick=()=>openViewer();
$('pan-open').onclick=()=>openViewer(true);
$('viewer-close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{
  document.body.classList.remove('has-dialog');
  $('view-art').replaceChildren();showingStrip=false;
});
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});
$('zoom-toggle').onclick=()=>{
  zoomed=!zoomed;updateViewer();
  if(zoomed){const p=$('view-scroll'),cx=.5,cy=showingStrip ? .57 : .5;p.scrollTo({left:p.scrollWidth*cx-p.clientWidth/2,top:p.scrollHeight*cy-p.clientHeight/2,behavior:'instant'})}
};
function viewStep(delta){
  if(showingStrip){showingStrip=false;$('view-art').replaceChildren();select(scenes.indexOf(delta>0?trio[0]:trio[2]));return}
  step(delta);
}
$('viewer-prev').onclick=()=>viewStep(-1);$('viewer-next').onclick=()=>viewStep(1);
dialog.onkeydown=e=>{if(!zoomed&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();viewStep(e.key==='ArrowRight'?1:-1)}};
new ResizeObserver(fitViewer).observe($('view-scroll'));
const rounds=[
  {title:'Где стеклянная морковка?',correct:2,labels:['Золотой шар','Груша на ветке','Коробка на снегу'],answer:'В правой коробке лежит целая горсть стеклянных морковок.'},
  {title:'Где закипает самовар?',correct:0,labels:['Чайная','Пекарня','Подарки'],answer:'Зайчиха уже разливает чай.'},
  {title:'Где притаился щенок?',correct:1,labels:['Самовар','Щенок','Ветки ели'],answer:'Он засмотрелся на печенье у окна.'}
];
let round=0,found=false;
function showRound(){
  found=false;$('choices').replaceChildren();$('hunt-status').textContent='';$('hunt-next').hidden=true;
  const r=rounds[round];$('round').textContent=(round+1)+' из '+rounds.length+' · '+r.title;
  r.labels.forEach((label,i)=>{
    const b=el('button');b.type='button';b.setAttribute('aria-label',label);const img=el('img');img.width=240;img.height=240;img.alt=label;img.loading='lazy';img.src='art/hunt-'+round+'-'+i+'.webp?v='+(round===1&&i<2?'w5':'w4');b.append(img);$('choices').append(b);
    b.onclick=()=>{
      if(found)return;
      if(i!==r.correct){b.dataset.state='miss';$('hunt-status').textContent='Посмотрите ещё раз.';return}
      found=true;b.dataset.state='found';
      $('hunt-status').textContent=r.answer;
      $('hunt-next').textContent=round===rounds.length-1?'Ещё раз':'Следующая история';$('hunt-next').hidden=false;
    };
  });
}
$('hunt-next').onclick=()=>{round=(round+1)%rounds.length;showRound();$('choices').firstElementChild.focus({preventScroll:true})};
$('note-form').onsubmit=e=>{
  e.preventDefault();const field=$('comment'),v=field.value.trim();
  if(!v){field.setCustomValidity('Введите текст заметки.');field.reportValidity();return}
  const link=urlFor(scenes[index]);link.hash='collection';
  $('note-text').textContent=$('note-about').textContent+'\n'+v+'\n'+link;
  $('note-result').hidden=false;field.hidden=true;$('note-form').querySelector('.note-actions').hidden=true;$('note-status').textContent='Черновик готов на этой странице.';$('copy-note').focus({preventScroll:true});
};
$('comment').oninput=()=>$('comment').setCustomValidity('');
$('edit-note').onclick=()=>{resetDraft();$('comment').focus()};
$('copy-note').onclick=async()=>{
  try{await navigator.clipboard.writeText($('note-text').textContent);$('copy-note').textContent='Скопировано';window.setTimeout(()=>{$('copy-note').textContent='Скопировать'},1800)}
  catch{const selection=getSelection(),range=document.createRange();range.selectNodeContents($('note-text'));selection.removeAllRanges();selection.addRange(range);$('note-status').textContent='Текст черновика выделен для копирования.'}
};
function motion(){
  if(reduce.matches)return;
  const amount=Math.min(1,Math.max(0,scrollY/Math.max(1,innerHeight)));
  document.querySelector('.hero-tree').style.setProperty('--entry',(amount*-13)+'px');document.querySelector('.hero-branch').style.setProperty('--entry',(amount*10)+'px');
}
let ticking=false;
addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(()=>{motion();ticking=false})}},{passive:true});
document.querySelector('.hero-pair').addEventListener('pointermove',e=>{
  if(reduce.matches||e.pointerType!=='mouse')return;const p=e.currentTarget,r=p.getBoundingClientRect(),v=((e.clientX-r.left)/r.width-.5)*8;
  p.children[0].style.setProperty('--float',v+'px');p.children[1].style.setProperty('--float',-v+'px');
});
document.querySelector('.hero-pair').onpointerleave=e=>{for(const card of e.currentTarget.children)card.style.removeProperty('--float')};
const contact=document.querySelector('.contact-link');
contact.onpointermove=e=>{if(e.pointerType!=='mouse'||reduce.matches)return;const r=contact.getBoundingClientRect();contact.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*5+'px');contact.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*4+'px')};
contact.onpointerleave=()=>{contact.style.removeProperty('--mx');contact.style.removeProperty('--my')};
refresh(false);showRound();motion();
