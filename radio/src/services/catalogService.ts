import { setDeadStations } from './streamCheck';
import { DATA_BASE } from '../utils/platform';
/**
 * Проверенный каталог (public/catalog.json), который каждый день собирает робот GitHub
 * (scripts/build-catalog.mjs). Если файла ещё нет — сайт работает «вживую» без него.
 */
import { Station } from '../types/radio';

export interface CatalogTvChannel {
  id: string;
  name: string;
  country: string;
  categories: string[];
  website: string;
  logo: string;
  stream: string;
  quality: string;
}

/** Подборка OTTPrime: готовый плейлист под настроение (собирает робот каталога) */
export interface CuratedList {
  id: string;
  name: string;
  emoji: string;
  note: string;
  gradient: string;
  stations: Station[];
}

export interface Catalog {
  generatedAt: string | null;
  artists: Record<string, Station[]>;
  series: Station[];
  tv: CatalogTvChannel[];
  featuredRadio?: Station[];
  deadLinks: string[];
  exclusive?: { id: string; name: string; note: string; stations: Station[] }[];
  curated?: CuratedList[];
  /** станции, которые робот ночью нашёл мёртвыми (прячем у всех) */
  dead?: string[];
}

const EMPTY: Catalog = { generatedAt: null, artists: {}, series: [], tv: [], deadLinks: [] };
let promise: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  if (!promise) {
    promise = fetch(`${DATA_BASE}catalog.json?d=${new Date().toISOString().slice(0, 13)}`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : EMPTY))
      .then((j) => ({ ...EMPTY, ...j }))
      .then(async (c) => {
        try {
          const res=await fetch('https://api.ottprime.workers.dev/v1/media',{signal:AbortSignal.timeout(4500)});
          if(res.ok){
            const items: {id:string;kind:string;name:string;country:string;category:string;url:string;enabled:boolean}[]=await res.json();
            const tv=new Map(c.tv.map((v:CatalogTvChannel)=>[v.id,v] as const));
            c.featuredRadio=[];
            for(const i of items){
              if(i.kind==='tv'){
                tv.delete(i.id);
                if(i.enabled)tv.set(i.id,{id:i.id,name:i.name,country:i.country,categories:[i.category],stream:i.url,quality:'',website:'',logo:''});
              }
              if(i.kind==='radio'&&i.enabled)c.featuredRadio.push({stationuuid:i.id,name:i.name,url:i.url,url_resolved:i.url,tags:i.category,countrycode:i.country});
            }
            c.tv=Array.from(tv.values());
          }
        } catch { /* Offline clients keep the bundled catalogue. */ }

        if (Array.isArray(c.dead)) setDeadStations(c.dead);
        return c;
      })
      .catch(() => EMPTY);
  }
  return promise;
}

/** Каталог уже собирался роботом хотя бы раз */
export const isCatalogReady = (c: Catalog) => !!c.generatedAt;
