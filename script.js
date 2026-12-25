
'use strict';
const KEY='nexora_demo_v2', DAY=864e5;
const PAYMENT_ADDRESS='TAcGiYdBAg2Jm4NARxTtvakuMX58GH1oHt';
const RATES={USD:1,EUR:1.08,GBP:1.27,KZT:0.0021,RUB:0.011};
const NAMES={success:'Успешно',pending:'В обработке',failed:'Отклонено'};
const CLIENTS=['Orbit Games','Lumen Store','Kite Travel','Nova Courses','Pixel Market','Atlas Hosting'];
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pick=a=>a[Math.random()*a.length|0];
const money=(n,c='USD')=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:c}).format(n);
const usd=t=>t.amount*RATES[t.currency];
const iso=d=>new Date(d-new Date(d).getTimezoneOffset()*6e4).toISOString().slice(0,10);
const uid=p=>p+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const randStatus=()=>{const r=Math.random();return r<.84?'success':r<.92?'pending':'failed'};
function makeTx(o={}){
  const currency=o.currency||pick(Object.keys(RATES));
  return {id:uid('test_'),currency,customer:pick(CLIENTS),status:randStatus(),date:Date.now(),amount:Math.round((20+Math.random()*900)/RATES[currency]*100)/100,...o};
}
function fresh(){
  return {tx:[],set:{name:'',email:'',company:'Win Traders',nOk:true,nFail:true},key:uid('')};
}
let db;
try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!db||!Array.isArray(db.tx)||!db.set)db=fresh();
if(typeof db.key!=='string'||db.key.startsWith('demo_key_'))db.key=uid('');
if(db.set.company==='NEXORA PAY'||db.set.company==='Nexora Pay')db.set.company='Win Traders';
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){toast('Браузер не разрешил сохранить данные')}}
function toast(text){
  const d=document.createElement('div');d.textContent=text;$('#toasts').append(d);
  setTimeout(()=>d.remove(),3000);
}
function addTx(t){
  db.tx.unshift(t);save();render();
  if(t.status==='success'&&db.set.nOk||t.status==='failed'&&db.set.nFail||t.status==='pending')toast(`Тест: ${money(t.amount,t.currency)} — ${NAMES[t.status]}`);
}
const badge=s=>`<span class="badge ${s}">${NAMES[s]}</span>`;
const when=d=>new Date(d).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
const table=list=>list.length?`<table><thead><tr><th>ID</th><th>Сумма</th><th>Валюта</th><th>Статус</th><th>Дата</th><th></th></tr></thead><tbody>${list.map(t=>`<tr data-id="${esc(t.id)}"><td>${esc(t.id.slice(0,13))}…</td><td>${money(t.amount,t.currency)}</td><td>${esc(t.currency)}</td><td>${badge(t.status)}</td><td>${when(t.date)}</td><td><button>Подробнее</button></td></tr>`).join('')}</tbody></table>`:'<p>Транзакций пока нет.</p>';
function stats(list){
  const ok=list.filter(t=>t.status==='success');
  return {ok,turnover:ok.reduce((s,t)=>s+usd(t),0),fail:list.filter(t=>t.status==='failed').length,rate:list.length?(ok.length/list.length*100).toFixed(1)+'%':'0%'};
}
const cards=a=>a.map(([l,v])=>`<div><span>${l}</span><b>${v}</b></div>`).join('');
function chart(el,list,from,to){
  const days=[];
  for(let d=new Date(from+'T12:00');iso(d)<=to&&days.length<366;d.setDate(d.getDate()+1))days.push(iso(d));
  const v=days.map(d=>stats(list.filter(t=>iso(t.date)===d)).turnover),max=Math.max(...v,1);
  $(el).innerHTML=days.map((d,i)=>{const s=`${d}: ${money(v[i])}`;return `<i style="height:${v[i]/max*100}%" data-tip="${s}" title="${s}"></i>`}).join('');
}
function renderList(){
  const q=$('#q').value.trim().toLowerCase(),s=$('#fs').value,c=$('#fc').value;
  $('#list').innerHTML=table(db.tx.filter(t=>(t.id+' '+t.customer).toLowerCase().includes(q)&&(!s||t.status===s)&&(!c||t.currency===c)));
}
function renderAnalytics(){
  const f=$('#from').value,t=$('#to').value,bad=!f||!t||f>t;
  const list=bad?[]:db.tx.filter(x=>iso(x.date)>=f&&iso(x.date)<=t),s=stats(list);
  $('#anStats').innerHTML=cards([['Оборот',money(s.turnover)],['Платежей',list.length],['Успешных',s.ok.length],['Средний чек',money(s.ok.length?s.turnover/s.ok.length:0)]]);
  if(bad){$('#anChart').innerHTML='';$('#split').textContent='Выберите корректный период: начало не позже конца.';return}
  chart('#anChart',list,f,t);
  $('#split').innerHTML=Object.keys(NAMES).map(k=>{const n=list.filter(x=>x.status===k).length;return `<div class="row"><span class="${k}">${NAMES[k]}: ${n}</span><progress max="${list.length||1}" value="${n}"></progress></div>`}).join('');
}
function render(){
  const s=stats(db.tx);
  $('#balance').textContent=money(s.turnover*.98);
  $('#dashStats').innerHTML=cards([['Общий оборот',money(s.turnover)],['Транзакций',db.tx.length],['Успешных платежей',s.ok.length],['Доля успешных',s.rate]]);
  chart('#dashChart',db.tx,iso(Date.now()-13*DAY),iso(Date.now()));
  $('#recent').innerHTML=table(db.tx.slice(0,6));
  renderList();renderAnalytics();
}
function open(html){$('#modalBody').innerHTML=html;$('#modal').showModal()}
function details(id){
  const t=db.tx.find(x=>x.id===id);if(!t)return;
  open(`<h2>Тестовая транзакция</h2><dl>${[['ID',esc(t.id)],['Клиент',esc(t.customer)],['Сумма',money(t.amount,t.currency)],['≈ USD',money(usd(t))],['Статус',badge(t.status)],['Дата',when(t.date)]].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`);
}
const period=()=>{$('#from').value=iso(Date.now()-29*DAY);$('#to').value=iso(Date.now());renderAnalytics()};
async function copyPaymentAddress(){
  try{await navigator.clipboard.writeText(PAYMENT_ADDRESS);toast('Адрес скопирован')}
  catch(e){
    const field=document.createElement('textarea');field.value=PAYMENT_ADDRESS;
    field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';
    document.body.append(field);field.select();
    const copied=document.execCommand('copy');field.remove();
    toast(copied?'Адрес скопирован':'Не удалось скопировать — выделите адрес вручную');
  }
}
const actions={
  period,
  close:()=>$('#modal').close(),
  show:()=>{const k=$('#key');k.type=k.type==='password'?'text':'password'},
  regen:()=>{db.key=uid('');save();$('#key').value=db.key;toast('Новый ключ создан')},
  copy:async()=>{try{await navigator.clipboard.writeText(db.key);toast('Ключ скопирован')}catch(e){$('#key').type='text';$('#key').select();toast('Выделено — скопируйте вручную')}},
  copyPaymentAddress,
  openLovePage:()=>{location.hash='love-page'},
  openPaymentDetails:()=>{location.hash='payment-details'},
  backToPayments:()=>{location.hash='payments'},
  backToLove:()=>{location.hash='love-page'},
  reset:()=>open('<h2>Сбросить демо-данные?</h2><p>Транзакции и настройки в этом браузере будут очищены.</p><p><button data-act="doReset">Да, сбросить</button></p>'),
  doReset:()=>{db=fresh();save();fillSettings();render();$('#modal').close();toast('Данные очищены')}
};
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-act]'),row=e.target.closest('tr[data-id]');
  if(a&&actions[a.dataset.act])actions[a.dataset.act]();
  else if(row)details(row.dataset.id);
  else if(e.target.dataset.tip)toast(e.target.dataset.tip);
});
function fillSettings(){
  for(const el of $('#setForm').elements){
    if(!el.name)continue;
    if(el.type==='checkbox')el.checked=db.set[el.name];else el.value=db.set[el.name];
  }
  $('#key').value=db.key;
}
$('#setForm').addEventListener('submit',e=>{
  e.preventDefault();
  for(const el of e.target.elements)if(el.name)db.set[el.name]=el.type==='checkbox'?el.checked:el.value.trim();
  save();route();toast('Настройки сохранены');
});
function route(){
  let id=location.hash.slice(1);
  const internalPaymentPages=['love-page','payment-details'];
  const isInternalPaymentPage=internalPaymentPages.includes(id);
  const link=document.querySelector(`nav a[href="#${CSS.escape(id)}"]`);
  if(!link&&!isInternalPaymentPage)id='dashboard';
  document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===id));
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+(isInternalPaymentPage?'payments':id)));
  const titles={'love-page':'Люблю вас','payment-details':'Оплата'};
  $('#title').textContent=titles[id]||(id==='dashboard'?'Win Traders':document.querySelector(`nav a[href="#${id}"]`).lastChild.textContent);
  scrollTo(0,0);
}
for(const c of Object.keys(RATES)){$('#fc').add(new Option(c))}
['q','fs','fc'].forEach(i=>$('#'+i).addEventListener('input',renderList));
['from','to'].forEach(i=>$('#'+i).addEventListener('change',renderAnalytics));
addEventListener('hashchange',route);
fillSettings();period();render();route();save();
