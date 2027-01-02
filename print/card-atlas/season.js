'use strict';

// WebP is already compressed. A ZIP with stored entries needs no remote service.
function seasonZip(files){
 const table=Array.from({length:256},(_,i)=>{
  let v=i
  for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0)
  return v
 })
 const enc=new TextEncoder(),local=[],directory=[]
 let offset=0,length=0
 for(const file of files){
  const name=enc.encode(file.name),bytes=file.bytes
  let sum=-1
  for(const b of bytes)sum=(sum>>>8)^table[(sum^b)&255]
  const entry=new Uint8Array(30+name.length),dir=new Uint8Array(46+name.length)
  const a=new DataView(entry.buffer),b=new DataView(dir.buffer)
  a.setUint32(0,0x04034b50,true);a.setUint16(4,20,true);a.setUint16(6,2048,true)
  a.setUint16(12,0x5e21,true);a.setUint32(14,~sum,true)
  a.setUint32(18,bytes.length,true);a.setUint32(22,bytes.length,true)
  a.setUint16(26,name.length,true);entry.set(name,30)
  b.setUint32(0,0x02014b50,true);b.setUint16(4,20,true)
  dir.set(entry.subarray(4,30),6);b.setUint32(42,offset,true);dir.set(name,46)
  local.push(entry,bytes);directory.push(dir)
  offset+=entry.length+bytes.length;length+=dir.length
 }
 const ending=new Uint8Array(22),v=new DataView(ending.buffer)
 v.setUint32(0,0x06054b50,true)
 v.setUint16(8,files.length,true);v.setUint16(10,files.length,true)
 v.setUint32(12,length,true);v.setUint32(16,offset,true)
 return new Blob([...local,...directory,ending],{type:'application/zip'})
}


// Public numbers belong to the drawings. Internal keys keep revisions and their notes distinct.
const firstEdition=window.SEASON27.items.map(([k,f,m,n,d],i)=>({
 id:i+1,number:String(i+1).padStart(2,'0'),file:'season27/'+String(i+1).padStart(2,'0'),k,f,m,n,d
}))
const february=window.SEASON27.february.map(([id,number,file,f,m,n,d])=>({
 id,number,file:'feb27/'+file,k:'love',f,m,n,d
}))
const march=window.SEASON27.march.map(([id,number,file,f,m,n,d])=>({
 id,number,file:'mar27/'+file,k:'march',f,m,n,d
}))
// Two original Easter drawings are still in use, with their own notes and selections.
const retainedEaster=firstEdition.filter(a=>a.id===59||a.id===65)
const easter=window.SEASON27.easter.map(([id,number,file,f,m,n,d])=>({
 id,number,file:'easter27/'+file,k:'easter',f,m,n,d
})).concat(retainedEaster).sort((a,b)=>Number(a.number)-Number(b.number))
const editions=window.SEASON27.editions.map(([id,number,k,f,m,n,d])=>({
 id,number,k,f,m,n,d,file:'series/'+id
}))
const seriesNames={feb:'14 февраля',pancake:'Масленица',march:'8 Марта',easter:'Пасха'}
const more=k=>editions.filter(a=>a.k===k)
const spring=[...february,...more('love'),...more('pancake'),...march,...more('march'),...easter,...more('easter')]
const otherArchive=new Set([79,80,82,83,84,85,97,99,100])
const otherDates=firstEdition.slice(72).filter(a=>!otherArchive.has(a.id))
const albums=[
 {name:'Эскизы',list:[...spring,...otherDates]},
 {name:'Архив февраля',date:'14 февраля',month:'февраля',key:'feb',list:firstEdition.slice(0,30)},
 {name:'Архив марта',date:'8 Марта',month:'марта',key:'march',list:firstEdition.slice(30,54)},
 {name:'Архив Пасхи',date:'Пасха',month:'Пасхи',key:'easter',list:firstEdition.slice(54,72).filter(a=>a.k&&!retainedEaster.includes(a))},
 {name:'Архив других дат',date:'Другие даты',month:'других дат',key:'other',list:firstEdition.filter(a=>otherArchive.has(a.id))}
]
function albumNotes(list,archive){
 const byId=new Map(list.map(a=>[a.id,a.number]))
 return new CardNotes('s27',new Map(list.map(a=>[a.id,a.n])),{
  label:id=>byId.get(id),name:albums[archive].name,
  enabled:()=>Number(document.querySelector('.s27')?.dataset.archive||0)===archive
 })
}
const albumEditors=albums.map(({list},i)=>albumNotes(list,i))

function seasonPage(){
 const {calendar,groupNames,size,media}=window.SEASON27
 // Older links to retired drawings keep opening the original, including its notes.
 const linkedId=Number(args.card)
 if(!args.archive&&otherArchive.has(linkedId)&&![84,85].includes(linkedId)){
  args.archive='4';delete args.occasion
 }
 const archive=['1','2','3','4'].includes(args.archive)?Number(args.archive):0
 const album=albums[archive],sketchNotes=albumEditors[archive]
 const backLink='#ideas?occasion='+album.key
 const labels=k=>groupNames[k]||calendar[k].slice(0,2).join(' · ')
 const first=['love','friends','solo'],major=[...first,'pancake','march','easter']
 const data=album.list.map(a=>({...a,
  search:normal([a.n,a.d,labels(a.k),a.number].join(' '))
 }))
 const byId=new Map(data.map(a=>[a.id,a]))
 const extra=Object.keys(calendar).filter(k=>otherDates.some(a=>a.k===k))
 const occasions=archive>1?{all:album.date}:archive?{all:'Первая версия',love:'Для двоих',friends:'Для друзей',solo:'Для себя'}:
 {all:'Четыре праздника',...seriesNames,other:'Другие даты',...Object.fromEntries(extra.map(k=>[k,labels(k)]))}
 const categories=archive>1?[['all','Все']]:archive?[['all','Все'],['love','Для двоих'],['friends','Для друзей'],['solo','Для себя']]:
  [['all','Все серии'],...Object.entries(seriesNames),['other','Другие даты']]
 const match=(o,k)=>o==='all'?(archive||major.includes(k)):(o==='feb'?first.includes(k):o==='other'?!major.includes(k):o===k)
 const storage='spoki.atlas.ideas.v1'
 const readPicks=()=>{
  try{const ids=JSON.parse(localStorage.getItem(storage)||'[]');if(Array.isArray(ids))return ids.filter(Number.isInteger)}catch{}
  return []
 }
 const chosen=new Set(readPicks().filter(id=>byId.has(id)))
 const star='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l3 6.1 6.8 1-4.9 4.8 1.2 6.7-6.1-3.2-6.1 3.2 1.2-6.7-4.9-4.8 6.8-1Z"/></svg>'
 const opt=(k,t)=>'<option value="'+k+'">'+esc(t)+'</option>'
 const spec=(f,m)=>'<span class="s27-paper '+f+'" aria-hidden="true"></span>'+size[f]+'<span>·</span>'+media[m]
 const toggle=(a)=>'<button class="s27-pick" data-pick="'+a.id+'" aria-pressed="'+chosen.has(a.id)+'" aria-label="В мой отбор · '+esc(a.n)+'">'+star+'</button>'
 const artSrc=(id,small=false)=>byId.get(id).file+(small?'s':'')+'.webp'
 const art=(a,small=false,early=false)=>{
  const wide=a.f==='h'
  return '<img src="'+artSrc(a.id,small)+'" width="'+(wide?1536:1024)+'" height="'+(wide?1024:1536)+'" decoding="async" '+(small&&!early?'loading="lazy"':'loading="eager"')+' alt="'+esc(a.d)+'">'
 }
 const cardLink=(a)=>'<button class="s27-shot" data-art="'+a.id+'" aria-label="Открыть · '+esc(a.n)+'">'+art(a,true,shown.indexOf(a)<6)+'</button>'
 function rows(result){
  // A justified row respects each full 2:3 or 3:2 composition.
  const aim=grid.clientWidth>=1050?3.5:grid.clientWidth>700?2.8:1.7
  const ratio=a=>a.f==='h'?1.5:2/3
  const lines=[]
  let line=[],width=0
  // Compare the first three alternatives side by side. Preserve previously reviewed rows.
  const fixed=new Map()
  const setRows=(list,starts)=>{
   if(list.every(item=>result.some(a=>a.id===item.id)))for(const a of list)fixed.set(a.id,starts.includes(a.id))
  }
  setRows(february,[101,105,112])
  setRows(march,[132,144])
  setRows(easter,[155,158,161,168])
  const pancake=result.filter(a=>a.k==='pancake')
  if(pancake.length===50){fixed.set(184,true);fixed.set(185,false);fixed.set(351,false)}
  for(const a of result){
   const prev=line.at(-1)
   const nextRow=fixed.has(a.id)?fixed.get(a.id):
    prev&&((!archive&&major.includes(prev.k)&&prev.k!==a.k)||fixed.has(prev.id))||width>=aim-.65&&width+ratio(a)>aim+.45
   if(line.length&&nextRow){
    lines.push(line);line=[];width=0
   }
   line.push(a);width+=ratio(a)
  }
  if(line.length)lines.push(line)
  for(let i=1;i<lines.length;i++){
   const tail=lines[i],prev=lines[i-1]
   if(tail.length===1&&prev.length>2&&tail[0].k===prev[0].k&&!fixed.has(tail[0].id)&&!fixed.has(prev[0].id)){
    tail.unshift(prev.pop())
   }
  }
  return lines.map((line,i)=>{
   const total=line.reduce((t,a)=>t+ratio(a),0)
   const cap=fixed.has(line[0].id)?([112,168].includes(line[0].id)?13/17:1):Math.min(1,total/(aim*.82))
   const columns=line.map(a=>ratio(a)+'fr').join(' ')
   return '<div class="s27-line" style="grid-template-columns:'+columns+';width:'+(cap*100)+'%">'+line.map(a=>`<article>
    ${cardLink(a)}
    <div class="s27-top"><span>${a.number}</span><h3><button data-art="${a.id}">${esc(a.n)}</button></h3><div class="note-actions">${sketchNotes.button(a.id)}${toggle(a)}</div></div>
   </article>`).join('')+'</div>'
  }).join('')
 }
 const cal=Object.entries(calendar).filter(([k])=>k==='catholic'||k in seriesNames||extra.includes(k)).map(([k,[date,n,url]])=>'<li><button data-occasion="'+(k==='catholic'?'easter':k)+'"><span>'+date+'</span><span>'+n+'</span></button><a href="'+esc(url)+'" aria-label="Источник · '+n+'" title="Источник" target="_blank" rel="noopener noreferrer">'+icon('out')+'</a></li>').join('')
 main.innerHTML=`<section class="s27${archive?' archive':''}" data-archive="${archive}">
 <div class="s27-headline">
  <div><p class="eyebrow">${archive?album.date+' · Первая версия':'Зима и весна 2027'}</p><h1>${archive?'<em>Архив</em> '+album.month:'<em>Эскизы</em> открыток'}</h1></div>
  <div class="s27-links">
   ${archive?'<a href="'+backLink+'">'+icon('back')+' К новым эскизам</a>':''}
   <button id="s27-dates" ${archive?'hidden':''} aria-controls="s27-cal" aria-expanded="false">Календарь ${icon('down')}</button>
   <a href="season-active.txt" download="Spoki — эскизы открыток.txt" ${archive?'hidden':''}>Тексты ${icon('down')}</a>
   <button id="s27-zip">Все эскизы · ZIP ${icon('down')}</button>
  </div>
 </div>
 <div id="s27-cal" hidden><div class="s27-heading"><h2>Календарь 2027</h2><button class="icon" data-hide-calendar aria-label="Свернуть календарь">${icon('close')}</button></div>
 <p>Выберите дату, чтобы увидеть сюжеты. Стрелка ведёт к источнику.</p><ul>${cal}</ul></div>
 <div class="s27-anchor"></div><div class="s27-controls">
 <div class="s27-cats">${categories.map(([k,t])=>'<button data-occasion="'+k+'">'+t+' <span>'+data.filter(a=>match(k,a.k)).length+'</span></button>').join('')}
 <button id="s27-mine">${star} Мой отбор <span></span></button></div>
 <div class="s27-filters"><select id="s27-occasion" aria-label="Повод или получатель">${Object.entries(occasions).map(([k,t])=>opt(k,(first.includes(k)?'14 февраля · ':'')+t)).join('')}</select>
 <select id="s27-format" aria-label="Размер открытки">${opt('','Оба формата')+opt('v','100 × 150 мм')+opt('h','150 × 100 мм')}</select>
 <select id="s27-medium" aria-label="Техника">${opt('','Все техники')+Object.entries(media).map(([k,t])=>opt(k,t)).join('')}</select>
 <label>${icon('look')}<input type="search" id="s27-search" placeholder="Номер или сюжет" aria-label="Поиск по номеру или сюжету"></label></div>
 </div>
 <div class="s27-info"><span role="status"></span><button data-clear-all>Сбросить</button>${sketchNotes.tools()}<button id="s27-export">Отбор · ZIP ${icon('down')}</button></div>
 <div id="s27-grid"></div>
 ${archive?'<a class="s27-archive-link" href="'+backLink+'">К новым эскизам '+icon('next')+'</a>':
  albums.slice(1).map((item,i)=>'<a class="s27-archive-link" href="#ideas?archive='+(i+1)+'">'+item.name+' · первая версия '+icon('next')+'</a>').join('')}
 <dialog class="s27-modal" aria-labelledby="s27-title"></dialog>
 </section>`
 const root=$('.s27'),grid=$('#s27-grid'),bar=$('.s27-controls'),dateBtn=$('#s27-dates'),calbox=$('#s27-cal'),modal=$('.s27-modal')
 const occ=$('#s27-occasion'),fmt=$('#s27-format'),med=$('#s27-medium'),query=$('#s27-search'),mine=$('#s27-mine'),download=$('#s27-export')
 if(!archive&&first.includes(args.occasion))args.occasion='feb'
 if(!archive&&['other','pancake'].includes(args.occasion)&&[84,85,184,185].includes(Number(args.card)))args.occasion='pancake'
 if(!archive&&!args.occasion&&otherDates.some(a=>a.id===Number(args.card)))args.occasion='other'
 occ.value=Object.hasOwn(occasions,args.occasion)?args.occasion:'all'
 fmt.value=Object.hasOwn(size,args.format)?args.format:''
 med.value=Object.hasOwn(media,args.medium)?args.medium:''
 query.value=args.q||''
 let only=false,noted=false,showing=0,shown=[]
 let direct=Number(args.card);delete args.card
 if(!archive&&direct>=1&&direct<=100)direct=data.find(a=>parseInt(a.number,10)===direct)?.id
 const matchesNumber=(a,s)=>/^\d+$/.test(s)?parseInt(a.number,10)===Number(s):
  a.search.includes(s)||a.number.toLowerCase()===s.padStart(3,'0')
 function setCount(){
  $('span',mine).textContent=chosen.size
  mine.setAttribute('aria-pressed',only)
  download.hidden=!chosen.size
  sketchNotes.update(noted)
 }
 function refresh(save=true){
  const o=occ.value,s=normal(query.value)
  const pool=data.filter(a=>match(o,a.k)||(o==='all'&&(only||noted)))
  const results=pool.filter(a=>(!noted||sketchNotes.has(a.id))&&(!only||chosen.has(a.id))&&(!med.value||med.value===a.m)&&(!fmt.value||fmt.value===a.f)&&(!s||matchesNumber(a,s)))
  if(save){
   args={archive:archive?String(archive):'',occasion:o==='all'?'':o,format:fmt.value,medium:med.value,q:query.value}
   history.replaceState(null,'',link('ideas',args))
  }
  for(const btn of $$('.s27-cats [data-occasion]')) btn.setAttribute('aria-pressed',!only&&!noted&&btn.dataset.occasion===(extra.includes(o)?'other':o))
  setCount()
  $('.s27-info [role=status]').textContent='Показано '+results.length+' из '+pool.length
  $('[data-clear-all]').hidden=!noted&&!only&&o==='all'&&!s&&!fmt.value&&!med.value
  shown=results
  zipLabel()
  grid.innerHTML=rows(results)||(noted&&!sketchNotes.values.size?'<div class="s27-empty"><h3>Комментариев пока нет</h3><p>Откройте эскиз или нажмите на значок рядом со звездой.</p><button data-clear-all>Показать все эскизы</button></div>':'<div class="s27-empty"><h3>'+(only&&!chosen.size?'Отбор пока пуст':'Совпадений нет')+'</h3><p>'+(only&&!chosen.size?'Нажмите на звезду возле идеи, чтобы сохранить её в этом браузере.':'Попробуйте другой запрос или снимите фильтры.')+'</p><button data-clear-all>Показать все эскизы</button></div>')
  move()
 }
 function jump(){
  const y=$('.s27-anchor').getBoundingClientRect().top-$('#top').offsetHeight
  if(Math.abs(y)>2)window.scrollTo({top:scrollY+y-1,behavior:'instant'})
 }
 function dates(open){calbox.hidden=!open;dateBtn.setAttribute('aria-expanded',open)}
 function reset(){only=false;noted=false;occ.value='all';fmt.value='';med.value='';query.value=''}
 function show(id,edit=false){
  const a=byId.get(id)
  if(!a||!shown.includes(a))return
  showing=id
  const disabled=shown.length<2?'disabled':''
  const oldFocus=modal.querySelector(':focus')?.getAttribute('data-s27-focus')||'close'
  modal.innerHTML=`<div class="s27-zoom" style="--aspect:${a.f==='h'?1.5:2/3}">${art(a)}</div>
  <div class="s27-side">
   <div class="s27-mhead"><span>${shown.indexOf(a)+1} из ${shown.length}</span><button class="icon" data-s27-focus="close" data-close aria-label="Закрыть">${icon('close')}</button></div>
   <div class="s27-details"><div class="s27-date">${esc(labels(a.k))}</div>
    <h3 id="s27-title">${a.number} · ${esc(a.n)}</h3>
    <div class="s27-meta">${spec(a.f,a.m)}</div>
    <p>${esc(a.d)}</p>
    <div class="s27-save">${toggle(a)}<a download="${a.number} — ${esc(a.n)}.webp" href="${artSrc(id)}">Скачать эскиз ${icon('down')}</a></div>
    ${sketchNotes.editor()}
   </div>
   <div class="s27-step"><button data-s27-focus="prev" data-prev-sketch ${disabled}>${icon('back')} Назад</button><button data-s27-focus="next" data-next-sketch ${disabled}>Дальше ${icon('next')}</button></div>
  </div>`
  sketchNotes.fill(modal,id)
  if(!modal.open)modal.showModal()
  if(edit)$('#s27-note',modal).focus()
  else $('[data-s27-focus="'+oldFocus+'"]',modal)?.focus({preventScroll:true})
  history.replaceState(null,'',link('ideas',{...args,card:id}))
  if(shown.length>1){
   const ahead=new Image()
   ahead.src=artSrc(shown[(shown.indexOf(a)+1)%shown.length].id)
  }
 }
 function stepSketch(dir){
  if(shown.length<2)return
  const index=shown.findIndex(a=>a.id===showing)
  show(shown[(index+dir+shown.length)%shown.length].id)
 }
 modal.addEventListener('close',()=>{
  if(page!=='ideas'||!root.isConnected)return
  history.replaceState(null,'',link('ideas',args))
  if(only||noted)refresh(false)
  const here=grid.querySelector('.s27-shot[data-art="'+showing+'"]')
  if(here){
    const {top,bottom}=here.getBoundingClientRect()
    if(top<bar.getBoundingClientRect().bottom||bottom>innerHeight)here.scrollIntoView({block:'center'})
    here.focus({preventScroll:true})
  }
 })
 function zipLabel(){
  const z=$('#s27-zip',root)
  if(z.disabled&&z.dataset.busy)return
  z.disabled=!shown.length
  z.innerHTML='Скачать '+shown.length+' · ZIP '+icon('down')
 }
 async function exportSelection(button){
  if(button.disabled)return
  const all=button.id==='s27-zip'
  const entries=all?shown.slice():data.filter(a=>chosen.has(a.id))
  const groupName=only?'Мой отбор':noted?'С комментариями':occasions[occ.value]||'Эскизы'
  if(!entries.length)return
  const prev=button.innerHTML
  button.disabled=true
  button.dataset.busy='1'
  try{
   const files=[],lines=['SPOKI STUDIO   /   '+entries.length+' шт.','Январь — май 2027']
   const queue=entries.slice()
   let done=0
   button.textContent='Собираем ZIP…'
   async function worker(){
    while(queue.length){
     const a=queue.shift(),response=await fetch(artSrc(a.id))
     if(!response.ok)throw Error(response.status)
     const bytes=new Uint8Array(await response.arrayBuffer())
     if(String.fromCharCode(...bytes.slice(8,12))!=='WEBP')throw Error('webp')
     files.push({name:a.number+' — '+a.n+'.webp',bytes,id:a.id})
     if(button.disabled)button.textContent='ZIP · '+(++done)+' / '+entries.length
    }
   }
   await Promise.all(Array.from({length:4},worker))
   files.sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}))
   for(const a of entries)lines.push('',a.number+'   '+a.n,labels(a.k)+'   /   '+size[a.f]+'   /   '+media[a.m],a.d)
   files.push({name:'Сюжеты.txt',bytes:new TextEncoder().encode('\uFEFF'+lines.join('\r\n'))})
   const url=URL.createObjectURL(seasonZip(files))
   const el=document.createElement('a')
   el.href=url;el.download=all?(archive?'Spoki — архив '+album.month+'.zip':'Spoki — '+groupName+' — '+entries.length+'.zip'):'Spoki — мой отбор.zip'
   document.body.append(el);el.click();el.remove()
   setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch{toast('Не удалось загрузить все изображения. Попробуйте ещё раз.')}
  finally{button.disabled=false;delete button.dataset.busy;button.innerHTML=prev;if(all&&root.isConnected)zipLabel()}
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
   try{localStorage.setItem(storage,JSON.stringify([...readPicks().filter(id=>!byId.has(id)),...chosen]))}catch{toast('Отбор сохранится до закрытия страницы')}
   for(const mark of $$('[data-pick="'+id+'"]'))mark.setAttribute('aria-pressed',chosen.has(id))
   if(only&&!modal.open) refresh(false)
   else setCount()
  }else if(d.note)show(+d.note,true)
  else if(d.art)show(+d.art)
  else if(d.prevSketch!=null)stepSketch(-1)
  else if(d.nextSketch!=null)stepSketch(1)
  else if(d.occasion){
   if(calbox.contains(el))reset()
   dates(false);only=false;noted=false;occ.value=d.occasion;refresh();jump()
  }else if(d.clearAll!=null){reset();refresh();jump()}
  else if(el===mine){const next=!only;reset();only=next;refresh();jump()}
  else if(el===download||el.id==='s27-zip')exportSelection(el)
  else if(el===dateBtn||d.hideCalendar!=null){
   dates(calbox.hidden)
   if(!calbox.hidden)calbox.scrollIntoView({block:'nearest'})
   else dateBtn.focus({preventScroll:true})
  }
 })
 sketchNotes.bind(()=>{
  const next=!noted
  reset();noted=next;refresh();jump()
 },()=>{if(noted&&!modal.open)refresh(false)})
 modal.addEventListener('keydown',event=>{
  if(event.target.tagName==='TEXTAREA')return
  if(event.key==='ArrowLeft')stepSketch(-1)
  if(event.key==='ArrowRight')stepSketch(1)
 })
 bar.addEventListener('change',event=>{if(event.target.tagName==='SELECT'){refresh();jump()}})
 query.addEventListener('input',()=>{refresh();jump()})
 refresh(false)
 if(direct)show(direct)
}
