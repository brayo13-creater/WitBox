import React, { useMemo, useState } from 'react';
import {
  Search,
  Play,
  Heart,
  MessageCircle,
  Eye,
  ArrowRight,
  Plus,
  Smile,
  Image as ImageIcon,
  ShieldCheck,
  UserPlus,
  UserCheck,
} from 'lucide-react';
import {
  AdSettings,
  JokePost,
  MainTab,
  MemePost,
  UserPublic,
  VideoPost,
  WITBOX_CHANNELS,
} from '../types/witbox';
import { WitBoxLogo } from '../components/WitBoxLogo';
import { useAuth } from '../context/AuthContext';

interface HomeScreenProps {
  videos: VideoPost[];
  jokes: JokePost[];
  memes: MemePost[];
  creators: UserPublic[];
  loading: boolean;
  followingIds: Set<string>;
  adSettings: AdSettings | null;
  onNavigateTab: (tab: MainTab) => void;
  onOpenFeedChannel: (channel: string) => void;
  onOpenFeedVideo: (videoId: string) => void;
  onOpenCreator: (uid: string) => void;
  onToggleFollow: (uid: string) => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
}

export function HomeScreen({
  videos,
  jokes,
  memes,
  creators,
  loading,
  followingIds,
  adSettings,
  onNavigateTab,
  onOpenFeedChannel,
  onOpenFeedVideo,
  onOpenCreator,
  onToggleFollow,
  onOpenAuth,
  onOpenAdmin,
}: HomeScreenProps) {
  const { firebaseUser, profile, isAdmin } = useAuth();
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();

  const filteredVideos = useMemo(() => {
    const sorted = [...videos].sort((a, b) => b.likesCount + b.viewsCount - (a.likesCount + a.viewsCount));
    if (!q) return sorted.slice(0, 6);
    return sorted.filter(
      (v) =>
        v.caption.toLowerCase().includes(q) ||
        v.authorUsername.toLowerCase().includes(q) ||
        v.channel.toLowerCase().includes(q) ||
        v.hashtags.some((h) => h.toLowerCase().includes(q)),
    );
  }, [videos, q]);

  const filteredJokes = useMemo(() => {
    const sorted = [...jokes].sort((a, b) => b.likesCount - a.likesCount);
    if (!q) return sorted.slice(0, 4);
    return sorted.filter(
      (j) =>
        j.setup.toLowerCase().includes(q) ||
        j.punchline.toLowerCase().includes(q) ||
        j.category.toLowerCase().includes(q) ||
        j.authorUsername.toLowerCase().includes(q),
    );
  }, [jokes, q]);

  const filteredMemes = useMemo(() => {
    const sorted = [...memes].sort((a, b) => b.likesCount - a.likesCount);
    if (!q) return sorted.slice(0, 4);
    return sorted.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.authorUsername.toLowerCase().includes(q),
    );
  }, [memes, q]);

  const filteredCreators = useMemo(() => {
    const list = creators.filter((c) => c.uid !== firebaseUser?.uid);
    if (!q) return list.slice(0, 6);
    return list.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.bio.toLowerCase().includes(q),
    );
  }, [creators, firebaseUser?.uid, q]);

  const adMobActive = Boolean(adSettings?.adMobConnected && adSettings?.adMobApproved && adSettings?.bannerAdUnitId);

  return (
    <div className="min-h-screen bg-[#FAF9FC] pb-24">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <WitBoxLogo size="sm" />
          <div className="flex items-center gap-3 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#7542D6] hover:bg-[#F3EDFC] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                Admin
              </button>
            )}
            {firebaseUser && profile ? (
              <button
                type="button"
                onClick={() => onNavigateTab('you')}
                className="min-h-[40px] flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <img
                  src={profile.avatarUrl || '/src/assets/images/avatar_creator_1_1796722944276.jpg'}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover"
                />
                <span className="text-xs font-semibold text-slate-800 max-w-[96px] truncate hidden sm:inline">
                  @{profile.username}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-10">
        {/* Hero & Search Focal Anchor */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#7542D6] mb-2">
                Watch • Laugh • Share
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[#171224] tracking-tight leading-[1.12] [text-wrap:balance]">
                Comedy channels built for quick laughs, smart skits, and sharp memes.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-3 max-w-xl leading-relaxed">
                Explore curated humour channels, swipe into the vertical video Feed, or submit your own jokes and memes for free.
              </p>

              {/* Live Search */}
              <div className="mt-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search videos, jokes, memes, channels, or @creators..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-[#FAF9FC] text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#7542D6] transition-colors"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('feed')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Open Video Feed
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('create')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#7542D6]" />
                Create Content
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-900 relative min-h-[220px]">
            <img
              src="/src/assets/images/witbox_hero_spotlight_1796722941951.jpg"
              alt="Comedy creators filming a short skit for WitBox"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent p-5 flex flex-col justify-end">
              <p className="text-xs font-medium text-[#E0CFFF]">Curated Creator Spotlight</p>
              <p className="text-base font-bold text-white mt-0.5">
                Discover niche comedy channels without algorithmic noise
              </p>
            </div>
          </div>
        </section>

        {/* Niche Community Channels */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-[#171224]">Community Channels</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pick a comedy lane to jump straight into tailored clips</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenFeedChannel('All')}
              className="text-xs font-semibold text-[#7542D6] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Browse Feed <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {WITBOX_CHANNELS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onOpenFeedChannel(ch.id)}
                className="group text-left bg-white border border-slate-200 hover:border-[#7542D6]/50 rounded-2xl overflow-hidden transition-all cursor-pointer flex flex-col"
              >
                {ch.coverImage ? (
                  <div className="h-24 w-full overflow-hidden bg-slate-100">
                    <img
                      src={ch.coverImage}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="h-24 w-full bg-[#F3EDFC] px-4 flex items-end pb-3">
                    <span className="font-display font-bold text-lg text-[#7542D6]">{ch.name.split(' ')[0]}</span>
                  </div>
                )}
                <div className="p-3.5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#7542D6] transition-colors">
                      {ch.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">{ch.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* AdMob Banner Slot (Only shown when connected & approved by admin) */}
        {adMobActive && (
          <section aria-label="Advertisement" className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Advertisement</p>
              <p className="text-xs text-slate-600 mt-0.5">
                AdMob Banner Unit Configured ({adSettings?.bannerAdUnitId})
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono">AdMob</span>
          </section>
        )}

        {/* Trending Videos */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-[#171224]">Trending Videos</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('feed')}
              className="text-xs font-semibold text-[#7542D6] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Watch all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="aspect-[9/14] rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                {q ? 'No videos matched your search.' : 'No comedy videos published yet.'}
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Be the first creator to upload a short video clip to WitBox.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('create')}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#7542D6] text-white text-xs font-semibold hover:bg-[#5B2CB5] transition-colors cursor-pointer"
              >
                Upload a Video
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {filteredVideos.map((v) => (
                <div
                  key={v.id}
                  className="group relative aspect-[9/14] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200"
                >
                  <button
                    type="button"
                    onClick={() => onOpenFeedVideo(v.id)}
                    className="w-full h-full text-left cursor-pointer"
                  >
                    {v.mediaType === 'photo' ? (
                      <img
                        src={v.videoUrl}
                        alt={v.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <video
                        src={v.videoUrl}
                        poster={v.thumbnailUrl || undefined}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between text-[11px] text-white/90">
                        <span className="font-semibold tracking-wide">{v.category}</span>
                        <Play className="w-4 h-4 fill-white/80 text-white" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">{v.caption}</p>
                        <div className="flex items-center gap-2 text-[11px] text-white/80 mt-1.5 tabular-nums">
                          <span>@{v.authorUsername}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Eye className="w-3 h-3" /> {v.viewsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Popular Jokes + Trending Memes Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-[#171224]">Popular Jokes</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('jokes')}
                className="text-xs font-semibold text-[#7542D6] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                All jokes <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredJokes.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <Smile className="w-8 h-8 text-[#7542D6]/50 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">No jokes posted yet</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">Share a witty setup and punchline with the community.</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('jokes')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F3EDFC] text-[#7542D6] text-xs font-semibold hover:bg-[#E8DCFA] cursor-pointer"
                >
                  Open Jokes Section
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredJokes.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => onNavigateTab('jokes')}
                    className="w-full text-left bg-white border border-slate-200 hover:border-[#7542D6]/40 rounded-2xl p-4 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                      <span className="font-semibold text-[#7542D6]">{j.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>@{j.authorUsername}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-relaxed">{j.setup}</p>
                    {j.punchline && <p className="text-sm text-slate-600 mt-1">{j.punchline}</p>}
                    <div className="flex items-center gap-4 mt-3 text-xs text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" /> {j.likesCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5" /> {j.commentsCount}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-[#171224]">Trending Memes</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('memes')}
                className="text-xs font-semibold text-[#7542D6] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Meme grid <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredMemes.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <ImageIcon className="w-8 h-8 text-[#7542D6]/50 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">No memes uploaded yet</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">Drop the first reaction image or meme in the grid.</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('memes')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F3EDFC] text-[#7542D6] text-xs font-semibold hover:bg-[#E8DCFA] cursor-pointer"
                >
                  Open Memes Section
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filteredMemes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigateTab('memes')}
                    className="text-left bg-white border border-slate-200 hover:border-[#7542D6]/40 rounded-2xl overflow-hidden transition-colors cursor-pointer"
                  >
                    <img
                      src={m.imageUrl}
                      alt={m.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-cover bg-slate-100"
                    />
                    <div className="p-3">
                      <p className="text-xs font-bold text-slate-900 truncate">{m.title}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 tabular-nums">
                        <span className="truncate">@{m.authorUsername}</span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <Heart className="w-3 h-3" /> {m.likesCount}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recommended Creators */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-[#171224]">Recommended Creators</h2>
              <p className="text-xs text-slate-500 mt-0.5">Comedians, meme makers, and writers active on WitBox</p>
            </div>
          </div>

          {filteredCreators.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
              Creators will appear here as people join WitBox and publish comedy.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCreators.map((c) => {
                const isFollowing = followingIds.has(c.uid);
                return (
                  <div
                    key={c.uid}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCreator(c.uid)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <img
                        src={c.avatarUrl || '/src/assets/images/avatar_creator_2_1796722945087.jpg'}
                        alt={c.displayName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover bg-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{c.displayName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          @{c.username} · <span className="tabular-nums">{c.followersCount}</span> followers
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFollow(c.uid)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                        isFollowing
                          ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                          : 'bg-[#7542D6] text-white hover:bg-[#5B2CB5]'
                      }`}
                    >
                      {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
