import { FAVORITES_STORAGE_KEY } from '../hooks/useFavorites';
import { PLAYLISTS_KEY } from '../hooks/usePlaylists';

const TRACKS_KEY = 'OTTPrime_recognized_tracks_v1';
export const LOCAL_UPDATED_KEY = 'OTTPrime_sync_local_updated';
const LAST_SYNC_KEY = 'OTTPrime_sync_last';

const readArr = (k: string) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const num = (k: string) => {
  try {
    return Number(localStorage.getItem(k) || 0);
  } catch {
    return 0;
  }
};

export function markLocalChanged() {
  try {
    localStorage.setItem(LOCAL_UPDATED_KEY, String(Date.now()));
  } catch {}
}

import {unlockWithPassword,encryptSecret,decryptSecret} from './primeVault.js'
type Active={token:string;login:string;dataKey:Uint8Array}
let active:Active|null=null
let known=-1
let changed=0
let pending=Promise.resolve()
export function radioLogin(){return active?.login||''}
async function request(path:string,body?:unknown,account?:Active){
 const headers:Record<string,string>={}
 if(body)headers['Content-Type']='application/json'
 if(account)headers.Authorization='Bearer '+account.token
 const r=await fetch('https://api.ottprime.workers.dev/v1/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!r.ok){
  if(r.status===401&&account&&account===active){active.dataKey.fill(0);active=null}
  throw Error(r.status===401?'Проверьте логин и пароль или войдите заново.':r.status===409?'Библиотека изменилась. Повторите синхронизацию.':'Не удалось синхронизировать библиотеку.')
 }
 return r.json()
}
export async function connectRadio(login:string,password:string){
 const r=await request('auth/login',{login:login.trim(),password,device:{kind:'web',name:'OTTPrime Radio'}})
 const dataKey=await unlockWithPassword(r.keys,password)
 active={login:r.account.login,token:r.token,dataKey}
 known=-1;changed=0
 await syncNow({mergeFirst:true})
}
export async function logoutRadio(){
 const session=active
 active=null;session?.dataKey.fill(0)
 if(session)await request('auth/logout',{},session)
}
type Result='pulled'|'pushed'|'merged'|'skip'
export function syncNow(opts:{mergeFirst?:boolean}={}):Promise<Result>{
 const who=active
 const task=pending.then(()=>who&&who===active?sync(who,opts.mergeFirst===true):'skip' as const)
 pending=task.then(()=>{},()=>{})
 return task
}
async function sync(who:Active,first:boolean):Promise<Result>{
 const raw=await request('radio/library',undefined,who)
 if(who!==active)return 'skip'
 const server:any=raw.cipher?await decryptSecret(who.dataKey,raw.cipher):{}
 if(who!==active)return 'skip'
 const before=num(LOCAL_UPDATED_KEY)
 const remoteChanged=known!==raw.revision
 const localChanged=before!==changed
 if(!first&&!remoteChanged&&!localChanged)return 'skip'
 const merge=first||known<0||(localChanged&&remoteChanged)
 const local={favorites:readArr(FAVORITES_STORAGE_KEY),playlists:readArr(PLAYLISTS_KEY),recognizedTracks:readArr(TRACKS_KEY)}
 const combine=(a:any[],b:any[],key:(x:any)=>string)=>Array.from(new Map([...a,...b].map(x=>[key(x),x])).values())
 const data=merge?{
  favorites:combine(server.favorites||[],local.favorites,s=>s.stationuuid),
  playlists:combine(server.playlists||[],local.playlists,p=>p.id),
  recognizedTracks:combine(server.recognizedTracks||[],local.recognizedTracks,t=>t.artist+'|'+t.title)
 }:remoteChanged?server:local
 let rev=raw.revision
 if(merge||localChanged){
  const cipher=await encryptSecret(who.dataKey,data)
  if(who!==active)return 'skip'
  const saved=await request('radio/library',{revision:rev,cipher},who)
  rev=saved.revision
 }
 if(who!==active)return 'skip'
 if(num(LOCAL_UPDATED_KEY)!==before){known=-1;return 'skip'}
 if(merge||remoteChanged){
  localStorage.setItem(FAVORITES_STORAGE_KEY,JSON.stringify(data.favorites||[]))
  localStorage.setItem(PLAYLISTS_KEY,JSON.stringify(data.playlists||[]))
  localStorage.setItem(TRACKS_KEY,JSON.stringify(data.recognizedTracks||[]))
  window.dispatchEvent(new CustomEvent('OTTPrime_favorites_changed'))
  window.dispatchEvent(new CustomEvent('OTTPrime_playlists_changed'))
 }
 known=rev;changed=before
 localStorage.setItem(LAST_SYNC_KEY,String(Date.now()))
 return merge?'merged':remoteChanged?'pulled':'pushed'
}
export const lastSyncAt=()=>num(LAST_SYNC_KEY)

