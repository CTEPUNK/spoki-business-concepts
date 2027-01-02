'use strict';
const {shops,cards}=window.ATLAS, topics=window.THEMES,lab=window.LAB
const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>Array.from(p.querySelectorAll(s))
const esc=s=>String(s).replace(/[&<>"']/g,d=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[d]))
const normal=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9α-ω]/g,'')
const icon=name=>'<svg class="ic '+(name==='out'?'arrow':'')+'" aria-hidden="true"><use href="#'+name+'"/></svg>'
const ext=(u,label,cls='')=>'<a class="source '+cls+'" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+icon('out')+'</a>'
const num=n=>String(n).padStart(2,'0')
const dt=s=>s.split('-').reverse().join('.')
const img=(a,large=false,alt=true)=>'<img src="pics/'+a.pic+(a.small&&!large?'s':'')+'.webp" width="'+a.w+'" height="'+a.h+'" alt="'+(alt?esc(a.title):'')+'" '+(large?'loading="eager"':'loading="lazy" decoding="async"')+'>'
const styles={i:'Книжный рисунок',w:'Акварель',g:'Графика',t:'Типографика',o:'Форма и материал',p:'Фото и архив',c:'Коллаж'}
const ang={'+':'Близко к брифу','~':'По ассоциации','!':'Другой подход'}
const states={C:'В каталоге',P:'В публикации',B:'Подарок или событие',L:'Только категория',N:'Нет подтверждения'}
const groups=['Первые 16','Ещё 86 из первых списков','50 смежных магазинов']
const alltopics=Object.keys(topics)
const guides={i:'Удерживает маленькое действие. Оставить в кадре один главный жест и один сюрприз.',w:'Воздух, размытые края и просветы бумаги. Проверять, не пропадает ли силуэт при уменьшении.',g:'Силуэт и несколько цветовых пятен. Узнаваемость можно проверить по чёрно-белой копии.',t:'Голос автора слышен по форме строки. Выключить рисунок и проверить интонацию одной фразы.',o:'Формат, отражение, рельеф или движение. Проверить на образце, как меняется рисунок на свету.',p:'Сила конкретного места или времени. Сравнить вид целиком и крупный фрагмент.',c:'Фрагменты работают вместе благодаря общему ритму. Назначить самый крупный фрагмент главным.'}
const main=$('#main'),view=$('#viewer'),contact=$('#contact')
const link=(page,v={})=>{let p=new URLSearchParams();for(const [k,x] of Object.entries(v))if(x!==''&&x!=null)p.set(k,x);return '#'+page+(p.size?'?'+p:'')}
function read(){let [r,s]=location.hash.slice(1).split('?');return {r:['ideas','research','styles','lab','shops','saved'].includes(r)?r:'gallery',args:Object.fromEntries(new URLSearchParams(s))}}
let {r:page,args:args}=read(),active=[],index=0,last=null,marks=[],notice,ro,expanded=false,shown=0
let filtersOpen=false
const storeKey='spoki.atlas.saved.v1'
try{marks=JSON.parse(localStorage.getItem(storeKey)||'[]').filter(n=>cards[n-1])}catch{}
const isMark=n=>marks.includes(+n)
const saveBtn=a=>'<button class="icon marker" data-mark="'+(+a.pic)+'" aria-label="'+(isMark(a.pic)?'Удалить из закладок':'В закладки')+' · '+esc(a.title)+'" aria-pressed="'+isMark(a.pic)+'">'+icon('save')+'</button>'
const shopOf=s=>cards.filter(a=>a.i===s.i||a.also?.includes(s.i))
const card=n=>cards[n-1], heading=(x,t)=>'<div class="eyebrow">'+x+'</div><h1>'+t+'</h1>'
function toast(msg){clearTimeout(notice);$('#toast').textContent=msg;$('#toast').classList.add('on');notice=setTimeout(()=>$('#toast').classList.remove('on'),2300)}
function syncMarks(){ $('#total').textContent=marks.length;$$('[data-mark]').forEach(btn=>{let n=+btn.dataset.mark;btn.setAttribute('aria-pressed',isMark(n));btn.setAttribute('aria-label',(isMark(n)?'Удалить из закладок':'В закладки')+' · '+card(n).title)})}
function mark(n){
 let old=isMark(n); marks=old?marks.filter(m=>m!==n):[...marks,n]
 try{localStorage.setItem(storeKey,JSON.stringify(marks))}catch{}
 syncMarks()
 if(page==='saved'&&!args.ids&&!view.open){savedPage()}
 if(!view.open)toast(old?'Убрано из закладок':'Добавлено в закладки')
}
function stamp(){
 return '<svg class="stamp" viewBox="0 0 216 123" aria-hidden="true"><defs><path id="round" d="M58 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"/></defs><g stroke="currentColor" fill="none" stroke-width="1.55"><circle cx="58" cy="60" r="54"/><circle cx="58" cy="60" r="36"/>'+[0,60,120].map(r=>'<path transform="rotate('+r+' 58 60)" d="M58 33v54m-7-48 7 7 7-7m-14 42 7-7 7 7" />').join('')+[39,50,61,72,83].map(y=>'<path d="M95 '+y+'q15 10 30 0t30 0t30 0t30 0"/>').join('')+'</g><text fill="currentColor" font-size="12" letter-spacing="2.25" font-weight="600"><textPath href="#round" textLength="269">SPOKI STUDIO • ЗИМНЯЯ ПОЧТА • </textPath></text></svg>'
}
function hero(){
 return '<section class="hero"><div class="lead">'+heading('Исследование студии  /  Выпуск 01','Атлас <em>открыток</em>')+'<p>Зима, 14 февраля и поздравления с секретом. <br>120 примеров из 60 книжных и подарочных магазинов.</p></div><div class="fan">'+[5,22,25].map((n,j)=>'<button class="fanpic p'+j+'" data-view="'+n+'" aria-label="'+esc(card(n).title)+'">'+img(card(n),true)+'</button>').join('')+stamp()+'</div></section>'
}
function optionBox(key,label,items){
 const val=args[key]??'', labelNow=items[val]||label
 return '<details class="choose '+(val?'filtered':'')+'"><summary>'+esc(labelNow)+icon('down')+'</summary><div class="options">'+Object.entries({'':label,...items}).map(([v,t])=>'<button data-filter="'+key+'" data-value="'+esc(v)+'" aria-pressed="'+(val===v)+'">'+esc(t)+(val===v?icon('check'):'')+'</button>').join('')+'</div></details>'
}
function filtersLabel(){
 const count=['angle','style','kind','m','status','set','photos'].filter(k=>args[k]).length
 return icon('filter')+'Фильтры'+(count?' · '+count:'')
}
function filterToggle(){
 return '<button class="showfilters" aria-expanded="'+filtersOpen+'" data-filters>'+filtersLabel()+'</button>'
}
function findInput(label){return filterToggle()+ '<label class="find">'+icon('look')+'<input type="search" maxlength="80" autocomplete="off" aria-label="'+label+'" placeholder="'+label+'" value="'+esc(args.q||'')+'"></label>'}
const msk=()=>'<label class="tick"><input type="checkbox" id="msk" '+(args.m?'checked':'')+'>Только Москва</label>'
const intro=(e,h,t)=>'<section class="intro">'+heading(e,h)+'<p>'+t+'</p></section>'
const readLink=t=>'<a class="inline" href="'+link('research',{t})+'">Разбор и идеи '+icon('out')+'</a>'
function topicsRow(research=false){
 const keys=research?alltopics:['',...alltopics]
 return '<div class="tabs">'+keys.map(k=>'<button data-topic="'+k+'" aria-pressed="'+(k===(args.t||''))+'">'+icon(topics[k]?.icon||'grid')+(topics[k]?.name||'Все')+'</button>').join('')+'</div>'
}
const referenceNotes=new CardNotes('ref',new Map(cards.map(a=>[+a.pic,a.title])))
const referenceActions=a=>'<div class="note-actions">'+referenceNotes.button(+a.pic)+saveBtn(a)+'</div>'
let referenceFilter=false
function gallery(){
 referenceFilter=false
 const f=topics[args.t],shop=shops[+args.shop],compact=!!(shop||f||args.style||args.angle||args.kind||args.q||args.m)
 main.innerHTML=(compact?'<div class="compact"><a class="inline" href="#gallery">'+icon('back')+' Весь атлас</a><h1>'+(shop?esc(shop.n):f?f.name:'Галерея')+'</h1>'+(shop?'<p>'+esc(shop.note)+' '+ext(shop.u,'Источник')+'</p>':f?'<p>'+f.note+' '+readLink(args.t)+'</p>':'')+'</div>':hero())+
 '<section id="collection" aria-label="Подборка открыток">'+topicsRow()+'<div class="bar">'+findInput('Название, автор, магазин')+
 optionBox('style','Все стили',styles)+optionBox('angle','Все подходы',ang)+optionBox('kind','Все источники',{site:'Каталоги',tg:'Публикации',pr:'Есть цена',book:'Первые подборки',side:'Смежные магазины'})+msk()+'<button class="reset" data-reset>Сбросить</button><div id="result" role="status"></div></div>'+referenceNotes.tools()+'<div id="summary"></div><div id="wall"></div><div id="end"></div></section>'
 referenceNotes.bind(()=>{referenceFilter=!referenceFilter;updateGallery()},()=>{if(referenceFilter&&!view.open)updateGallery()})
 updateGallery()
}
function asText(a){return normal([a.title,a.by,a.text,styles[a.style],shops[a.i].n,shops[a.i].c,...(a.also||[]).map(i=>shops[i].n)].join(' '))}
const searchIndex=cards.map(asText)
function updateGallery(){
 const {t,style,angle,m,q,shop,kind}=args
 const match=(a,j)=> (!t||a.theme.includes(t))&&(!style||a.style===style)&&(!angle||angleOf(a,t)===angle)&&(!m||shops[a.i].c==='Москва'||a.also?.some(i=>shops[i].c==='Москва'))&&(shop==null||a.i===+shop||a.also?.includes(+shop))&&(!q||searchIndex[j].includes(normal(q)))&&(!kind||({tg:a.date,site:!a.date,pr:a.price,book:shops[a.i].g<2,side:shops[a.i].g===2})[kind])
 active=cards.filter((a,j)=>match(a,j)&&(!referenceFilter||referenceNotes.has(+a.pic)))
 referenceNotes.update(referenceFilter)
 $('#summary').innerHTML=(style?'<p>'+guides[style]+' <a href="#styles" class="inline">Обзор стилей '+icon('out')+'</a></p>':'')+(shop!=null&&t?'<p>'+topics[t].name+' · '+readLink(t)+'</p>':'')
 $('#result').textContent=active.length+' из '+cards.length
 $('.reset').hidden=!referenceFilter&&!Object.keys(args).length
 $('#end').innerHTML=active.length?'<p>В подборке есть архивные работы. Цены взяты со страниц магазинов и из публикаций. '+extMethod()+'</p>':''
 draw(active,referenceFilter&&!referenceNotes.values.size?'Здесь будут открытки, к которым вы оставите комментарии.':'С такими условиями ничего не нашлось.','Очистить фильтры')
}
function extMethod(){return '<a class="inline" href="#shops?method=1">Как собирали материал '+icon('out')+'</a>'}
function tile(a){
 const s=(page==='gallery'&&shops[+args.shop])||shops[a.i]
 return '<article class="tile"><button class="pic" data-view="'+(+a.pic)+'" aria-label="Открыть · '+esc(a.title)+'">'+img(a)+'<span>'+icon('expand')+'</span></button><div class="caption"><div><button class="title" data-view="'+(+a.pic)+'">'+esc(a.title)+'</button><a href="'+link('gallery',{shop:s.i})+'">'+esc(s.n)+(a.also&&args.shop==null?' и ещё '+(a.also.length-1):'')+'</a></div>'+referenceActions(a)+'</div></article>'
}
function draw(list,empty,action){
 let wall=$('#wall');if(ro)ro.disconnect()
 wall.className=list.length?'wall':''
 if(!list.length){wall.innerHTML='<div class="empty"><h3>'+empty+'</h3><button class="primary" data-reset>'+action+' '+icon('out')+'</button></div>';return}
 wall.innerHTML=list.map(tile).join('')
 let lastWidth=-1
 function layout(){
  const width=wall.clientWidth;if(width===lastWidth||width<=0)return;lastWidth=width
  const n=width<268?1:width<680?2:width<980?3:width<1600?4:5
  const gutter=width<680?13:width<980?20:26, w=(width-(n-1)*gutter)/n
  const articles=Array.from(wall.children)
  articles.forEach(e=>e.style.width=w+'px')
  const heights=articles.map(e=>e.offsetHeight),cols=Array(n).fill(0)
  articles.forEach((e,j)=>{let c=cols.indexOf(Math.min(...cols));e.style.left=(w+gutter)*c+'px';e.style.top=cols[c]+'px';cols[c]+=heights[j]+(width<680?22:34)})
  wall.style.height=Math.max(...cols)+'px'
 }
 layout()
 ro=new ResizeObserver(layout);ro.observe(wall)
 document.fonts.ready.then(()=>{lastWidth=-1;if(wall.isConnected)layout()})
}
function preview(n){
 const a=card(n)
 return '<article class="example"><button class="pic" data-view="'+n+'">'+img(a)+'</button><div class="caption"><div><button class="title" data-view="'+n+'">'+esc(a.title)+'</button><a href="'+link('gallery',{shop:a.i})+'">'+esc(shops[a.i].n)+'</a></div>'+referenceActions(a)+'</div></article>'
}
function viewerContent(n){
 const a=card(n);index=active.indexOf(a)
 if(index===-1){active=cards;index=n-1}
 let s=(page==='gallery'&&shops[+args.shop])||shops[a.i],more=(a.also||[]).filter(id=>id!==s.i)
 const related=s.i!==a.i, label=related?'Публикация магазина':a.date?'Публикация от '+dt(a.date):a.archive?'Архив каталога':'Страница товара'
 view.innerHTML='<div class="dialogtop"><span id="position">'+num(index+1)+' / '+num(active.length)+'</span><div class="row">'+saveBtn(a)+'<button class="icon" data-enlarge aria-label="Показать только изображение">'+icon('expand')+'</button><button class="icon" data-close aria-label="Закрыть" autofocus>'+icon('close')+'</button></div></div><div class="scene"><div class="picture"><button data-enlarge aria-label="Развернуть или свернуть изображение">'+img(a,true)+'</button></div>'+
 '<div class="analysis"><div class="eyebrow">'+esc(ang[angleOf(a,args.t)])+'</div><h2>'+esc(a.title)+'</h2><div class="author">'+esc(a.by)+'</div><p>'+esc(a.text)+'</p>'+referenceNotes.editor()+'<div class="chips"><a href="'+link('gallery',{style:a.style})+'">'+styles[a.style]+'</a>'+[...a.theme].map(k=>'<a href="'+link('gallery',{t:k})+'">'+topics[k].name+'</a>').join('')+'</div><div class="where"><a class="inline" href="'+link('gallery',{shop:s.i})+'">'+esc(s.n)+'</a>'+(a.price?'<strong>'+esc(a.price)+' ₽</strong>':'')+'</div><div class="muted">'+esc(s.c)+' · '+label+'</div>'+ext(related?s.charity:a.u,'Открыть источник','primary')+
 (more.length?'<h3>Эта же акция в других магазинах</h3><div class="refList">'+more.map(id=>ext(shops[id].charity,shops[id].n)).join('')+'</div>':'')+
 '<div class="refList">'+[...a.theme].map(k=>'<a class="inline" href="'+link('research',{t:k})+'">'+topics[k].name+' · идеи '+icon('out')+'</a>').join('')+'</div></div></div>'+
 (active.length>1?'<div class="turn"><button class="icon" data-shift="-1" aria-label="Предыдущая">'+icon('back')+'</button><button class="icon" data-shift="1" aria-label="Следующая">'+icon('next')+'</button></div>':'')
 referenceNotes.fill(view,+a.pic)
 view.setAttribute('aria-label',a.title);view.classList.toggle('expanded',expanded)
 view.scrollTop=0
 if(expanded)$('.dialogtop [data-enlarge]',view).setAttribute('aria-label','Вернуть описание')
 if(view.open)$('[data-close]',view).focus({preventScroll:true})
}
function see(n){last=document.activeElement;expanded=false;viewerContent(n);view.showModal()}
function step(d){if(active.length>1)viewerContent(+active[(index+d+active.length)%active.length].pic)}
view.addEventListener('close',()=>{
 if(page==='gallery'&&referenceFilter)updateGallery()
 if(page==='saved'&&!args.ids&&savedIds().join()!==active.map(a=>+a.pic).join()){
 const ids=compareIds.filter(n=>isMark(n))
 savedPage()
 if(ids.length===2){compareIds=ids;compare()}
 }
 if(last?.isConnected)last.focus({preventScroll:true})
})
view.addEventListener('keydown',e=>{if(e.target.tagName==='TEXTAREA')return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}})
let swipe
view.addEventListener('touchstart',e=>swipe=e.touches.length===1&&e.target.closest('.picture')?e.touches[0]:null,{passive:true})
view.addEventListener('touchend',e=>{if(!swipe)return;let dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;swipe=null;if(Math.abs(dx)>60&&Math.abs(dy)<45)step(dx<0?1:-1)},{passive:true})
function stylePage(){
 const all=Object.entries(window.TECHNIQUES)
 active=all.flatMap(([key,[ids]])=>ids.map(card))
 main.innerHTML=intro('Семь визуальных подходов','Как устроен <em>рисунок</em>','Для каждой работы мы выделили один главный приём. Одна открытка может подходить к нескольким темам. Числа показывают состав нашей подборки и ничего не говорят о продажах.')+
 '<div class="techniques">'+all.map(([k,[ids,question,body,test]],j)=>{
  const list=cards.filter(c=>c.style===k)
  return '<section class="tech"><div class="row"><div class="eyebrow">'+num(j+1)+' / '+styles[k]+'</div><a class="inline" href="'+link('gallery',{style:k})+'">В галерею · '+list.length+icon('out')+'</a></div><h2>'+question+'</h2><div class="trio">'+ids.map(preview).join('')+'</div><div class="duo"><p>'+body+'</p><div><h3>Проба для Spoki</h3><p>'+test+'</p></div></div><div class="chips">'+alltopics.map(t=>{
  const n=list.filter(c=>c.theme.includes(t)).length
  return n?'<a href="'+link('gallery',{style:k,t})+'">'+topics[t].name+' · '+n+'</a>':''
  }).join('')+'</div></section>'
 }).join('')+'</div><a class="inline" href="#research">К темам и сюжетам '+icon('out')+'</a>'
}
function angleOf(a,t){return window.ASSOCIATIONS[t]?.includes(+a.pic)?'~':a.angle}
function contrast(k){
 const [id,title,body]=window.CONTRASTS[k],n=cards.filter(c=>c.angle==='!').length
 return '<section class="evidence other">'+preview(id)+'<div><div class="eyebrow">Другой подход</div><h2>'+title+'</h2><p>'+body+'</p><a class="inline" href="#gallery?angle=%21">Все необычные решения · '+n+icon('out')+'</a></div></section>'
}
function research(){
 const k=topics[args.t]?args.t:'x';args.t=k
 const a=topics[k],set=cards.filter(c=>c.theme.includes(k)),direct=set.filter(c=>angleOf(c,k)==='+').length
 active=a.ids.concat(window.CONTRASTS[k][0]).map(card)
 main.innerHTML=intro('Семь направлений','Что видно <em>на полке</em>','Для каждой темы сравниваем три работы и одну неожиданную находку. Дальше — идеи для новой серии Spoki.')+
 topicsRow(true)+'<section class="study"><div class="studyTitle"><div><div class="eyebrow">'+a.season+' / '+a.name+'</div><h2>'+a.title+'</h2></div><p>'+a.note+'</p></div>'+
 '<div class="trio">'+a.ids.map(preview).join('')+'</div><div class="duo"><div><h3>Как решают другие</h3><p>'+a.compare+'</p></div><div><h3>Куда пойти Spoki</h3><p>'+a.turn+'</p></div></div>'+
 '<div class="row"><a class="primary" href="'+link('gallery',{t:k})+'">Смотреть примеры · '+set.length+icon('out')+'</a><span class="muted">'+direct+' близко к теме, ещё '+(set.length-direct)+' для сравнения</span></div></section>'+
 contrast(k)+'<section class="ideas"><div class="eyebrow">Предложения Spoki</div><h2>'+(k==='a'?'До первого тиража':'Три сюжета для серии')+'</h2><div class="trio">'+a.ideas.map(([name,desc],i)=>'<article><em>0'+(i+1)+'</em><h3>'+name+'</h3><p>'+desc+'</p></article>').join('')+'</div><div class="row"><a class="primary" href="'+(k==='a'?'#lab':link('research',{t:alltopics[alltopics.indexOf(k)+1]}))+'">'+(k==='a'?'В мастерскую':'Дальше · '+topics[alltopics[alltopics.indexOf(k)+1]].name)+icon('out')+'</a></div></section>'+
 '<section class="digest"><div class="eyebrow">Поперёк семи тем</div><h2>Что повторяется</h2><div class="trio">'+
 [['Одна акция в десяти местах','Валентинки «Антон тут рядом» встречаются и в «Пиотровском», и в «Самокате», и у других. Сходство полок объясняется в том числе общей акцией. Ссылки на десять публикаций есть у одного примера.',15],['Один мотив в трёх масштабах','На «Катке» из «Букашек» люди едва заметны, в «Я люблю читать» птица выше ребёнка, у «Подписных» ёлку везут мимо домов. Возьмём для эскизов один эпизод и проверим его с трёх расстояний.',7],['Три цены у одного продавца','У Friend Function в подборке есть плоская архитектурная карточка за 100 ₽, складной краб за 300 ₽ и свеча за 500 ₽. Это розничные цены трёх товаров, по ним нельзя вычислить себестоимость.',3]].map(([name,body,n])=>'<article><h3>'+name+'</h3><p>'+body+'</p><button class="inline" data-view="'+n+'">К примеру '+icon('out')+'</button></article>').join('')+'</div><h2>Стили в подборке</h2>'+Object.entries(styles).map(([code,title])=>'<a class="styleRow" href="'+link('gallery',{style:code})+'"><b>'+title+'</b><span>'+guides[code]+'</span><strong>'+cards.filter(a=>a.style===code).length+'</strong>'+icon('out')+'</a>').join('')+'<p class="muted">В каждом примере выделен один основной приём. Стили описывают вид работы. Техника печати указана только там, где о ней пишет продавец.</p><a class="inline" href="#styles">Сравнить стили на примерах '+icon('out')+'</a></section>'
}
function method(){
 return '<details class="method" '+(args.method?'open':'')+'><summary>Как проверяли ассортимент '+icon('down')+'</summary><div class="duo"><div><h3>Откуда 152 места</h3><p>В исходных списках 16 книжных, две подборки по 50 с 14 повторами и 50 смежных магазинов. Убрали пересечения. Смотрели сайты, категории, карточки товаров и открытые публикации по словам «открытки», «открыток» и «валентинки».</p><p>Для сети указан город из исходной подборки. Московский фильтр означает присутствие в московском списке. Он не подтверждает остатки в конкретном филиале.</p></div><div><h3>Что означают числа</h3><p>На 18 декабря 2026 года у 35 мест нашли конкретные работы в каталогах, ещё у 58 — в анонсах и публикациях. Для остальных сохранили иные свидетельства или пробелы. Отсутствие примера в интернете не исключает продажу в зале.</p><p>В галерее 120 отобранных примеров из 60 мест, в том числе архивные позиции и фото подборок. Это качественная выборка, по ней нельзя судить о продажах или долях рынка. Короткие названия служат навигацией. В 62 карточках приведена цена из источника. У общей акции десять публикаций, поэтому по фильтру «С примерами» доступны ещё шесть мест, помимо 60 основных.</p></div></div></details>'
}
function shopPage(){
 main.innerHTML=intro('Проверка источников','Все <em>магазины</em>','152 места из прежних подборок. В 93 случаях удалось найти конкретную работу или сообщение об ассортименте. Все места сохранены в списке, в том числе без фотографии.')+method()+
 '<div class="bar shopBar">'+findInput('Магазин, город или сюжет')+optionBox('status','Все статусы',states)+optionBox('set','Все подборки',Object.fromEntries(groups.map((a,i)=>[i,a])))+msk()+'<label class="tick"><input type="checkbox" id="photos" '+(args.photos?'checked':'')+'>С примерами</label><button class="reset" data-reset>Сбросить</button><span id="result" role="status"></span></div><div id="directory"></div>'
 updateShops()
}
function updateShops(){
 const list=shops.filter(s=>(!args.q||normal(s.n+s.c+s.note).includes(normal(args.q)))&&(!args.m||s.c==='Москва')&&(!args.status||s.status===args.status)&&(!args.set||s.g===+args.set)&&(!args.photos||shopOf(s).length)).sort((a,b)=>a.n.localeCompare(b.n,'ru'))
 $('#result').textContent=list.length+' из '+shops.length
 $('.reset').hidden=!Object.keys(args).some(k=>k!=='method')
 $('#directory').innerHTML=list.map(s=>{
 const a=shopOf(s),url=link('gallery',{shop:s.i})
 return '<article class="shoprow"><div>'+(a.length?'<a href="'+url+'" class="mini">'+img(a[0])+'</a>':'')+'<div><h3>'+esc(s.n)+'</h3><span class="muted">'+esc(s.c)+'</span></div></div><div><span class="status status'+s.status+'">'+states[s.status]+(s.date?' · '+dt(s.date):'')+'</span><p>'+esc(s.note)+'</p></div><div class="actions">'+(a.length?'<a class="inline" href="'+url+'">В галерее · '+a.length+icon('out')+'</a>':'')+ext(s.u,'Источник')+(s.second?ext(s.second,'Ещё источник'):'')+'</div></article>'
 }).join('')||'<div class="empty"><h3>Нет совпадений</h3><button class="primary" data-reset>Все магазины '+icon('out')+'</button></div>'
}
function savedIds(){
 if(!args.ids)return marks
 return [...new Set(args.ids.split('.').map(Number).filter(n=>Number.isInteger(n)&&card(n)))]
}
function shareUrl(ids){return location.href.split('#')[0]+link('saved',{ids:ids.join('.')})}
function savedPage(){
 compareIds=[]
 let nums=savedIds();active=nums.map(card)
 main.innerHTML=intro('Своя подборка',args.ids?'Выбранные <em>открытки</em>':'Мои <em>закладки</em>',args.ids?'Подборка по ссылке. Её можно добавить к своим закладкам.':'Закладки хранятся в этом браузере. Можно сравнить две работы и поделиться всей подборкой.')+
 (nums.length?'<div class="row compareTop">'+(nums.length>1?'<button class="primary" id="compare" aria-expanded="false">Сравнить две '+icon('grid')+'</button>':'')+'<button class="inline" id="copy">Скопировать ссылку '+icon('out')+'</button>'+(args.ids?'<button class="inline" id="addSet">Сохранить себе '+icon('save')+'</button>':'')+'</div><div id="comparison"></div><input id="manual" readonly hidden aria-label="Ссылка на подборку">':'')+'<div id="wall"></div>'
 draw(active,'Здесь появятся отмеченные открытки','Выбрать в галерее')
}
let compareIds=[]
function compare(){
 const open=compareIds.length>0
 $('#compare').setAttribute('aria-expanded',open);$('#compare').innerHTML=(open?'Закрыть сравнение':'Сравнить две')+icon(open?'close':'grid')
 $('#wall').hidden=open
 if(!open){$('#comparison').innerHTML='';return}
 $('#comparison').innerHTML='<div class="duo">'+compareIds.map((id,i)=>{
  const a=card(id)
  return '<div class="pair"><div class="switcher"><button class="icon" data-pair="'+i+'" data-step="-1" aria-label="Заменить на предыдущую">'+icon('back')+'</button><span>'+num(active.indexOf(a)+1)+' / '+num(active.length)+'</span><button class="icon" data-pair="'+i+'" data-step="1" aria-label="Заменить на следующую">'+icon('next')+'</button></div><button class="pic" data-view="'+id+'">'+img(a,true)+'</button><h3>'+esc(a.title)+'</h3><div class="muted">'+styles[a.style]+(a.price?' · '+a.price+' ₽':'')+'</div><p>'+esc(a.text)+'</p>'+ext(a.u,shops[a.i].n)+'</div>'
 }).join('')+'</div>'
}
function prototype(n){
 if(n===0)return '<div class="bookproto"><div class="shelves">'+[1,2,3].map((j)=>'<div>'+[41,36,46,50,39,44,48,37].map((h,i)=>'<span style="height:'+(h+(i*j)%6)+'%"></span>').join('')+'</div>').join('')+'</div><div class="spine"><i>Ещё одну главу</i>'+icon('sun')+'</div></div>'
 if(n===1)return '<div class="trainproto"><div class="trainTop"><i></i><i></i><i></i></div><div class="ticket">Билет на двоих<div>Дата __________</div></div><div class="bridge">'+icon('love')+'</div><div class="trainline"></div></div>'
 if(n===2)return '<div class="tent"><div class="roof"></div><div class="facade">'+[0,1,2].map(i=>'<span></span>').join('')+'<b>Твоё место</b></div></div>'
 return '<div class="bingo">'+['Выспаться','Позвонить','Какао','Танцы','Свой план','Кино','Торт','Погулять','Обнять'].map((s,i)=>'<button data-bingo="'+i+'" aria-pressed="false">'+s+'</button>').join('')+'</div>'
}
function studio(){
 const ix=+args.model, n=lab[ix]?ix:0,d=lab[n]
 active=lab.map(v=>card(v.ref))
 main.innerHTML=intro('Поздравления · конструкции Spoki','Бумажная <em>мастерская</em>','Четыре идеи для формата 10 × 15 см. Схемы показывают принцип. Размеры нужно проверить на пробном листе.')+
 '<div class="tabs labnav">'+lab.map((v,i)=>'<button aria-pressed="'+(n===i)+'" data-model="'+i+'">'+num(i+1)+' &nbsp;'+v.tag+'</button>').join('')+'</div>'+
 '<section class="lab"><div class="testing"><div class="model model'+n+'">'+prototype(n)+'</div><button class="primary" data-try>'+d.verb+icon(n===3?'repeat':'out')+'</button><p id="labstatus" aria-live="polite">'+(n===3?'Собери три занятия в ряд.':'Схема в исходном виде')+'</p></div><div class="description"><div class="eyebrow">'+d.effort+'</div><h2>'+d.title+'</h2><p>'+d.desc+'</p><strong>'+d.parts+'</strong><h3>Как собрать</h3><p>'+d.make+'</p><h3>Что проверить</h3><p>'+d.test+'</p></div></section>'+
 '<section class="evidence"><button class="pic" data-view="'+d.ref+'">'+img(card(d.ref))+'</button><div><h3>Связь с примером</h3><p>'+d.why+'</p><button class="inline" data-view="'+d.ref+'">'+esc(card(d.ref).title)+icon('out')+'</button></div></section>'+
 '<div class="digest"><div class="eyebrow">Выбор первого образца</div><h2>С чего начать</h2><div class="duo"><div><h3>Для книжного — закладка</h3><p>Понадобится одна прямая линия перфорации. После праздника подарок продолжит жить в книге. Сначала проверим, не портится ли оставшаяся композиция после отрыва.</p></div><div><h3>Для пробы дома — бинго</h3><p>Никаких вложений. Можно напечатать один лист, подписать его и сыграть. Если хочется, чтобы человек что-то вытянул, следующим проверим билет с двумя надрезами.</p></div></div><a class="inline" href="#research?t=a">К разбору поздравлений '+icon('out')+'</a></div>'
}
function tryModel(){
 const n=lab[+args.model]?+args.model:0
 if(n===3){$$('[data-bingo]').forEach(b=>b.setAttribute('aria-pressed','false'));$('#labstatus').textContent='Собери три занятия в ряд.';return}
 const on=$('.model').classList.toggle('tried')
 $('[data-try]').innerHTML=(on?'Собрать обратно':lab[n].verb)+icon(on?'repeat':'out')
 $('#labstatus').textContent=on?['Закладка отделена. Рисунок остаётся целым.','Можно вписать место и дату встречи.','Домик стоит на двух половинах листа.'][n]:'Схема в исходном виде'
}
function play(el){
 el.setAttribute('aria-pressed',el.getAttribute('aria-pressed')!=='true')
 const b=$$('[data-bingo]'),win=['012','345','678','036','147','258','048','246'].find(s=>[...s].every(i=>b[i].getAttribute('aria-pressed')==='true'))
 $('#labstatus').textContent=win?'План готов! '+[...win].map(i=>b[i].textContent).join(' · '):'Собери три занятия в ряд.'
}
function menu(open){
 $('#links').classList.toggle('visible',open);$('#menub').setAttribute('aria-expanded',open);$('#menub').innerHTML=icon(open?'close':'more')
}
function render(){
 const route=read();page=route.r;args=route.args
 if(!Object.hasOwn(topics,args.t))delete args.t
 if(args.shop!=null&&(!Number.isInteger(+args.shop)||!shops[+args.shop]))delete args.shop
 if(!Object.hasOwn(styles,args.style))delete args.style
 if(!Object.hasOwn(ang,args.angle))delete args.angle
 if(!['site','tg','pr','book','side'].includes(args.kind))delete args.kind
 if(!Object.hasOwn(states,args.status))delete args.status
 if(!['0','1','2'].includes(args.set))delete args.set
 if(!Object.hasOwn(lab,args.model)||args.model==='length')delete args.model
 if(view.open)view.close()
 if(ro)ro.disconnect()
 menu(false)
 $$('header a').forEach(a=>a.href.split('#')[1]===page&&!a.classList.contains('brand')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))
 compareIds=[];active=[]
 ;({gallery,ideas:seasonPage,research,styles:stylePage,lab:studio,shops:shopPage,saved:savedPage})[page]()
 syncMarks()
 document.title=({gallery:'Атлас открыток',ideas:args.archive==='5'?'До правок':args.archive==='4'?'Архив других дат':args.archive==='3'?'Архив Пасхи':args.archive==='2'?'Архив марта':args.archive==='1'?'Архив февраля':'Эскизы открыток',research:topics[args.t]?.name,lab:'Мастерская',styles:'Стили',shops:'Магазины',saved:'Закладки'})[page]+' — Spoki Studio'
 bindMotion()
}
function go(url,keep=false){
 if(!keep)filtersOpen=false
 const prevY=window.scrollY,old=keep?$('.bar,.tabs')?.getBoundingClientRect().top:0
 if(location.hash!==url)history.pushState(null,'',url)
 render()
 const cur=keep?$('.bar,.tabs')?.getBoundingClientRect().top:0
 window.scrollTo({top:keep?Math.max(0,prevY+(cur||0)-(old||0)):0,behavior:'instant'})
}
function change(k,v){
 let obj={...args,[k]:v}
 if(!v)delete obj[k]
 const keep=page!=='gallery'||k!=='t'||!!Object.keys(args).length
 if(k==='t')filtersOpen=false
 go(link(page,obj),keep)
 if(page==='gallery'&&$('.tabs').getBoundingClientRect().top<$('#top').offsetHeight) $('.tabs').scrollIntoView({block:'start'})
}
function closeChoices(except){$$('details.choose[open]').forEach(d=>{if(d!==except)d.open=false})}
function closeMenu(){closeChoices();menu(false)}
document.addEventListener('click',async e=>{
 const t=e.target
 if(t===view||t===contact){
 const r=t.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)t.close()
 return}
 const el=t.closest('button,a,summary')
 const choice=t.closest('.choose');closeChoices(choice)
 if(!t.closest('header'))menu(false)
 if(!el)return
 const d=el.dataset,href=el.getAttribute('href')||''
 if(el.id==='menub'){menu(!$('#links').classList.contains('visible'));return}
 if(href==='#contact'){e.preventDefault();closeMenu();$('#draftout').innerHTML='';$('.tick',contact).hidden=!marks.length;contact.showModal();return}
 if(href.startsWith('#')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();go(href);return}
 if(d.close!=null){el.closest('dialog').close();return}
 if(d.top!=null){window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'});return}
 if(d.mark){mark(+d.mark);return}
 if(d.section==='ref'&&d.note){see(+d.note);$('#ref-note',view).focus();return}
 if(d.view){see(+d.view);return}
 if(d.shift){step(+d.shift);return}
 if(d.enlarge!=null){expanded=!expanded;view.classList.toggle('expanded',expanded);$('.scene',view).scrollTop=0;$('.dialogtop [data-enlarge]',view).setAttribute('aria-label',expanded?'Вернуть описание':'Показать только изображение');return}
 if(d.filters!=null){filtersOpen=!filtersOpen;el.setAttribute('aria-expanded',filtersOpen);return}
 if(d.topic!=null){if(page==='research'){go(link(page,{t:d.topic}),true)}else change('t',d.topic);$('[data-topic="'+d.topic+'"]')?.focus({preventScroll:true});return}
 if(d.model!=null){go(link('lab',{model:d.model}),true);return}
 if(d.try!=null){tryModel();return}
 if(d.bingo!=null){play(el);return}
 if(d.filter){let ix=$$('.choose').indexOf(choice);change(d.filter,d.value);$$('.choose summary')[ix]?.focus({preventScroll:true});return}
 if(d.reset!=null){go(page==='shops'?'#shops':'#gallery');return}
 if(el.id==='compare'){compareIds=compareIds.length?[]:savedIds().slice(0,2);compare();return}
 if(d.pair!=null){
 const k=+d.pair,ids=savedIds(),step=+d.step
 let j=(ids.indexOf(compareIds[k])+step+ids.length)%ids.length
 if(ids[j]===compareIds[1-k]){
 if(ids.length===2){compareIds.reverse();compare();return}
 j=(j+step+ids.length)%ids.length}
 compareIds[k]=ids[j];compare();$('[data-pair="'+k+'"][data-step="'+step+'"]').focus({preventScroll:true});return
 }
 if(el.id==='copy'){
 const url=shareUrl(savedIds())
 try{await navigator.clipboard.writeText(url);toast('Ссылка на подборку скопирована')}catch{let input=$('#manual');input.hidden=false;input.value=url;input.select()}
 }
 if(el.id==='addSet'){
 marks=[...new Set(marks.concat(savedIds()))];try{localStorage.setItem(storeKey,JSON.stringify(marks))}catch{}
 go('#saved');toast('Подборка добавлена в закладки')
 }
})
document.addEventListener('keydown',e=>{
 let d=e.target.closest('details.choose')
 if(d&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
 e.preventDefault();d.open=true;let bs=$$('button',d);let j=bs.indexOf(e.target)
 bs[e.key==='Home'?0:e.key==='End'?bs.length-1:e.key==='ArrowDown'?(j+1)%bs.length:j<=0?bs.length-1:j-1].focus()
 }
 if(e.key==='Escape'){if(d)$('summary',d).focus();if($('#links').classList.contains('visible'))$('#menub').focus();closeMenu()}
})
document.addEventListener('focusin',e=>closeChoices(e.target.closest('.choose')))
document.addEventListener('toggle',e=>{if(e.target.matches?.('.choose')&&e.target.open){let m=$('.options',e.target);m.style.left='0';const r=m.getBoundingClientRect();m.style.left=Math.max(11-r.left,Math.min(0,document.documentElement.clientWidth-12-r.right))+'px'}},true)
main.addEventListener('input',e=>{
 if(page==='ideas')return
 let t=e.target
 if(t.type==='search'||t.type==='checkbox'){
 const k=t.type==='search'?'q':t.id
 if(t.value&&t.type==='search')args.q=t.value
 else if(t.type==='checkbox'&&t.checked)args[k]='1'
 else delete args[k]
 history.replaceState(null,'',link(page,args))
 $('.showfilters').innerHTML=filtersLabel()
 if(page==='shops')updateShops();else updateGallery()
 }
})
$('#draft').addEventListener('input',()=>{$('#draftout').innerHTML='';$('#note').setCustomValidity('')})
$('#draft').addEventListener('submit',e=>{
 e.preventDefault()
 let body=$('#note').value.trim();if(body.length<3){$('#note').setCustomValidity('Добавьте несколько слов');$('#note').reportValidity();return}
 if(marks.length&&$('input[name="attach"]').checked)body+='\n\n'+shareUrl(marks)
 $('#draftout').innerHTML='<p>Черновик готов. '+ext('mailto:hello@spoki.studio?subject='+encodeURIComponent('Атлас открыток')+'&body='+encodeURIComponent(body),'Открыть в почте')+'</p>'
})
window.addEventListener('popstate',()=>{filtersOpen=false;render()})
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let queued=0
function drift(){
 queued=0;if(motion.matches)return
 const y=scrollY
 $('#top').classList.toggle('raised',y>5)
 main.style.setProperty('--scroll',Math.min(y,380)/380)
 document.documentElement.style.setProperty('--progress',Math.min(1,y/Math.max(1,document.documentElement.scrollHeight-innerHeight)))
}
function move(){if(!queued)queued=requestAnimationFrame(drift)}
const reveals='.tech,section.study, .ideas, .digest, .lab, .evidence, .tile, .shoprow'
const observer=new IntersectionObserver(entries=>entries.forEach(x=>{if(x.isIntersecting){x.target.classList.add('in');observer.unobserve(x.target)}}),{rootMargin:'0px 0px 70px 0px'})
function bindMotion(){
 observer.disconnect();move()
 const tabs=$('.tabs'),selected=$('.tabs [aria-pressed=true]')
 if(tabs&&selected&&tabs.scrollWidth>tabs.clientWidth)
 tabs.scrollLeft+=selected.getBoundingClientRect().left+selected.offsetWidth/2-tabs.getBoundingClientRect().left-tabs.clientWidth/2
 if(!motion.matches)$$(reveals).forEach(x=>{if(x.getBoundingClientRect().top>innerHeight){x.classList.add('enter');observer.observe(x)}})
}
window.addEventListener('scroll',move,{passive:true})
window.addEventListener('resize',move)
document.addEventListener('pointermove',e=>{
 if(motion.matches||e.pointerType==='touch')return
 let t=e.target.closest('.fan,.pic,.contact,.testing,.picture,.shoprow,.ideas article,.pair')
 if(!t)return
 const r=t.getBoundingClientRect();t.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5).toFixed(3));t.style.setProperty('--my',((e.clientY-r.top)/r.height-.5).toFixed(3))
},{passive:true})
document.addEventListener('pointerout',e=>{let t=e.target.closest('.fan,.pic,.contact,.testing,.picture,.shoprow,.ideas article,.pair');if(t&&!t.contains(e.relatedTarget)){t.style.setProperty('--mx',0);t.style.setProperty('--my',0)}})
render()
