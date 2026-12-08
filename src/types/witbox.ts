import { Timestamp } from 'firebase/firestore';

export type MainTab = 'home' | 'feed' | 'create' | 'jokes' | 'memes' | 'you';

export type VideoCategory =
  | 'FUNNY'
  | 'COMEDY'
  | 'ENTERTAINMENT'
  | 'SCHOOL HUMOUR'
  | 'EVERYDAY LIFE';

export type JokeCategory =
  | 'General Humour'
  | 'School Humour'
  | 'Everyday Life'
  | 'Work & Tech'
  | 'One-Liners';

export type MemeCategory =
  | 'Relatable'
  | 'School'
  | 'Gaming & Tech'
  | 'Reactions'
  | 'Trending';

export interface WitBoxChannel {
  id: string;
  name: string;
  description: string;
  coverImage?: string;
}

export const WITBOX_CHANNELS: WitBoxChannel[] = [
  {
    id: 'Standup & Skits',
    name: 'Standup & Skits',
    description: 'Tight sets, crowd work, and punchy 30-second sketches.',
    coverImage: '/src/assets/images/channel_standup_1796722943366.jpg',
  },
  {
    id: 'Campus & School',
    name: 'Campus & School',
    description: 'Exam week survival, lecture hall chaos, and roommate lore.',
    coverImage: '/src/assets/images/channel_campus_1796722943252.jpg',
  },
  {
    id: 'Everyday Chaos',
    name: 'Everyday Chaos',
    description: 'Commute observations, family group chats, and awkward errands.',
  },
  {
    id: 'Work & Tech Satire',
    name: 'Work & Tech Satire',
    description: 'Monday standups, broken deploys, and corporate jargon.',
  },
  {
    id: 'Deadpan & One-Liners',
    name: 'Deadpan & One-Liners',
    description: 'Dry wit, quick setups, and zero filler.',
  },
];

export interface UserPublic {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  followersCount: number;
  followingCount: number;
  status: 'active' | 'suspended';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  previewUrl: string;
  durationSec: number;
  genre: string;
}

export interface VideoPost {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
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
  status: 'published' | 'hidden' | 'removed';
  isSponsored: boolean;
  isPromoted: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface JokePost {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  setup: string;
  punchline: string;
  category: JokeCategory;
  tags: string[];
  status: 'published' | 'hidden' | 'removed';
  isPromoted: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MemePost {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  imageUrl: string;
  title: string;
  category: MemeCategory;
  tags: string[];
  status: 'published' | 'hidden' | 'removed';
  isPromoted: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CommentItem {
  id: string;
  targetType: 'video' | 'joke' | 'meme';
  targetId: string;
  authorId: string;
  authorUsername: string;
  authorAvatar: string;
  text: string;
  status: 'published' | 'removed';
  createdAt: Timestamp;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  targetType: 'video' | 'joke' | 'meme' | 'comment' | 'user';
  targetId: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'action_taken';
  reviewedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AdSettings {
  adMobConnected: boolean;
  adMobApproved: boolean;
  adMobAppId: string;
  feedAdUnitId: string;
  bannerAdUnitId: string;
  feedInterval: number;
  updatedBy: string;
  updatedAt: Timestamp;
}

export interface AdvertisementUnit {
  id: string;
  title: string;
  network: 'Google AdMob' | 'Direct';
  unitId: string;
  placement: 'feed' | 'home' | 'jokes' | 'memes';
  status: 'inactive' | 'active' | 'paused';
  impressions: number;
  clicks: number;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SponsoredCampaign {
  id: string;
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
  impressions: number;
  clicks: number;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PromotedPostRequest {
  id: string;
  requesterId: string;
  requesterUsername: string;
  targetType: 'video' | 'joke' | 'meme';
  targetId: string;
  targetTitle: string;
  requestedBudget: number;
  durationDays: number;
  status: 'pending' | 'approved' | 'active' | 'rejected' | 'completed';
  adminNotes: string;
  reviewedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RevenueTransaction {
  id: string;
  sourceType: 'advertisement' | 'sponsored_campaign' | 'promoted_post';
  referenceId: string;
  payerName: string;
  amount: number;
  currency: string;
  paymentStatus: 'paid' | 'pending' | 'overdue';
  transactionDate: string;
  notes: string;
  recordedBy: string;
  createdAt: Timestamp;
}
