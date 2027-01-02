import './receiver.css';
import {Space} from './Space'
import { ChevronLeft as HPrev, ChevronRight as HNext, Search as HSearch, AudioLines as HAudio, Menu as HMenu, Heart as HHeart, Pause as HPause, Play as HPlay, Shuffle as HShuffle, Moon as HMoon, Earth as HEarth } from 'lucide-react'
import { CountryModal as HorizonCountry } from './components/CountryModal'
import { StationLogo as HLogo } from './components/StationLogo'
import { useLiteMode as horizonLite } from './utils/liteMode'
import './horizon.css'

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AudioProvider, useAudio } from './context/AudioPlayerContext';
import { useFavorites } from './hooks/useFavorites';
import { useOTTPrimeSettings, OTTPrimeSettingsProvider } from './context/OTTPrimeSettingsContext';
import { isSectionHidden, hiddenCountrySet } from './utils/visibility';
import { FEATURES } from './utils/platform';
import { ContinueListening } from './components/ContinueListening';
import { ListFilters } from './components/ListFilters';
import { loadCatalog } from './services/catalogService';
import { ExclusiveSection } from './components/ExclusiveSection';
import { MyPlaylist, openPlaylist } from './components/MyPlaylist';
import { RecordSpotlight, openRecord } from './components/RecordSpotlight';
import { AppsView } from './components/AppsView';
const LiteGeography = React.lazy(() => import('../lite/Geography'));
const GlobeView = React.lazy(() => import('./components/GlobeView').then((m) => ({ default: m.GlobeView })));
import { UpdateBanner } from './components/UpdateBanner';

import { useCustomStations } from './hooks/useCustomStations';
import { broadcastPage, fetchStations, fetchGenreStations, fetchCatalogStats, fetchStationsByUuids } from './services/radioApi';
import { MobileHome } from './components/MobileHome';
import { syncNow } from './services/syncService';
import { getMyCountry } from './services/geoService';
import { SupportModal } from './components/SupportModal';
import { PartnersBlock } from './components/PartnersBlock';
import { Station, MainTab, BitrateFilter, GenreCategory } from './types/radio';
import { GENRES } from './constants/genres';
import { Sidebar } from './components/Sidebar';
import { useLiteMode } from './utils/liteMode';
import { BottomNav } from './components/BottomNav';
import { Header } from './components/Header';
import { GenreBar } from './components/GenreBar';
import { StationGrid } from './components/StationGrid';
import { BottomPlayer } from './components/BottomPlayer';
import { FullScreenPlayer } from './components/FullScreenPlayer';
import { SleepTimerModal } from './components/SleepTimerModal';
import { ProView } from './components/ProView';
import { InfoTelegramView } from './components/InfoTelegramView';
import { AdminModal } from './components/AdminModal';
import { isOwnerMode } from './utils/owner';
import { SuggestStationModal } from './components/SuggestStationModal';
import { OTTPrimeLogo } from './components/OTTPrimeLogo';
import { MoodsView } from './components/MoodsView';
import { HistoryView } from './components/HistoryView';
import { CarModeModal } from './components/CarModeModal';
import { EqualizerModal } from './components/EqualizerModal';
import { RecorderModal } from './components/RecorderModal';
import { AlarmModal } from './components/AlarmModal';
import { WebcamsView } from './components/WebcamsView';
import { SyncModal, importFavoritesFromLink } from './components/SyncModal';
import { AboutModal } from './components/AboutModal';
import { QualityChip } from './components/QualityChip';
import { hasNative, nativeSaveLibrary, LibItem } from './services/nativeBridge';
import { pickStream } from './services/streamQuality';
import { ShareSheet } from './components/ShareSheet';
import { AddToPlaylistModal, SharedPlaylistModal } from './components/PlaylistModals';
import { SharedPlaylist, parseSharedPlaylist, parseSharedStation, openInAppLink } from './services/share';
import { CuratedSection } from './components/CuratedSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ArtistsView } from './components/ArtistsView';
import { LiveTVView } from './components/LiveTVView';
import { COUNTRIES, getCountryFlag } from './constants/countries';
import {
  Flame,
  LayoutGrid,
  Search,
  Heart,
  Moon,
  Clock,
  ArrowLeft,
  Crown,
  Sparkles,
  Send,
  Play,
  Pause,
  Radio,
  Wifi,
  ShieldCheck,
  Car,
  X,
  ListMusic,
} from 'lucide-react';

function RadioApp() {
  const [liteOn] = useLiteMode();
  const {
    currentStation,
    isPlaying,
    playStation,
    sleepTimerRemainingSec,
    error,
    clearError,
    isCarModeOpen,
    setIsCarModeOpen,
    isEqualizerOpen,
    setIsEqualizerOpen,
    nativeEngine,
    isRecorderOpen,
    setIsRecorderOpen,
    isAlarmOpen,
    setIsAlarmOpen,
    setIsFullScreenOpen,
    togglePlayPause,
    isLoading: isAudioLoading,
  } = useAudio();

  const { favorites, isFavorite, toggleFavorite, favoritesCount } = useFavorites();
  // Android Auto: избранное, недавние и Radio Record — в нативную часть приложения
  const { recentStations } = useAudio();
  useEffect(() => {
    if (!hasNative()) return;
    const item = (st: Station): LibItem => ({ id: st.stationuuid, name: st.name, url: pickStream(st).url, subtitle: [st.country, (st.tags || '').split(',')[0]].filter(Boolean).join(' · ') });
    loadCatalog().then((c) => {
      const record = (c.exclusive || []).find((g) => g.id === 'record')?.stations || [];
      nativeSaveLibrary({ fav: favorites.slice(0, 100).map(item), recent: recentStations.slice(0, 20).map(item), record: record.map(item) });
    });
  }, [favorites, recentStations]);
  const { settings, updateSettings, togglePro, setTheme, resetLogo, setLanguage } = useOTTPrimeSettings();
  const { customStations, addCustomStation, deleteCustomStation } = useCustomStations();

  const [currentTab, setCurrentTab] = useState<MainTab>(()=> location.pathname.startsWith('/television')?'tv':location.pathname.startsWith('/cameras')?'webcams':'popular');
  useEffect(()=>{
    const back=()=>setCurrentTab(location.pathname.startsWith('/television')?'tv':location.pathname.startsWith('/cameras')?'webcams':'popular')
    window.addEventListener('popstate',back)
    return ()=>window.removeEventListener('popstate',back)
  },[])
  useEffect(()=>{
    if(!/^\/(radio|television|cameras)\/?$/.test(location.pathname)||location.hash)return
    const next=currentTab==='tv'?'/television/':currentTab==='webcams'?'/cameras/':'/radio/'
    if(next!==location.pathname)history.pushState(null,'',next)
  },[currentTab])
  const [selectedGenre, setSelectedGenre] = useState<GenreCategory>(GENRES[0]);
  const [activeGenreDetail, setActiveGenreDetail] = useState<GenreCategory | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [bitrateFilter, setBitrateFilter] = useState<BitrateFilter>('all');
  const [offset,setOffset]=useState<number|null>(null)
  const [loadingPage,pageBusy]=useState(false)
  const [pageFailed,pageError]=useState(false)
  const generation=React.useRef(0)
  const [stations, setStations] = useState<Station[]>([]);
  const [isLoadingStations, setIsLoadingStations] = useState(false);
  const [artistsCategory, setArtistsCategory] = useState<'all' | 'cis' | 'world' | 'ost'>('all');

  // Modals state
  const [isSleepModalOpen, setIsSleepModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isSuggestModalOpen, setIsSuggestModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [catalogCount, setCatalogCount] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Автосинхронизация избранного (если пользователь вошёл в аккаунт)
  useEffect(() => {
    let timer: any;
    const t0 = setTimeout(() => syncNow().catch(() => {}), 1500);
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(() => syncNow().catch(() => {}), 2000);
    };
    const onFocus = () => syncNow().catch(() => {});
    window.addEventListener('OTTPrime_local_change', onChange);
    window.addEventListener('focus', onFocus);
    return () => {
      clearTimeout(t0);
      clearTimeout(timer);
      window.removeEventListener('OTTPrime_local_change', onChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [settings.apiUrl]);

  const [isSupportOpen, setIsSupportOpen] = useState(false);
  useEffect(() => {
    const open = () => setIsSupportOpen(true);
    const openSync = () => setIsSyncModalOpen(true);
    window.addEventListener('OTTPrime_open_support', open);
    window.addEventListener('OTTPrime_open_sync', openSync);
    return () => {
      window.removeEventListener('OTTPrime_open_support', open);
      window.removeEventListener('OTTPrime_open_sync', openSync);
    };
  }, []);

  // Набрали #admin в адресе без перезагрузки страницы — включаем режим владельца
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash.toLowerCase().includes('admin') && !isOwnerMode) {
        try {
          localStorage.setItem('OTTPrime_owner_mode', '1');
        } catch {}
        window.location.reload();
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Прямые ссылки на разделы: #apps (из Телеграм-канала «Скачать приложение»)
  useEffect(() => {
    const h = window.location.hash;
    if (h === '#tv' || h === '#apps' || h === '#webcams' || h === '#globe') {
      setCurrentTab(h.slice(1) as MainTab);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  // Ссылки «поделиться»: #station=<id>, #st=<станция целиком>, #pl=<плейлист>
  const [sharedStation, setSharedStation] = useState<Station | null>(null);
  const [sharedPlaylist, setSharedPlaylist] = useState<SharedPlaylist | null>(null);
  const [appLink, setAppLink] = useState<string | null>(null);
  useEffect(() => {
    const handle = () => {
      const h = window.location.hash;
      const ms = /#station=([0-9a-z-]{8,80})/i.exec(h);
      const mst = /#st=([A-Za-z0-9_-]+)/.exec(h);
      const mpl = /#pl=([A-Za-z0-9_-]+)/.exec(h);
      if (!ms && !mst && !mpl) return;
      setAppLink(openInAppLink(h));
      history.replaceState(null, '', window.location.pathname + window.location.search);
      if (mpl) {
        const pl = parseSharedPlaylist(mpl[1]);
        if (pl) setSharedPlaylist(pl);
        return;
      }
      if (mst) {
        const st = parseSharedStation(mst[1]);
        if (st) setSharedStation(st);
        return;
      }
      const id = ms![1];
      // Эксклюзив (Record, FIP…) ищем в нашем каталоге, остальные — в Radio Browser
      if (id.startsWith('ex-')) {
        loadCatalog()
          .then((c) => {
            const st = (c.exclusive || []).flatMap((g) => g.stations).find((x) => x.stationuuid === id);
            if (st) setSharedStation(st);
          })
          .catch(() => {});
      } else {
        fetchStationsByUuids([id]).then((l) => l[0] && setSharedStation(l[0])).catch(() => {});
      }
    };
    handle();
    window.addEventListener('hashchange', handle);
    return () => window.removeEventListener('hashchange', handle);
  }, []);

  // Размер каталога для главной + перенос избранного по ссылке/QR (#fav=...)
  useEffect(() => {
    fetchCatalogStats().then((st) => st?.stations && setCatalogCount(Number(st.stations)));
    importFavoritesFromLink(customStations).then((n) => {
      if (n === null) return;
      setNotice(n > 0 ? `Добавлено в избранное: ${n} станций` : 'Эти станции уже есть в избранном');
      setTimeout(() => setNotice(null), 4000);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load stations based on active tab and parameters
  const pageOptions={limit:160,name:searchQuery.trim()||undefined,countrycode:selectedCountry||undefined}
  async function nextPage(){
    if(loadingPage||offset===null)return
    const seq=generation.current
    pageBusy(true)
    try{
      const data=await broadcastPage(pageOptions,offset)
      if(seq!==generation.current)return
      setStations(prev=>Array.from(new Map([...prev,...data.items].map(st=>[st.stationuuid,st])).values()))
      setOffset(data.next);pageError(false)
    }catch{if(seq===generation.current)pageError(true)}
    finally{if(seq===generation.current)pageBusy(false)}
  }
  const pager=offset!==null&&<button className="hz-more" disabled={loadingPage} onClick={nextPage}>{loadingPage?'Загрузка…':pageFailed?'Повторить загрузку':'Ещё станции ↓'}</button>
  const loadStations = useCallback(async () => {
    const seq=++generation.current
    setOffset(null);pageBusy(false);pageError(false)
    if(currentTab==='popular'||currentTab==='search'){
      setIsLoadingStations(true)
      if(currentTab==='popular'&&!searchQuery.trim()&&!selectedCountry){
        loadCatalog().then(c=>{
         if(seq!==generation.current)return
         const picks=(c.exclusive||[]).flatMap(group=>group.stations.slice(0,2)).filter(st=>st.url_resolved?.startsWith('https://'))
         if(picks.length)setStations(old=>old.length?old:picks)
        })
      }
      try{
        const result=await broadcastPage(pageOptions,0)
        if(seq===generation.current){setStations(result.items);setOffset(result.next)}
      }catch{
        const fallback=await fetchStations(pageOptions)
        if(seq===generation.current){setStations(old=>fallback.length?fallback:old);setOffset(0);pageError(true)}
      }finally{if(seq===generation.current)setIsLoadingStations(false)}
      return
    }
    if (
      currentTab === 'favorites' ||
      currentTab === 'pro' ||
      currentTab === 'info' ||
      currentTab === 'moods' ||
      currentTab === 'history' ||
      currentTab === 'webcams' ||
      currentTab === 'apps' ||
      currentTab === 'globe'
    ) {
      return;
    }

    setIsLoadingStations(true);
    try {
      let tagToUse: string | undefined = undefined;
      let nameToUse: string | undefined = undefined;

      if (currentTab === 'genres') {
        const targetGenre = activeGenreDetail || selectedGenre;
        tagToUse = targetGenre.tag || undefined;
      }

      // If user typed in search bar regardless of current tab, prioritize search
      if (searchQuery.trim().length > 1) {
        nameToUse = searchQuery.trim();
      }

      const genreObj = currentTab === 'genres' ? activeGenreDetail || selectedGenre : null;
      const results =
        genreObj && genreObj.tag
          ? await fetchGenreStations(genreObj, { name: nameToUse, countrycode: selectedCountry || undefined, limit: 80 })
          : await fetchStations({
              tag: tagToUse,
              name: nameToUse,
              countrycode: selectedCountry || undefined,
              limit: selectedCountry ? 150 : 80,
            });

      if(seq===generation.current)setStations(results);
    } catch (err) {
      console.error('Failed to load stations:', err);
    } finally {
      setIsLoadingStations(false);
    }
  }, [currentTab, activeGenreDetail, selectedGenre, searchQuery, selectedCountry]);

  // Trigger stations load on dependencies change with debounce for search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadStations();
    }, searchQuery ? 350 : 0);

    return () => clearTimeout(timer);
  }, [loadStations, searchQuery]);

  // Filter stations and prepend custom stations on top ("OTTPrime Choice")
  const [editorPicks,setEditorPicks]=useState<Station[]>([]);
  useEffect(()=>{loadCatalog().then(c=>setEditorPicks(c.featuredRadio||[]))},[]);
  const displayedStations = useMemo(() => {
    let list: Station[] = [];

    if (currentTab === 'favorites') {
      list = [...favorites];
    } else {
      // Prepend matching custom stations at the very beginning
      const activeCustom = [...editorPicks,...customStations].filter((s) => {
        if (selectedCountry && s.countrycode?.toUpperCase() !== selectedCountry.toUpperCase()) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.tags?.toLowerCase().includes(q) ||
            s.country?.toLowerCase().includes(q)
          );
        }
        if (currentTab === 'genres' && (activeGenreDetail || selectedGenre).tag) {
          const tag = (activeGenreDetail || selectedGenre).tag.toLowerCase();
          return s.tags?.toLowerCase().includes(tag) || s.tags?.toLowerCase().includes('exclusive');
        }
        return true;
      });

      list = [...activeCustom, ...stations];
    }

    // Apply country filter for favorites
    if (currentTab === 'favorites' && selectedCountry) {
      list = list.filter(
        (s) => s.countrycode?.toUpperCase() === selectedCountry.toUpperCase()
      );
    }

    // Apply search query for favorites
    if (currentTab === 'favorites' && searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.tags?.toLowerCase().includes(q) ||
          s.country?.toLowerCase().includes(q)
      );
    }

    // Apply bitrate filter
    if (bitrateFilter === '128') {
      list = list.filter((s) => (s.bitrate || 0) >= 128);
    } else if (bitrateFilter === '320') {
      list = list.filter((s) => (s.bitrate || 0) >= 256);
    }

    return list;
  }, [
    currentTab,
    favorites,
    stations,
    editorPicks,customStations,
    selectedCountry,
    searchQuery,
    bitrateFilter,
    activeGenreDetail,
    selectedGenre,
  ]);

  const handleSelectTab = (tab: MainTab) => {
    setCurrentTab(tab);
    if (tab === 'popular') {
      setSelectedGenre(GENRES[0]);
      setActiveGenreDetail(null);
    }
  };

  const handleSelectGenre = (genre: GenreCategory) => {
    setSelectedGenre(genre);
    setActiveGenreDetail(genre);
    setCurrentTab('genres');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToGenresList = () => {
    setActiveGenreDetail(null);
    setSelectedGenre(GENRES[0]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCountry('');
    setBitrateFilter('all');
    if (currentTab === 'search') {
      setCurrentTab('popular');
    }
  };

  const featured = settings.featuredStation || null;

  const handlePlayFirstStation = () => {
    if (featured) {
      playStation(featured, [featured, ...displayedStations.filter((s) => s.stationuuid !== featured.stationuuid)]);
      setIsFullScreenOpen(true);
    } else if (displayedStations.length > 0) {
      playStation(displayedStations[0], displayedStations);
    }
  };

  const [userCountry, setUserCountry] = useState('');
  useEffect(() => {
    getMyCountry().then((cc) => cc && setUserCountry(cc));
  }, [settings.apiUrl]);

  const playList = (list: Station[]) => {
    if (!list.length) {
      setNotice('Сейчас не удалось получить станции. Попробуйте ещё раз.');
      setTimeout(() => setNotice(null), 3500);
      return;
    }
    playStation(list[0], list);
  };
  const handleRandom = async () => playList(await fetchStations({ order: 'random', limit: 40 }));
  const handleTrending = async () => playList(await fetchStations({ order: 'clicktrend', limit: 60 }));
  const handleMyCountry = async () => {
    const cc = userCountry || (await getMyCountry());
    if (!cc) return;
    setUserCountry(cc);
    setSelectedCountry(cc);
    setTimeout(() => document.getElementById('station-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // Раздел выключен владельцем в админке → возвращаемся на главную
  useEffect(() => {
    if (isSectionHidden(settings, currentTab)) setCurrentTab('popular');
  }, [currentTab, settings.hiddenSections]);

  const formatRemaining = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const locationName=(s:Station)=>COUNTRIES.find(c=>c.code.toUpperCase()===s.countrycode?.toUpperCase())?.name||s.country
  const [drawer,openDrawer]=useState(false)
  const [countries,openCountries]=useState(false)
  const [dial,turn]=useState(-1)
  const [limit,more]=useState(18)
  const [lite,setLite]=horizonLite()
  const tune=dial<0?currentStation:displayedStations[dial%Math.max(1,displayedStations.length)]||currentStation
  const playing=(s:Station)=>isPlaying&&s.stationuuid===currentStation?.stationuuid
  const listen=(s:Station)=>s.stationuuid===currentStation?.stationuuid?togglePlayPause():playStation(s,displayedStations)
  const jump=(t:MainTab)=>{openDrawer(false);more(18);turn(-1);setSearchQuery('');if(t==='genres')handleBackToGenresList();handleSelectTab(t);window.scrollTo(0,0)}
  const library: [MainTab,string][]=[['popular','Обзор'],['genres','Жанры'],['moods','Настроение'],['artists','Артисты'],['globe','Глобус'],['favorites','Избранное'],['history','История']]
  const area=currentTab==='tv'?'Телеканалы':currentTab==='webcams'?'Веб-камеры':'Радио'
  const isAir=area==='Радио'
  return <div className="hz">
   <div className="earthrise" aria-hidden="true" style={{backgroundImage:"url('./orbit.png')"}}/>
   <div className="hz-shell">
    <div className="hz-top">
     <a className="hz-mark" href="https://ottprime.pages.dev/" aria-label="На главную OTTPrime"><img src="./prime.svg" alt="OTTPrime"/></a>
     <nav><a href="https://ottprime.pages.dev/?player">Плеер</a>{([['popular','Радио'],['tv','ТВ'],['webcams','Камеры']] as [MainTab,string][]).map(([id,label])=><button key={id} aria-current={(id==='popular'?isAir:currentTab===id)?'page':undefined} onClick={()=>jump(id)}>{label}</button>)}<a href="https://ottprime.pages.dev/?account">Кабинет</a></nav>
     <button className="hz-tools" onClick={()=>openDrawer(true)} aria-label="Меню и настройки"><HMenu size={21}/></button>
    </div>
    {drawer&&<div className="hz-shade" onClick={()=>openDrawer(false)} onKeyDown={e=>{if(e.key==='Escape')openDrawer(false)}}>
     <div className="hz-panel" role="dialog" aria-label="Меню" onClick={e=>e.stopPropagation()}>
      <button autoFocus onClick={()=>openDrawer(false)}>Закрыть ×</button>
      <a href="https://ottprime.pages.dev/?player">Плеер и мои каналы ↗</a>
      {library.map(([id,label])=><button key={id} onClick={()=>jump(id)}>{label}</button>)}
      <hr/>
      <button onClick={()=>{openDrawer(false);setIsCarModeOpen(true)}}>В автомобиле</button>
      <button onClick={()=>{openDrawer(false);setIsSleepModalOpen(true)}}>Таймер сна</button>
      <button onClick={()=>{openDrawer(false);setIsAlarmOpen(true)}}>Будильник</button>
      {nativeEngine&&<button onClick={()=>{openDrawer(false);setIsEqualizerOpen(true)}}>Эквалайзер</button>}
      <button onClick={()=>{openDrawer(false);setIsRecorderOpen(true)}}>Запись эфира</button>
      <button onClick={()=>{openDrawer(false);setIsSyncModalOpen(true)}}>Синхронизация</button>
      <button onClick={()=>setLite(!lite)}>Лёгкий режим · {lite?'вкл':'выкл'}</button>
      <button onClick={()=>jump('apps')}>Приложения</button>
      <button onClick={()=>jump('info')}>Связаться с нами</button>
      <button onClick={()=>{openDrawer(false);setIsAboutModalOpen(true)}}>О сервисе</button>
      {isOwnerMode&&<button onClick={()=>{openDrawer(false);setIsAdminModalOpen(true)}}>Настройки радио</button>}
      <div>{(['ru','en','de'] as const).map(l=><button key={l} onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div>
     </div>
    </div>}
    {currentTab==='popular'&&<section className="hz-orbit receiver">
     <div className="receiver-dial" aria-label="Быстрый выбор станции">
       <svg viewBox="-200 -200 400 400" aria-hidden="true">
        <circle r="178" fill="none" stroke="#698ebf" strokeOpacity=".35"/>
        {Array.from({length:180},(_,i)=><path key={i} transform={'rotate('+i*2+')'} d={'M0 -170v'+(i%15===0?19:i%5===0?11:5)} stroke={i%15===0?'#ffbf57':'#94cae9'} opacity={i%5===0?1:.55}/>)}
        <g transform={'rotate('+((dial<0?0:dial)%6*60)+')'}><path d="M0 -189V-143" stroke="#ffbf57" strokeWidth="3"/><circle cy="-178" r="5" fill="#ffbf57"/></g>
       </svg>
       <div className="receiver-core"><span>{tune&&playing(tune)?'ON AIR':'OTT'}</span><b>{dial<0?'FM':String(dial%6+1).padStart(2,'0')}</b></div>
       {displayedStations.slice(0,6).map((st,i)=><button type="button" key={st.stationuuid} title={st.name} aria-label={'Слушать '+st.name} onClick={()=>{turn(i);listen(st)}} style={{left:(50+31*Math.sin(i*Math.PI/3))+'%',top:(50-31*Math.cos(i*Math.PI/3))+'%'}}>{'0'+(i+1)}</button>)}
     </div>

     <div className="hz-feature">
      <small><i/> {tune&&playing(tune)?'В ЭФИРЕ':'Выберите волну'}</small>
      <h1>{tune?.name||'Радио Земли'}</h1>
      <p>{[tune&&locationName(tune),tune?.tags?.split(',').filter(Boolean).slice(0,2).join(' · '),tune?.bitrate?tune.bitrate+' kbps':''].filter(Boolean).join('   /   ')||(catalogCount?'В каталоге Radio Browser — '+catalogCount.toLocaleString('ru-RU')+' станций':'Радиостанции со всего мира')}</p>
      <div className="receiver-wave" aria-hidden="true">{Array.from({length:96},(_,i)=><i key={i} style={{height:(6+Math.abs(Math.sin(i*.22)*Math.cos(i*.79))*36)+'px',animationDelay:(-i*.09)+'s',animationPlayState:tune&&playing(tune)?'running':'paused'}}/>)}</div>
      <div className="hz-actions">
       <button className="hz-listen" disabled={!tune&&!displayedStations.length} onClick={()=>tune?listen(tune):handlePlayFirstStation()}>{tune&&playing(tune)?<HPause size={16} fill="currentColor"/>:<HPlay size={16} fill="currentColor"/>}{tune&&playing(tune)?'Пауза':'Слушать'}</button>
       <button aria-label="Предыдущая станция" onClick={()=>turn(n=>Math.max(0,Math.max(0,n)+displayedStations.length-1))}><HPrev/></button>
       <button aria-label="Следующая станция" onClick={()=>turn(n=>n+1)}><HNext/></button>
       <button className="random" onClick={handleRandom}><HShuffle size={18}/>Случайная станция</button>
      </div>
     </div>
    </section>}
    {isAir&&<div className="hz-nav">{library.map(([id,label])=><button key={id} aria-pressed={id===currentTab} onClick={()=>jump(id)}>{label}{id==='favorites'&&favoritesCount?' '+favoritesCount:''}</button>)}</div>}
    {isAir&&currentTab!=="info"&&currentTab!=="apps"&&<div className="frequency"><Header
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
              if (q.trim() && currentTab !== 'search' && currentTab !== 'favorites') {
                setCurrentTab('search');
              }
            }}
            selectedCountry={selectedCountry}
            onSelectCountry={(countryCode) => {
              setSelectedCountry(countryCode);
              if (currentTab === 'artists') {
                setCurrentTab('popular');
              }
            }}
            bitrateFilter={bitrateFilter}
            onSelectBitrate={setBitrateFilter}
            onRefresh={loadStations}
            isLoading={isLoadingStations}
            language={settings.language || 'ru'}
            onSelectLanguage={setLanguage}
            onOpenAdmin={isOwnerMode ? () => setIsAdminModalOpen(true) : undefined}
            onOpenSync={() => setIsSyncModalOpen(true)}
            onOpenAbout={() => setIsAboutModalOpen(true)}
            currentTab={currentTab}
            onSelectTab={handleSelectTab}
            artistsCategory={artistsCategory}
            onSelectArtistsCategory={setArtistsCategory}
          /></div>}
    {!isAir&&<section className="hz-orbit hz-world">

 <div className="hz-feature"><h1>{area}</h1><p>{currentTab==='tv'?'Выберите канал для просмотра на этой странице':'Откройте город на интерактивном глобусе'}</p></div>
 </section>}
 <div className="hz-body">

        {sharedStation && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-2xl bg-gradient-to-r from-violet-950/80 to-cyan-950/60 border border-violet-500/40 flex items-center gap-3">
            <button
              onClick={() => {
                playStation(sharedStation, [sharedStation]);
                setIsFullScreenOpen(true);
                setSharedStation(null);
              }}
              className="w-12 h-12 shrink-0 rounded-full bg-violet-400 text-zinc-950 flex items-center justify-center"
              aria-label="Слушать"
            >
              <Play className="w-6 h-6 fill-current ml-0.5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-violet-300">💚 Вам рекомендуют станцию</div>
              <div className="text-sm font-bold text-white truncate">{sharedStation.name}</div>
            </div>
            {appLink && (
              <a href={appLink} className="shrink-0 px-3 py-2 rounded-xl bg-zinc-900/80 border border-violet-500/40 text-[11px] font-bold text-violet-200">
                Открыть в приложении
              </a>
            )}
            <button onClick={() => setSharedStation(null)} className="p-2 text-zinc-400" aria-label="Закрыть">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {sharedPlaylist && appLink && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[67] px-4 py-2.5 rounded-2xl bg-zinc-900 border border-violet-500/40 shadow-2xl">
            <a href={appLink} className="text-xs font-bold text-violet-200">📱 Открыть в приложении OTTPrime</a>
          </div>
        )}
        {sharedPlaylist && <SharedPlaylistModal data={sharedPlaylist} onClose={() => setSharedPlaylist(null)} />}
        <ShareSheet />
        <AddToPlaylistModal />

        {notice && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 bg-violet-950/60 border border-violet-700/60 rounded-2xl text-xs text-violet-200 font-semibold">
            ✓ {notice}
          </div>
        )}

        {/* Error notification bar if stream error occurs */}
        {error && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 bg-red-950/60 border border-red-900/60 rounded-2xl flex items-center justify-between text-xs text-red-300">
            <span>{error}</span>
            <button
              onClick={clearError}
              className="text-red-400 hover:text-white underline font-medium ml-2"
            >
              Закрыть
            </button>
          </div>
        )}

        {/* Dynamic Page Views */}
        
        <UpdateBanner />

        <main className="flex-1 px-4 sm:px-6 py-6 max-w-7xl w-full mx-auto">
          {/* Active Combo Filters Banner: Country + Genre (hidden on webcams, tv, info, artists) */}
          {!(currentTab === 'webcams' || currentTab === 'tv' || currentTab === 'info' || currentTab === 'artists' || currentTab === 'apps' || currentTab === 'globe') &&
            (selectedCountry || (currentTab === 'genres' && activeGenreDetail)) && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-zinc-900/95 via-zinc-900/80 to-violet-950/40 border border-cyan-500/30 shadow-lg animate-fade-in mb-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-cyan-400 flex items-center gap-1.5 uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  Активные фильтры:
                </span>

                {selectedCountry && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-200 border border-cyan-400/40 shadow-sm">
                    <span>{getCountryFlag(selectedCountry)}</span>
                    <span>
                      Страна: {COUNTRIES.find((c) => c.code.toUpperCase() === selectedCountry.toUpperCase())?.name || selectedCountry}
                    </span>
                    <button
                      onClick={() => setSelectedCountry('')}
                      className="hover:text-white p-0.5 rounded ml-1 transition-colors"
                      title="Сбросить страну"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {currentTab === 'genres' && activeGenreDetail && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-violet-500/15 text-violet-200 border border-violet-400/40 shadow-sm">
                    <span>🎵 Жанр: {activeGenreDetail?.name}</span>
                    <button
                      onClick={handleBackToGenresList}
                      className="hover:text-white p-0.5 rounded ml-1 transition-colors"
                      title="Сбросить жанр"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>

              <button
                onClick={() => {
                  setSelectedCountry('');
                  handleBackToGenresList();
                }}
                className="px-3 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Сбросить всё</span>
              </button>
            </div>
          )}

          {/* TAB: POPULAR */}
          {currentTab === 'popular' && (
            <div className="flex flex-col gap-8">
              {/* Station Grid */}
              <div className="mt-2 scroll-mt-24" id="station-list">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-base font-bold text-white">
                    {selectedCountry
                      ? `${getCountryFlag(selectedCountry)} Станции: ${COUNTRIES.find((c) => c.code.toUpperCase() === selectedCountry.toUpperCase())?.name || selectedCountry}`
                      : 'В эфире по всему миру'}{' '}
                    <span className="text-zinc-400 font-semibold text-sm">({displayedStations.length})</span>
                  </span>
                  <ListFilters
                    country={selectedCountry}
                    onCountry={setSelectedCountry}
                    query={searchQuery}
                    onQuery={setSearchQuery}
                    onGenre={(g) => g && handleSelectGenre(g)}
                  />
                </div>

                <StationGrid
                  stations={displayedStations}
                  currentStation={currentStation}
                  isPlaying={isPlaying}
                  isLoading={isLoadingStations&&!displayedStations.length}
                  isFavorite={isFavorite}
                  onPlayStation={playStation}
                  onToggleFavorite={toggleFavorite}
                  onResetFilters={handleResetFilters}
                />
                {pager}
              </div><details className="receiver-extra"><summary>Подборки, жанры и недавние эфиры</summary><div className="flex flex-col gap-6">              <MobileHome
                title={settings.appTitle}
                featured={featured}
                currentStation={currentStation}
                isPlaying={isPlaying}
                isLoading={isAudioLoading}
                userCountry={userCountry}
                onPlayMain={handlePlayFirstStation}
                onTogglePlay={togglePlayPause}
                onOpenPlayer={() => setIsFullScreenOpen(true)}
                onRandom={handleRandom}
                onTrending={handleTrending}
                onMyCountry={handleMyCountry}
              />

              <MyPlaylist onGoFavorites={() => setCurrentTab('favorites')} />

              <CuratedSection />

              <RecordSpotlight />

              <ExclusiveSection />

              <ContinueListening />

              {/* Quick Horizontal Genre Carousel */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Жанровые коллекции OTTPrime</span>
                  </span>
                  <button
                    onClick={() => {
                      setCurrentTab('genres');
                      setActiveGenreDetail(null);
                    }}
                    className="text-xs font-semibold text-cyan-400 hover:underline transition-colors"
                  >
                    Все 30+ жанров →
                  </button>
                </div>
                <GenreBar
                  selectedGenreId={selectedGenre.id}
                  onSelectGenre={handleSelectGenre}
                  layout="carousel"
                />
              </div>

</div></details><div>
              </div>
            </div>
          )}

          {/* TAB: GENRES */}
          {currentTab === 'genres' && (
            <div className="flex flex-col gap-6">
              {!activeGenreDetail ? (
                <>
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                      <LayoutGrid className="w-6 h-6 text-cyan-400" />
                      <span>Категории и жанры</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                      Выберите жанр для мгновенного перехода к радиостанциям
                    </p>
                  </div>

                  {/* Full 12 Genres Grid */}
                  <GenreBar
                    selectedGenreId={selectedGenre.id}
                    onSelectGenre={handleSelectGenre}
                    layout="grid"
                  />
                </>
              ) : (
                /* Dedicated Genre Stations View with Back Button */
                <div className="flex flex-col gap-6 animate-fade-in">
                  {/* Genre Hero Banner */}
                  <div
                    className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r ${activeGenreDetail.gradient} shadow-2xl border border-cyan-500/30`}
                  >
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />

                    <div className="relative z-10 flex flex-col gap-4">
                      <button
                        onClick={handleBackToGenresList}
                        className="self-start px-3.5 py-1.5 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-xs font-semibold text-white flex items-center gap-1.5 transition-transform active:scale-95 border border-white/10"
                      >
                        <ArrowLeft className="w-4 h-4 text-cyan-400" />
                        <span>Назад ко всем жанрам</span>
                      </button>

                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div>
                          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                            {activeGenreDetail.name}
                          </h1>
                          <p className="text-sm text-zinc-200 mt-1 max-w-lg">
                            {activeGenreDetail.subTitle}
                          </p>
                        </div>

                        <span className="text-xs font-mono font-semibold px-3 py-1 bg-black/60 rounded-full text-cyan-300 self-start sm:self-auto border border-cyan-400/30">
                          {displayedStations.length} станций найдено
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Фильтры над списком: страна + другой жанр */}
                  <ListFilters
                    country={selectedCountry}
                    onCountry={setSelectedCountry}
                    query={searchQuery}
                    onQuery={setSearchQuery}
                    genreId={activeGenreDetail.id}
                    onGenre={(g) => (g ? handleSelectGenre(g) : (handleBackToGenresList(), setCurrentTab('popular')))}
                  />

                  {/* Stations in this genre */}
                  <StationGrid
                    stations={displayedStations}
                    currentStation={currentStation}
                    isPlaying={isPlaying}
                    isLoading={isLoadingStations}
                    isFavorite={isFavorite}
                    onPlayStation={playStation}
                    onToggleFavorite={toggleFavorite}
                    onResetFilters={handleResetFilters}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB: ARTISTS & BANDS (A-Z) & SOUNDTRACKS */}
          {currentTab === 'artists' && (
            <ArtistsView
              onToggleFavorite={toggleFavorite}
              isFavorite={isFavorite}
              initialCategory={artistsCategory}
              onCategoryChange={setArtistsCategory}
            />
          )}

          {/* TAB: SEARCH */}
          {currentTab === 'search' && (
            <div className="flex flex-col gap-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                  <Search className="w-6 h-6 text-cyan-400" />
                  <span>Поиск радиостанций</span>
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  {searchQuery
                    ? `Результаты по запросу: "${searchQuery}"`
                    : 'Поиск по названию станции в мировом каталоге Radio Browser'}
                </p>
              </div>

              <StationGrid
                stations={displayedStations}
                currentStation={currentStation}
                isPlaying={isPlaying}
                isLoading={isLoadingStations}
                isFavorite={isFavorite}
                onPlayStation={playStation}
                onToggleFavorite={toggleFavorite}
                emptyTitle="Ничего не найдено"
                emptySubtitle="Попробуйте изменить поисковое слово или фильтр страны"
                onResetFilters={handleResetFilters}
              />
                {pager}
            </div>
          )}

          {/* TAB: FAVORITES */}
          {currentTab === 'favorites' && (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                    <Heart className="w-6 h-6 text-theme-accent fill-theme-accent" />
                    <span>Избранные радиостанции</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                    Ваша персональная коллекция, сохранённая на этом устройстве
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-cyan-400 px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-full">
                  {favoritesCount} сохранено
                </span>
              </div>

              <StationGrid
                stations={displayedStations}
                currentStation={currentStation}
                isPlaying={isPlaying}
                isLoading={false}
                isFavorite={isFavorite}
                onPlayStation={playStation}
                onToggleFavorite={toggleFavorite}
                emptyTitle="В избранном пока пусто"
                emptySubtitle="Нажимайте на сердечко у любой радиостанции, чтобы добавить её в этот список"
                onResetFilters={handleResetFilters}
              />
            </div>
          )}

          {/* TAB: MOODS & ACTIVITIES */}
          {currentTab === 'moods' && (
            <MoodsView
              onToggleFavorite={toggleFavorite}
              isFavorite={isFavorite}
              selectedCountry={selectedCountry}
            />
          )}

          {/* TAB: WEBCAMS (LIVE CAMS) */}
          {currentTab === 'webcams' && (
            <WebcamsView />
          )}

          {/* TAB: LIVE TV (WORLD TELEVISION) */}
          {currentTab === 'tv' && (
            <LiveTVView />
          )}

          {/* TAB: HISTORY & TRACKS */}
          {currentTab === 'history' && (
            <HistoryView
              onToggleFavorite={toggleFavorite}
              isFavorite={isFavorite}
            />
          )}

          {/* TAB: PRO */}
          {currentTab === 'pro' && (
            <ProView
              isPro={settings.isPro}
              onTogglePro={togglePro}
              activeTheme={settings.activeTheme}
              onSelectTheme={setTheme}
            />
          )}

          {/* TAB: INFO & TELEGRAM */}
          {currentTab === 'apps' && <AppsView />}

          {currentTab === 'globe' && (
            <React.Suspense fallback={<div className="py-20 text-center text-zinc-400">Загружаем глобус…</div>}>
              {liteOn ? <LiteGeography /> : <GlobeView />}
            </React.Suspense>
          )}

          {currentTab === 'info' && (
            <InfoTelegramView
              telegramUrl={settings.telegramUrl}
              onOpenAdmin={isOwnerMode ? () => setIsAdminModalOpen(true) : undefined}
              onSuggestStation={() => setIsSupportOpen(true)}
            />
          )}
          {(currentTab === 'popular' || currentTab === 'info') && <PartnersBlock partners={settings.partners} />}

          <footer className="mt-12 pt-5 border-t border-zinc-900 text-[11px] text-zinc-500 flex flex-wrap gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} {settings.appTitle}</span>
            <a href="./privacy.html" className="hover:text-zinc-300 underline-offset-2 hover:underline">Политика конфиденциальности</a>
            <button onClick={() => setIsSupportOpen(true)} className="hover:text-zinc-300 underline-offset-2 hover:underline">Написать в поддержку</button>
            <span>Каталог станций: Radio Browser · laut.fm</span>
            <span>Эфиры принадлежат их правообладателям</span>
          </footer>
        </main>
      </div>

    </div>
      {/* Fixed Bottom Player */}
      <BottomPlayer
        isFavorite={currentStation ? isFavorite(currentStation.stationuuid) : false}
        onToggleFavorite={() => {
          if (currentStation) toggleFavorite(currentStation);
        }}
      />

      {/* Full-Screen Now Playing Modal */}
      <FullScreenPlayer
        isFavorite={currentStation ? isFavorite(currentStation.stationuuid) : false}
        onToggleFavorite={() => {
          if (currentStation) toggleFavorite(currentStation);
        }}
      />

      <BottomNav currentTab={currentTab} onSelectTab={jump} favoritesCount={favoritesCount}/>
      {/* Car Mode HUD Modal */}
      {isCarModeOpen && (
        <CarModeModal
          onClose={() => setIsCarModeOpen(false)}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          isFavorite={isFavorite}
        />
      )}

      {/* Equalizer & Audio FX Modal */}
      {isEqualizerOpen && nativeEngine && (
        <EqualizerModal onClose={() => setIsEqualizerOpen(false)} />
      )}

      {/* Stream Recorder Modal */}
      {isRecorderOpen && (
        <RecorderModal onClose={() => setIsRecorderOpen(false)} />
      )}

      {/* Radio Alarm Clock Modal */}
      {isAlarmOpen && (
        <AlarmModal
          onClose={() => setIsAlarmOpen(false)}
          favorites={favorites}
        />
      )}

      {/* Sleep Timer Preset Selector Modal */}
      <SleepTimerModal
        isOpen={isSleepModalOpen}
        onClose={() => setIsSleepModalOpen(false)}
      />

      {/* Admin Panel Modal */}
      <AdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        onResetLogo={resetLogo}
        customStations={customStations}
        onAddCustomStation={addCustomStation}
        onDeleteCustomStation={deleteCustomStation}
      />

      {/* Suggest Station Modal */}
      <SuggestStationModal
        isOpen={isSuggestModalOpen}
        onClose={() => setIsSuggestModalOpen(false)}
        telegramUrl={settings.telegramUrl}
      />

      {/* Sync Profile Modal */}
      {isSyncModalOpen && (
        <SyncModal onClose={() => setIsSyncModalOpen(false)} />
      )}

      {isSupportOpen && (
        <SupportModal onClose={() => setIsSupportOpen(false)} telegramUrl={settings.telegramUrl} contactEmail={settings.contactEmail} />
      )}

      {/* About & Changelog Modal */}
      {isAboutModalOpen && (
        <AboutModal onClose={() => setIsAboutModalOpen(false)} />
      )}
    </div>; 
}

export default function App() {
  return (
    <ErrorBoundary>
      <OTTPrimeSettingsProvider>
        <AudioProvider>
          <RadioApp />
        </AudioProvider>
      </OTTPrimeSettingsProvider>
    </ErrorBoundary>
  );
}
