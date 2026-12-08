import React, { useEffect, useState } from 'react';
import {
  Settings,
  LogOut,
  ShieldCheck,
  TrendingUp,
  Trash2,
  Edit3,
  Crown,
  MailCheck,
  Eye,
  Heart,
  Play,
} from 'lucide-react';
import { JokePost, MemePost, PromotedPostRequest, VideoPost } from '../types/witbox';
import { WitBoxLogo } from '../components/WitBoxLogo';
import { useAuth } from '../context/AuthContext';
import {
  deleteOwnContent,
  fetchMyPromotionRequests,
  fetchUserContent,
  updateOwnProfile,
  updateOwnVideoCaption,
} from '../lib/witboxService';
import { uploadMediaWithProgress, validateMediaFile } from '../lib/media';
import { PromoteModal } from '../components/PromoteModal';

interface YouScreenProps {
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onOpenFeedVideo: (videoId: string) => void;
  onContentChanged: () => void;
}

const AVATAR_PRESETS = [
  '/src/assets/images/avatar_creator_1_1796722944276.jpg',
  '/src/assets/images/avatar_creator_2_1796722945087.jpg',
  '/src/assets/images/meme_monday_coffee_1796722944177.jpg',
];

export function YouScreen({
  onOpenAuth,
  onOpenAdmin,
  onOpenFeedVideo,
  onContentChanged,
}: YouScreenProps) {
  const {
    firebaseUser,
    profile,
    isAdmin,
    isVerified,
    isSuspended,
    resendVerification,
    refreshAuthAndProfile,
    resetPassword,
    logout,
  } = useAuth();

  const [tab, setTab] = useState<'videos' | 'jokes' | 'memes' | 'promotions'>('videos');
  const [content, setContent] = useState<{ videos: VideoPost[]; jokes: JokePost[]; memes: MemePost[] }>({
    videos: [],
    jokes: [],
    memes: [],
  });
  const [promotions, setPromotions] = useState<PromotedPostRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editingCaption, setEditingCaption] = useState('');
  const [promoteTarget, setPromoteTarget] = useState<{
    type: 'video' | 'joke' | 'meme';
    id: string;
    title: string;
  } | null>(null);

  const loadMyData = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [c, p] = await Promise.all([
        fetchUserContent(firebaseUser.uid),
        fetchMyPromotionRequests(firebaseUser.uid),
      ]);
      setContent(c);
      setPromotions(p);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser && profile) {
      setEditUsername(profile.username);
      setEditDisplayName(profile.displayName);
      setEditBio(profile.bio);
      setEditAvatar(profile.avatarUrl);
      loadMyData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, profile?.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProfile(true);
    setStatusMessage('');
    try {
      await updateOwnProfile(firebaseUser.uid, {
        username: editUsername,
        displayName: editDisplayName,
        bio: editBio,
        avatarUrl: editAvatar,
      });
      await refreshAuthAndProfile();
      setStatusMessage('Profile updated.');
      setShowSettings(false);
      onContentChanged();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateMediaFile(file, 'image');
    if (err) {
      setStatusMessage(err);
      return;
    }
    try {
      const uploaded = await uploadMediaWithProgress(file, 'image', () => {});
      setEditAvatar(uploaded.url);
    } catch (uploadErr) {
      setStatusMessage(uploadErr instanceof Error ? uploadErr.message : 'Avatar upload failed.');
    }
  };

  const handleDeleteItem = async (type: 'video' | 'joke' | 'meme', id: string) => {
    await deleteOwnContent(type, id);
    await loadMyData();
    onContentChanged();
  };

  const handleSaveCaption = async (v: VideoPost) => {
    await updateOwnVideoCaption(v.id, editingCaption, v.category, v.channel, v.audioTitle, v.hashtags);
    setEditingVideoId(null);
    await loadMyData();
    onContentChanged();
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] pb-24">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <WitBoxLogo size="sm" showWordmark={false} />
            <h1 className="text-lg font-bold text-[#171224]">Your Profile</h1>
          </div>
          {firebaseUser && (
            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#F3EDFC] text-[#7542D6] hover:bg-[#E8DCFA] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Dashboard
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-label="Account settings"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {!firebaseUser || !profile ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-lg mx-auto">
            <WitBoxLogo size="lg" />
            <h2 className="text-xl font-bold text-slate-900 mt-4">Join WitBox</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Create a free account to build your comedy profile, track followers, upload videos, submit jokes and memes, and request post promotions.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="mt-5 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold cursor-pointer"
            >
              Sign In or Register
            </button>
          </div>
        ) : (
          <>
            {!isVerified && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-amber-950">Verify your email to unlock publishing & interactions</p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      Check your email inbox for the verification link, then click Refresh Status.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await resendVerification();
                      setStatusMessage('Verification link resent.');
                    }}
                    className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-semibold text-amber-900 cursor-pointer"
                  >
                    Resend
                  </button>
                  <button
                    type="button"
                    onClick={refreshAuthAndProfile}
                    className="px-3 py-2 rounded-xl bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Refresh Status
                  </button>
                </div>
              </div>
            )}

            {isSuspended && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-800 font-medium">
                Your account status is currently suspended by moderation. Contact WitBox support to appeal.
              </div>
            )}

            {statusMessage && (
              <div className="p-3 rounded-xl bg-[#F3EDFC] text-[#5B2CB5] text-xs font-semibold">
                {statusMessage}
              </div>
            )}

            {/* Profile Card */}
            <section className="bg-white border border-slate-200/90 rounded-2xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={profile.avatarUrl || AVATAR_PRESETS[0]}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-2xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold text-slate-900 truncate">{profile.displayName}</h2>
                    <p className="text-sm text-slate-500">@{profile.username}</p>
                    <p className="text-sm text-slate-700 mt-1.5 max-w-lg leading-relaxed">{profile.bio}</p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-slate-600 tabular-nums">
                      <span>
                        <strong className="text-slate-900">{profile.followersCount}</strong> Followers
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="text-slate-900">{profile.followingCount}</strong> Following
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="text-slate-900">
                          {content.videos.length + content.jokes.length + content.memes.length}
                        </strong>{' '}
                        Posts
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSettings((s) => !s)}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logout
                  </button>
                </div>
              </div>

              {/* Account Settings & Edit Panel */}
              {showSettings && (
                <form onSubmit={handleSaveProfile} className="mt-6 pt-6 border-t border-slate-100 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">Account Settings & Profile</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={editDisplayName}
                        onChange={(e) => setEditDisplayName(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={32}
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Biography</label>
                    <textarea
                      rows={2}
                      maxLength={240}
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-2">Profile Picture</label>
                    <div className="flex flex-wrap items-center gap-3">
                      {AVATAR_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setEditAvatar(preset)}
                          className={`w-12 h-12 rounded-xl overflow-hidden border-2 cursor-pointer ${
                            editAvatar === preset ? 'border-[#7542D6]' : 'border-transparent'
                          }`}
                        >
                          <img src={preset} alt="Preset avatar" className="w-full h-full object-cover" />
                        </button>
                      ))}
                      {isVerified && (
                        <label className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center">
                          Upload Photo
                          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                        </label>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {firebaseUser.email && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (firebaseUser.email) {
                            await resetPassword(firebaseUser.email);
                            setStatusMessage('Password reset email sent.');
                          }
                        }}
                        className="text-xs font-semibold text-[#7542D6] hover:underline cursor-pointer"
                      >
                        Send Password Reset Email
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Future WitBox Premium Membership Preview (Inactive) */}
            <section className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F3EDFC] text-[#7542D6] flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">WitBox Premium Membership</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Membership infrastructure is prepared for future launch. Paid subscriptions are not active yet — browsing and uploading remain free.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Coming Soon</span>
            </section>

            {/* Content Tabs */}
            <section>
              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl mb-4 overflow-x-auto">
                {(
                  [
                    { id: 'videos', label: `Videos (${content.videos.length})` },
                    { id: 'jokes', label: `Jokes (${content.jokes.length})` },
                    { id: 'memes', label: `Memes (${content.memes.length})` },
                    { id: 'promotions', label: `Promotions (${promotions.length})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      tab === item.id ? 'bg-[#7542D6] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="py-10 text-center text-xs text-slate-500">Loading your uploads...</div>
              ) : tab === 'videos' ? (
                content.videos.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                    You haven’t uploaded any videos yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {content.videos.map((v) => (
                      <div key={v.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between">
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenFeedVideo(v.id)}
                            className="relative w-full aspect-video bg-slate-900 cursor-pointer block"
                          >
                            {v.mediaType === 'photo' ? (
                              <img
                                src={v.videoUrl}
                                alt={v.caption}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <video src={v.videoUrl} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                            )}
                            <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                              <Play className="w-8 h-8 text-white fill-white" />
                            </span>
                          </button>
                          <div className="p-4">
                            <p className="text-[11px] font-semibold text-[#7542D6]">
                              {v.category} · {v.status}
                            </p>
                            {editingVideoId === v.id ? (
                              <div className="mt-2 space-y-2">
                                <input
                                  type="text"
                                  value={editingCaption}
                                  onChange={(e) => setEditingCaption(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveCaption(v)}
                                    className="px-3 py-1 rounded-lg bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingVideoId(null)}
                                    className="px-3 py-1 rounded-lg text-xs text-slate-600 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm font-semibold text-slate-900 mt-1 line-clamp-2">{v.caption}</p>
                            )}
                            <p className="text-xs text-slate-500 mt-2 flex items-center gap-3 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Eye className="w-3.5 h-3.5" /> {v.viewsCount}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Heart className="w-3.5 h-3.5" /> {v.likesCount}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideoId(v.id);
                                setEditingCaption(v.caption);
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPromoteTarget({ type: 'video', id: v.id, title: v.caption.slice(0, 80) })
                              }
                              className="px-2.5 py-1.5 rounded-lg text-[#7542D6] hover:bg-[#F3EDFC] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <TrendingUp className="w-3.5 h-3.5" /> Promote
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('video', v.id)}
                            aria-label="Delete video"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : tab === 'jokes' ? (
                content.jokes.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                    You haven’t submitted any jokes yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {content.jokes.map((j) => (
                      <div key={j.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[11px] font-semibold text-[#7542D6]">
                            {j.category} · {j.status}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 mt-1">{j.setup}</p>
                          {j.punchline && <p className="text-sm text-slate-600 mt-1">{j.punchline}</p>}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPromoteTarget({ type: 'joke', id: j.id, title: j.setup.slice(0, 80) })}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#7542D6] hover:bg-[#F3EDFC] cursor-pointer"
                          >
                            Promote
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('joke', j.id)}
                            aria-label="Delete joke"
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : tab === 'memes' ? (
                content.memes.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                    You haven’t uploaded any memes yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {content.memes.map((m) => (
                      <div key={m.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                        <img
                          src={m.imageUrl}
                          alt={m.title}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-square object-cover bg-slate-100"
                        />
                        <div className="p-3.5 flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 truncate">{m.title}</p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPromoteTarget({ type: 'meme', id: m.id, title: m.title })}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#7542D6] hover:bg-[#F3EDFC] cursor-pointer"
                            >
                              Promote
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem('meme', m.id)}
                              aria-label="Delete meme"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : promotions.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  No promotion requests submitted yet. Use the Promote button on any of your published posts to request paid promotion.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                  {promotions.map((p) => (
                    <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{p.targetTitle}</p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {p.targetType} · ${p.requestedBudget} · {p.durationDays} days
                        </p>
                        {p.adminNotes && <p className="text-xs text-slate-600 mt-1">Admin note: {p.adminNotes}</p>}
                      </div>
                      <span className="text-xs font-semibold capitalize text-[#7542D6] shrink-0">{p.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <PromoteModal
        open={Boolean(promoteTarget)}
        targetType={promoteTarget?.type || 'video'}
        targetId={promoteTarget?.id || ''}
        targetTitle={promoteTarget?.title || ''}
        onClose={() => setPromoteTarget(null)}
        onSubmitted={loadMyData}
      />
    </div>
  );
}
