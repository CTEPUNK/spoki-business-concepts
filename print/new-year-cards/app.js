'use strict';
const {scenes, brands}=window.collection;
const $=id=>document.getElementById(id);
const el=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node};
const params=new URLSearchParams(location.search);
let index=Math.max(0,scenes.findIndex(s=>s.id===params.get('card')));
let shop=brands.find(b=>b.id===params.get('shop'))||brands[0];
let branded=brands.some(b=>b.id===params.get('shop'));
let activeOption=0, zoomed=false;
const dialog=$('viewer'), optionList=$('shop-list'), stage=$('stage-art'), strip=$('thumbnails');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const scrollStyle=()=>reduce.matches?'instant':'smooth';
function urlFor(s) {
  const u=new URL(location.href);
  u.searchParams.set('card',s.id);
  if(branded)u.searchParams.set('shop',shop.id);else u.searchParams.delete('shop');
  return u;
}
function paint(node,s,thumb=false) {
  let base=node.querySelector('.base');
  const src='art/'+s.id+(thumb?'-sm':'')+'.webp';
  if(!base){base=el('img','base');base.alt='';base.decoding='async';base.loading=thumb?'lazy':'eager';base.width=thumb?264:s.trim[0];base.height=thumb?396:s.trim[1];node.prepend(base)}
  if(base.getAttribute('src')!==src)base.src=src;
  let layer=node.querySelector('.mark');
  if(!branded){layer?.remove();return}
  if(!layer){layer=el('img','mark');layer.alt='';layer.decoding='async';layer.loading=thumb?'lazy':'eager';node.append(layer)}
  const [x,y,w,h]=s.mark.map(v=>(v*100)+'%');
  Object.assign(layer.style,{left:x,top:y,width:w,height:h});
  const url='marks/'+s.id+'/'+shop.id+'.png';
  if(layer.getAttribute('src')!==url)layer.src=url;
}
const thumbnails=scenes.map((scene,i)=>{
  const button=el('button','thumbnail');button.type='button';button.setAttribute('aria-label','Выбрать «'+scene.title+'»');
  const art=el('span','painting');const label=el('span','thumb-name');label.textContent=scene.title;button.append(art,label);strip.append(button);
  button.addEventListener('click',()=>{select(i);$('collection').scrollIntoView({behavior:scrollStyle()})});
  return {button,art};
});
function resetDraft(){
  $('note-result').hidden=true;$('note-form').querySelector('.note-actions').hidden=false;$('comment').hidden=false;$('note-status').textContent='';
}
function refresh(save=true){
  const scene=scenes[index];
  $('counter').textContent='Открытка '+(index+1)+' из '+scenes.length;
  $('scene-title').textContent=scene.title;$('scene-desc').textContent=scene.desc;
  $('bare').setAttribute('aria-pressed',String(!branded));$('branded').setAttribute('aria-pressed',String(branded));
  $('brand-panel').hidden=!branded;$('shop-name').textContent=shop.name;
  const markSource=scene.compact.includes(shop.id)?shop.compact:shop;
  $('shop-source').href=markSource.page;$('shop-source').textContent=markSource.label;
  $('source-detail').replaceChildren();
  if(branded&&shop.credit){
    $('source-detail').append('Выделены буквы с ');
    const photo=el('a');photo.href=shop.photo;photo.target='_blank';photo.rel='noopener';photo.textContent='фотографии Gennady Grachev';
    const license=el('a');license.href='https://creativecommons.org/licenses/by/2.0/';license.target='_blank';license.rel='noopener';license.textContent='CC BY 2.0';
    $('source-detail').append(photo,' · ',license);
  }
  $('carrier').textContent=(branded?'Знак на рисунке — ':'Место для знака — ')+scene.carrier[0].toLowerCase()+scene.carrier.slice(1)+'.';
  $('res').textContent=scene.source.join(' × ')+' px';$('ppi').textContent='≈ '+Math.round(scene.ppi)+' ppi';
  $('note-about').textContent='«'+scene.title+'» · '+(branded?shop.name:'без знака');
  $('open-art').setAttribute('aria-label','Увеличить «'+scene.title+'», '+(branded?shop.name:'без знака'));
  paint(stage,scene);
  thumbnails.forEach(({button,art},i)=>{paint(art,scenes[i],true);button.setAttribute('aria-pressed',String(i===index))});
  if(dialog.open)updateViewer();
  if(save)history.replaceState(null,'',urlFor(scene));
  resetDraft();
}
function select(i) {
  index=(i+scenes.length)%scenes.length;zoomed=false;closeList(false);refresh();
}
$('prev').onclick=()=>select(index-1);$('next').onclick=()=>select(index+1);
$('bare').onclick=()=>{branded=false;closeList(false);refresh()};
$('branded').onclick=()=>{branded=true;refresh()};
document.querySelectorAll('[data-jump]').forEach(a=>{
  a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();select(scenes.findIndex(s=>s.id===a.dataset.jump));$('collection').scrollIntoView({behavior:scrollStyle()})});
});
function chooseBrand(i){
  shop=brands[i];branded=true;closeList(true);refresh();
}
brands.forEach((brand,i)=>{
  const option=el('li');option.id='shop-'+brand.id;option.setAttribute('role','option');option.textContent=brand.name;
  option.onclick=()=>chooseBrand(i);option.onpointermove=()=>markOption(i,false);optionList.append(option);
});
function markOption(i,scroll=true){
  activeOption=Math.min(brands.length-1,Math.max(0,i));
  const current=optionList.children[activeOption];
  [...optionList.children].forEach((item,n)=>{item.toggleAttribute('data-current',n===activeOption);item.setAttribute('aria-selected',String(brands[n].id===shop.id))});
  optionList.setAttribute('aria-activedescendant',current.id);
  if(scroll){const top=current.offsetTop,bottom=top+current.offsetHeight;if(top<optionList.scrollTop)optionList.scrollTop=top;else if(bottom>optionList.scrollTop+optionList.clientHeight)optionList.scrollTop=bottom-optionList.clientHeight}
}
function openList() {
  const trigger=$('shop-trigger'),r=trigger.getBoundingClientRect(),above=r.top-document.querySelector('.top').offsetHeight,below=innerHeight-r.bottom;
  optionList.classList.toggle('above',below<235&&above>below);optionList.hidden=false;
  optionList.style.maxHeight=Math.min(310,Math.max(95,(optionList.classList.contains('above')?above:below)-10))+'px';
  trigger.setAttribute('aria-expanded','true');optionList.focus({preventScroll:true});markOption(brands.indexOf(shop));
}
function closeList(focus){
  if(optionList.hidden)return;optionList.hidden=true;$('shop-trigger').setAttribute('aria-expanded','false');
  if(focus)$('shop-trigger').focus({preventScroll:true});
}
$('shop-trigger').onclick=()=>optionList.hidden?openList():closeList(true);
$('shop-trigger').onkeydown=e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();openList();if(e.key==='Home')markOption(0);if(e.key==='End')markOption(brands.length-1)}};
optionList.onkeydown=e=>{
  switch(e.key){
    case 'ArrowDown':e.preventDefault();markOption(activeOption+1);break;
    case 'ArrowUp':e.preventDefault();markOption(activeOption-1);break;
    case 'Home':e.preventDefault();markOption(0);break;
    case 'End':e.preventDefault();markOption(brands.length-1);break;
    case 'Enter':case ' ':e.preventDefault();chooseBrand(activeOption);break;
    case 'Escape':e.preventDefault();closeList(true);break;
    case 'Tab':closeList(true);break;
    default:if(e.key.length===1){const i=brands.findIndex(s=>s.name.toLocaleLowerCase('ru').startsWith(e.key.toLocaleLowerCase('ru')));if(i>=0)markOption(i)}
  }
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.picker'))closeList(false)});
document.addEventListener('focusin',e=>{if(!e.target.closest('.picker'))closeList(false)});
function fitViewer() {
  if(!dialog.open)return;const area=$('view-scroll');
  $('view-art').style.setProperty('--fit',Math.floor(Math.min(area.clientWidth,area.clientHeight*2/3,scenes[index].trim[0]))+'px');
  $('view-art').style.setProperty('--native',scenes[index].trim[0]+'px');
}
function updateViewer(){
  const scene=scenes[index],area=$('view-scroll');
  $('viewer-title').textContent=scene.title;$('viewer-count').textContent=(index+1)+' / '+scenes.length;
  $('view-art').setAttribute('role','img');$('view-art').setAttribute('aria-label',scene.desc+(branded?' Знак — '+shop.name+'.':''));
  paint($('view-art'),scene);area.classList.toggle('zoomed',zoomed);
  $('zoom-toggle').setAttribute('aria-pressed',String(zoomed));$('zoom-toggle').lastElementChild.textContent=zoomed?'Целиком':'Крупнее';fitViewer();
  if(!zoomed){area.scrollTop=0;area.scrollLeft=0}
}
function openViewer(){zoomed=false;dialog.showModal();document.body.classList.add('has-dialog');updateViewer();$('viewer-close').focus({preventScroll:true})}
$('open-art').onclick=openViewer;$('open-art-label').onclick=openViewer;
$('viewer-close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{
  document.body.classList.remove('has-dialog');
  $('view-art').replaceChildren();
});
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});
$('zoom-toggle').onclick=()=>{
  zoomed=!zoomed;updateViewer();
  if(zoomed){const p=$('view-scroll'),m=scenes[index].mark,cx=branded?m[0]+m[2]/2:.5,cy=branded?m[1]+m[3]/2:.5;p.scrollTo({left:p.scrollWidth*cx-p.clientWidth/2,top:p.scrollHeight*cy-p.clientHeight/2,behavior:'instant'})}
};
$('viewer-prev').onclick=()=>select(index-1);$('viewer-next').onclick=()=>select(index+1);
dialog.onkeydown=e=>{if(!zoomed&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1))}};
new ResizeObserver(fitViewer).observe($('view-scroll'));
const rounds=[
  {title:'Ёлка до небес',correct:2,labels:['В глубине хвои','На заснеженной ветке','У корня ёлки']},
  {title:'Ночная ярмарка',correct:0,labels:['У чайного прилавка','Возле пекарни','У гирлянды']},
  {title:'Почта снегирей',correct:1,labels:['В сортировочной','У почтового ящика','На верхней жёрдочке']}
];
let round=0,found=false;
function showRound(){
  found=false;$('choices').replaceChildren();$('hunt-status').textContent='';$('hunt-next').hidden=true;
  const r=rounds[round];$('round').textContent=(round+1)+' из '+rounds.length+' · '+r.title;
  r.labels.forEach((label,i)=>{
    const b=el('button');b.type='button';b.setAttribute('aria-label',label);const img=el('img');img.width=240;img.height=240;img.alt=label;img.loading='lazy';img.src='art/hunt-'+round+'-'+i+'.webp';b.append(img);$('choices').append(b);
    b.onclick=()=>{
      if(found)return;
      if(i!==r.correct){b.dataset.state='miss';$('hunt-status').textContent='Здесь его нет. Поищите красный платочек.';return}
      found=true;b.dataset.state='found';
      $('hunt-status').textContent=round===rounds.length-1?'Все три встречи состоялись.':'Нашёлся! '+label+'.';
      $('hunt-next').textContent=round===rounds.length-1?'Ещё раз':'Следующая история';$('hunt-next').hidden=false;
    };
  });
}
$('hunt-next').onclick=()=>{round=(round+1)%rounds.length;showRound();$('choices').firstElementChild.focus({preventScroll:true})};
$('note-form').onsubmit=e=>{
  e.preventDefault();const field=$('comment'),v=field.value.trim();
  if(!v){field.setCustomValidity('Введите текст заметки.');field.reportValidity();return}
  $('note-text').textContent=$('note-about').textContent+'\n'+v;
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
