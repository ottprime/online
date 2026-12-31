import { WindyCams } from './WindyCams';
import React, { useState, useEffect, useRef } from 'react';
import { WebcamCity, CityWeather } from '../types/radio';
import { WEBCAMS_DATA } from '../constants/webcams';
import { loadCatalog } from '../services/catalogService';
import { Globe3DCanvas } from './Globe3DCanvas';
import { fetchCityWeather } from '../services/weatherService';
import { useAudio } from '../context/AudioPlayerContext';
import { useOTTPrimeSettings } from '../context/OTTPrimeSettingsContext';
import { hiddenCountrySet } from '../utils/visibility';
import {
  Video,
  Globe,
  Radio,
  Play,
  Volume2,
  Maximize2,
  Sparkles,
  MapPin,
  Clock,
  CloudSun,
  Flame,
  Tv,
  Eye,
  RefreshCw,
  Compass,
  Search,
  List,
  LayoutGrid,
  ExternalLink,
  Layers,
  Check,
  Plus,
} from 'lucide-react';

interface WebcamsViewProps {
  onOpenStationSearch?: () => void;
  onOpenAdmin?: () => void;
}

export const WebcamsView: React.FC<WebcamsViewProps> = ({ onOpenAdmin }) => {
  const { currentStation, isPlaying, togglePlayPause } = useAudio();
  const { settings } = useOTTPrimeSettings();

  // Нерабочие ссылки (по ежедневной проверке) скрываем
  const [dead, setDead] = useState<Set<string>>(new Set());
  React.useEffect(() => {
    loadCatalog().then((c) => setDead(new Set(c.deadLinks)));
  }, []);

  const hiddenCams = hiddenCountrySet(settings, 'webcams');
  // Combine default and custom webcams from CMS
  const allWebcams: WebcamCity[] = [...(settings.customWebcams || []), ...WEBCAMS_DATA].filter(
    (c) => (!c.directPortalUrl || !dead.has(c.directPortalUrl)) && !hiddenCams.has((c.countryCode || '').toUpperCase())
  );

  const [selectedCity, setSelectedCity] = useState<WebcamCity>(allWebcams[0]);
  // View mode: table (compact row list), cards (grid), or globe (3D Canvas)
  const [viewMode, setViewMode] = useState<'globe' | 'cards' | 'table'>('table');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeCountryFilter, setActiveCountryFilter] = useState<string>('all');
  const [weather, setWeather] = useState<CityWeather | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [refreshKey, setRefreshKey] = useState(Date.now());
  const [autoRefreshActive, setAutoRefreshActive] = useState(true);
  const [mediaError, setMediaError] = useState(false);

  const playerRef = useRef<HTMLDivElement | null>(null);

  // Load live weather for selected city
  useEffect(() => {
    if(!selectedCity)return; setWeather(null);let isMounted = true;
    setIsLoadingWeather(true);

    fetchCityWeather(selectedCity.name.split('(')[0].trim(), selectedCity.countryCode)
      .then((data) => {
        if (isMounted) {
          setWeather(data);
          setIsLoadingWeather(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoadingWeather(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCity]);

  // Categories list
  const categories = [
    { id: 'all', label: 'Все камеры', icon: Globe },
    { id: 'city', label: 'Мегаполисы', icon: Flame },
    { id: 'beach', label: 'Пляжи и Курорты', icon: Sparkles },
    { id: 'landmark', label: 'Достопримечательности', icon: MapPin },
    { id: 'nature', label: 'Природа и Горы', icon: Compass },
    { id: 'space', label: 'Космос МКС', icon: Tv },
  ];

  // Extract unique countries
  const countries = ['all', ...Array.from(new Set(allWebcams.map((w) => w.country)))];

  // Filtered list
  const filteredWebcams = allWebcams.filter((w) => {
    const matchesCat = activeCategory === 'all' || w.category === activeCategory;
    const matchesCountry = activeCountryFilter === 'all' || w.country === activeCountryFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.tagline.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesCountry && matchesSearch;
  });

  // Камеры показываются на официальных сайтах — открываем их в новой вкладке
  const handleSelectCity = (city: WebcamCity) => {
    setSelectedCity(city);
    const url = city.directPortalUrl || city.streamUrl;
    if (url && /^https?:\/\//.test(url) && !/unsplash\.com/.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
  };


  const current=filteredWebcams.find(x=>x.id===selectedCity?.id)||filteredWebcams[0]
  const pts=React.useMemo(()=>filteredWebcams,[filteredWebcams.map(x=>x.id).join('|')])
  const pick=(city:WebcamCity)=>setSelectedCity(city)
  return <section className="orbit-directory">
    <WindyCams/>
    <div className="orbit-tools">
      <label><Search size={17}/><input aria-label="Город или страна" placeholder="Город или страна" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}/></label>
      <select value={activeCountryFilter} aria-label="Страна камеры" onChange={e=>setActiveCountryFilter(e.target.value)}>{countries.map(c=><option key={c} value={c}>{c==='all'?'Все страны':c}</option>)}</select>
      <div className="orbit-switch">{(['table','cards','globe'] as const).map((v,i)=><button key={v} aria-pressed={viewMode===v} onClick={()=>setViewMode(v)}>{['Список','Фото','Глобус'][i]}</button>)}</div>
    </div>
    <div className="orbit-filters">{categories.map(c=><button key={c.id} aria-pressed={activeCategory===c.id} onClick={()=>setActiveCategory(c.id)}>{c.label}</button>)}</div>
    {current&&viewMode==='globe'&&<div className="orbit-map">
      <Globe3DCanvas cities={pts} selectedCityId={current.id} onSelectCity={pick}/>
      <div className="orbit-place"><small>{current.country}　/　{current.lat.toFixed(2)}°　{current.lng.toFixed(2)}°</small><h2>{current.name}</h2><p>{current.tagline}</p>
      {selectedCity?.id===current.id&&weather&&<p>{weather.temp} °C · {weather.condition}</p>}
      <button onClick={()=>handleSelectCity(current)}>К трансляции ↗</button></div>
    </div>}
    <div className="orbit-caption"><b>Камеры · {filteredWebcams.length}</b><span>{viewMode==='cards'?'На обложках — фотографии городов. ':''}Эфир откроется на сайте камеры.</span></div>
    <div className={viewMode==='cards'?'orbit-photos':'orbit-rows'}>
    {filteredWebcams.map((city,i)=><button key={city.id} className="orbit-item" onClick={()=>viewMode==='globe'?pick(city):handleSelectCity(city)}>
      {viewMode==='cards'?<img loading="lazy" src={city.thumbnail} alt="" referrerPolicy="no-referrer"/>:<em>{String(i+1).padStart(2,'0')}</em>}
      <span><b>{city.name}</b><small>{city.country}　·　{categories.find(c=>c.id===city.category)?.label||city.category}</small></span>
      {viewMode==='globe'?<MapPin size={17}/>:<ExternalLink size={17}/>}
    </button>)}
    </div>
    {!current&&<button className="orbit-clear" onClick={()=>{setSearchQuery('');setActiveCategory('all');setActiveCountryFilter('all')}}>Нет совпадений · Сбросить фильтры</button>}
    {currentStation&&<button className="orbit-clear" onClick={togglePlayPause}>{isPlaying?'Пауза':'Слушать'} · {currentStation.name}</button>}
  </section>
}
