import {api} from './browser.js';
const origin='https://api.ottprime.workers.dev';
const sessionKey='ottprime-device-session';
export async function directoryHeaders(address){
 const url=new URL(address);
 if(url.origin!==origin||!/^\/v1\/catalog\/[a-f0-9-]{36}$/.test(url.pathname))return {};
 const token=localStorage.getItem(sessionKey);
 if(!token)throw new Error('Войдите в OTTPrime');
 return {headers:{Authorization:'Bearer '+token},redirect:'error'};
}
async function request(path,body,access){
 const headers={};
 if(access)headers.Authorization='Bearer '+access;
 if(body)headers['Content-Type']='application/json';
 const response=await fetch(origin+'/v1/'+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000)});
 if(response.status===401)localStorage.removeItem(sessionKey);
 if(!response.ok)throw Error('Не удалось подключиться. Повторите вход.');
 return response.json();
}
const root=globalThis.document?.querySelector('#prime-directory');
function control(text,fn){
 const b=document.createElement('button');b.type='button';b.className='ghost';b.textContent=text;b.onclick=fn;root.appendChild(b);return b;
}
function status(text){
 const p=document.createElement('p');p.textContent=text;p.setAttribute('role','status');root.appendChild(p);return p;
}
function set(selector,value){
 const field=document.querySelector(selector);
 field.value=value;
 field.dispatchEvent(new Event('input',{bubbles:true}));
 field.dispatchEvent(new Event('change',{bubbles:true}));
}
let serial=0;
function reset(){
 serial++;root.replaceChildren();
 const signed=!!localStorage.getItem(sessionKey);
 control(signed?'Мои источники OTTPrime':'Войти в OTTPrime',start);
 if(signed)control('Выйти из OTTPrime',async()=>{
   const access=localStorage.getItem(sessionKey);
   localStorage.removeItem(sessionKey);reset();
   try{await request('auth/logout',{},access)}catch{status('Сеанс удалён здесь. Отключите устройство в кабинете.')}
 });
}
async function start(){
 const id=++serial;
 try{
  const permission={origins:[origin+'/*']};
  if(!await api.permissions.request(permission))throw Error('Нужен доступ к серверу OTTPrime');
  if(id!==serial)return;
  root.replaceChildren();
  control('Отмена',reset);
  let token=localStorage.getItem(sessionKey);
  if(!token){
   const {code,pollToken,expiresIn}=await request('pair/start',{device:{name:api===globalThis.browser?'OTTPrime Star':'OTTPrime Chrome',kind:'web'}});
   if(id!==serial)return;
   status('Откройте ottprime.pages.dev/pair на телефоне. Ваш код — '+code);
   const deadline=Date.now()+expiresIn*1000;
   while(id===serial&&Date.now()<deadline){
    await new Promise(resolve=>setTimeout(resolve,4000));
    if(id!==serial)return;
    const answer=await request('pair/poll',{pollToken});
    if(id!==serial)return;
    if(answer.status==='expired')break;
    if(answer.status==='ok'){token=answer.token;localStorage.setItem(sessionKey,token);break;}
   }
   if(!token)throw Error('Код истёк. Запросите новый.');
  }
  const sources=await request('catalog',null,token);
  if(id!==serial)return;
  reset();
  const valid=value=>/^[a-f0-9-]{36}$/.test(value);
  const items=sources.filter(x=>valid(x.id)&&['playlist','stream'].includes(x.kind));
  status(items.length?'Выберите источник и сохраните подключение.':'Пока нет доступных источников.');
  for(const entry of items)control(entry.title,()=>{
   document.querySelector('input[name="source"][value="m3u"]').click();
   set('#f-paste',origin+'/v1/catalog/'+entry.id+'?format=m3u');
   set('#f-name',entry.title);
   set('#f-epgurl',valid(entry.epgId)?origin+'/v1/catalog/'+entry.epgId:'');
   document.querySelector('#f-name').focus();
  });
 }catch(e){if(id===serial){reset();status(e.message)}}
}
if(root)reset();
