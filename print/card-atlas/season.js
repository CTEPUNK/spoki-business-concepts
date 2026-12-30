'use strict';

function seasonPage(){
 const {items,calendar,groupNames,size,media}=window.SEASON27
 const labels=k=>groupNames[k]||calendar[k].slice(0,2).join(' · ')
 const sketches=[1,31,55], first=['love','friends','solo'], major=[...first,'march','easter']
 const short={love:'14 февраля',march:'8 Марта',easter:'Пасха'}
 const data=items.map(([k,f,m,n,d],i)=>({k,f,m,n,d,id:i+1,search:normal([n,d,labels(k)].join(' '))}))
 const extra=Object.keys(calendar).filter(k=>!['feb','march','catholic','easter'].includes(k))
 const occasions={all:'Все поводы',feb:'14 февраля',love:'Для двоих',friends:'Для друзей',solo:'Для себя',march:'8 Марта',easter:'Пасха',other:'Ещё 13 поводов',...Object.fromEntries(extra.map(k=>[k,labels(k)]))}
 const match=(o,k)=>o==='all'||(o==='feb'?first.includes(k):o==='other'?!major.includes(k):o===k)
 const storage='spoki.atlas.ideas.v1'
 let chosen=new Set()
 try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');chosen=new Set(saved.filter(n=>data[n-1]?.id===n))}catch{}
 const star='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l3 6.1 6.8 1-4.9 4.8 1.2 6.7-6.1-3.2-6.1 3.2 1.2-6.7-4.9-4.8 6.8-1Z"/></svg>'
 const opt=(k,t)=>'<option value="'+k+'">'+esc(t)+'</option>'
 const spec=(f,m)=>'<span class="s27-paper '+f+'" aria-hidden="true"></span>'+size[f]+'<span>·</span>'+media[m]
 const toggle=(a)=>'<button class="s27-pick" data-pick="'+a.id+'" aria-pressed="'+chosen.has(a.id)+'" aria-label="В мой отбор · '+esc(a.n)+'">'+star+'</button>'
 const wide=id=>id===55
 const art=id=>'<img src="idea-'+num(id)+'.webp" width="'+(wide(id)?1280:850)+'" height="'+(wide(id)?853:1275)+'" alt="'+esc(data[id-1].d)+'">'
 const cal=Object.entries(calendar).map(([k,[date,n,url]])=>'<li><button data-occasion="'+(k==='catholic'?'easter':k)+'"><span>'+date+'</span><span>'+n+'</span></button><a href="'+esc(url)+'" aria-label="Источник · '+n+'" title="Источник" target="_blank" rel="noopener noreferrer">'+icon('out')+'</a></li>').join('')
 main.innerHTML=`<section class="s27">
 <div class="s27-hero">
 <div class="s27-lead"><p class="eyebrow">Январь — май 2027</p>
 <h1><em>100 идей</em><br>для открыток</h1>
 <p>Одна открытка, один сюжет. Только иллюстрация, фото или коллаж. Чистый оборот. Все названия остаются в каталоге.</p>
 <div class="s27-links"><a href="100-ideas.txt" download="Spoki — 100 идей для открыток.txt">Скачать все 100 ${icon('down')}</a>
 <button id="s27-dates" aria-controls="s27-cal" aria-expanded="false">Календарь ${icon('down')}</button></div>
 </div>
 <div class="s27-arts">${sketches.map(id=>`<button data-art="${id}" aria-label="Открыть эскиз · ${data[id-1].n}">${art(id)}<span>${num(id)} <b>${short[data[id-1].k]}</b> ${icon('expand')}</span></button>`).join('')}</div>
 </div>
 <div id="s27-cal" hidden><div class="s27-heading"><h2>Календарь 2027</h2><button class="icon" data-hide-calendar aria-label="Свернуть календарь">${icon('close')}</button></div>
 <p>Выберите дату, чтобы увидеть сюжеты. Стрелка ведёт к источнику.</p><ul>${cal}</ul></div>
 <div class="s27-anchor"></div><div class="s27-controls">
 <div class="s27-cats">${[['all','Все'],['feb','14 февраля'],['march','8 Марта'],['easter','Пасха'],['other','Другие даты']].map(([k,t])=>'<button data-occasion="'+k+'">'+t+' <span>'+data.filter(a=>match(k,a.k)).length+'</span></button>').join('')}
 <button id="s27-mine">${star} Мой отбор <span></span></button></div>
 <div class="s27-filters"><select id="s27-occasion" aria-label="Повод или получатель">${Object.entries(occasions).map(([k,t])=>opt(k,(first.includes(k)?'14 февраля · ':'')+t)).join('')}</select>
 <select id="s27-format" aria-label="Размер открытки">${opt('','Оба формата')+opt('v','100 × 150 мм')+opt('h','150 × 100 мм')}</select>
 <select id="s27-medium" aria-label="Техника">${opt('','Все техники')+Object.entries(media).map(([k,t])=>opt(k,t)).join('')}</select>
 <label>${icon('look')}<input type="search" id="s27-search" placeholder="Номер или сюжет" aria-label="Поиск по номеру или сюжету"></label></div>
 </div>
 <div class="s27-info"><span role="status"></span><button data-clear-all>Сбросить</button><button id="s27-export">Скачать отбор ${icon('down')}</button></div>
 <div id="s27-grid"></div>
 <dialog class="s27-modal" aria-labelledby="s27-title"></dialog>
 </section>`
 const root=$('.s27'),grid=$('#s27-grid'),bar=$('.s27-controls'),dateBtn=$('#s27-dates'),calbox=$('#s27-cal'),modal=$('.s27-modal')
 const occ=$('#s27-occasion'),fmt=$('#s27-format'),med=$('#s27-medium'),query=$('#s27-search'),mine=$('#s27-mine'),download=$('#s27-export')
 occ.value=Object.hasOwn(occasions,args.occasion)?args.occasion:'all'
 fmt.value=Object.hasOwn(size,args.format)?args.format:''
 med.value=Object.hasOwn(media,args.medium)?args.medium:''
 query.value=args.q||''
 let only=false,showing=0
 function setCount(){
  $('span',mine).textContent=chosen.size
  mine.setAttribute('aria-pressed',only)
  download.hidden=!chosen.size
 }
 function refresh(save=true){
  const o=occ.value,s=normal(query.value)
  const results=data.filter(a=>match(o,a.k)&&(!only||chosen.has(a.id))&&(!med.value||med.value===a.m)&&(!fmt.value||fmt.value===a.f)&&(!s||(/^\d+$/.test(s)?a.id===Number(s):a.search.includes(s))))
  if(save){
   args={occasion:o==='all'?'':o,format:fmt.value,medium:med.value,q:query.value}
   history.replaceState(null,'',link('ideas',args))
  }
  for(const btn of $$('.s27-cats [data-occasion]')) btn.setAttribute('aria-pressed',match(btn.dataset.occasion,o)&&btn.dataset.occasion===(first.includes(o)?'feb':extra.includes(o)?'other':o))
  setCount()
  $('.s27-info [role=status]').textContent='Показано '+results.length+' из '+data.length
  $('[data-clear-all]').hidden=results.length===data.length
  grid.innerHTML=results.map(a=>`<article>
   <div class="s27-top"><span>${num(a.id)}</span><span>${esc(labels(a.k))}</span>${toggle(a)}</div>
   <h3>${esc(a.n)}</h3>
   <p>${esc(a.d)}</p>
   <div class="s27-meta">${spec(a.f,a.m)}${sketches.includes(a.id)?'<button data-art="'+a.id+'">Эскиз '+icon('expand')+'</button>':''}</div>
  </article>`).join('')||'<div class="s27-empty"><h3>'+(only&&!chosen.size?'Отбор пока пуст':'Совпадений нет')+'</h3><p>'+(only&&!chosen.size?'Нажмите на звезду возле идеи, чтобы сохранить её в этом браузере.':'Попробуйте другой запрос или снимите фильтры.')+'</p><button data-clear-all>Показать все 100</button></div>'
  move()
 }
 function jump(){
  const y=$('.s27-anchor').getBoundingClientRect().top-$('#top').offsetHeight
  if(Math.abs(y)>2)window.scrollTo({top:scrollY+y-1,behavior:'instant'})
 }
 function dates(open){calbox.hidden=!open;dateBtn.setAttribute('aria-expanded',open)}
 function reset(){only=false;occ.value='all';fmt.value='';med.value='';query.value=''}
 function show(id){
  showing=id
  const a=data[id-1]
  modal.innerHTML=`<div class="s27-mhead"><button class="icon" data-prev-sketch aria-label="Предыдущий эскиз">${icon('back')}</button><button class="icon" data-next-sketch aria-label="Следующий эскиз">${icon('next')}</button><span>Эскиз ${1+sketches.indexOf(id)} из 3</span><button class="icon" data-close aria-label="Закрыть">${icon('close')}</button></div>
  <div class="s27-zoom">${art(id)}</div><div class="s27-bottom"><div><h3 id="s27-title">${num(id)} · ${esc(a.n)}</h3><div class="s27-meta">${spec(a.f,a.m)}</div></div>${toggle(a)}</div>`
  if(!modal.open)modal.showModal()
  $('[data-close]',modal).focus({preventScroll:true})
 }
 function stepSketch(dir){show(sketches[(sketches.indexOf(showing)+dir+sketches.length)%sketches.length])}
 function exportSelection(){
  const lines=['SPOKI STUDIO  /  ЯНВАРЬ — МАЙ 2027','Мой отбор · '+chosen.size,'На лицевой стороне только изображение, оборот чистый.']
  for(const a of data.filter(a=>chosen.has(a.id)))lines.push('',num(a.id)+'   '+a.n,labels(a.k)+'   /   '+size[a.f]+'   /   '+media[a.m],a.d)
  const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}))
  const el=document.createElement('a')
  el.href=url;el.download='Spoki — мой отбор.txt';document.body.append(el);el.click();el.remove()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 root.addEventListener('click',event=>{
  if(event.target===modal){
   const b=modal.getBoundingClientRect()
   if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)modal.close()
   return
  }
  const el=event.target.closest('button')
  if(!el)return
  const d=el.dataset
  if(d.pick){
   const id=Number(d.pick)
   chosen.has(id)?chosen.delete(id):chosen.add(id)
   try{localStorage.setItem(storage,JSON.stringify([...chosen]))}catch{toast('Отбор сохранится до закрытия страницы')}
   for(const mark of $$('[data-pick="'+id+'"]'))mark.setAttribute('aria-pressed',chosen.has(id))
   if(only) refresh(false)
   else setCount()
  }else if(d.art)show(+d.art)
  else if(d.prevSketch!=null)stepSketch(-1)
  else if(d.nextSketch!=null)stepSketch(1)
  else if(d.occasion){
   if(calbox.contains(el))reset()
   dates(false);only=false;occ.value=d.occasion;refresh();jump()
  }else if(d.clearAll!=null){reset();refresh();jump()}
  else if(el===mine){const next=!only;reset();only=next;refresh();jump()}
  else if(el===download)exportSelection()
  else if(el===dateBtn||d.hideCalendar!=null){
   dates(calbox.hidden)
   if(!calbox.hidden)calbox.scrollIntoView({block:'nearest'})
   else dateBtn.focus({preventScroll:true})
  }
 })
 modal.addEventListener('keydown',event=>{if(event.key==='ArrowLeft')stepSketch(-1);if(event.key==='ArrowRight')stepSketch(1)})
 bar.addEventListener('change',event=>{if(event.target.tagName==='SELECT'){refresh();jump()}})
 query.addEventListener('input',()=>{refresh();jump()})
 refresh(false)
}
