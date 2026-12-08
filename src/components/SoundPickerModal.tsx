import React, { useEffect, useRef, useState } from 'react';
import { X, Search, Music2, Play, Pause, Check, Loader2 } from 'lucide-react';
import { MusicTrack } from '../types/witbox';

interface SoundPickerModalProps {
  open: boolean;
  selectedTrack: MusicTrack | null;
  onSelectTrack: (track: MusicTrack | null) => void;
  onClose: () => void;
}

const SOUND_CATEGORIES = [
  'Trending',
  'Afrobeats',
  'Hip-Hop',
  'Pop',
  'Comedy',
  'Dance',
  'R&B',
  'Latin',
  'Rock',
];

export function SoundPickerModal({
  open,
  selectedTrack,
  onSelectTrack,
  onClose,
}: SoundPickerModalProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Trending');
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    if (!open) {
      stopAudio();
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [open]);

  const loadTrending = async (category: string) => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/music/trending?category=${encodeURIComponent(category)}`);
      const data = (await resp.json()) as { tracks?: MusicTrack[]; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not load global tracks.');
      setTracks(data.tracks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sounds.');
    } finally {
      setLoading(false);
    }
  };

  const runSearch = async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) {
      await loadTrending(activeCategory);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/music/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as { tracks?: MusicTrack[]; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Search failed.');
      setTracks(data.tracks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search global songs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (!query.trim()) {
      loadTrending(activeCategory);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeCategory]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const timer = setTimeout(() => {
      runSearch(trimmed);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open]);

  if (!open) return null;

  const toggleAudition = (track: MusicTrack) => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setPlayingId(null);
    }
    const audio = audioRef.current;
    if (playingId === track.id) {
      audio.pause();
      setPlayingId(null);
      return;
    }
    audio.src = track.previewUrl;
    audio.play().catch(() => {});
    setPlayingId(track.id);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sound-picker-title"
    >
      <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F3EDFC] text-[#7542D6] flex items-center justify-center">
              <Music2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="sound-picker-title" className="text-base font-bold text-slate-900">
                Add Global Sound
              </h2>
              <p className="text-[11px] text-slate-500">Search songs from artists across the world</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAudio();
              onClose();
            }}
            aria-label="Close sound picker"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Genre Tabs */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query);
            }}
            className="relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) {
                  loadTrending(activeCategory);
                }
              }}
              placeholder="Search any song, artist, or genre worldwide..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-[#FAF9FC] text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#7542D6]"
            />
          </form>

          {!query.trim() && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {SOUND_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#7542D6] text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Track List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {selectedTrack && (
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onSelectTrack(null);
                onClose();
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 text-left flex items-center justify-between cursor-pointer mb-2"
            >
              <span>Use Original Video Audio instead</span>
              <span className="text-slate-400">Reset</span>
            </button>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 text-[#7542D6] animate-spin" />
              <p className="text-xs">Searching global music catalog...</p>
            </div>
          ) : error ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-xs text-red-600">{error}</p>
              <button
                type="button"
                onClick={() => (query.trim() ? runSearch(query) : loadTrending(activeCategory))}
                className="px-4 py-2 rounded-xl bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
              >
                Try Again
              </button>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-slate-800">No songs matched "{query}"</p>
              <p className="text-xs text-slate-500 mt-1">Try another artist name, track title, or genre.</p>
            </div>
          ) : (
            tracks.map((track) => {
              const isPlaying = playingId === track.id;
              const isSelected = selectedTrack?.id === track.id;
              return (
                <div
                  key={track.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'border-[#7542D6] bg-[#F3EDFC]/60'
                      : 'border-slate-200/80 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleAudition(track)}
                      aria-label={isPlaying ? `Pause ${track.title}` : `Preview ${track.title}`}
                      className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-900 shrink-0 group cursor-pointer"
                    >
                      {track.coverUrl ? (
                        <img
                          src={track.coverUrl}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-85"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#7542D6]/20">
                          <Music2 className="w-5 h-5 text-[#7542D6]" />
                        </div>
                      )}
                      <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{track.title}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {track.artist}
                        {track.genre ? ` · ${track.genre}` : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      onSelectTrack(track);
                      onClose();
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#5B2CB5] text-white'
                        : 'bg-[#7542D6] hover:bg-[#5B2CB5] text-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    {isSelected ? 'Selected' : 'Use'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
