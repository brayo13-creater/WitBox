import React, { useMemo, useState } from 'react';
import { Heart, MessageCircle, Share2, Flag, Plus, Image as ImageIcon, X, Trash2 } from 'lucide-react';
import { MemeCategory, MemePost } from '../types/witbox';
import { WitBoxLogo } from '../components/WitBoxLogo';
import { useAuth } from '../context/AuthContext';
import { deleteOwnContent, recordShare } from '../lib/witboxService';

interface MemesScreenProps {
  memes: MemePost[];
  loading: boolean;
  likedIds: Set<string>;
  onToggleLike: (memeId: string) => void;
  onOpenComments: (meme: MemePost) => void;
  onOpenCreator: (authorId: string) => void;
  onReportMeme: (memeId: string) => void;
  onShareRecorded: (memeId: string) => void;
  onDeleted: (memeId: string) => void;
  onOpenCreateMeme: () => void;
  onRequireAuth: (reason: string) => void;
}

const CATEGORIES: ('All' | MemeCategory)[] = [
  'All',
  'Relatable',
  'School',
  'Gaming & Tech',
  'Reactions',
  'Trending',
];

export function MemesScreen({
  memes,
  loading,
  likedIds,
  onToggleLike,
  onOpenComments,
  onOpenCreator,
  onReportMeme,
  onShareRecorded,
  onDeleted,
  onOpenCreateMeme,
  onRequireAuth,
}: MemesScreenProps) {
  const { firebaseUser, isVerified, isAdmin } = useAuth();
  const [category, setCategory] = useState<'All' | MemeCategory>('All');
  const [activeMeme, setActiveMeme] = useState<MemePost | null>(null);
  const [toast, setToast] = useState('');

  const filtered = useMemo(() => {
    if (category === 'All') return memes;
    return memes.filter((m) => m.category === category);
  }, [memes, category]);

  const handleShare = async (meme: MemePost) => {
    const shareUrl = `${window.location.origin}/?meme=${meme.id}`;
    try {
      const canShare = typeof navigator.share === 'function';
      if (canShare) {
        await navigator.share({ title: meme.title, text: meme.title, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setToast('Meme link copied to clipboard');
        setTimeout(() => setToast(''), 2200);
      }
      if (firebaseUser && isVerified) {
        await recordShare('meme', meme.id, canShare ? 'native' : 'copy');
        onShareRecorded(meme.id);
      }
    } catch {
      // Cancelled
    }
  };

  const handleDelete = async (id: string) => {
    await deleteOwnContent('meme', id);
    if (activeMeme?.id === id) setActiveMeme(null);
    onDeleted(id);
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] pb-24">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <WitBoxLogo size="sm" showWordmark={false} />
            <h1 className="text-lg font-bold text-[#171224]">Memes</h1>
          </div>
          <button
            type="button"
            onClick={onOpenCreateMeme}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Upload Meme
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {toast && (
          <div className="p-3 rounded-xl bg-[#171224] text-white text-xs font-medium text-center">
            {toast}
          </div>
        )}

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-[#7542D6] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-square rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <ImageIcon className="w-10 h-10 text-[#7542D6]/50 mx-auto mb-3" />
            <h2 className="text-base font-bold text-slate-900">
              {category === 'All' ? 'No memes uploaded yet' : `No memes in ${category} yet`}
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Upload a reaction image or original meme to start the grid.
            </p>
            <button
              type="button"
              onClick={onOpenCreateMeme}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-xs font-semibold cursor-pointer"
            >
              Upload First Meme
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((meme) => {
              const liked = likedIds.has(`meme_${meme.id}_${firebaseUser?.uid || ''}`);
              return (
                <article
                  key={meme.id}
                  className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCreator(meme.authorId)}
                        className="flex items-center gap-2 min-w-0 cursor-pointer"
                      >
                        <img
                          src={meme.authorAvatar || '/src/assets/images/avatar_creator_2_1796722945087.jpg'}
                          alt={meme.authorUsername}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0 text-left">
                          <p className="text-xs font-bold text-slate-900 truncate">@{meme.authorUsername}</p>
                          <p className="text-[11px] text-slate-500">
                            {meme.category}
                            {meme.isPromoted ? ' · Promoted' : ''}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onReportMeme(meme.id)}
                        aria-label="Report meme"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveMeme(meme)}
                      className="w-full block bg-slate-100 cursor-pointer overflow-hidden"
                    >
                      <img
                        src={meme.imageUrl}
                        alt={meme.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full aspect-square object-cover hover:scale-[1.02] transition-transform duration-300"
                      />
                    </button>

                    <div className="px-4 pt-3 pb-2">
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">{meme.title}</h3>
                      {meme.tags.length > 0 && (
                        <p className="text-xs text-slate-500 mt-1 flex flex-wrap gap-2">
                          {meme.tags.map((t) => (
                            <span key={t}>#{t}</span>
                          ))}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!firebaseUser) {
                            onRequireAuth('Sign in to like memes on WitBox.');
                            return;
                          }
                          onToggleLike(meme.id);
                        }}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer tabular-nums ${
                          liked
                            ? 'bg-[#7542D6] text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                        {meme.likesCount}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenComments(meme)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer tabular-nums"
                      >
                        <MessageCircle className="w-4 h-4" />
                        {meme.commentsCount}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleShare(meme)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer tabular-nums"
                    >
                      <Share2 className="w-4 h-4" />
                      {meme.sharesCount}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Lightbox Preview */}
      {activeMeme && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">@{activeMeme.authorUsername}</span>
              <div className="flex items-center gap-1">
                {(firebaseUser?.uid === activeMeme.authorId || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(activeMeme.id)}
                    aria-label="Delete meme"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveMeme(null)}
                  aria-label="Close meme view"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <img
              src={activeMeme.imageUrl}
              alt={activeMeme.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[65vh] object-contain bg-slate-950"
            />
            <div className="p-4 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900">{activeMeme.title}</p>
              <button
                type="button"
                onClick={() => {
                  const target = activeMeme;
                  setActiveMeme(null);
                  onOpenComments(target);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#7542D6] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Comments ({activeMeme.commentsCount})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
