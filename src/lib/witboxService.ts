import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  AdSettings,
  AdvertisementUnit,
  CommentItem,
  JokeCategory,
  JokePost,
  MemeCategory,
  MemePost,
  PromotedPostRequest,
  ReportRecord,
  RevenueTransaction,
  SponsoredCampaign,
  UserPublic,
  VideoCategory,
  VideoPost,
} from '../types/witbox';

function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    return bMs - aMs;
  });
}

function sortByCreatedAsc<T extends { createdAt?: { toMillis?: () => number } }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    return aMs - bMs;
  });
}

// ---------------------------------------------------------------------------
// Public Content Queries
// ---------------------------------------------------------------------------

export async function fetchPublishedVideos(maxItems = 30): Promise<VideoPost[]> {
  try {
    const q = query(collection(db, 'videos'), where('status', '==', 'published'), limit(maxItems));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoPost, 'id'>) })));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'videos');
  }
}

export async function fetchPublishedJokes(maxItems = 40): Promise<JokePost[]> {
  try {
    const q = query(collection(db, 'jokes'), where('status', '==', 'published'), limit(maxItems));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JokePost, 'id'>) })));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'jokes');
  }
}

export async function fetchPublishedMemes(maxItems = 40): Promise<MemePost[]> {
  try {
    const q = query(collection(db, 'memes'), where('status', '==', 'published'), limit(maxItems));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MemePost, 'id'>) })));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'memes');
  }
}

export async function fetchActiveCreators(maxItems = 20): Promise<UserPublic[]> {
  try {
    const q = query(collection(db, 'users'), where('status', '==', 'active'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserPublic)
      .sort((a, b) => b.followersCount - a.followersCount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchUserProfile(uid: string): Promise<UserPublic | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserPublic) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function fetchUserContent(uid: string) {
  try {
    const [vSnap, jSnap, mSnap] = await Promise.all([
      getDocs(query(collection(db, 'videos'), where('authorId', '==', uid), limit(30))),
      getDocs(query(collection(db, 'jokes'), where('authorId', '==', uid), limit(30))),
      getDocs(query(collection(db, 'memes'), where('authorId', '==', uid), limit(30))),
    ]);

    return {
      videos: sortByCreatedDesc(vSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoPost, 'id'>) }))),
      jokes: sortByCreatedDesc(jSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JokePost, 'id'>) }))),
      memes: sortByCreatedDesc(mSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MemePost, 'id'>) }))),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `user-content/${uid}`);
  }
}

export async function fetchComments(targetType: 'video' | 'joke' | 'meme', targetId: string): Promise<CommentItem[]> {
  try {
    const q = query(
      collection(db, 'comments'),
      where('targetId', '==', targetId),
      where('targetType', '==', targetType),
      where('status', '==', 'published'),
      limit(50),
    );
    const snap = await getDocs(q);
    return sortByCreatedAsc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, 'id'>) })));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'comments');
  }
}

// ---------------------------------------------------------------------------
// Content Creation, Editing & Deletion
// ---------------------------------------------------------------------------

export async function createVideoPost(input: {
  profile: UserPublic;
  videoUrl: string;
  mediaType?: 'video' | 'photo';
  thumbnailUrl: string;
  caption: string;
  category: VideoCategory;
  channel: string;
  audioTitle: string;
  audioArtist?: string;
  audioPreviewUrl?: string;
  audioCoverUrl?: string;
  audioReplaceOriginal?: boolean;
  hashtags: string[];
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');

  const newRef = doc(collection(db, 'videos'));
  const cleanedTags = input.hashtags
    .map((t) => t.trim().replace(/^#/, '').slice(0, 40))
    .filter(Boolean)
    .slice(0, 8);

  try {
    await setDoc(newRef, {
      authorId: uid,
      authorUsername: input.profile.username.slice(0, 32),
      authorAvatar: input.profile.avatarUrl.slice(0, 500),
      videoUrl: input.videoUrl.slice(0, 600),
      mediaType: input.mediaType === 'photo' ? 'photo' : 'video',
      thumbnailUrl: input.thumbnailUrl.slice(0, 600),
      caption: input.caption.trim().slice(0, 300),
      category: input.category,
      channel: input.channel.trim().slice(0, 60),
      audioTitle: (input.audioTitle.trim() || 'Original WitBox Audio').slice(0, 100),
      audioArtist: (input.audioArtist?.trim() || '').slice(0, 100),
      audioPreviewUrl: (input.audioPreviewUrl?.trim() || '').slice(0, 600),
      audioCoverUrl: (input.audioCoverUrl?.trim() || '').slice(0, 600),
      audioReplaceOriginal: Boolean(input.audioReplaceOriginal),
      hashtags: cleanedTags,
      status: 'published',
      isSponsored: false,
      isPromoted: false,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      viewsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'videos');
  }
}

export async function createJokePost(input: {
  profile: UserPublic;
  setup: string;
  punchline: string;
  category: JokeCategory;
  tags: string[];
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');

  const newRef = doc(collection(db, 'jokes'));
  const cleanedTags = input.tags
    .map((t) => t.trim().replace(/^#/, '').slice(0, 40))
    .filter(Boolean)
    .slice(0, 6);

  try {
    await setDoc(newRef, {
      authorId: uid,
      authorUsername: input.profile.username.slice(0, 32),
      authorAvatar: input.profile.avatarUrl.slice(0, 500),
      setup: input.setup.trim().slice(0, 500),
      punchline: input.punchline.trim().slice(0, 400),
      category: input.category,
      tags: cleanedTags,
      status: 'published',
      isPromoted: false,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'jokes');
  }
}

export async function createMemePost(input: {
  profile: UserPublic;
  imageUrl: string;
  title: string;
  category: MemeCategory;
  tags: string[];
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required');

  const newRef = doc(collection(db, 'memes'));
  const cleanedTags = input.tags
    .map((t) => t.trim().replace(/^#/, '').slice(0, 40))
    .filter(Boolean)
    .slice(0, 6);

  try {
    await setDoc(newRef, {
      authorId: uid,
      authorUsername: input.profile.username.slice(0, 32),
      authorAvatar: input.profile.avatarUrl.slice(0, 500),
      imageUrl: input.imageUrl.slice(0, 600),
      title: input.title.trim().slice(0, 180),
      category: input.category,
      tags: cleanedTags,
      status: 'published',
      isPromoted: false,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'memes');
  }
}

export async function updateOwnProfile(uid: string, updates: {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
}) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      username: updates.username.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 32),
      displayName: updates.displayName.trim().slice(0, 60),
      bio: updates.bio.trim().slice(0, 240),
      avatarUrl: updates.avatarUrl.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateOwnVideoCaption(videoId: string, caption: string, category: VideoCategory, channel: string, audioTitle: string, hashtags: string[]) {
  try {
    await updateDoc(doc(db, 'videos', videoId), {
      caption: caption.trim().slice(0, 300),
      category,
      channel: channel.slice(0, 60),
      audioTitle: audioTitle.trim().slice(0, 100),
      hashtags: hashtags.slice(0, 8),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function updateOwnJoke(jokeId: string, setup: string, punchline: string, category: JokeCategory) {
  try {
    await updateDoc(doc(db, 'jokes', jokeId), {
      setup: setup.trim().slice(0, 500),
      punchline: punchline.trim().slice(0, 400),
      category,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jokes/${jokeId}`);
  }
}

export async function updateOwnMeme(memeId: string, title: string, category: MemeCategory) {
  try {
    await updateDoc(doc(db, 'memes', memeId), {
      title: title.trim().slice(0, 180),
      category,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memes/${memeId}`);
  }
}

export async function deleteOwnContent(targetType: 'video' | 'joke' | 'meme', id: string) {
  const col = targetType === 'video' ? 'videos' : targetType === 'joke' ? 'jokes' : 'memes';
  try {
    await deleteDoc(doc(db, col, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Social Engagement (Likes, Comments, Shares, Follows, Views)
// ---------------------------------------------------------------------------

export async function fetchUserLikes(uid: string): Promise<Set<string>> {
  try {
    const q = query(collection(db, 'likes'), where('userId', '==', uid), limit(200));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'likes');
  }
}

export async function fetchUserFollowing(uid: string): Promise<Set<string>> {
  try {
    const q = query(collection(db, 'follows'), where('followerId', '==', uid), limit(200));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => (d.data() as { followingId: string }).followingId));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'follows');
  }
}

export async function toggleLike(
  targetType: 'video' | 'joke' | 'meme',
  targetId: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const likeId = `${targetType}_${targetId}_${uid}`;
  const likeRef = doc(db, 'likes', likeId);
  const targetCol = targetType === 'video' ? 'videos' : targetType === 'joke' ? 'jokes' : 'memes';
  const targetRef = doc(db, targetCol, targetId);

  const batch = writeBatch(db);
  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(targetRef, { likesCount: increment(-1) });
  } else {
    batch.set(likeRef, {
      userId: uid,
      targetType,
      targetId,
      createdAt: serverTimestamp(),
    });
    batch.update(targetRef, { likesCount: increment(1) });
  }

  try {
    await batch.commit();
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `likes/${likeId}`);
  }
}

export async function addComment(
  targetType: 'video' | 'joke' | 'meme',
  targetId: string,
  profile: UserPublic,
  text: string,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const commentRef = doc(collection(db, 'comments'));
  const targetCol = targetType === 'video' ? 'videos' : targetType === 'joke' ? 'jokes' : 'memes';
  const targetRef = doc(db, targetCol, targetId);

  const batch = writeBatch(db);
  batch.set(commentRef, {
    targetType,
    targetId,
    authorId: uid,
    authorUsername: profile.username.slice(0, 32),
    authorAvatar: profile.avatarUrl.slice(0, 500),
    text: text.trim().slice(0, 400),
    status: 'published',
    createdAt: serverTimestamp(),
  });
  batch.update(targetRef, { commentsCount: increment(1) });

  try {
    await batch.commit();
    return commentRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'comments');
  }
}

export async function recordShare(
  targetType: 'video' | 'joke' | 'meme',
  targetId: string,
  channel = 'link',
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const shareRef = doc(collection(db, 'shares'));
  const targetCol = targetType === 'video' ? 'videos' : targetType === 'joke' ? 'jokes' : 'memes';
  const targetRef = doc(db, targetCol, targetId);

  const batch = writeBatch(db);
  batch.set(shareRef, {
    userId: uid,
    targetType,
    targetId,
    channel: channel.slice(0, 40),
    createdAt: serverTimestamp(),
  });
  batch.update(targetRef, { sharesCount: increment(1) });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'shares');
  }
}

export async function toggleFollow(targetUserId: string, currentlyFollowing: boolean): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid === targetUserId) throw new Error('Invalid follow operation');

  const followId = `${uid}_${targetUserId}`;
  const followRef = doc(db, 'follows', followId);
  const selfRef = doc(db, 'users', uid);
  const targetRef = doc(db, 'users', targetUserId);

  const batch = writeBatch(db);
  if (currentlyFollowing) {
    batch.delete(followRef);
    batch.update(selfRef, { followingCount: increment(-1) });
    batch.update(targetRef, { followersCount: increment(-1) });
  } else {
    batch.set(followRef, {
      followerId: uid,
      followingId: targetUserId,
      createdAt: serverTimestamp(),
    });
    batch.update(selfRef, { followingCount: increment(1) });
    batch.update(targetRef, { followersCount: increment(1) });
  }

  try {
    await batch.commit();
    return !currentlyFollowing;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function recordVideoView(videoId: string): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return false;

  const viewId = `${videoId}_${uid}`;
  const viewRef = doc(db, 'videoViews', viewId);

  try {
    const existing = await getDoc(viewRef);
    if (existing.exists()) return false;

    const batch = writeBatch(db);
    batch.set(viewRef, {
      videoId,
      viewerId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'videos', videoId), { viewsCount: increment(1) });
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Reporting & Creator Promotion Requests
// ---------------------------------------------------------------------------

export async function submitReport(input: {
  targetType: 'video' | 'joke' | 'meme' | 'comment' | 'user';
  targetId: string;
  reason: string;
  details: string;
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const reportRef = doc(collection(db, 'reports'));
  try {
    await setDoc(reportRef, {
      reporterId: uid,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason.trim().slice(0, 120),
      details: input.details.trim().slice(0, 500),
      status: 'open',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export async function requestPostPromotion(input: {
  profile: UserPublic;
  targetType: 'video' | 'joke' | 'meme';
  targetId: string;
  targetTitle: string;
  requestedBudget: number;
  durationDays: number;
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const promoRef = doc(collection(db, 'promotedPosts'));
  try {
    await setDoc(promoRef, {
      requesterId: uid,
      requesterUsername: input.profile.username.slice(0, 32),
      targetType: input.targetType,
      targetId: input.targetId,
      targetTitle: input.targetTitle.trim().slice(0, 160),
      requestedBudget: Number(input.requestedBudget),
      durationDays: Math.max(1, Math.min(90, Math.round(input.durationDays))),
      status: 'pending',
      adminNotes: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'promotedPosts');
  }
}

export async function fetchMyPromotionRequests(uid: string): Promise<PromotedPostRequest[]> {
  try {
    const q = query(collection(db, 'promotedPosts'), where('requesterId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return sortByCreatedDesc(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PromotedPostRequest, 'id'>) })),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'promotedPosts');
  }
}

// ---------------------------------------------------------------------------
// Monetisation Public Reads (Ads & Active Sponsored Campaigns)
// ---------------------------------------------------------------------------

export async function fetchAdSettings(): Promise<AdSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'adSettings', 'global'));
    return snap.exists() ? (snap.data() as AdSettings) : null;
  } catch {
    return null;
  }
}

export async function fetchActiveSponsoredCampaigns(): Promise<SponsoredCampaign[]> {
  try {
    const q = query(collection(db, 'sponsoredCampaigns'), where('status', '==', 'active'), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SponsoredCampaign, 'id'>) }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Administrator Dashboard Operations
// ---------------------------------------------------------------------------

export async function fetchAdminOverviewCounts() {
  try {
    const [usersCount, videosCount, jokesCount, memesCount] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'videos')),
      getCountFromServer(collection(db, 'jokes')),
      getCountFromServer(collection(db, 'memes')),
    ]);
    return {
      users: usersCount.data().count,
      videos: videosCount.data().count,
      jokes: jokesCount.data().count,
      memes: memesCount.data().count,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin-counts');
  }
}

export async function fetchAdminAllData() {
  try {
    const [
      usersSnap,
      videosSnap,
      jokesSnap,
      memesSnap,
      reportsSnap,
      campaignsSnap,
      promosSnap,
      txSnap,
      adsSnap,
      adSettingsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'videos'), limit(100))),
      getDocs(query(collection(db, 'jokes'), limit(100))),
      getDocs(query(collection(db, 'memes'), limit(100))),
      getDocs(query(collection(db, 'reports'), limit(100))),
      getDocs(query(collection(db, 'sponsoredCampaigns'), limit(50))),
      getDocs(query(collection(db, 'promotedPosts'), limit(50))),
      getDocs(query(collection(db, 'revenueTransactions'), limit(100))),
      getDocs(query(collection(db, 'advertisements'), limit(50))),
      getDoc(doc(db, 'adSettings', 'global')),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserPublic),
      videos: sortByCreatedDesc(videosSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoPost, 'id'>) }))),
      jokes: sortByCreatedDesc(jokesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JokePost, 'id'>) }))),
      memes: sortByCreatedDesc(memesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MemePost, 'id'>) }))),
      reports: sortByCreatedDesc(reportsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) }))),
      campaigns: sortByCreatedDesc(campaignsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SponsoredCampaign, 'id'>) }))),
      promotions: sortByCreatedDesc(promosSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PromotedPostRequest, 'id'>) }))),
      transactions: sortByCreatedDesc(txSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RevenueTransaction, 'id'>) }))),
      advertisements: sortByCreatedDesc(adsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdvertisementUnit, 'id'>) }))),
      adSettings: adSettingsSnap.exists() ? (adSettingsSnap.data() as AdSettings) : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin-dashboard');
  }
}

export async function adminModerateContent(
  targetType: 'video' | 'joke' | 'meme',
  id: string,
  status: 'published' | 'hidden' | 'removed',
) {
  const col = targetType === 'video' ? 'videos' : targetType === 'joke' ? 'jokes' : 'memes';
  try {
    await updateDoc(doc(db, col, id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${col}/${id}`);
  }
}

export async function adminSetUserStatus(uid: string, status: 'active' | 'suspended') {
  try {
    await updateDoc(doc(db, 'users', uid), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminResolveReport(reportId: string, status: 'reviewed' | 'dismissed' | 'action_taken') {
  const uid = auth.currentUser?.uid || '';
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      reviewedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminGrantAdminRole(targetUid: string, email: string) {
  const uid = auth.currentUser?.uid || '';
  try {
    await setDoc(doc(db, 'admins', targetUid), {
      uid: targetUid,
      email: email.trim().slice(0, 254),
      grantedBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `admins/${targetUid}`);
  }
}

export async function adminSaveAdSettings(settings: {
  adMobConnected: boolean;
  adMobApproved: boolean;
  adMobAppId: string;
  feedAdUnitId: string;
  bannerAdUnitId: string;
  feedInterval: number;
}) {
  const uid = auth.currentUser?.uid || '';
  try {
    await setDoc(doc(db, 'adSettings', 'global'), {
      ...settings,
      feedInterval: Math.max(3, Math.min(30, Math.round(settings.feedInterval))),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'adSettings/global');
  }
}

export async function adminCreateSponsoredCampaign(input: {
  advertiserName: string;
  campaignTitle: string;
  videoUrl: string;
  caption: string;
  category: string;
  startDate: string;
  endDate: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  agreedBudget: number;
  paidAmount: number;
}) {
  const uid = auth.currentUser?.uid || '';
  const ref = doc(collection(db, 'sponsoredCampaigns'));
  try {
    await setDoc(ref, {
      ...input,
      impressions: 0,
      clicks: 0,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'sponsoredCampaigns');
  }
}

export async function adminUpdateSponsoredCampaignStatus(
  id: string,
  status: 'draft' | 'active' | 'paused' | 'completed',
) {
  try {
    await updateDoc(doc(db, 'sponsoredCampaigns', id), { status, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sponsoredCampaigns/${id}`);
  }
}

export async function adminUpdatePromotionStatus(
  promo: PromotedPostRequest,
  status: 'approved' | 'active' | 'rejected' | 'completed',
  adminNotes: string,
) {
  const uid = auth.currentUser?.uid || '';
  const batch = writeBatch(db);
  batch.update(doc(db, 'promotedPosts', promo.id), {
    status,
    adminNotes: adminNotes.trim().slice(0, 300),
    reviewedBy: uid,
    updatedAt: serverTimestamp(),
  });
  const col = promo.targetType === 'video' ? 'videos' : promo.targetType === 'joke' ? 'jokes' : 'memes';
  batch.update(doc(db, col, promo.targetId), {
    isPromoted: status === 'active' || status === 'approved',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `promotedPosts/${promo.id}`);
  }
}

export async function adminRecordRevenueTransaction(input: {
  sourceType: 'advertisement' | 'sponsored_campaign' | 'promoted_post';
  referenceId: string;
  payerName: string;
  amount: number;
  currency: string;
  paymentStatus: 'paid' | 'pending' | 'overdue';
  transactionDate: string;
  notes: string;
}) {
  const uid = auth.currentUser?.uid || '';
  const ref = doc(collection(db, 'revenueTransactions'));
  try {
    await setDoc(ref, {
      ...input,
      amount: Number(input.amount),
      recordedBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'revenueTransactions');
  }
}

export async function adminUpdateTransactionStatus(
  txId: string,
  paymentStatus: 'paid' | 'pending' | 'overdue',
) {
  try {
    await updateDoc(doc(db, 'revenueTransactions', txId), { paymentStatus });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `revenueTransactions/${txId}`);
  }
}
