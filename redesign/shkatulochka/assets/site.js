(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const many = (selector, root = document) => [...root.querySelectorAll(selector)];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const menu = one('#menu'), opener = one('.menu-toggle'), viewer = one('#viewer');
  const setText = (element, value) => {
    if (element && element.textContent !== value) element.textContent = value;
  };
  const show = (dialog, trigger) => {
    dialog._returnTo = trigger;
    dialog.showModal();
    document.documentElement.classList.add('dialog-open');
    one('[data-close]', dialog).focus({preventScroll:true});
  };
  opener.addEventListener('click', () => { opener.setAttribute('aria-expanded','true'); show(menu, opener); });
  for (const dialog of [menu,viewer]) {
    one('[data-close]',dialog).addEventListener('click',() => dialog.close());
    dialog.addEventListener('click', evt => {
      if (evt.target !== dialog) return;
      const r=dialog.getBoundingClientRect();
      if (evt.clientX<r.left || evt.clientX>r.right || evt.clientY<r.top || evt.clientY>r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (dialog===menu) opener.setAttribute('aria-expanded','false');
      document.documentElement.classList.remove('dialog-open');
      if (dialog._returnTo?.isConnected) dialog._returnTo.focus({preventScroll:true});
    });
  }
  menu.addEventListener('click', evt => { if(evt.target.closest('a')) menu.close(); });
  let pictures = [];
  let currentFrame = 0;
  function showFrame(index) {
    currentFrame = index;
    const button = pictures[index], full = one('#full-photo');
    full.alt = one('img',button).alt;
    full.src = button.dataset.photo;
    setText(one('#viewer-label'), full.alt);
    const navigation = one('.viewer-nav');
    navigation.hidden = pictures.length < 2;
    setText(one('[data-page-number]',navigation), (index + 1) + ' / ' + pictures.length);
    one('[data-prev]',navigation).disabled = index === 0;
    one('[data-next]',navigation).disabled = index === pictures.length - 1;
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-photo]');
    if (!button) return;
    const scope = button.closest('[data-gallery]');
    pictures = scope ? many('[data-photo]',scope) : [button];
    showFrame(pictures.indexOf(button));
    show(viewer,button);
  });
  const turnPage = direction => {
    const next = currentFrame + direction;
    if (next >= 0 && next < pictures.length) showFrame(next);
  };
  one('[data-prev]',viewer).addEventListener('click', () => turnPage(-1));
  one('[data-next]',viewer).addEventListener('click', () => turnPage(1));
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turnPage(event.key === 'ArrowRight' ? 1 : -1);
  });
  // Only decorations move. The header link and all image targets retain their geometry.
  const contact = one('.contact-hit');
  contact.addEventListener('pointermove', ev => {
    if (!fine.matches || motion.matches || ev.pointerType==='touch') return;
    const r=contact.getBoundingClientRect();
    contact.style.setProperty('--mx', ((ev.clientX-r.left)/r.width-.5)*8+'px');
    contact.style.setProperty('--my', ((ev.clientY-r.top)/r.height-.5)*6+'px');
  });
  contact.addEventListener('pointerleave', () => {contact.style.removeProperty('--mx');contact.style.removeProperty('--my');});
  for (const block of many('.hero,.sample-art,.photo,.feature-links,.shop-grid,.detail-intro')) {
    block.addEventListener('pointermove', ev => {
      if (!fine.matches || motion.matches || ev.pointerType==='touch') return;
      const r=block.getBoundingClientRect();
      block.style.setProperty('--px', ((ev.clientX-r.left)/r.width-.5).toFixed(3));
      block.style.setProperty('--py', ((ev.clientY-r.top)/r.height-.5).toFixed(3));
    });
    block.addEventListener('pointerleave',()=>{block.style.removeProperty('--px');block.style.removeProperty('--py');});
  }
  function phase(el, now = Date.now()){
    if (el.hasAttribute('data-unlisted')) return 'unlisted';
    return now >= Date.parse(el.dataset.end) ? 'past' : now >= Date.parse(el.dataset.start) ? 'live' : 'future';
  }
  function updatePhase(el,now) {
    const p=phase(el,now), badge=one('[data-state]',el);
    if(badge){
      setText(badge, {past:'Завершено',live:'Уже идёт',unlisted:'Вне расписания',future:''}[p]);
      badge.hidden=p==='future';
    }
    el.dataset.phase=p;
    return p;
  }
  const listing=one('[data-list]');
  const urlState=()=>new URL(location.href);
  const profileLessons=many('[data-master-lesson]');
  if(profileLessons.length){
    const refresh=()=>profileLessons.forEach(el=>updatePhase(el,Date.now()));
    refresh();
    window.addEventListener('pageshow',refresh);
    setInterval(()=>{if(!document.hidden)refresh();},60000);
  }
  if(listing){
    const day=one('[name=date]',listing), technique=one('[name=tech]',listing), cards=many('.lesson',listing);
    const container=one('.lessons',listing), reset=one('.reset-filters',listing), status=one('.filter-status',listing);
    const home=listing.dataset.list==='home', all=one('[data-all]',listing);
    const archiveLink=one('[data-archive]',listing);
    const nextMeeting=(el,now)=>{
      const hours=el.dataset.start.slice(11,16),end=el.dataset.end.slice(11,16);
      for(const d of el.dataset.days.split(',')){
        if(Date.parse(d+'T'+end+':00+03:00')>now)return Math.max(now,Date.parse(d+'T'+hours+':00+03:00'));
      }
      return Infinity;
    };
    function apply(updateHistory){
      if(updateHistory){
        const address=urlState();
        for(const field of [day,technique]){if(field.value)address.searchParams.set(field.name,field.value);else address.searchParams.delete(field.name);}
        history.replaceState(null,'',address);
      }
      const params=new URLSearchParams();
      if(day.value)params.set('date',day.value);
      if(technique.value)params.set('tech',technique.value);
      const archive=urlState().searchParams.get('archive')==='1', now=Date.now();
      if(archive)params.set('archive','1');
      const filter=params.toString();
      const available=cards.filter(el=>['future','live'].includes(updatePhase(el,now)));
      const showArchive=archive || (!available.length && !day.value);
      const inScope=day.value ? cards : showArchive ? cards.filter(el=>!available.includes(el)) : available;
      const matches=inScope.filter(el=>(!day.value || el.dataset.days.split(',').includes(day.value)) && (!technique.value || el.dataset.tech.split(' ').includes(technique.value)));
      matches.sort((a,b)=>{
        const aa=nextMeeting(a,now),bb=nextMeeting(b,now);
        return aa===bb?(aa===Infinity?Date.parse(b.dataset.end)-Date.parse(a.dataset.end):Date.parse(a.dataset.start)-Date.parse(b.dataset.start)):aa-bb;
      });
      const visible=home&&!filter?matches.slice(0,3):matches;
      setText(one('h2',listing), day.value||technique.value?'Занятия по выбору':showArchive?'Архив занятий':home?'Ближайшие занятия':'Выбор занятия');
      for(const el of cards){
        el.hidden=!visible.includes(el);
        const closed=['past','unlisted'].includes(el.dataset.phase);
        setText(one('.card-go .action-label',el), closed?'Посмотреть программу':'Программа и запись');
      }
      let position=0;
      for(const el of visible){
        if(container.children[position]!==el)container.insertBefore(el,container.children[position]||null);
        position++;
        for(const a of many('[data-course]',el)){const h=new URL(a.href);h.search=filter;a.href=h;}
      }
      reset.hidden=!day.value&&!technique.value;one('[data-empty]',listing).hidden=!!visible.length;
      setText(status, day.value||technique.value?'Найдено занятий: '+matches.length:'');
      if(all)all.href='schedule.html'+(filter?'?'+filter:'')+'#schedule';
      archiveLink.href=showArchive?'schedule.html#schedule':'schedule.html?archive=1#schedule';
      archiveLink.hidden=!available.length;
      setText(one('.action-label',archiveLink),showArchive?'К предстоящим занятиям':'Архив занятий');
    }
    const fromURL=()=>{
      const q=urlState().searchParams;
      for(const el of [day,technique]){const v=q.get(el.name)||'';el.value=[...el.options].some(o=>o.value===v)?v:'';}
      apply(false);
    };
    for(const el of [day,technique])el.addEventListener('change',()=>apply(true));
    for(const btn of [reset,one('[data-clear]',listing)])btn.addEventListener('click',()=>{
      day.value='';technique.value='';
      if(btn.hasAttribute('data-clear')){
        const address=urlState();address.searchParams.delete('archive');history.replaceState(null,'',address);
      }
      apply(true);day.focus();
    });
    window.addEventListener('popstate',fromURL); window.addEventListener('pageshow',fromURL);
    setInterval(()=>{if(!document.hidden)apply(false);},60000);
    fromURL();
  }
  const detail=one('[data-detail]'), booking=one('[data-booking]');
  if(detail&&booking){
    const back=one('[data-return]'),filter=new URLSearchParams();
    for(const key of ['date','tech','archive']){const value=urlState().searchParams.get(key);if(value)filter.set(key,value);}
    const returnUrl='schedule.html'+(filter.size?'?'+filter:'')+'#schedule';back.href=returnUrl;
    const crumb=one('.crumb a[href="schedule.html"]');if(crumb)crumb.href=returnUrl;
    const setStatus=()=>{
      const p=updatePhase(detail,Date.now());
      const seats=one('[data-seats]',detail);
      if(seats)setText(seats, {future:seats.dataset.contact,live:'Группа уже занимается',past:'Занятие завершено',unlisted:'Нужна новая дата'}[p]);
      const action=p==='future'?'Связаться для записи':p==='unlisted'?'Уточнить даты у мастера':'Узнать о следующей группе';
      setText(one('[data-book-title]'),p==='future'?'Запись на занятие':action);
      setText(one('[data-book-cta] .action-label'),action);
      setText(one('[data-book-status]'),{
        future:'', live:'Программа уже началась. Мастер подскажет дату следующей группы.',
        past:'Курс завершился. Можно спросить мастера, когда он состоится снова.',
        unlisted:'Студия убрала эти даты из расписания. Возможность нового занятия уточните у мастера.'
      }[p]);
    };
    setStatus();
    window.addEventListener('pageshow',setStatus);
    setInterval(()=>{if(!document.hidden)setStatus();},60000);
    const form=one('form',booking),result=one('.draft-result',booking),area=one('textarea',booking);
    const quotedTitle='«'+booking.dataset.title.replaceAll('«','„').replaceAll('»','“')+'»';
    const draftMessage=()=>{
      const meta=booking.dataset, future=phase(booking)==='future';
      return 'Здравствуйте! '+(future?'Хочу уточнить запись на занятие':'Подскажите, когда будет следующая группа на занятие')+' '+quotedTitle+' ('+meta.master+'). '+(future?'Даты: ':'В расписании были указаны ')+meta.when+', '+meta.hours+' по Москве. Стоимость в анонсе: '+meta.price+'.\nУчастников: '+form.elements.people.value+'.';
    };
    form.addEventListener('input',()=>{result.hidden=true;one('[data-copied]').textContent='';});
    form.addEventListener('submit', ev=>{
      ev.preventDefault(); if(!form.reportValidity())return;
      const msg=draftMessage(),chan=booking.dataset.channel;
      area.value=msg;
      one('[data-handoff]',result).href=chan.startsWith('mailto:')?chan+'?subject='+encodeURIComponent('Занятие '+quotedTitle)+'&body='+encodeURIComponent(msg):chan.startsWith('https://wa.me/')?chan+'?text='+encodeURIComponent(msg):chan;
      result.hidden=false;area.focus();
    });
    one('[data-copy]',result).addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(area.value);one('[data-copied]').textContent='Текст скопирован.';}
      catch{area.focus();area.select();one('[data-copied]').textContent='Текст выделен для копирования.';}
    });
  }
  const sample=one('#sample');
  if(sample){
    const palette=many('[data-color]',sample), list=one('.layers',sample), live=one('.sample-result',sample), canvas=one('#sample-canvas');
    const zoom=one('.sample-zoom',sample),restart=one('[data-restart]',sample),choices=[];
    let enlarged=false;
    const paint=()=>window.woolArt.drawSample(canvas,choices.map(x=>x.hex),enlarged);
    function swap(i,j){[choices[i],choices[j]]=[choices[j],choices[i]];render();const row=list.children[choices.length-1-j];(one('button:not(:disabled)',row)||restart).focus();}
    function render(){
      const wasPicking=document.activeElement?.matches('[data-color]');
      list.replaceChildren();
      choices.forEach((item,i)=>{
        const row=document.createElement('li'),name=document.createElement('span'),dot=document.createElement('i');
        dot.style.background=item.hex;name.append(dot,document.createTextNode(item.name));row.append(name);
        for(const [symbol,delta,title] of [['↑',1,'Поднять'],['↓',-1,'Опустить']]){
          const b=document.createElement('button');b.type='button';b.disabled=i+delta<0||i+delta>=choices.length;
          b.setAttribute('aria-label',title+' слой '+item.name);b.className='layer-move';b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(delta>0?'m6 14 6-6 6 6':'m6 10 6 6 6-6')+'"/></svg>';
          b.addEventListener('click',()=>swap(i,i+delta));row.append(b);
        }
        list.prepend(row);
      });
      const done=choices.length===3,names=choices.map(x=>x.name).join(' · ');
      for(const b of palette){b.disabled=done;b.title=done?'Три слоя собраны':b.dataset.name;}
      live.textContent=done?'Цветовое сочетание: '+names:'Выбрано '+choices.length+' из 3';
      one('[data-matching]',sample).hidden=!done;
      one('#sample-caption').textContent=names||'Натуральная основа';
      zoom.setAttribute('aria-pressed',String(enlarged));one('span',zoom).textContent=enlarged?'Целиком':'Увеличить';
      canvas.setAttribute('aria-label','Образец войлока. '+(names||'Натуральная основа')+(enlarged?'. Увеличенный фрагмент.':''));
      paint();
      if(done && wasPicking)one('.layer-move:not(:disabled)',list)?.focus();
    }
    palette.forEach(b=>b.addEventListener('click',()=>{if(choices.length<3){choices.push({hex:b.dataset.color,name:b.dataset.name});render();}}));
    zoom.addEventListener('click',()=>{enlarged=!enlarged;render();});
    restart.addEventListener('click',()=>{choices.length=0;enlarged=false;render();palette[0].focus();});
    new ResizeObserver(paint).observe(canvas);render();
  }
  const room=one('[data-room-select]');
  if(room)room.addEventListener('change',()=>{
    const option=room.selectedOptions[0],frame=one('#room-frame');
    frame.src=option.value;frame.title='Занятость — '+option.textContent;one('[data-calendar-out]').href=option.value;
  });
})();
