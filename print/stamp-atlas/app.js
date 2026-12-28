'use strict';
const $=id=>document.getElementById(id), all=(q,el=document)=>Array.from(el.querySelectorAll(q))
const db=window.STAMPS, byID=new Map(db.map(d=>[d.id,d]))
const featured='eu22 jp14 us06 eu05 jp17 us12 eu19 jp13 eu16 us20 jp04 us15 eu08 jp15 eu17 us02 eu04 jp03 us07 eu20 eu07 jp05 us16 eu18 eu15 jp16 us09 eu21 us01 jp18 eu10 us04 eu06 jp11 us13'.split(' ')
const catalog=[...new Set([...featured.map(id=>byID.get(id)),...db.slice().sort((a,b)=>a.year-b.year)])]
const sections=['album','study','frame'], filters=['country','motif','period','composition','sort'],storage='spoki.philately.v1'
const toText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=(id,cls='')=>'<svg class="ic '+cls+'" aria-hidden="true"><use href="#'+id+'"/></svg>'
const getPrefs=()=>{try{return JSON.parse(localStorage.getItem(storage)||'[]').filter(id=>byID.has(id))}catch{return []}}
const marks=new Set(getPrefs()),view=$('viewer'),contact=$('contact')
const clean=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е')
let reg='all',winter=false,saved=false,shared=null,results=[],deck=[],current='',lastTrigger,notice,section=''
const definedIds=x=>[...new Set(x.split(',').filter(id=>byID.has(id)))]
function ping(msg){const dest=view.open?view.querySelector('.toast'):$('toast');dest.textContent=msg;clearTimeout(notice);notice=setTimeout(()=>{dest.textContent='';$('toast').textContent=''},2300)}
async function copy(s,hint){
 try{await navigator.clipboard.writeText(s);ping(hint)}catch{window.prompt('Скопируйте текст',s)}
}
const host='https://ctepunk.github.io/spoki-business-concepts/print/stamp-atlas/'
const linkTo=ids=>host+'#set='+[...ids].join(',')
const itemMeta=d=>toText(d.country)+' · '+d.year
const pin=(d,full=false)=>'<button class="pin" data-pin="'+d.id+'" aria-pressed="'+marks.has(d.id)+'" aria-label="Закладка — '+toText(d.title)+'">'+icon('mark')+(full?'<span>'+(marks.has(d.id)?'В закладках':'В закладки')+'</span>':'')+'</button>'
function item(d){
 return '<div class="item"><button class="see" data-id="'+d.id+'"><span class="plate"><span class="num">'+d.id+'</span><img loading="lazy" decoding="async" class="'+(d.width>d.height?'long':'tall')+'" src="scans/'+d.id+'-s.webp" alt="">'+(d.winter?'<span class="flake">'+icon('snow')+'</span>':'')+'</span><span class="meta">'+itemMeta(d)+'</span><span class="name">'+toText(d.title)+'</span></button>'+pin(d)+'</div>'
}
const epoch=y=>y<1900?'До 1900':Math.floor(y/10)*10+'-е'
function fill(id,values){$(id).length=1;for(const v of new Set(values))$(id).add(new Option(v.charAt(0).toUpperCase()+v.slice(1),v))}
function countries(){fill('country',db.filter(d=>reg==='all'||reg===d.region).map(d=>d.country).sort((a,b)=>a.localeCompare(b,'ru')))}
fill('composition',db.map(d=>d.composition).sort((a,b)=>a.localeCompare(b,'ru')))
fill('motif',db.map(d=>d.motif).sort((a,b)=>a.localeCompare(b,'ru')))
fill('period',db.map(d=>d.year).sort((a,b)=>a-b).map(epoch))
$('edition').textContent=db.length+' марки   /   '+Math.min(...db.map(d=>d.year))+' — '+Math.max(...db.map(d=>d.year))
function syncPins(){
 $('saved').querySelector('span').textContent=marks.size
 all('[data-pin]').forEach(b=>{let chosen=marks.has(b.dataset.pin);b.setAttribute('aria-pressed',chosen);if(b.querySelector('span'))b.querySelector('span').textContent=chosen?'В закладках':'В закладки'})
}
function render(){
 const words=clean($('q').value.trim()).split(/\s+/)
 results=(shared?shared.map(k=>byID.get(k)):catalog).filter(d=>
  (!winter||d.winter)&&(!saved||marks.has(d.id))&&(reg==='all'||d.region===reg)&&
  (!$('country').value||d.country===$('country').value)&&(!$('period').value||epoch(d.year)===$('period').value)&&
  (!$('composition').value||d.composition===$('composition').value)&&(!$('motif').value||d.motif===$('motif').value)&&words.every(w=>clean([d.title,d.country,d.id,d.year,d.motif,d.composition,d.credit,d.take,d.note,d.season].join(' ')).includes(w)))
 if($('sort').value)results.sort((a,b)=>(a.year-b.year)*Number($('sort').value))
 all('[data-reg]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.reg===reg))
 $('winter').setAttribute('aria-pressed',winter);$('saved').setAttribute('aria-pressed',saved)
 $('reset').hidden=results.length===db.length&&!saved&&!shared&&!$('sort').value&&!$('q').value
 $('share').hidden=!(saved||shared)||!results.length
 $('grid').innerHTML=results.map(item).join('')
 $('count').textContent=(shared?'Подборка · ':'')+'Показано '+results.length+' из '+db.length
 $('empty').hidden=!!results.length
 $('empty').textContent=saved&&!marks.size?'В закладках пока пусто. Нажмите на флажок рядом с названием марки.':'Совпадений нет. Попробуйте снять один из фильтров.'
 syncPins()
}
function reset(){
 resetView();shared=null
 if(location.hash==='#winter'||location.hash.startsWith('#set='))history.replaceState(null,'','#album')
 render()
}
$('reset').onclick=reset
$('regions').onclick=e=>{const b=e.target.closest('button');if(b){reg=b.dataset.reg;countries();render()}}
$('winter').onclick=()=>{winter=!winter;if(!shared&&!saved)history.replaceState(null,'',winter?'#winter':'#album');render()}
$('more').onclick=()=>{const open=$('more').getAttribute('aria-expanded')!=='true';$('more').setAttribute('aria-expanded',open);$('more').textContent=open?'Фильтры −':'Фильтры +'}
$('saved').onclick=()=>{const set=!saved;reset();saved=set;render()}
$('share').onclick=()=>copy(linkTo(results.map(d=>d.id)),'Ссылка на подборку скопирована')
filters.forEach(id=>$(id).onchange=render);$('q').oninput=render
function show(id){
 const d=byID.get(id)
 if(!d)return
 current=d.id
 const wasOpen=view.open;clearTimeout(notice);$('toast').textContent=''
 view.innerHTML='<button aria-label="Закрыть" class="close" data-close>'+icon('exit')+'</button><div class="detail"><div class="photo"><button id="zoom" aria-pressed="false" aria-label="Увеличить марку"><img draggable="false" src="'+d.scan+'" alt="'+toText(d.title)+'"><span class="zoomhint">Увеличить +</span></button></div>'+
 '<div class="desc"><div class="label">'+d.id+' &nbsp; / &nbsp; '+itemMeta(d)+'</div><h2>'+toText(d.title)+'</h2>'+
 ('<p class="sub">'+d.composition+(d.season?' · К Новому '+d.season+' году':'')+'</p>')+'<p>'+toText(d.note)+'</p><p><strong>Для открытки</strong>'+toText(d.take)+'</p>'+
 '<div class="sub">Палитра · нажмите, чтобы скопировать HEX</div><div class="shades">'+d.palette.map(c=>'<button data-color="'+c+'" title="'+c+'" aria-label="Скопировать '+c+'" style="background:'+c+'"></button>').join('')+'</div>'+
 '<div class="sub credit">'+toText(d.credit)+'<br><a target="_blank" rel="noopener" href="'+toText(d.source)+'">Источник и права ↗</a>'+(d.dateSource?' · <a href="'+toText(d.dateSource)+'" target="_blank" rel="noopener">Дата ↗</a>':'')+' · <button id="single">Ссылка на марку</button></div>'+
 '<div class="viewnav"><button aria-label="Предыдущая" data-step="-1">'+icon('go')+'</button><span class="sub">'+(deck.indexOf(d.id)+1)+' / '+deck.length+'</span><button aria-label="Следующая" data-step="1">'+icon('go')+'</button>'+pin(d,true)+'</div></div></div><div class="toast" role="status"></div>'
 if(!wasOpen)view.showModal()
 view.scrollTop=0
 if(deck.length===1)all('[data-step]',view).forEach(b=>b.disabled=true)
 $('single').onclick=()=>copy(host+'#stamp='+d.id,'Ссылка на марку скопирована')
 const z=$('zoom')
 const locate=e=>{const r=z.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top
   z.style.setProperty('--ox',(e.detail===0&&e.type==='click'?r.width/2:Math.min(.95*r.width,Math.max(.05*r.width,px)))-.075*r.width+'px')
   z.style.setProperty('--oy',(e.detail===0&&e.type==='click'?r.height/2:Math.min(.95*r.height,Math.max(.05*r.height,py)))-.075*r.height+'px')}
 z.onpointermove=e=>{if(z.classList.contains('zoom'))locate(e)}
 z.onclick=e=>{locate(e);const zoom=z.classList.toggle('zoom');z.setAttribute('aria-pressed',zoom);z.setAttribute('aria-label',zoom?'Уменьшить марку':'Увеличить марку');z.querySelector('span').textContent=zoom?'Уменьшить −':'Увеличить +'}
}
const turn=n=>show(deck[(deck.indexOf(current)+n+deck.length)%deck.length])
view.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);view.querySelector('[data-step="'+(e.key==='ArrowLeft'?-1:1)+'"]').focus({preventScroll:true})}})
view.onclose=()=>{if(location.hash.startsWith('#stamp='))history.replaceState(null,'','#album');if(saved)render();if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true})}
for(const dlg of [view,contact])dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.hasAttribute('data-close')){b.closest('dialog').close();return}
 const {id,pin:p,step,color}=b.dataset
 if(p){if(marks.has(p))marks.delete(p);else marks.add(p)
   try{localStorage.setItem(storage,JSON.stringify([...marks]))}catch{}
   if(saved&&!view.open)render();else syncPins()
 }
 if(color)copy(color,color+' скопирован')
 if(step){turn(Number(step));view.querySelector('[data-step="'+step+'"]').focus({preventScroll:true})}
 if(id){lastTrigger=b;deck=b.closest('#grid')?results.map(d=>d.id):b.closest('#study')?all('[data-id]',$('pairs')).map(b=>b.dataset.id):catalog.map(d=>d.id);show(id)}
})
const picks=[
 ['eu05','jp05','Два силуэта и просвет','Две фигуры сходятся руками. Две скалы связаны провисшей верёвкой. Если в проекте есть парные формы, попробуйте выразить дружбу одной линией между ними.'],
 ['eu22','us06','Свет из бумаги','Ветка читается на фоне белого диска. Вокруг свечей штрихи обрываются у самого пламени. Попробуйте напечатать вечер двумя красками и оставить светлые места пустыми.'],
 ['us15','eu19','Один модуль на весь рисунок','У ёлки и букв общий стежок. В другом выпуске панели спутника становятся лучами снежинки. Поверните характерный элемент проекта шесть раз вокруг одной точки и проверьте силуэт издалека.'],
 ['jp14','us20','Маленькая подробность','Колёса под волной выдают игрушку. Открытая дверца ящика показывает ворох писем. Найдите у знакомого предмета одну деталь, которая расскажет историю без подписи.'],
 ['eu07','us12','Рисунок в движении','У самолётов и надписи общий наклон, у бобслея есть дуга из цветных шлемов. Выберите из анимации три положения героя. Одна спокойная строка вдоль края удержит их вместе.'],
 ['eu04','us14','Буква как изображение','Белое число уравновешивает тонкую штриховку крыльев, четыре буквы образуют почти квадрат. Увеличьте инициал и посмотрите, поместится ли маленькая зимняя сцена в его просвете.'],
 ['jp04','eu10','Тишина между планами','Гора уходит в светлый фон, над городом остаётся полоса тумана. Оставьте контрастными лишь ближние силуэты и сохраните самый мелкий знак для переднего плана.']
]
$('pairs').innerHTML=picks.map(([a,b,t,n],i)=>'<article><div><div class="label">0'+(i+1)+' / 07</div><h2>'+t+'</h2><p>'+n+'</p></div>'+item(byID.get(a))+item(byID.get(b))+'</article>').join('')
$('hand').innerHTML=['jp14','us20','eu22'].map(k=>'<button data-id="'+k+'"><img fetchpriority="high" draggable="false" src="scans/'+k+'-s.webp" alt="'+toText(byID.get(k).title)+'"></button>').join('')
const fan=$('hand').parentNode,motion=matchMedia('(prefers-reduced-motion: reduce)')
fan.onpointermove=e=>{if(motion.matches||e.pointerType==='touch')return;const r=fan.getBoundingClientRect()
 $('hand').style.setProperty('--rx',((.5-(e.clientY-r.y)/r.height)*15)+'deg');$('hand').style.setProperty('--ry',((e.clientX-r.x)/r.width-.5)*22+'deg')}
fan.onpointerleave=()=>$('hand').removeAttribute('style')
const up=()=>window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'})
$('up').onclick=up
window.addEventListener('scroll',()=>{if(!motion.matches&&section==='album'&&scrollY<500)all('#hand button').forEach((b,i)=>b.style.setProperty('--y',Math.min(155,scrollY)*[.13,-.13,.07][i]+'px'))},{passive:true})
$('write').onclick=()=>{const ids=shared||[...marks];$('attach').closest('label').hidden=!ids.length;if(!$('message').value)$('message').value='Здравствуйте! Хочу обсудить открытки'+(section==='frame'?' с перфорацией на '+punches+' проколов':' в стиле почтовых марок')+'.';contact.showModal()}
$('draft').onsubmit=e=>{e.preventDefault();let body=$('message').value.trim(),ids=shared||[...marks];if(!body)return
 if($('attach').checked&&ids.length)body+='\n\n'+linkTo(ids)
 location.href='mailto:hello@spoki.studio?subject='+encodeURIComponent('Открытки-марки')+'&body='+encodeURIComponent(body)}
let punches=40,localFile=''
function proof(){
 const wide=$('wide').checked,guide=$('guide').checked,w=wide?150:100,h=wide?100:150
 $('punchFile').href='punch-'+punches+'-'+w+'x'+h+'.png'
 $('punchLabel').textContent='Метки '+(w/10)+' × '+(h/10)+' см · '+punches+' проколов'
 const [u,v]=punches===40?(wide?[11,7]:[7,11]):(wide?[13,8]:[8,13])
 const a=u*u+v*v-4,b=w*u+h*v,p=(b-Math.sqrt(b*b-a*(w*w+h*h)))/a,x=(w-u*p)/2,y=(h-v*p)/2
 const pts=[]
 for(let i=0;i<=u;i++)pts.push([x+i*p,0],[x+i*p,h])
 for(let i=0;i<=v;i++)pts.push([0,y+i*p],[w,y+i*p])
 const cuts=pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3"/>').join('')
 const ticks=pts.map(([x,y])=>'<path d="M'+x+' '+y+'l'+(x===0?2.3:x===w?-2.3:0)+' '+(y===0?2.3:y===h?-2.3:0)+'"/>').join('')
 const rect=(n,props)=>'<rect x="'+n+'" y="'+n+'" width="'+(w-2*n)+'" height="'+(h-2*n)+'" '+props+'/>'
 const placeholder='<g transform="translate('+w/2+' '+h/2+')"><circle r="25" fill="#213c59"/><g stroke="#fff9e8" stroke-width="1.1" fill="none">'+Array.from({length:6},(_,i)=>'<path transform="rotate('+60*i+')" d="M0 0V-20 M-5 -15 0 -10 5 -15 M-3 -18 0 -15 3 -18"/>').join('')+'</g><circle fill="#bd3c24" r="4"/></g>'
 $('proof').classList.toggle('wide',wide)
 $('proof').innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Пример края, '+punches+' вырезов"><defs><mask id="cut">'+rect(0,'fill="white"')+'<g fill="black">'+cuts+'</g></mask></defs><g '+(guide?'':'mask="url(#cut)"')+'>'+rect(0,'fill="#fffcf1"')+(localFile?'<image href="'+localFile+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid meet"/>':placeholder)+rect(5.5,'stroke="#193859" fill="none" stroke-width=".3"')+'</g>'+(guide?'<g fill="none" stroke="#d83820" stroke-width=".38">'+cuts+ticks+rect(8,'stroke-dasharray="1.5 1"')+'</g>':'')+'</svg>'
 const mm=n=>n.toFixed(2).replace('.',',')
 $('measure').textContent='По '+(Math.min(u,v)+1)+' на коротких сторонах и по '+(Math.max(u,v)+1)+' на длинных. Шаг '+mm(p)+' мм, включая переход через угол. У каждого угла остаётся от '+mm(Math.min(x,y)-3)+' мм бумаги.'
 all('[data-num]').forEach(n=>n.setAttribute('aria-pressed',Number(n.dataset.num)===punches))
}
$('pitches').onclick=e=>{if(e.target.dataset.num){punches=Number(e.target.dataset.num);proof()}}
$('guide').onchange=$('wide').onchange=proof
$('upload').onclick=()=>$('artwork').click()
const help=$('local').textContent
$('artwork').onchange=()=>{
 const f=$('artwork').files[0];if(!f)return
 if(!['image/png','image/jpeg','image/webp'].includes(f.type)){$('local').textContent='Выберите PNG, JPG или WebP.';return}
 const src=URL.createObjectURL(f),im=new Image()
 im.onload=()=>{if(localFile)URL.revokeObjectURL(localFile);localFile=src;$('wide').checked=im.width>im.height;$('local').textContent='Файл открыт локально. Рисунок вписан целиком без обрезки.';$('clear').hidden=false;proof()}
 im.onerror=()=>{URL.revokeObjectURL(src);$('local').textContent='Не удалось прочитать рисунок.'}
 im.src=src
}
$('clear').onclick=()=>{URL.revokeObjectURL(localFile);localFile='';$('local').textContent=help;$('artwork').value='';$('clear').hidden=true;$('wide').checked=$('guide').checked=false;punches=40;proof()}
function route(){
 const [key,id='']=location.hash.slice(1).split('=')
 if(view.open)view.close()
 section=sections.includes(key)?key:'album'
 for(const name of sections)$(name).hidden=section!==name
 all('nav a').forEach(a=>{if(a.hash==='#'+section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 if(key==='winter'){resetView();shared=null;winter=true;render()}
 else if(key==='set'){resetView();shared=definedIds(id);render()}
 else if(shared&&section==='album')reset()
 if(key==='stamp'&&byID.has(id)){deck=catalog.map(d=>d.id);show(id)}
 if(section==='frame')proof()
 window.scrollTo(0,0)
}
function resetView(){reg='all';winter=false;saved=false;countries();$('q').value='';filters.forEach(f=>$(f).value='')}
window.addEventListener('hashchange',route)
all('.top a').forEach(a=>a.onclick=e=>{if(a.hash===location.hash){e.preventDefault();up()}})
countries();render();route()
