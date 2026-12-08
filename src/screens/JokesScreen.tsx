import React, { useMemo, useState } from 'react';
import { Heart, MessageCircle, Share2, Flag, Plus, Smile, Trash2 } from 'lucide-react';
import { JokeCategory, JokePost } from '../types/witbox';
import { WitBoxLogo } from '../components/WitBoxLogo';
import { useAuth } from '../context/AuthContext';
import { deleteOwnContent, recordShare } from '../lib/witboxService';

interface JokesScreenProps {
  jokes: JokePost[];
  loading: boolean;
  likedIds: Set<string>;
  onToggleLike: (jokeId: string) => void;
  onOpenComments: (joke: JokePost) => void;
  onOpenCreator: (authorId: string) => void;
  onReportJoke: (jokeId: string) => void;
  onShareRecorded: (jokeId: string) => void;
  onDeleted: (jokeId: string) => void;
  onOpenCreateJoke: () => void;
  onRequireAuth: (reason: string) => void;
}

const CATEGORIES: ('All' | JokeCategory)[] = [
  'All',
  'General Humour',
  'School Humour',
  'Everyday Life',
  'Work & Tech',
  'One-Liners',
];

export function JokesScreen({
  jokes,
  loading,
  likedIds,
  onToggleLike,
  onOpenComments,
  onOpenCreator,
  onReportJoke,
  onShareRecorded,
  onDeleted,
  onOpenCreateJoke,
  onRequireAuth,
}: JokesScreenProps) {
  const { firebaseUser, isVerified, isAdmin } = useAuth();
  const [category, setCategory] = useState<'All' | JokeCategory>('All');
  const [toast, setToast] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (category === 'All') return jokes;
    return jokes.filter((j) => j.category === category);
  }, [jokes, category]);

  const handleShare = async (joke: JokePost) => {
    const shareText = joke.punchline ? `${joke.setup}\n\n${joke.punchline} — @${joke.authorUsername} on WitBox` : `${joke.setup} — @${joke.authorUsername} on WitBox`;
    try {
      const canShare = typeof navigator.share === 'function';
      if (canShare) {
        await navigator.share({ title: 'WitBox Joke', text: shareText });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setToast('Joke copied to clipboard');
        setTimeout(() => setToast(''), 2200);
      }
      if (firebaseUser && isVerified) {
        await recordShare('joke', joke.id, canShare ? 'native' : 'copy');
        onShareRecorded(joke.id);
      }
    } catch {
      // Cancelled
    }
  };

  const handleDelete = async (id: string) => {
    await deleteOwnContent('joke', id);
    setConfirmDeleteId(null);
    onDeleted(id);
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] pb-24">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <WitBoxLogo size="sm" showWordmark={false} />
            <h1 className="text-lg font-bold text-[#171224]">Jokes</h1>
          </div>
          <button
            type="button"
            onClick={onOpenCreateJoke}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Submit Joke
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {toast && (
          <div className="p-3 rounded-xl bg-[#171224] text-white text-xs font-medium text-center">
            {toast}
          </div>
        )}

        {/* Category Filter */}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <Smile className="w-10 h-10 text-[#7542D6]/50 mx-auto mb-3" />
            <h2 className="text-base font-bold text-slate-900">
              {category === 'All' ? 'No jokes submitted yet' : `No jokes in ${category} yet`}
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Got a sharp observation or classic setup? Share it with the WitBox community.
            </p>
            <button
              type="button"
              onClick={onOpenCreateJoke}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-xs font-semibold cursor-pointer"
            >
              Write the First Joke
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((joke) => {
              const liked = likedIds.has(`joke_${joke.id}_${firebaseUser?.uid || ''}`);
              const canDelete = firebaseUser?.uid === joke.authorId || isAdmin;
              return (
                <article
                  key={joke.id}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <button
                        type="button"
                        onClick={() => onOpenCreator(joke.authorId)}
                        className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                      >
                        <img
                          src={joke.authorAvatar || '/src/assets/images/avatar_creator_1_1796722944276.jpg'}
                          alt={joke.authorUsername}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0 text-left">
                          <p className="text-xs font-bold text-slate-900 truncate">@{joke.authorUsername}</p>
                          <p className="text-[11px] text-slate-500">
                            {joke.category}
                            {joke.isPromoted ? ' · Promoted' : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1">
                        {canDelete && (
                          confirmDeleteId === joke.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(joke.id)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg text-[11px] text-slate-500 hover:bg-slate-100 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(joke.id)}
                              aria-label="Delete joke"
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          onClick={() => onReportJoke(joke.id)}
                          aria-label="Report joke"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-[15px] font-semibold text-[#171224] leading-relaxed">{joke.setup}</p>
                    {joke.punchline && (
                      <p className="text-sm text-[#5B2CB5] font-medium mt-2.5 leading-relaxed bg-[#F3EDFC]/70 rounded-xl px-3.5 py-2.5">
                        {joke.punchline}
                      </p>
                    )}

                    {joke.tags.length > 0 && (
                      <p className="text-xs text-slate-500 mt-3 flex flex-wrap gap-2">
                        {joke.tags.map((t) => (
                          <span key={t}>#{t}</span>
                        ))}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!firebaseUser) {
                            onRequireAuth('Sign in to like jokes on WitBox.');
                            return;
                          }
                          onToggleLike(joke.id);
                        }}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer tabular-nums ${
                          liked
                            ? 'bg-[#7542D6] text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                        {joke.likesCount}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenComments(joke)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer tabular-nums"
                      >
                        <MessageCircle className="w-4 h-4" />
                        {joke.commentsCount}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleShare(joke)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer tabular-nums"
                    >
                      <Share2 className="w-4 h-4" />
                      {joke.sharesCount}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
