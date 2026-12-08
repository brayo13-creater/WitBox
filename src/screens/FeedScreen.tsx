import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  Eye,
  Music2,
  Play,
  Flag,
  UserPlus,
  UserCheck,
  Loader2,
  Plus,
} from 'lucide-react';
import {
  AdSettings,
  MusicTrack,
  SponsoredCampaign,
  VideoPost,
  WITBOX_CHANNELS,
} from '../types/witbox';
import { WitBoxLogo } from '../components/WitBoxLogo';
import { useAuth } from '../context/AuthContext';
import { recordShare, recordVideoView } from '../lib/witboxService';

interface FeedScreenProps {
  videos: VideoPost[];
  sponsoredCampaigns: SponsoredCampaign[];
  adSettings: AdSettings | null;
  loading: boolean;
  selectedChannel: string;
  initialVideoId: string | null;
  likedIds: Set<string>;
  followingIds: Set<string>;
  onSelectChannel: (channel: string) => void;
  onToggleLike: (videoId: string) => void;
  onToggleFollow: (authorId: string) => void;
  onOpenComments: (video: VideoPost) => void;
  onOpenCreator: (authorId: string) => void;
  onReportVideo: (videoId: string) => void;
  onShareRecorded: (videoId: string) => void;
  onViewRecorded: (videoId: string) => void;
  onNavigateCreate: () => void;
  onUseSound?: (track: MusicTrack) => void;
  onRequireAuth: (reason: string) => void;
}

type FeedEntry =
  | { kind: 'video'; item: VideoPost }
  | { kind: 'sponsored'; item: SponsoredCampaign }
  | { kind: 'admob'; id: string; unitId: string };

export function FeedScreen({
  videos,
  sponsoredCampaigns,
  adSettings,
  loading,
  selectedChannel,
  initialVideoId,
  likedIds,
  followingIds,
  onSelectChannel,
  onToggleLike,
  onToggleFollow,
  onOpenComments,
  onOpenCreator,
  onReportVideo,
  onShareRecorded,
  onViewRecorded,
  onNavigateCreate,
  onUseSound,
  onRequireAuth,
}: FeedScreenProps) {
  const { firebaseUser, isVerified } = useAuth();
  const [activeIndex, setActiveIndex] = useState(0);
  const [pausedMap, setPausedMap] = useState<Record<string, boolean>>({});
  const [bufferingMap, setBufferingMap] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState('');
  const viewedSessionRef = useRef<Set<string>>(new Set());
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const containerRef = useRef<HTMLDivElement | null>(null);

  const feedEntries: FeedEntry[] = useMemo(() => {
    const filtered =
      selectedChannel === 'All'
        ? videos
        : videos.filter((v) => v.channel === selectedChannel || v.category === selectedChannel);

    const list: FeedEntry[] = [];
    const adMobActive = Boolean(
      adSettings?.adMobConnected && adSettings?.adMobApproved && adSettings?.feedAdUnitId,
    );
    const interval = adSettings?.feedInterval || 6;

    let sponsorCursor = 0;
    filtered.forEach((v, idx) => {
      list.push({ kind: 'video', item: v });
      if ((idx + 1) % 4 === 0 && sponsorCursor < sponsoredCampaigns.length) {
        list.push({ kind: 'sponsored', item: sponsoredCampaigns[sponsorCursor] });
        sponsorCursor += 1;
      }
      if (adMobActive && (idx + 1) % interval === 0) {
        list.push({ kind: 'admob', id: `admob-${idx}`, unitId: adSettings!.feedAdUnitId });
      }
    });

    // If no organic videos yet but there is an active sponsored campaign, surface it cleanly
    if (filtered.length === 0 && sponsoredCampaigns.length > 0 && selectedChannel === 'All') {
      sponsoredCampaigns.forEach((c) => list.push({ kind: 'sponsored', item: c }));
    }

    return list;
  }, [videos, sponsoredCampaigns, adSettings, selectedChannel]);

  useEffect(() => {
    if (!initialVideoId || feedEntries.length === 0) return;
    const idx = feedEntries.findIndex((e) => e.kind === 'video' && e.item.id === initialVideoId);
    if (idx >= 0) {
      const el = cardRefs.current.get(idx);
      if (el) el.scrollIntoView({ behavior: 'auto' });
      setActiveIndex(idx);
    }
  }, [initialVideoId, feedEntries]);

  useEffect(() => {
    const rootEl = containerRef.current;
    if (!rootEl || feedEntries.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxStr = (entry.target as HTMLElement).dataset.feedIndex;
            const idx = idxStr ? Number(idxStr) : 0;
            setActiveIndex(idx);
          }
        });
      },
      { root: rootEl, threshold: [0.6] },
    );

    cardRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [feedEntries]);

  useEffect(() => {
    feedEntries.forEach((entry, idx) => {
      const key =
        entry.kind === 'video'
          ? entry.item.id
          : entry.kind === 'sponsored'
            ? `sp-${entry.item.id}`
            : '';
      if (!key) return;
      const vid = videoRefs.current.get(key);
      const aud = audioRefs.current.get(key);
      const isPhoto = entry.kind === 'video' && entry.item.mediaType === 'photo';
      if (!vid && !aud && !isPhoto) return;

      const hasExternalAudio = entry.kind === 'video' && Boolean(entry.item.audioPreviewUrl);
      const replaceOriginal = entry.kind === 'video' && Boolean(entry.item.audioReplaceOriginal);

      if (idx === activeIndex && !pausedMap[key]) {
        if (vid) {
          vid.muted = hasExternalAudio && replaceOriginal;
          vid.play().catch(() => {
            setPausedMap((p) => (p[key] ? p : { ...p, [key]: true }));
          });
        }
        if (aud) {
          aud.muted = false;
          aud.play().catch(() => {
            setPausedMap((p) => (p[key] ? p : { ...p, [key]: true }));
          });
        }
        if (entry.kind === 'video' && !viewedSessionRef.current.has(entry.item.id)) {
          viewedSessionRef.current.add(entry.item.id);
          recordVideoView(entry.item.id).then((counted) => {
            if (counted) onViewRecorded(entry.item.id);
          });
        }
      } else {
        if (vid) vid.pause();
        if (aud) aud.pause();
      }
    });
  }, [activeIndex, feedEntries, pausedMap, onViewRecorded]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  };

  const handleTogglePlay = (key: string, isPhoto = false) => {
    const vid = videoRefs.current.get(key);
    const aud = audioRefs.current.get(key);
    if (isPhoto || !vid) {
      const currentlyPaused = Boolean(pausedMap[key]);
      if (currentlyPaused) {
        setPausedMap((p) => ({ ...p, [key]: false }));
        if (aud) {
          aud.muted = false;
          aud.play().catch(() => {});
        }
      } else {
        setPausedMap((p) => ({ ...p, [key]: true }));
        if (aud) aud.pause();
      }
      return;
    }
    if (vid.paused) {
      setPausedMap((p) => ({ ...p, [key]: false }));
      vid.play().catch(() => {});
      if (aud) {
        aud.muted = false;
        aud.play().catch(() => {});
      }
    } else {
      setPausedMap((p) => ({ ...p, [key]: true }));
      vid.pause();
      if (aud) aud.pause();
    }
  };

  const handleShare = async (video: VideoPost) => {
    const shareUrl = `${window.location.origin}/?video=${video.id}`;
    try {
      const canShare = typeof navigator.share === 'function';
      if (canShare) {
        await navigator.share({
          title: `WitBox · @${video.authorUsername}`,
          text: video.caption,
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Video link copied to clipboard');
      }
      if (firebaseUser && isVerified) {
        await recordShare('video', video.id, canShare ? 'native' : 'copy');
        onShareRecorded(video.id);
      }
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div className="relative h-[calc(100dvh-4rem)] w-full bg-[#0D0916] text-white overflow-hidden flex flex-col items-center">
      {/* Top Floating Header: WitBox Logo at Top Centre + Channel Filter */}
      <div className="absolute top-0 left-0 right-0 z-20 bg-gradient-to-b from-black/75 via-black/35 to-transparent pt-3 pb-5 px-4 pointer-events-none">
        <div className="max-w-lg mx-auto flex flex-col items-center gap-2.5 pointer-events-auto">
          <div className="w-full flex items-center justify-center min-h-[40px]">
            <WitBoxLogo variant="light" size="sm" />
          </div>

          {/* Horizontal Channel Filter Row */}
          <div className="w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {['All', ...WITBOX_CHANNELS.map((c) => c.id)].map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => {
                  onSelectChannel(ch);
                  setActiveIndex(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedChannel === ch
                    ? 'bg-[#7542D6] text-white'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <div className="absolute top-24 z-30 px-4 py-2 rounded-xl bg-black/80 border border-white/15 text-xs font-medium text-white">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="flex-1 w-full max-w-[440px] flex flex-col items-center justify-center gap-3 px-6">
          <Loader2 className="w-8 h-8 text-[#C8AEFF] animate-spin" />
          <p className="text-sm text-white/75">Loading WitBox Feed...</p>
        </div>
      ) : feedEntries.length === 0 ? (
        <div className="flex-1 w-full max-w-md flex flex-col items-center justify-center text-center px-6">
          <div className="w-14 h-14 rounded-2xl bg-[#7542D6]/25 border border-[#7542D6]/40 flex items-center justify-center mb-4">
            <Play className="w-7 h-7 text-[#C8AEFF]" />
          </div>
          <h2 className="text-xl font-bold text-white">
            {selectedChannel === 'All' ? 'No videos in the Feed yet' : `No videos in ${selectedChannel}`}
          </h2>
          <p className="text-sm text-white/70 mt-1.5 mb-6 leading-relaxed">
            Upload a short comedy clip, skit, or funny moment to kick off this channel.
          </p>
          <button
            type="button"
            onClick={onNavigateCreate}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Upload a Video
          </button>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-full overflow-y-auto snap-y snap-mandatory no-scrollbar"
        >
          {feedEntries.map((entry, idx) => {
            if (entry.kind === 'admob') {
              return (
                <div
                  key={entry.id}
                  data-feed-index={idx}
                  ref={(el) => {
                    if (el) cardRefs.current.set(idx, el);
                    else cardRefs.current.delete(idx);
                  }}
                  className="h-full w-full snap-start flex items-center justify-center p-4"
                >
                  <div className="w-full max-w-[440px] h-[82%] rounded-2xl border border-white/15 bg-[#1B142B] p-6 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-semibold uppercase tracking-widest text-[#C8AEFF] mb-2">
                      Advertisement
                    </span>
                    <h3 className="text-lg font-bold text-white">Google AdMob Native Feed Placement</h3>
                    <p className="text-xs text-white/70 mt-2 max-w-xs">
                      Connected Unit ID: <span className="font-mono">{entry.unitId}</span>
                    </p>
                  </div>
                </div>
              );
            }

            if (entry.kind === 'sponsored') {
              const sp = entry.item;
              const key = `sp-${sp.id}`;
              return (
                <div
                  key={key}
                  data-feed-index={idx}
                  ref={(el) => {
                    if (el) cardRefs.current.set(idx, el);
                    else cardRefs.current.delete(idx);
                  }}
                  className="h-full w-full snap-start flex items-center justify-center relative"
                >
                  <div className="relative w-full h-full max-w-[460px] bg-black overflow-hidden">
                    <video
                      ref={(el) => {
                        if (el) videoRefs.current.set(key, el);
                        else videoRefs.current.delete(key);
                      }}
                      src={sp.videoUrl}
                      loop
                      playsInline
                      onClick={() => handleTogglePlay(key)}
                      className="w-full h-full object-cover cursor-pointer"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 pt-20 pointer-events-none">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#C8AEFF]">
                        Sponsored · {sp.advertiserName}
                      </p>
                      <h3 className="text-base font-bold text-white mt-1">{sp.campaignTitle}</h3>
                      <p className="text-sm text-white/90 mt-1 leading-snug">{sp.caption}</p>
                    </div>
                  </div>
                </div>
              );
            }

            const video = entry.item;
            const liked = likedIds.has(`video_${video.id}_${firebaseUser?.uid || ''}`);
            const following = followingIds.has(video.authorId);
            const isSelf = firebaseUser?.uid === video.authorId;
            const isPaused = Boolean(pausedMap[video.id]);
            const isBuffering = Boolean(bufferingMap[video.id]);

            return (
              <div
                key={video.id}
                data-feed-index={idx}
                ref={(el) => {
                  if (el) cardRefs.current.set(idx, el);
                  else cardRefs.current.delete(idx);
                }}
                className="h-full w-full snap-start flex items-center justify-center relative"
              >
                <div className="relative w-full h-full max-w-[460px] bg-black overflow-hidden">
                  {video.mediaType === 'photo' ? (
                    <img
                      src={video.videoUrl}
                      alt={video.caption}
                      referrerPolicy="no-referrer"
                      onClick={() => handleTogglePlay(video.id, true)}
                      className="w-full h-full object-contain bg-black cursor-pointer"
                    />
                  ) : (
                    <video
                      ref={(el) => {
                        if (el) videoRefs.current.set(video.id, el);
                        else videoRefs.current.delete(video.id);
                      }}
                      src={video.videoUrl}
                      poster={video.thumbnailUrl || undefined}
                      loop
                      playsInline
                      preload="metadata"
                      muted={Boolean(video.audioPreviewUrl && video.audioReplaceOriginal)}
                      onWaiting={() => setBufferingMap((b) => ({ ...b, [video.id]: true }))}
                      onCanPlay={() => setBufferingMap((b) => ({ ...b, [video.id]: false }))}
                      onClick={() => handleTogglePlay(video.id)}
                      className="w-full h-full object-cover cursor-pointer"
                    />
                  )}
                  {video.audioPreviewUrl && (
                    <audio
                      ref={(el) => {
                        if (el) audioRefs.current.set(video.id, el);
                        else audioRefs.current.delete(video.id);
                      }}
                      src={video.audioPreviewUrl}
                      loop
                      preload="metadata"
                    />
                  )}

                  {/* Buffering / Paused Center Indicator */}
                  {isBuffering && video.mediaType !== 'photo' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-12 h-12 rounded-full bg-black/55 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 text-white animate-spin" />
                      </div>
                    </div>
                  )}
                  {isPaused && (!isBuffering || video.mediaType === 'photo') && (
                    <div
                      onClick={() => handleTogglePlay(video.id, video.mediaType === 'photo')}
                      className="absolute inset-0 flex items-center justify-center cursor-pointer"
                    >
                      <div className="w-14 h-14 rounded-full bg-black/50 border border-white/20 flex items-center justify-center">
                        <Play className="w-7 h-7 text-white fill-white ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Bottom Contrast Scrim & Metadata */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-24 pb-5 pl-4 pr-18 pointer-events-none">
                    <div className="pointer-events-auto space-y-2">
                      <div className="flex items-center gap-2 text-xs text-white/90 font-semibold tracking-wide">
                        <span className="text-[#D4BFFF]">{video.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-white/80">{video.channel}</span>
                        {video.isPromoted && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300">Promoted</span>
                          </>
                        )}
                      </div>

                      {/* Creator Row */}
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenCreator(video.authorId)}
                          className="flex items-center gap-2 min-w-0 cursor-pointer"
                        >
                          <img
                            src={video.authorAvatar || '/src/assets/images/avatar_creator_1_1796722944276.jpg'}
                            alt={video.authorUsername}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-white/30 bg-slate-800 shrink-0"
                          />
                          <span className="text-sm font-bold text-white truncate">@{video.authorUsername}</span>
                        </button>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => onToggleFollow(video.authorId)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              following
                                ? 'bg-white/20 text-white hover:bg-white/30'
                                : 'bg-[#7542D6] text-white hover:bg-[#5B2CB5]'
                            }`}
                          >
                            {following ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                            {following ? 'Following' : 'Follow'}
                          </button>
                        )}
                      </div>

                      <p className="text-sm text-white leading-snug line-clamp-3">{video.caption}</p>

                      {video.hashtags.length > 0 && (
                        <p className="text-xs text-[#D4BFFF] flex flex-wrap gap-x-2 gap-y-1">
                          {video.hashtags.map((tag) => (
                            <span key={tag}>#{tag}</span>
                          ))}
                        </p>
                      )}

                      <div className="flex items-center gap-2 text-xs text-white/90 pt-0.5">
                        {video.audioCoverUrl ? (
                          <img
                            src={video.audioCoverUrl}
                            alt={video.audioTitle}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-full object-cover border border-white/40 shrink-0"
                          />
                        ) : (
                          <Music2 className="w-3.5 h-3.5 shrink-0 text-[#D4BFFF]" />
                        )}
                        {video.audioPreviewUrl && onUseSound ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUseSound({
                                id: `sound_${video.id}`,
                                title: video.audioTitle.split(' — ')[0] || video.audioTitle,
                                artist: video.audioArtist || 'Artist',
                                album: '',
                                coverUrl: video.audioCoverUrl || '',
                                previewUrl: video.audioPreviewUrl!,
                                durationSec: 30,
                                genre: '',
                              })
                            }
                            className="truncate hover:underline cursor-pointer text-left"
                            title="Use this sound in your video"
                          >
                            {video.audioTitle || 'Original WitBox Audio'}
                          </button>
                        ) : (
                          <span className="truncate">{video.audioTitle || 'Original WitBox Audio'}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Action Stack */}
                  <div className="absolute right-2.5 bottom-6 flex flex-col items-center gap-3.5 z-10">
                    <button
                      type="button"
                      onClick={() => {
                        if (!firebaseUser) {
                          onRequireAuth('Sign in to like videos on WitBox.');
                          return;
                        }
                        onToggleLike(video.id);
                      }}
                      aria-label={liked ? 'Unlike video' : 'Like video'}
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer group"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform group-active:scale-90 ${
                          liked ? 'bg-[#7542D6] text-white' : 'bg-black/45 text-white border border-white/15'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                      </span>
                      <span className="text-xs font-semibold tabular-nums drop-shadow">{video.likesCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenComments(video)}
                      aria-label="Open comments"
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/45 border border-white/15 flex items-center justify-center">
                        <MessageCircle className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-semibold tabular-nums drop-shadow">{video.commentsCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShare(video)}
                      aria-label="Share video"
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/45 border border-white/15 flex items-center justify-center">
                        <Share2 className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-semibold tabular-nums drop-shadow">{video.sharesCount}</span>
                    </button>

                    <div className="flex flex-col items-center gap-0.5 text-white/90" title="Views">
                      <Eye className="w-4 h-4" />
                      <span className="text-[11px] font-medium tabular-nums">{video.viewsCount}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onReportVideo(video.id)}
                      aria-label="Report video"
                      className="min-w-[40px] min-h-[40px] rounded-full bg-black/40 hover:bg-black/65 flex items-center justify-center text-white/80 cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
