import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Users,
  Video,
  Smile,
  Image as ImageIcon,
  Flag,
  Megaphone,
  TrendingUp,
  DollarSign,
  Sliders,
  Check,
  XCircle,
  Ban,
  RotateCcw,
} from 'lucide-react';
import {
  AdSettings,
  JokePost,
  MemePost,
  PromotedPostRequest,
  ReportRecord,
  RevenueTransaction,
  SponsoredCampaign,
  UserPublic,
  VideoPost,
} from '../types/witbox';
import { useAuth } from '../context/AuthContext';
import {
  adminCreateSponsoredCampaign,
  adminGrantAdminRole,
  adminModerateContent,
  adminRecordRevenueTransaction,
  adminResolveReport,
  adminSaveAdSettings,
  adminSetUserStatus,
  adminUpdatePromotionStatus,
  adminUpdateSponsoredCampaignStatus,
  adminUpdateTransactionStatus,
  fetchAdminAllData,
  fetchAdminOverviewCounts,
} from '../lib/witboxService';

interface AdminScreenProps {
  onBack: () => void;
  onDataMutated: () => void;
}

type AdminSection =
  | 'overview'
  | 'moderation'
  | 'reports'
  | 'users'
  | 'campaigns'
  | 'promotions'
  | 'ads'
  | 'revenue';

export function AdminScreen({ onBack, onDataMutated }: AdminScreenProps) {
  const { isAdmin } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ users: 0, videos: 0, jokes: 0, memes: 0 });
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [jokes, setJokes] = useState<JokePost[]>([]);
  const [memes, setMemes] = useState<MemePost[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [campaigns, setCampaigns] = useState<SponsoredCampaign[]>([]);
  const [promotions, setPromotions] = useState<PromotedPostRequest[]>([]);
  const [transactions, setTransactions] = useState<RevenueTransaction[]>([]);

  // AdMob settings state
  const [adMobConnected, setAdMobConnected] = useState(false);
  const [adMobApproved, setAdMobApproved] = useState(false);
  const [adMobAppId, setAdMobAppId] = useState('');
  const [feedAdUnitId, setFeedAdUnitId] = useState('');
  const [bannerAdUnitId, setBannerAdUnitId] = useState('');
  const [feedInterval, setFeedInterval] = useState(6);

  // New sponsored campaign form
  const [spAdvertiser, setSpAdvertiser] = useState('');
  const [spTitle, setSpTitle] = useState('');
  const [spVideoUrl, setSpVideoUrl] = useState('');
  const [spCaption, setSpCaption] = useState('');
  const [spStart, setSpStart] = useState('2026-12-08');
  const [spEnd, setSpEnd] = useState('2026-12-31');
  const [spBudget, setSpBudget] = useState('250');

  // New revenue transaction form
  const [txSource, setTxSource] = useState<'advertisement' | 'sponsored_campaign' | 'promoted_post'>('sponsored_campaign');
  const [txPayer, setTxPayer] = useState('');
  const [txRef, setTxRef] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txStatus, setTxStatus] = useState<'paid' | 'pending' | 'overdue'>('paid');
  const [txDate, setTxDate] = useState('2026-12-08');
  const [txNotes, setTxNotes] = useState('');

  // Grant admin by UID
  const [grantUid, setGrantUid] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  const [notice, setNotice] = useState('');

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const [c, data] = await Promise.all([fetchAdminOverviewCounts(), fetchAdminAllData()]);
      setCounts(c);
      setUsers(data.users);
      setVideos(data.videos);
      setJokes(data.jokes);
      setMemes(data.memes);
      setReports(data.reports);
      setCampaigns(data.campaigns);
      setPromotions(data.promotions);
      setTransactions(data.transactions);
      if (data.adSettings) {
        applyAdSettings(data.adSettings);
      }
    } finally {
      setLoading(false);
    }
  };

  const applyAdSettings = (s: AdSettings) => {
    setAdMobConnected(s.adMobConnected);
    setAdMobApproved(s.adMobApproved);
    setAdMobAppId(s.adMobAppId);
    setFeedAdUnitId(s.feedAdUnitId);
    setBannerAdUnitId(s.bannerAdUnitId);
    setFeedInterval(s.feedInterval);
  };

  useEffect(() => {
    if (isAdmin) {
      loadAdmin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const revenueSummary = useMemo(() => {
    let totalPaid = 0;
    let adRev = 0;
    let sponsorRev = 0;
    let promoRev = 0;
    let outstanding = 0;
    const byDate: Record<string, number> = {};

    transactions.forEach((tx) => {
      if (tx.paymentStatus === 'paid') {
        totalPaid += tx.amount;
        if (tx.sourceType === 'advertisement') adRev += tx.amount;
        if (tx.sourceType === 'sponsored_campaign') sponsorRev += tx.amount;
        if (tx.sourceType === 'promoted_post') promoRev += tx.amount;
        byDate[tx.transactionDate] = (byDate[tx.transactionDate] || 0) + tx.amount;
      } else {
        outstanding += tx.amount;
      }
    });

    const dateRows = Object.entries(byDate).sort((a, b) => b[0].localeCompare(a[0]));
    return { totalPaid, adRev, sponsorRev, promoRev, outstanding, dateRows };
  }, [transactions]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF9FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center">
          <ShieldCheck className="w-10 h-10 text-red-600 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Authorised Administrators Only</h1>
          <p className="text-xs text-slate-600 mt-1.5 mb-5">
            Your account does not hold administrator permissions in the WitBox security registry.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
          >
            Return to WitBox
          </button>
        </div>
      </div>
    );
  }

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] pb-24">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
              aria-label="Back to profile"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">WitBox Administration & Revenue</h1>
          </div>
          <span className="text-xs font-semibold text-[#7542D6] whitespace-nowrap">Verified Admin</span>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'overview', label: 'Overview', icon: ShieldCheck },
              { id: 'moderation', label: 'Moderation', icon: Video },
              { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'open').length})`, icon: Flag },
              { id: 'users', label: 'Users', icon: Users },
              { id: 'campaigns', label: 'Sponsored', icon: Megaphone },
              { id: 'promotions', label: `Promotions (${promotions.filter((p) => p.status === 'pending').length})`, icon: TrendingUp },
              { id: 'ads', label: 'Ad Settings', icon: Sliders },
              { id: 'revenue', label: 'Revenue', icon: DollarSign },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  section === item.id
                    ? 'bg-[#7542D6] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-[#F3EDFC] border border-[#7542D6]/25 text-xs font-semibold text-[#5B2CB5]">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
            Loading live Firestore administration records...
          </div>
        ) : section === 'overview' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Registered Users', val: counts.users, icon: Users },
                { label: 'Uploaded Videos', val: counts.videos, icon: Video },
                { label: 'Published Jokes', val: counts.jokes, icon: Smile },
                { label: 'Published Memes', val: counts.memes, icon: ImageIcon },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className="bg-white border border-slate-200 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-slate-500 mb-2">
                      <span className="text-xs font-medium">{kpi.label}</span>
                      <Icon className="w-4 h-4 text-[#7542D6]" />
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{kpi.val}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <h2 className="text-sm font-bold text-slate-900 mb-2">Moderation Queue Summary</h2>
                <p className="text-xs text-slate-600">
                  Open reports awaiting review:{' '}
                  <strong className="tabular-nums text-slate-900">
                    {reports.filter((r) => r.status === 'open').length}
                  </strong>
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Pending promotion approvals:{' '}
                  <strong className="tabular-nums text-slate-900">
                    {promotions.filter((p) => p.status === 'pending').length}
                  </strong>
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <h2 className="text-sm font-bold text-slate-900 mb-2">Verified Revenue Ledger</h2>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  ${revenueSummary.totalPaid.toFixed(2)}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Outstanding invoices: ${revenueSummary.outstanding.toFixed(2)} · AdMob{' '}
                  {adMobConnected && adMobApproved ? 'Connected & Approved' : 'Not yet connected'}
                </p>
              </div>
            </div>
          </div>
        ) : section === 'moderation' ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Videos ({videos.length})</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {videos.map((v) => (
                  <div key={v.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{v.caption}</p>
                      <p className="text-xs text-slate-500">
                        @{v.authorUsername} · {v.category} · Status: <strong>{v.status}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await adminModerateContent('video', v.id, v.status === 'published' ? 'removed' : 'published');
                          await loadAdmin();
                          onDataMutated();
                          notify('Video moderation status updated.');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {v.status === 'published' ? 'Remove' : 'Restore'}
                      </button>
                    </div>
                  </div>
                ))}
                {videos.length === 0 && <p className="p-6 text-xs text-slate-500 text-center">No videos in database.</p>}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Jokes & Memes ({jokes.length + memes.length})</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {jokes.map((j) => (
                  <div key={j.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">Joke: {j.setup}</p>
                      <p className="text-[11px] text-slate-500">
                        @{j.authorUsername} · {j.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminModerateContent('joke', j.id, j.status === 'published' ? 'removed' : 'published');
                        await loadAdmin();
                        onDataMutated();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      {j.status === 'published' ? 'Remove' : 'Restore'}
                    </button>
                  </div>
                ))}
                {memes.map((m) => (
                  <div key={m.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">Meme: {m.title}</p>
                      <p className="text-[11px] text-slate-500">
                        @{m.authorUsername} · {m.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminModerateContent('meme', m.id, m.status === 'published' ? 'removed' : 'published');
                        await loadAdmin();
                        onDataMutated();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      {m.status === 'published' ? 'Remove' : 'Restore'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : section === 'reports' ? (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {reports.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No moderation reports submitted.</p>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {r.targetType.toUpperCase()} · {r.targetId}
                    </p>
                    <p className="text-xs text-slate-700 mt-0.5">{r.reason}</p>
                    {r.details && <p className="text-xs text-slate-500 mt-0.5">{r.details}</p>}
                    <p className="text-[11px] text-slate-400 mt-1">Status: {r.status}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminResolveReport(r.id, 'action_taken');
                        if (r.targetType === 'video' || r.targetType === 'joke' || r.targetType === 'meme') {
                          await adminModerateContent(r.targetType, r.targetId, 'removed');
                        }
                        await loadAdmin();
                        onDataMutated();
                        notify('Content removed and report closed.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Remove Content
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminResolveReport(r.id, 'dismissed');
                        await loadAdmin();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : section === 'users' ? (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!grantUid.trim() || !grantEmail.trim()) return;
                await adminGrantAdminRole(grantUid.trim(), grantEmail.trim());
                setGrantUid('');
                setGrantEmail('');
                notify('Administrator role granted securely to UID.');
              }}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <h2 className="text-sm font-bold text-slate-900">Assign Administrator Role</h2>
              <p className="text-xs text-slate-500">
                Administrator privileges are granted explicitly by User ID here, never automatically by email registration.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={grantUid}
                  onChange={(e) => setGrantUid(e.target.value)}
                  placeholder="User UID"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="email"
                  required
                  value={grantEmail}
                  onChange={(e) => setGrantEmail(e.target.value)}
                  placeholder="User email"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
                >
                  Grant Admin Permission
                </button>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {users.map((u) => (
                <div key={u.uid} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={u.avatarUrl || '/src/assets/images/avatar_creator_1_1796722944276.jpg'}
                      alt={u.displayName}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {u.displayName} <span className="font-normal text-slate-500">@{u.username}</span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 truncate">
                        UID: {u.uid} · Status: {u.status}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminSetUserStatus(u.uid, u.status === 'active' ? 'suspended' : 'active');
                      await loadAdmin();
                      notify(`Account ${u.status === 'active' ? 'suspended' : 'restored'}.`);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      u.status === 'active'
                        ? 'bg-red-50 text-red-700 hover:bg-red-100'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {u.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    {u.status === 'active' ? 'Suspend' : 'Restore'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : section === 'campaigns' ? (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminCreateSponsoredCampaign({
                  advertiserName: spAdvertiser,
                  campaignTitle: spTitle,
                  videoUrl: spVideoUrl,
                  caption: spCaption,
                  category: 'ENTERTAINMENT',
                  startDate: spStart,
                  endDate: spEnd,
                  status: 'active',
                  agreedBudget: Number(spBudget) || 0,
                  paidAmount: 0,
                });
                setSpAdvertiser('');
                setSpTitle('');
                setSpVideoUrl('');
                setSpCaption('');
                await loadAdmin();
                onDataMutated();
                notify('Sponsored campaign created.');
              }}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">Create Sponsored Video Campaign</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={spAdvertiser}
                  onChange={(e) => setSpAdvertiser(e.target.value)}
                  placeholder="Advertiser / Business name"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  required
                  value={spTitle}
                  onChange={(e) => setSpTitle(e.target.value)}
                  placeholder="Campaign title"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="url"
                  required
                  value={spVideoUrl}
                  onChange={(e) => setSpVideoUrl(e.target.value)}
                  placeholder="Sponsored video URL (https://...)"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={spBudget}
                  onChange={(e) => setSpBudget(e.target.value)}
                  placeholder="Agreed budget (USD)"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
                />
                <input
                  type="date"
                  required
                  value={spStart}
                  onChange={(e) => setSpStart(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="date"
                  required
                  value={spEnd}
                  onChange={(e) => setSpEnd(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={spCaption}
                onChange={(e) => setSpCaption(e.target.value)}
                placeholder="Sponsored video caption"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
              >
                Launch Sponsored Campaign
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {campaigns.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">No sponsored campaigns created yet.</p>
              ) : (
                campaigns.map((c) => (
                  <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {c.campaignTitle} <span className="text-xs font-normal text-slate-500">by {c.advertiserName}</span>
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {c.startDate} to {c.endDate} · Budget: ${c.agreedBudget} · Paid: ${c.paidAmount} · Status:{' '}
                        <strong>{c.status}</strong>
                      </p>
                    </div>
                    <select
                      value={c.status}
                      onChange={async (e) => {
                        await adminUpdateSponsoredCampaignStatus(
                          c.id,
                          e.target.value as 'draft' | 'active' | 'paused' | 'completed',
                        );
                        await loadAdmin();
                        onDataMutated();
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : section === 'promotions' ? (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {promotions.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No creator promotion requests yet.</p>
            ) : (
              promotions.map((p) => (
                <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{p.targetTitle}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      @{p.requesterUsername} · {p.targetType} · Budget: ${p.requestedBudget} · {p.durationDays} days ·{' '}
                      <strong>{p.status}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdatePromotionStatus(p, 'active', 'Approved by WitBox admin');
                        await loadAdmin();
                        onDataMutated();
                        notify('Promotion approved and activated.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdatePromotionStatus(p, 'rejected', 'Declined by moderation');
                        await loadAdmin();
                        notify('Promotion request rejected.');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : section === 'ads' ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminSaveAdSettings({
                adMobConnected,
                adMobApproved,
                adMobAppId,
                feedAdUnitId,
                bannerAdUnitId,
                feedInterval,
              });
              onDataMutated();
              notify('Advertisement settings saved.');
            }}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 max-w-2xl"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Google AdMob & Advertisement Settings</h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Ads will only display inside the Feed and Home screens once your AdMob account is connected and approved below. No fake advertisements or simulated ad revenue are generated beforehand.
              </p>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adMobConnected}
                  onChange={(e) => setAdMobConnected(e.target.checked)}
                  className="w-4 h-4 accent-[#7542D6]"
                />
                Google AdMob account connected
              </label>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adMobApproved}
                  onChange={(e) => setAdMobApproved(e.target.checked)}
                  className="w-4 h-4 accent-[#7542D6]"
                />
                AdMob account & ad units approved for serving
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">AdMob App ID</label>
                <input
                  type="text"
                  value={adMobAppId}
                  onChange={(e) => setAdMobAppId(e.target.value)}
                  placeholder="ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Feed Ad Interval (every N videos)</label>
                <input
                  type="number"
                  min={3}
                  max={30}
                  value={feedInterval}
                  onChange={(e) => setFeedInterval(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Feed Native Ad Unit ID</label>
                <input
                  type="text"
                  value={feedAdUnitId}
                  onChange={(e) => setFeedAdUnitId(e.target.value)}
                  placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/1111111111"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Home Banner Ad Unit ID</label>
                <input
                  type="text"
                  value={bannerAdUnitId}
                  onChange={(e) => setBannerAdUnitId(e.target.value)}
                  placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/2222222222"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
            >
              Save Advertisement Settings
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            {/* Revenue Totals (Strictly from verified Firestore records) */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'Total Recorded Revenue', val: revenueSummary.totalPaid },
                { label: 'Advertising Revenue', val: revenueSummary.adRev },
                { label: 'Sponsored Campaigns', val: revenueSummary.sponsorRev },
                { label: 'Promoted Posts', val: revenueSummary.promoRev },
                { label: 'Outstanding Payments', val: revenueSummary.outstanding },
              ].map((item) => (
                <div key={item.label} className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    ${item.val.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>

            {/* Record Verified Payment */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminRecordRevenueTransaction({
                  sourceType: txSource,
                  referenceId: txRef || 'manual-entry',
                  payerName: txPayer,
                  amount: Number(txAmount) || 0,
                  currency: 'USD',
                  paymentStatus: txStatus,
                  transactionDate: txDate,
                  notes: txNotes,
                });
                setTxPayer('');
                setTxRef('');
                setTxAmount('');
                setTxNotes('');
                await loadAdmin();
                notify('Verified payment record added to ledger.');
              }}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">Record Verified Payment / Invoice</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={txSource}
                  onChange={(e) =>
                    setTxSource(e.target.value as 'advertisement' | 'sponsored_campaign' | 'promoted_post')
                  }
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="sponsored_campaign">Sponsored Campaign</option>
                  <option value="promoted_post">Promoted Post</option>
                  <option value="advertisement">Advertisement Payout</option>
                </select>
                <input
                  type="text"
                  required
                  value={txPayer}
                  onChange={(e) => setTxPayer(e.target.value)}
                  placeholder="Advertiser / Payer name"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="Amount (USD)"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
                />
                <select
                  value={txStatus}
                  onChange={(e) => setTxStatus(e.target.value as 'paid' | 'pending' | 'overdue')}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="paid">Paid (Verified Received)</option>
                  <option value="pending">Pending Payment</option>
                  <option value="overdue">Overdue</option>
                </select>
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  placeholder="Invoice / Campaign Reference"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <input
                type="text"
                value={txNotes}
                onChange={(e) => setTxNotes(e.target.value)}
                placeholder="Verification notes (e.g., Bank transfer ref)"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#7542D6] text-white text-xs font-semibold cursor-pointer"
              >
                Add Ledger Record
              </button>
            </form>

            {/* Revenue By Date & Payment Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-slate-900">Verified Revenue by Date</h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {revenueSummary.dateRows.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500 text-center">No paid transactions yet.</p>
                  ) : (
                    revenueSummary.dateRows.map(([date, amt]) => (
                      <div key={date} className="px-4 py-2.5 flex justify-between text-xs tabular-nums">
                        <span className="font-mono text-slate-600">{date}</span>
                        <span className="font-bold text-slate-900">${amt.toFixed(2)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-slate-900">Payment Records ({transactions.length})</h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {transactions.length === 0 ? (
                    <p className="p-6 text-xs text-slate-500 text-center">
                      No payment transactions recorded yet. Real verified payments appear here.
                    </p>
                  ) : (
                    transactions.map((tx) => (
                      <div key={tx.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {tx.payerName} · <span className="tabular-nums">${tx.amount.toFixed(2)}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {tx.transactionDate} · {tx.sourceType} · Ref: {tx.referenceId}
                          </p>
                        </div>
                        <select
                          value={tx.paymentStatus}
                          onChange={async (e) => {
                            await adminUpdateTransactionStatus(
                              tx.id,
                              e.target.value as 'paid' | 'pending' | 'overdue',
                            );
                            await loadAdmin();
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        >
                          <option value="paid">Paid</option>
                          <option value="pending">Pending</option>
                          <option value="overdue">Overdue</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
