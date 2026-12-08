import React, { useEffect, useState } from 'react';
import { X, UserPlus, UserCheck, Eye, Heart, Play } from 'lucide-react';
import { JokePost, MemePost, UserPublic, VideoPost } from '../types/witbox';
import { fetchUserContent, fetchUserProfile, toggleFollow } from '../lib/witboxService';
import { useAuth } from '../context/AuthContext';

interface CreatorModalProps {
  creatorId: string | null;
  followingIds: Set<string>;
  onToggleFollowLocal: (uid: string, nowFollowing: boolean) => void;
  onClose: () => void;
  onOpenFeedVideo: (videoId: string) => void;
  onRequireAuth: (reason: string) => void;
}

export function CreatorModal({
  creatorId,
  followingIds,
  onToggleFollowLocal,
  onClose,
  onOpenFeedVideo,
  onRequireAuth,
}: CreatorModalProps) {
  const { firebaseUser, isVerified } = useAuth();
  const [creator, setCreator] = useState<UserPublic | null>(null);
  const [content, setContent] = useState<{ videos: VideoPost[]; jokes: JokePost[]; memes: MemePost[] }>({
    videos: [],
    jokes: [],
    memes: [],
  });
  const [loading, setLoading] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);
  const [tab, setTab] = useState<'videos' | 'jokes' | 'memes'>('videos');

  useEffect(() => {
    if (!creatorId) return;
    let active = true;
    setLoading(true);
    Promise.all([fetchUserProfile(creatorId), fetchUserContent(creatorId)])
      .then(([profileData, contentData]) => {
        if (!active) return;
        setCreator(profileData);
        setContent({
          videos: contentData.videos.filter((v) => v.status === 'published'),
          jokes: contentData.jokes.filter((j) => j.status === 'published'),
          memes: contentData.memes.filter((m) => m.status === 'published'),
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [creatorId]);

  if (!creatorId) return null;

  const isFollowing = followingIds.has(creatorId);
  const isSelf = firebaseUser?.uid === creatorId;

  const handleFollow = async () => {
    if (!firebaseUser) {
      onRequireAuth('Sign in to follow creators on WitBox.');
      return;
    }
    if (!isVerified) return;
    setBusyFollow(true);
    try {
      const nowFollowing = await toggleFollow(creatorId, isFollowing);
      onToggleFollowLocal(creatorId, nowFollowing);
      setCreator((prev) =>
        prev
          ? {
              ...prev,
              followersCount: Math.max(0, prev.followersCount + (nowFollowing ? 1 : -1)),
            }
          : prev,
      );
    } finally {
      setBusyFollow(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[88vh] flex flex-col shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Creator Profile</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creator profile"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading || !creator ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading creator profile...</div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100">
                <img
                  src={creator.avatarUrl || '/src/assets/images/avatar_creator_1_1796722944276.jpg'}
                  alt={creator.displayName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover bg-slate-100"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-lg font-bold text-slate-900 truncate">{creator.displayName}</h4>
                  <p className="text-xs text-slate-500">@{creator.username}</p>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{creator.bio}</p>
                  <div className="flex items-center gap-4 mt-2.5 text-xs text-slate-600 tabular-nums">
                    <span>
                      <strong className="text-slate-900">{creator.followersCount}</strong> followers
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-slate-900">{creator.followingCount}</strong> following
                    </span>
                  </div>
                </div>
                {!isSelf && (
                  <button
                    type="button"
                    disabled={busyFollow}
                    onClick={handleFollow}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                      isFollowing
                        ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                        : 'bg-[#7542D6] text-white hover:bg-[#5B2CB5]'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl my-4">
                {(['videos', 'jokes', 'memes'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                      tab === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t} ({content[t].length})
                  </button>
                ))}
              </div>

              {tab === 'videos' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {content.videos.length === 0 ? (
                    <p className="col-span-full py-8 text-center text-xs text-slate-500">No published videos yet.</p>
                  ) : (
                    content.videos.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenFeedVideo(v.id);
                        }}
                        className="group relative aspect-[9/14] rounded-xl overflow-hidden bg-slate-900 text-left cursor-pointer"
                      >
                        {v.mediaType === 'photo' ? (
                          <img
                            src={v.videoUrl}
                            alt={v.caption}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <video
                            src={v.videoUrl}
                            poster={v.thumbnailUrl || undefined}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent p-2.5 flex flex-col justify-between">
                          <span className="self-end w-7 h-7 rounded-full bg-black/40 text-white flex items-center justify-center">
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </span>
                          <div>
                            <p className="text-xs text-white line-clamp-2 font-medium">{v.caption}</p>
                            <p className="text-[11px] text-white/75 mt-1 flex items-center gap-1 tabular-nums">
                              <Eye className="w-3 h-3" /> {v.viewsCount}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {tab === 'jokes' && (
                <div className="space-y-3">
                  {content.jokes.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">No published jokes yet.</p>
                  ) : (
                    content.jokes.map((j) => (
                      <div key={j.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                        <p className="text-xs text-slate-500 mb-1">{j.category}</p>
                        <p className="text-sm font-semibold text-slate-900">{j.setup}</p>
                        {j.punchline && <p className="text-sm text-[#5B2CB5] mt-1 font-medium">{j.punchline}</p>}
                        <p className="text-xs text-slate-500 mt-2 flex items-center gap-1 tabular-nums">
                          <Heart className="w-3.5 h-3.5" /> {j.likesCount}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'memes' && (
                <div className="grid grid-cols-2 gap-3">
                  {content.memes.length === 0 ? (
                    <p className="col-span-full py-8 text-center text-xs text-slate-500">No published memes yet.</p>
                  ) : (
                    content.memes.map((m) => (
                      <div key={m.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                        <img
                          src={m.imageUrl}
                          alt={m.title}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-square object-cover bg-slate-100"
                        />
                        <div className="p-2.5">
                          <p className="text-xs font-semibold text-slate-900 truncate">{m.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{m.likesCount} likes</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
