import React, { useCallback, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BottomNav } from './components/BottomNav';
import { AuthModal } from './components/AuthModal';
import { CommentsDrawer } from './components/CommentsDrawer';
import { ReportModal } from './components/ReportModal';
import { CreatorModal } from './components/CreatorModal';
import { HomeScreen } from './screens/HomeScreen';
import { FeedScreen } from './screens/FeedScreen';
import { JokesScreen } from './screens/JokesScreen';
import { MemesScreen } from './screens/MemesScreen';
import { CreateMode, CreateScreen } from './screens/CreateScreen';
import { YouScreen } from './screens/YouScreen';
import { AdminScreen } from './screens/AdminScreen';
import {
  AdSettings,
  JokePost,
  MainTab,
  MemePost,
  MusicTrack,
  SponsoredCampaign,
  UserPublic,
  VideoPost,
} from './types/witbox';
import {
  fetchActiveCreators,
  fetchActiveSponsoredCampaigns,
  fetchAdSettings,
  fetchPublishedJokes,
  fetchPublishedMemes,
  fetchPublishedVideos,
  fetchUserFollowing,
  fetchUserLikes,
  toggleFollow,
  toggleLike,
} from './lib/witboxService';

function WitBoxAppShell() {
  const { firebaseUser, authReady, isVerified } = useAuth();
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [showAdmin, setShowAdmin] = useState(false);
  const [createMode, setCreateMode] = useState<CreateMode>('menu');
  const [createSound, setCreateSound] = useState<MusicTrack | null>(null);
  const [feedChannel, setFeedChannel] = useState<string>('All');
  const [feedTargetVideoId, setFeedTargetVideoId] = useState<string | null>(null);

  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [jokes, setJokes] = useState<JokePost[]>([]);
  const [memes, setMemes] = useState<MemePost[]>([]);
  const [creators, setCreators] = useState<UserPublic[]>([]);
  const [sponsoredCampaigns, setSponsoredCampaigns] = useState<SponsoredCampaign[]>([]);
  const [adSettings, setAdSettings] = useState<AdSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState('');
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());

  const [authModal, setAuthModal] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [commentsTarget, setCommentsTarget] = useState<{
    type: 'video' | 'joke' | 'meme';
    id: string;
    title: string;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    type: 'video' | 'joke' | 'meme' | 'comment' | 'user';
    id: string;
  } | null>(null);
  const [creatorModalId, setCreatorModalId] = useState<string | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadCommunityData = useCallback(async () => {
    setLoading(true);
    setNetworkError('');
    try {
      const [v, j, m, c, sp, ads] = await Promise.all([
        fetchPublishedVideos(40),
        fetchPublishedJokes(40),
        fetchPublishedMemes(40),
        fetchActiveCreators(20),
        fetchActiveSponsoredCampaigns(),
        fetchAdSettings(),
      ]);
      setVideos(v);
      setJokes(j);
      setMemes(m);
      setCreators(c);
      setSponsoredCampaigns(sp);
      setAdSettings(ads);
    } catch {
      setNetworkError('Unable to reach WitBox servers right now. Check your internet connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCommunityData();
  }, [loadCommunityData]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setLikedIds(new Set());
      setFollowingIds(new Set());
      return;
    }
    Promise.all([fetchUserLikes(firebaseUser.uid), fetchUserFollowing(firebaseUser.uid)])
      .then(([likes, follows]) => {
        setLikedIds(likes);
        setFollowingIds(follows);
      })
      .catch(() => {});
  }, [authReady, firebaseUser]);

  const requireVerifiedOrAuth = (reason: string): boolean => {
    if (!firebaseUser) {
      setAuthModal({ open: true, reason });
      return false;
    }
    if (!isVerified) {
      setActiveTab('you');
      setShowAdmin(false);
      return false;
    }
    return true;
  };

  const handleToggleLike = async (targetType: 'video' | 'joke' | 'meme', id: string) => {
    if (!requireVerifiedOrAuth('Sign in to like posts on WitBox.')) return;
    const key = `${targetType}_${id}_${firebaseUser!.uid}`;
    const currentlyLiked = likedIds.has(key);

    // Optimistic UI update
    const nextLikes = new Set(likedIds);
    if (currentlyLiked) nextLikes.delete(key);
    else nextLikes.add(key);
    setLikedIds(nextLikes);

    const delta = currentlyLiked ? -1 : 1;
    if (targetType === 'video') {
      setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, likesCount: Math.max(0, v.likesCount + delta) } : v)));
    } else if (targetType === 'joke') {
      setJokes((prev) => prev.map((j) => (j.id === id ? { ...j, likesCount: Math.max(0, j.likesCount + delta) } : j)));
    } else {
      setMemes((prev) => prev.map((m) => (m.id === id ? { ...m, likesCount: Math.max(0, m.likesCount + delta) } : m)));
    }

    try {
      await toggleLike(targetType, id, currentlyLiked);
    } catch {
      // Revert on failure
      setLikedIds(likedIds);
    }
  };

  const handleToggleFollow = async (targetUid: string) => {
    if (!requireVerifiedOrAuth('Sign in to follow creators on WitBox.')) return;
    if (targetUid === firebaseUser?.uid) return;
    const currentlyFollowing = followingIds.has(targetUid);
    const next = new Set(followingIds);
    if (currentlyFollowing) next.delete(targetUid);
    else next.add(targetUid);
    setFollowingIds(next);

    setCreators((prev) =>
      prev.map((c) =>
        c.uid === targetUid
          ? { ...c, followersCount: Math.max(0, c.followersCount + (currentlyFollowing ? -1 : 1)) }
          : c,
      ),
    );

    try {
      await toggleFollow(targetUid, currentlyFollowing);
    } catch {
      setFollowingIds(followingIds);
    }
  };

  const handleSelectTab = (tab: MainTab) => {
    setShowAdmin(false);
    if (tab === 'create') {
      setCreateMode('menu');
      setCreateSound(null);
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC]">
      {(isOffline || networkError) && (
        <div className="bg-amber-950 text-amber-100 px-4 py-2 text-xs flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{isOffline ? 'You appear to be offline. Reconnect to load new comedy.' : networkError}</span>
        </div>
      )}

      {showAdmin ? (
        <AdminScreen
          onBack={() => setShowAdmin(false)}
          onDataMutated={loadCommunityData}
        />
      ) : activeTab === 'home' ? (
        <HomeScreen
          videos={videos}
          jokes={jokes}
          memes={memes}
          creators={creators}
          loading={loading}
          followingIds={followingIds}
          adSettings={adSettings}
          onNavigateTab={handleSelectTab}
          onOpenFeedChannel={(ch) => {
            setFeedChannel(ch);
            setFeedTargetVideoId(null);
            setActiveTab('feed');
          }}
          onOpenFeedVideo={(vid) => {
            setFeedChannel('All');
            setFeedTargetVideoId(vid);
            setActiveTab('feed');
          }}
          onOpenCreator={(uid) => setCreatorModalId(uid)}
          onToggleFollow={handleToggleFollow}
          onOpenAuth={() => setAuthModal({ open: true })}
          onOpenAdmin={() => setShowAdmin(true)}
        />
      ) : activeTab === 'feed' ? (
        <FeedScreen
          videos={videos}
          sponsoredCampaigns={sponsoredCampaigns}
          adSettings={adSettings}
          loading={loading}
          selectedChannel={feedChannel}
          initialVideoId={feedTargetVideoId}
          likedIds={likedIds}
          followingIds={followingIds}
          onSelectChannel={setFeedChannel}
          onToggleLike={(id) => handleToggleLike('video', id)}
          onToggleFollow={handleToggleFollow}
          onOpenComments={(v) => setCommentsTarget({ type: 'video', id: v.id, title: v.caption })}
          onOpenCreator={(uid) => setCreatorModalId(uid)}
          onReportVideo={(id) => setReportTarget({ type: 'video', id })}
          onShareRecorded={(id) =>
            setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, sharesCount: v.sharesCount + 1 } : v)))
          }
          onViewRecorded={(id) =>
            setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, viewsCount: v.viewsCount + 1 } : v)))
          }
          onNavigateCreate={() => {
            setCreateMode('video');
            setCreateSound(null);
            setActiveTab('create');
          }}
          onUseSound={(track) => {
            setCreateSound(track);
            setCreateMode('video');
            setActiveTab('create');
          }}
          onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
        />
      ) : activeTab === 'create' ? (
        <CreateScreen
          initialMode={createMode}
          initialSound={createSound}
          onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
          onPublished={async (target) => {
            await loadCommunityData();
            setCreateMode('menu');
            setCreateSound(null);
            setActiveTab(target);
          }}
        />
      ) : activeTab === 'jokes' ? (
        <JokesScreen
          jokes={jokes}
          loading={loading}
          likedIds={likedIds}
          onToggleLike={(id) => handleToggleLike('joke', id)}
          onOpenComments={(j) => setCommentsTarget({ type: 'joke', id: j.id, title: j.setup })}
          onOpenCreator={(uid) => setCreatorModalId(uid)}
          onReportJoke={(id) => setReportTarget({ type: 'joke', id })}
          onShareRecorded={(id) =>
            setJokes((prev) => prev.map((j) => (j.id === id ? { ...j, sharesCount: j.sharesCount + 1 } : j)))
          }
          onDeleted={(id) => setJokes((prev) => prev.filter((j) => j.id !== id))}
          onOpenCreateJoke={() => {
            setCreateMode('joke');
            setActiveTab('create');
          }}
          onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
        />
      ) : activeTab === 'memes' ? (
        <MemesScreen
          memes={memes}
          loading={loading}
          likedIds={likedIds}
          onToggleLike={(id) => handleToggleLike('meme', id)}
          onOpenComments={(m) => setCommentsTarget({ type: 'meme', id: m.id, title: m.title })}
          onOpenCreator={(uid) => setCreatorModalId(uid)}
          onReportMeme={(id) => setReportTarget({ type: 'meme', id })}
          onShareRecorded={(id) =>
            setMemes((prev) => prev.map((m) => (m.id === id ? { ...m, sharesCount: m.sharesCount + 1 } : m)))
          }
          onDeleted={(id) => setMemes((prev) => prev.filter((m) => m.id !== id))}
          onOpenCreateMeme={() => {
            setCreateMode('meme');
            setActiveTab('create');
          }}
          onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
        />
      ) : (
        <YouScreen
          onOpenAuth={() => setAuthModal({ open: true })}
          onOpenAdmin={() => setShowAdmin(true)}
          onOpenFeedVideo={(vid) => {
            setFeedChannel('All');
            setFeedTargetVideoId(vid);
            setActiveTab('feed');
          }}
          onContentChanged={loadCommunityData}
        />
      )}

      {/* Fixed 6-tab Horizontal Bottom Navigation Bar (Always Visible) */}
      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        darkMode={activeTab === 'feed' && !showAdmin}
      />

      <AuthModal
        open={authModal.open}
        reason={authModal.reason}
        onClose={() => setAuthModal({ open: false })}
      />

      <CommentsDrawer
        open={Boolean(commentsTarget)}
        targetType={commentsTarget?.type || 'video'}
        targetId={commentsTarget?.id || ''}
        title={commentsTarget?.title || ''}
        onClose={() => setCommentsTarget(null)}
        onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
        onCommentAdded={() => {
          if (!commentsTarget) return;
          if (commentsTarget.type === 'video') {
            setVideos((prev) =>
              prev.map((v) => (v.id === commentsTarget.id ? { ...v, commentsCount: v.commentsCount + 1 } : v)),
            );
          } else if (commentsTarget.type === 'joke') {
            setJokes((prev) =>
              prev.map((j) => (j.id === commentsTarget.id ? { ...j, commentsCount: j.commentsCount + 1 } : j)),
            );
          } else {
            setMemes((prev) =>
              prev.map((m) => (m.id === commentsTarget.id ? { ...m, commentsCount: m.commentsCount + 1 } : m)),
            );
          }
        }}
      />

      <ReportModal
        open={Boolean(reportTarget)}
        targetType={reportTarget?.type || 'video'}
        targetId={reportTarget?.id || ''}
        onClose={() => setReportTarget(null)}
        onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
      />

      <CreatorModal
        creatorId={creatorModalId}
        followingIds={followingIds}
        onToggleFollowLocal={(uid, nowFollowing) => {
          const next = new Set(followingIds);
          if (nowFollowing) next.add(uid);
          else next.delete(uid);
          setFollowingIds(next);
        }}
        onClose={() => setCreatorModalId(null)}
        onOpenFeedVideo={(vid) => {
          setFeedChannel('All');
          setFeedTargetVideoId(vid);
          setActiveTab('feed');
        }}
        onRequireAuth={(reason) => setAuthModal({ open: true, reason })}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WitBoxAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
