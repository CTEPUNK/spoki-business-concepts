'use strict'

// A separate key per illustration keeps edits to different cards independent across tabs.
// Notes stay out of the public card URLs, bookmark sharing and image archives.
class CardNotes {
 static all=[]
 static get groups(){return this.all.filter(g=>g.enabled())}
 static collectButton(){
  return '<button type="button" class="notes-collect" aria-haspopup="dialog" aria-controls="all-notes">Собрать все комментарии <b></b></button>'
 }
 constructor(section,titles,{label=id=>num(id),name='Галерея',enabled=()=>true}={}){
  this.name=name
  this.label=label
  this.enabled=enabled
  CardNotes.all.push(this)
  this.section=section
  this.titles=titles
  this.prefix='spoki.atlas.notes.v1.'+section+'.'
  this.values=new Map()
  this.pending=new Set()
  for(const id of titles.keys()){
   try{this.set(id, localStorage.getItem(this.prefix+id))}catch{}
  }
  window.addEventListener('storage',event=>{
   if(event.key!==null&&!event.key.startsWith(this.prefix))return
   const ids=event.key===null?this.titles.keys():[Number(event.key.slice(this.prefix.length))]
   for(const id of ids){
    if(!this.titles.has(id)||this.pending.has(id))continue
    this.set(id,event.newValue)
    if(!this.enabled())continue
    const input=$('#'+this.section+'-note')
    if(input&&+input.dataset.card===id){
     if(document.activeElement!==input)this.fill(input.closest('dialog'),id)
     else if(input.value!==(this.values.get(id)||''))this.status(input,'Изменено в другой вкладке. Ваш ввод заменит её версию.')
    }
    this.mark(id)
   }
   if(!this.enabled())return
   this.update()
   document.getElementById(this.section+'-noted')?.dispatchEvent(new Event('notes-sync'))
  })
 }
 set(id,value){
  if(value?.trim())this.values.set(id,value)
  else this.values.delete(id)
 }
 has(id){return this.values.has(id)}
 get bubble(){
  return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.75h14A2.25 2.25 0 0 1 21.25 6v9A2.25 2.25 0 0 1 19 17.25H11L5 21v-3.75A2.25 2.25 0 0 1 2.75 15V6A2.25 2.25 0 0 1 5 3.75Z"/></svg>'
 }
 button(id){
  const filled=this.has(id)
  return '<button class="note-bubble" data-section="'+this.section+'" data-note="'+id+'" data-filled="'+filled+'" title="'+(filled?'Изменить комментарий':'Оставить комментарий')+'" aria-label="Комментарий · '+esc(this.titles.get(id))+'">'+this.bubble+'</button>'
 }
 mark(id){
  for(const el of $$('[data-section="'+this.section+'"][data-note="'+id+'"]')){
   el.dataset.filled=String(this.has(id))
   el.title=this.has(id)?'Изменить комментарий':'Оставить комментарий'
  }
 }
 editor(){
  const key=this.section+'-note'
  return '<div class="card-note"><label for="'+key+'">Комментарий</label>'+
   '<textarea id="'+key+'" aria-describedby="'+key+'-status" rows="3" placeholder="Что хочется изменить?"></textarea>'+
   '<span id="'+key+'-status" role="status"></span>'+CardNotes.collectButton()+'</div>'
 }
 status(input,warning=''){
  const el=input.nextElementSibling
  el.classList.toggle('warning',!!warning)
  const text=warning||(input.value.trim()?'Сохранено в этом браузере':'Автосохранение в этом браузере')
  if(el.textContent!==text)el.textContent=text
 }
 fill(dialog,id){
  const input=$('#'+this.section+'-note',dialog)
  input.dataset.card=id
  input.value=this.values.get(id)||''
  const status=()=>this.status(input,this.pending.has(id)?'Не удалось сохранить. Скопируйте правки до закрытия страницы.':'')
  status()
  this.update()
  input.oninput=()=>{
   this.set(id,input.value)
   try{
    if(this.has(id))localStorage.setItem(this.prefix+id, input.value)
    else localStorage.removeItem(this.prefix+id)
    this.pending.delete(id)
   }catch{this.pending.add(id)}
   status()
   this.mark(id)
   this.update()
  }
 }
 tools(){
  return '<div class="note-tools" id="'+this.section+'-tools">'+
   '<button id="'+this.section+'-noted" aria-pressed="false">'+this.bubble+' С комментариями <span></span></button>'+
   '<button id="'+this.section+'-notes-copy" title="Скопировать правки только из этого раздела" hidden>Скопировать правки</button>'+
   '<button id="'+this.section+'-notes-file" title="Скачать правки только из этого раздела" hidden>Скачать TXT '+icon('down')+'</button>'+CardNotes.collectButton()+'</div>'
 }
 bind(toggle,sync){
  const key='#'+this.section
  $(key+'-noted').onclick=toggle
  $(key+'-noted').addEventListener('notes-sync',sync)
  $(key+'-notes-file').onclick=()=>this.download()
  $(key+'-notes-copy').onclick=async()=>{
   try{
    await navigator.clipboard.writeText(this.text())
    toast('Правки скопированы')
   }catch{this.download();toast('Буфер обмена недоступен. Правки скачаны в TXT.')}
  }
  this.update(false)
 }
 update(active){
  const total=CardNotes.groups.reduce((n,group)=>n+group.values.size,0)
  for(const count of $$('.notes-collect b'))count.textContent=total
  if($('#all-notes').open)renderAllNotes()
  const key='#'+this.section,button=$(key+'-noted')
  if(!button)return
  if(active!==undefined)button.setAttribute('aria-pressed',active)
  $('span',button).textContent=this.values.size
  $(key+'-notes-file').hidden=$(key+'-notes-copy').hidden=!this.values.size
 }
 text(){
  const lines=[]
  for(const [id,name] of this.titles){
   if(this.has(id))lines.push(this.label(id)+' · '+name+'\n'+this.values.get(id))
  }
  return lines.join('\n\n')
 }
 download(){
  downloadNotes(this.text(),this.section==='s27'?'Эскизы — правки.txt':'Галерея — правки.txt')
 }
}

function downloadNotes(text,filename){
  const txt='\uFEFF'+text.replace(/\r?\n/g,'\r\n')
  const url=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url
  a.download=filename
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }

// Collect from the two stores directly, including cards hidden by filters.
function renderAllNotes(){
 const groups=CardNotes.groups.map(group=>({
  name:group.name,
  count:group.values.size, text:group.text()
 }))
 const text=groups.filter(g=>g.count).map(g=>g.name+'\n\n'+g.text).join('\n\n\n')
 $('#notes-count').textContent=groups.map(g=>g.name+' · '+g.count).join('    /    ')
 $('#notes-bulk').value=text
 $('#notes-bulk').hidden=$('.notes-footer').hidden=!text
 $('#notes-empty').hidden=!!text
 $('#notes-result').textContent=''
}

const reportDialog=document.getElementById('all-notes')
document.addEventListener('click',event=>{
 if(!event.target.closest('.notes-collect'))return
 renderAllNotes()
 reportDialog.showModal()
 $('#notes-bulk').scrollTop=0
})
reportDialog.addEventListener('click',event=>{
 if(event.target!==reportDialog)return
 const box=reportDialog.getBoundingClientRect()
 if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)reportDialog.close()
})
document.getElementById('notes-download').onclick=()=>{
 downloadNotes($('#notes-bulk').value,'Spoki — все комментарии.txt')
}
document.getElementById('notes-clip').onclick=async()=>{
 const bulk=$('#notes-bulk')
 try{
  await navigator.clipboard.writeText(bulk.value)
  $('#notes-result').textContent='Скопировано'
 }catch{
  if(!reportDialog.open)return
  bulk.focus()
  bulk.select()
  $('#notes-result').textContent='Текст выделен. Нажми Ctrl+C или ⌘C.'
 }
}
window.addEventListener('hashchange',()=>{if(reportDialog.open)reportDialog.close()})
