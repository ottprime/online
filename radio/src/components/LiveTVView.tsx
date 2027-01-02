import { FEATURES } from '../utils/platform';
import { LiteImg } from './LiteImg';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Tv, Play, Search, AlertTriangle, Loader2, X } from 'lucide-react';
import { loadCatalog, CatalogTvChannel } from '../services/catalogService';
import { useAudio } from '../context/AudioPlayerContext';
import { useOTTPrimeSettings } from '../context/OTTPrimeSettingsContext';

import { hiddenCountrySet, tvChannelAllowed } from '../utils/visibility';









































const CATEGORY_RU: Record<string, string> = {
  general: 'Общие',
  sports:'Спортивные',animation:'Мультфильмы',entertainment:'Развлечения',family:'Семейные',
  movies:'Кино',series:'Сериалы',public:'Общественные',legislative:'Парламентские',classic:'Классика',
  comedy:'Юмор',auto:'Авто',shop:'Телемагазины',
  all: 'Все',
  news: 'Новости',
  music: 'Музыка',
  documentary: 'Документальные',
  science: 'Наука и космос',
  weather: 'Погода',
  travel: 'Путешествия',
  outdoor: 'Природа и экстрим',
  education: 'Образование',
  culture: 'Культура',
  kids: 'Детские',
  business: 'Бизнес',
  religious: 'Религия',
  lifestyle: 'Стиль жизни',
  cooking: 'Кулинария',
  sport: 'Спорт',
};

let regionNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(['ru'], { type: 'region' });
} catch {}
const countryName = (code: string) => {
  if (!code) return 'Мир';
  if (code === 'EU') return 'Европа';
  try {
    return regionNames?.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
};
const flag = (cc: string) =>
  cc && cc.length === 2 && cc !== 'EU' ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '🌍';

type Playable = CatalogTvChannel & { custom?: boolean };

export const LiveTVView: React.FC = () => {
  const { isPlaying, togglePlayPause } = useAudio();
  const { settings } = useOTTPrimeSettings();

  const [channels, setChannels] = useState<Playable[] | null>(null);
  const [category, setCategory] = useState('all');
  const [country, setCountry] = useState('');
  const [q, setQ] = useState('');
  const [current, setCurrent] = useState<Playable | null>(null);
  const [videoState, setVideoState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [shown, setShown] = useState(48);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<any>(null);

  useEffect(() => {
    loadCatalog().then((c) => {
      const custom: Playable[] = (settings.customTvChannels || [])
        .filter((ch) => ch.hlsStreamUrl)
        .map((ch) => ({
          id: ch.id,
          name: ch.name,
          country: ch.countryCode || '',
          categories: [ch.category],
          website: ch.officialSiteUrl || '',
          logo: '',
          stream: ch.hlsStreamUrl!,
          quality: '',
          custom: true,
        }));
      const all = [...custom, ...c.tv].filter(tvChannelAllowed);
      setChannels(all);






    });
  }, [settings.customTvChannels]);

  // Остановка видео при уходе со страницы
  useEffect(() => () => hlsRef.current?.destroy?.(), []);

  const activeRequest=useRef(0);
  const play = async (ch: Playable) => {
    const version=++activeRequest.current;
    setCurrent(ch);
    setVideoState('loading');
    if (isPlaying) togglePlayPause(); // радио на паузу, чтобы не было двух звуков
    requestAnimationFrame(()=>videoRef.current?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
    const video = videoRef.current;
    if (!video) return;
    hlsRef.current?.destroy?.();
    hlsRef.current = null;
    try {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = ch.stream; // Safari / iPhone — встроенная поддержка
      } else {
        const { default: Hls } = await import('hls.js');
        if (version!==activeRequest.current)return;
        if (!Hls.isSupported()) throw new Error('HLS not supported');
        const hls = new Hls({ maxBufferLength: 20, enableWorker:false });
        hlsRef.current = hls;
        hls.on(Hls.Events.ERROR, (_e: any, data: any) => {
          if (version===activeRequest.current && data?.fatal) setVideoState('error');
        });
        hls.loadSource(ch.stream);
        hls.attachMedia(video);
      }
      try {
        await video.play();
        if(version!==activeRequest.current)return;
        setVideoState('playing');
      } catch (err: any) {
        // Браузер запретил автозапуск — просто ждём нажатия ▶ в самом плеере
        if(version===activeRequest.current)setVideoState(err?.name === 'NotAllowedError' ? 'idle' : 'error');
      }
    } catch {
      setVideoState('error');
    }
  };

  const stop = () => {
    activeRequest.current++;
    hlsRef.current?.destroy?.();
    hlsRef.current = null;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
    setCurrent(null);
    setVideoState('idle');
  };

  const hiddenTv = useMemo(() => hiddenCountrySet(settings, 'tv'), [settings.hiddenCountries]);
  const list = (channels || []).filter((c) => !hiddenTv.has((c.country || '').toUpperCase()));
  const countries = useMemo(() => {
    const m = new Map<string, number>();
    list.forEach((c) => m.set(c.country, (m.get(c.country) || 0) + 1));
    return [...m.entries()].sort((a, b) => countryName(a[0]).localeCompare(countryName(b[0]), 'ru'));
  }, [list]);
  const categories = useMemo(() => {
    const set = new Set<string>();
    list.forEach((c) => c.categories.forEach((x) => CATEGORY_RU[x] && set.add(x)));
    return ['all', ...[...set].sort((a, b) => CATEGORY_RU[a].localeCompare(CATEGORY_RU[b], 'ru'))];
  }, [list]);

  const filtered = list.filter(
    (c) =>
      (category === 'all' || c.categories.includes(category)) &&
      (!country || c.country === country) &&
      (!q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()))
  );





  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border ${
      active ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40' : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
    }`;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div>
        <a href="https://ottprime.pages.dev/?player" className="text-sm font-bold text-amber-300">Мои плейлисты и программа передач</a>






      </div>

      {/* Встроенный плеер */}
      <div className={`${current ? '' : 'hidden'} rounded-3xl overflow-hidden border border-zinc-800 bg-black`}>
        <div className="relative aspect-video bg-black">
          <video ref={videoRef} className="w-full h-full" controls playsInline onPlaying={() => setVideoState('playing')} />
          {videoState === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center text-zinc-300 text-sm gap-2 pointer-events-none">
              <Loader2 className="w-5 h-5 animate-spin" /> Подключаемся к эфиру…
            </div>
          )}
          {videoState === 'error' && current && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center p-6 bg-black/85">
              <AlertTriangle className="w-8 h-8 text-amber-400" />
              <p className="text-sm text-zinc-200">Нет сигнала. Выберите другой канал или повторите попытку.</p><button className="text-amber-300 p-3" onClick={()=>play(current)}>Повторить</button>





            </div>
          )}
        </div>
        {current && (
          <div className="flex items-center gap-3 p-3 bg-zinc-950">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white truncate">{current.name}</div>
              <div className="text-[11px] text-zinc-400 truncate">
                {flag(current.country)} {countryName(current.country)} · {current.categories.map((c) => CATEGORY_RU[c]).filter(Boolean).join(', ')}
              </div>
            </div>





            <button onClick={stop} className="p-2 rounded-lg bg-zinc-800 text-zinc-200" title="Закрыть">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <strong>{channels ? "Смотреть здесь · "+list.length : "Загружаем эфиры…"}</strong>









      {/* Фильтры */}
      <div className="flex flex-col gap-2">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Название канала…"
            className="w-full bg-zinc-900 text-sm text-white pl-10 pr-4 py-2.5 rounded-2xl border border-zinc-800 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={chip(category === c)}>
              {CATEGORY_RU[c]}
            </button>
          ))}
        </div>
        {countries.length > 1 && (
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="self-start bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white px-3 py-2"
          >
            <option value="">🌍 Все страны</option>
            {countries.map(([cc, n]) => (
              <option key={cc} value={cc}>
                {flag(cc)} {countryName(cc)} ({n})
              </option>
            ))}
          </select>
        )}
      </div>

      {FEATURES.tvStreams && (
        <>
          {!channels ? (
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Загружаем список…
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-zinc-400">
              {list.length ? 'По этим фильтрам каналов нет.' : 'Обновите страницу или откройте свой плейлист в плеере.'}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filtered.slice(0, shown).map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => play(ch)}
                  className={`group text-left p-3 rounded-2xl border transition-colors ${
                    current?.id === ch.id ? 'bg-cyan-950/40 border-cyan-400/60' : 'bg-zinc-900/60 border-zinc-800 hover:bg-zinc-800/80'
                  }`}
                >
                  <div className="relative aspect-video rounded-xl bg-zinc-950 flex items-center justify-center overflow-hidden mb-2">
                    {false && ch.logo ? (
                      <LiteImg src={ch.logo} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-w-[70%] max-h-[70%] object-contain" />
                    ) : (
                      <Tv className="w-8 h-8 text-zinc-600" />
                    )}
                    <span className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-cyan-500 text-zinc-950 flex items-center justify-center opacity-90 group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white truncate">{ch.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {flag(ch.country)} {countryName(ch.country)}
                    {ch.quality ? ` · ${ch.quality}` : ''}
                  </div>
                </button>
              ))}
            </div>
          )}
          {filtered.length > shown && (
            <button onClick={() => setShown((n) => n + 48)} className="self-center px-5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200">
              Показать ещё ({filtered.length - shown})
            </button>
          )}
        </>
      )}


























      <p className="text-[11px] text-zinc-500 leading-relaxed">
        Трансляции принадлежат их правообладателям и показываются с их официальных публичных серверов. OTTPrime Radio не хранит и не
        ретранслирует видео. Каталог: iptv-org и Free-TV/IPTV. Заметили проблему с каналом — напишите нам в Telegram, мы уберём его.
      </p>
    </div>
  );
};