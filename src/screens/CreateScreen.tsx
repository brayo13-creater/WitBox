import React, { useEffect, useRef, useState } from 'react';
import {
  Video,
  Smile,
  Image as ImageIcon,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  MailCheck,
  Music2,
  X,
  Camera,
  Play,
  Pause,
} from 'lucide-react';
import {
  JokeCategory,
  MemeCategory,
  MusicTrack,
  VideoCategory,
  WITBOX_CHANNELS,
} from '../types/witbox';
import { WitBoxLogo } from '../components/WitBoxLogo';
import { SoundPickerModal } from '../components/SoundPickerModal';
import { CameraRecorderModal } from '../components/CameraRecorderModal';
import { useAuth } from '../context/AuthContext';
import {
  detectFeedMediaKind,
  inferMediaTypeFromUrl,
  isSafeMediaUrl,
  uploadMediaWithProgress,
  validateMediaFile,
} from '../lib/media';
import { createJokePost, createMemePost, createVideoPost } from '../lib/witboxService';

export type CreateMode = 'menu' | 'video' | 'joke' | 'meme';

interface CreateScreenProps {
  initialMode?: CreateMode;
  initialSound?: MusicTrack | null;
  onRequireAuth: (reason: string) => void;
  onPublished: (target: 'feed' | 'jokes' | 'memes') => void;
}

export function CreateScreen({
  initialMode = 'menu',
  initialSound = null,
  onRequireAuth,
  onPublished,
}: CreateScreenProps) {
  const { firebaseUser, profile, isVerified, isSuspended, resendVerification, refreshAuthAndProfile } = useAuth();
  const [mode, setMode] = useState<CreateMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Video & Photo Feed Post state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [mediaKind, setMediaKind] = useState<'video' | 'photo'>('video');
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [videoExternalUrl, setVideoExternalUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [videoCategory, setVideoCategory] = useState<VideoCategory>('COMEDY');
  const [channel, setChannel] = useState<string>(WITBOX_CHANNELS[0].id);
  const [audioTitle, setAudioTitle] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<MusicTrack | null>(initialSound);
  const [audioReplaceOriginal, setAudioReplaceOriginal] = useState(true);
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoAudioPlaying, setPhotoAudioPlaying] = useState(false);
  const [videoHashtags, setVideoHashtags] = useState('');
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const feedFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialSound) {
      setSelectedTrack(initialSound);
      setAudioTitle(`${initialSound.title} — ${initialSound.artist}`);
    }
  }, [initialSound]);

  // Joke state
  const [setup, setSetup] = useState('');
  const [punchline, setPunchline] = useState('');
  const [jokeCategory, setJokeCategory] = useState<JokeCategory>('General Humour');
  const [jokeTags, setJokeTags] = useState('');

  // Meme state
  const [memeFile, setMemeFile] = useState<File | null>(null);
  const [memePreviewUrl, setMemePreviewUrl] = useState('');
  const [memeExternalUrl, setMemeExternalUrl] = useState('');
  const [memeTitle, setMemeTitle] = useState('');
  const [memeCategory, setMemeCategory] = useState<MemeCategory>('Relatable');
  const [memeTags, setMemeTags] = useState('');

  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [verificationMsg, setVerificationMsg] = useState('');

  const clearFeedMedia = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    setPhotoAudioPlaying(false);
    if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setVideoFile(null);
    setVideoPreviewUrl('');
    setVideoExternalUrl('');
    setMediaKind('video');
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const detected = detectFeedMediaKind(file);
    if (!detected) {
      setError('Please select a video (MP4, WebM, MOV) or photo (JPG, PNG, WebP, GIF).');
      return;
    }
    const validationErr = validateMediaFile(file, detected === 'photo' ? 'image' : 'video');
    if (validationErr) {
      setError(validationErr);
      return;
    }
    if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setPhotoAudioPlaying(false);
    setMediaKind(detected);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setVideoExternalUrl('');
  };

  const handleMemeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateMediaFile(file, 'image');
    if (validationErr) {
      setError(validationErr);
      return;
    }
    if (memePreviewUrl) URL.revokeObjectURL(memePreviewUrl);
    setMemeFile(file);
    setMemePreviewUrl(URL.createObjectURL(file));
    setMemeExternalUrl('');
  };

  const handlePublishVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setSubmitting(true);
    setUploadProgress(0);

    try {
      let finalVideoUrl = videoExternalUrl.trim();
      if (videoFile) {
        const res = await uploadMediaWithProgress(
          videoFile,
          mediaKind === 'photo' ? 'image' : 'video',
          setUploadProgress,
        );
        finalVideoUrl = res.url;
      } else if (!isSafeMediaUrl(finalVideoUrl)) {
        throw new Error('Record a clip, select a video or photo, or provide a valid HTTPS URL.');
      }

      if (!caption.trim()) {
        throw new Error('Please add a caption for your post.');
      }

      const tags = videoHashtags
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);

      await createVideoPost({
        profile,
        videoUrl: finalVideoUrl,
        mediaType: mediaKind,
        thumbnailUrl: '',
        caption,
        category: videoCategory,
        channel,
        audioTitle: selectedTrack
          ? `${selectedTrack.title} — ${selectedTrack.artist}`
          : audioTitle,
        audioArtist: selectedTrack?.artist || '',
        audioPreviewUrl: selectedTrack?.previewUrl || '',
        audioCoverUrl: selectedTrack?.coverUrl || '',
        audioReplaceOriginal: selectedTrack
          ? mediaKind === 'photo'
            ? true
            : audioReplaceOriginal
          : false,
        hashtags: tags,
      });

      clearFeedMedia();
      setCaption('');
      setAudioTitle('');
      setSelectedTrack(null);
      setVideoHashtags('');
      setUploadProgress(0);
      onPublished('feed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishJoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    if (setup.trim().length < 3) {
      setError('Joke setup must be at least 3 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const tags = jokeTags
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);

      await createJokePost({
        profile,
        setup,
        punchline,
        category: jokeCategory,
        tags,
      });
      setSetup('');
      setPunchline('');
      setJokeTags('');
      onPublished('jokes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish joke.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishMeme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setSubmitting(true);
    setUploadProgress(0);

    try {
      let finalImageUrl = memeExternalUrl.trim();
      if (memeFile) {
        const res = await uploadMediaWithProgress(memeFile, 'image', setUploadProgress);
        finalImageUrl = res.url;
      } else if (!isSafeMediaUrl(finalImageUrl)) {
        throw new Error('Select a meme image or provide a valid HTTPS image URL.');
      }

      if (!memeTitle.trim()) {
        throw new Error('Add a title or caption for your meme.');
      }

      const tags = memeTags
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);

      await createMemePost({
        profile,
        imageUrl: finalImageUrl,
        title: memeTitle,
        category: memeCategory,
        tags,
      });

      setMemeFile(null);
      setMemePreviewUrl('');
      setMemeExternalUrl('');
      setMemeTitle('');
      setMemeTags('');
      setUploadProgress(0);
      onPublished('memes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish meme.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] pb-24">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {mode !== 'menu' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('menu');
                  setError('');
                }}
                aria-label="Back to create options"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <WitBoxLogo size="sm" showWordmark={false} />
            )}
            <h1 className="text-lg font-bold text-[#171224]">
              {mode === 'menu'
                ? 'Create on WitBox'
                : mode === 'video'
                  ? 'Record or Upload'
                  : mode === 'joke'
                    ? 'Create a Joke'
                    : 'Upload Meme'}
            </h1>
          </div>
          <span className="text-xs font-medium text-slate-500">Free for creators</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-6">
        {!firebaseUser ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F3EDFC] text-[#7542D6] flex items-center justify-center mx-auto mb-4">
              <Upload className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Sign in to publish for free</h2>
            <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
              Guests can watch and browse everything on WitBox. Sign in or create a free account to upload videos, submit jokes, and post memes.
            </p>
            <button
              type="button"
              onClick={() => onRequireAuth('Sign in to publish videos, jokes, and memes on WitBox.')}
              className="mt-5 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold cursor-pointer"
            >
              Sign In or Register
            </button>
          </div>
        ) : isSuspended ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
            <h2 className="text-base font-bold text-red-900">Account Suspended</h2>
            <p className="text-xs text-red-700 mt-1">
              Publishing is disabled while your account is under moderation suspension.
            </p>
          </div>
        ) : !isVerified ? (
          <div className="bg-white border border-amber-200 rounded-2xl p-6 text-center space-y-3">
            <MailCheck className="w-9 h-9 text-amber-600 mx-auto" />
            <h2 className="text-base font-bold text-slate-900">Verify your email before publishing</h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              We sent a verification link to your email address. Click the link in your inbox, then tap Refresh Status below.
            </p>
            {verificationMsg && <p className="text-xs font-medium text-emerald-700">{verificationMsg}</p>}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await resendVerification();
                  setVerificationMsg('Verification email sent again.');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Resend Email
              </button>
              <button
                type="button"
                onClick={refreshAuthAndProfile}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#7542D6] text-white text-xs font-semibold hover:bg-[#5B2CB5] cursor-pointer"
              >
                I’ve Verified — Refresh
              </button>
            </div>
          </div>
        ) : mode === 'menu' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setMode('video')}
              className="bg-white border border-slate-200 hover:border-[#7542D6] rounded-2xl p-6 text-left transition-all cursor-pointer group"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#F3EDFC] text-[#7542D6] flex items-center justify-center mb-4 group-hover:bg-[#7542D6] group-hover:text-white transition-colors">
                <Video className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Record or Upload</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Film short videos in-app or upload a video or photo with your favourite global sound.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('joke')}
              className="bg-white border border-slate-200 hover:border-[#7542D6] rounded-2xl p-6 text-left transition-all cursor-pointer group"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#F3EDFC] text-[#7542D6] flex items-center justify-center mb-4 group-hover:bg-[#7542D6] group-hover:text-white transition-colors">
                <Smile className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Create a Joke</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Write a setup and punchline organised under General, School, or Everyday Life.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('meme')}
              className="bg-white border border-slate-200 hover:border-[#7542D6] rounded-2xl p-6 text-left transition-all cursor-pointer group"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#F3EDFC] text-[#7542D6] flex items-center justify-center mb-4 group-hover:bg-[#7542D6] group-hover:text-white transition-colors">
                <ImageIcon className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Upload a Meme</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Share compressed, fast-loading image memes in the responsive WitBox meme grid.
              </p>
            </button>
          </div>
        ) : mode === 'video' ? (
          <form onSubmit={handlePublishVideo} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-800">
                Choose how to create your Feed post
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setCameraOpen(true);
                  }}
                  className="min-h-[82px] p-4 rounded-2xl border-2 border-[#7542D6]/25 bg-[#F3EDFC]/60 hover:bg-[#F3EDFC] hover:border-[#7542D6] text-left flex items-center gap-3.5 transition-colors cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#7542D6] text-white flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#171224]">Record with Camera</p>
                    <p className="text-xs text-slate-600 mt-0.5">15s, 30s, 60s video or snap a photo</p>
                  </div>
                </button>

                <label className="min-h-[82px] p-4 rounded-2xl border border-slate-200 hover:border-[#7542D6] bg-white text-left flex items-center gap-3.5 transition-colors cursor-pointer">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#7542D6] flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Upload Video or Photo</p>
                    <p className="text-xs text-slate-500 mt-0.5">MP4, WebM, MOV or JPG, PNG, WebP</p>
                  </div>
                  <input
                    ref={feedFileInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleVideoFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="pt-1">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Or paste a direct HTTPS video or photo URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={videoExternalUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setVideoExternalUrl(val);
                      if (val) {
                        setVideoFile(null);
                        setMediaKind(inferMediaTypeFromUrl(val));
                        setVideoPreviewUrl(val);
                      } else if (!videoFile) {
                        setVideoPreviewUrl('');
                      }
                    }}
                    placeholder="https://example.com/clip.mp4 or photo.jpg"
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                  />
                  {videoExternalUrl.trim() && !videoFile && (
                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
                      {(['video', 'photo'] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setMediaKind(k)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                            mediaKind === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {videoPreviewUrl && (
              <div className="rounded-2xl overflow-hidden bg-black border border-slate-200 flex flex-col items-center justify-center relative">
                <button
                  type="button"
                  onClick={clearFeedMedia}
                  aria-label="Remove media preview"
                  className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                {mediaKind === 'photo' ? (
                  <div className="w-full flex flex-col items-center">
                    <img
                      src={videoPreviewUrl}
                      alt="Post preview"
                      className="max-h-80 w-full object-contain bg-black"
                    />
                    {selectedTrack && (
                      <div className="w-full px-4 py-2.5 bg-[#171224] text-white flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Music2 className="w-4 h-4 text-[#D4BFFF] shrink-0" />
                          <span className="text-xs font-medium truncate">
                            {selectedTrack.title} — {selectedTrack.artist}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const aud = previewAudioRef.current;
                            if (!aud) return;
                            if (photoAudioPlaying) {
                              aud.pause();
                              setPhotoAudioPlaying(false);
                            } else {
                              aud.play().catch(() => {});
                              setPhotoAudioPlaying(true);
                            }
                          }}
                          className="px-3 py-1 rounded-lg bg-[#7542D6] hover:bg-[#5B2CB5] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          {photoAudioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          {photoAudioPlaying ? 'Pause' : 'Play Sound'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <video
                    ref={previewVideoRef}
                    src={videoPreviewUrl}
                    controls
                    playsInline
                    muted={Boolean(selectedTrack && audioReplaceOriginal)}
                    onPlay={() => {
                      if (selectedTrack && previewAudioRef.current) {
                        previewAudioRef.current.currentTime = 0;
                        previewAudioRef.current.play().catch(() => {});
                      }
                    }}
                    onPause={() => {
                      previewAudioRef.current?.pause();
                    }}
                    onEnded={() => {
                      previewAudioRef.current?.pause();
                    }}
                    className="max-h-80 w-full object-contain"
                  />
                )}
                {selectedTrack && (
                  <audio
                    ref={previewAudioRef}
                    src={selectedTrack.previewUrl}
                    loop
                    onEnded={() => setPhotoAudioPlaying(false)}
                  />
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">Caption</label>
              <textarea
                rows={3}
                required
                maxLength={300}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a punchy caption for this clip..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Category Label</label>
                <select
                  value={videoCategory}
                  onChange={(e) => setVideoCategory(e.target.value as VideoCategory)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#7542D6]"
                >
                  {(['FUNNY', 'COMEDY', 'ENTERTAINMENT', 'SCHOOL HUMOUR', 'EVERYDAY LIFE'] as VideoCategory[]).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Community Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#7542D6]"
                >
                  {WITBOX_CHANNELS.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-800">Soundtrack / Music</label>
                <button
                  type="button"
                  onClick={() => setSoundPickerOpen(true)}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#F3EDFC] hover:bg-[#E8DCFA] text-[#7542D6] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Music2 className="w-3.5 h-3.5" />
                  {selectedTrack ? 'Change Song' : 'Add Song'}
                </button>
              </div>

              {selectedTrack ? (
                <div className="p-3.5 rounded-xl border border-[#7542D6]/30 bg-[#F3EDFC]/45 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {selectedTrack.coverUrl ? (
                        <img
                          src={selectedTrack.coverUrl}
                          alt={selectedTrack.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#7542D6]/15 flex items-center justify-center shrink-0">
                          <Music2 className="w-4 h-4 text-[#7542D6]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{selectedTrack.title}</p>
                        <p className="text-[11px] text-slate-600 truncate">{selectedTrack.artist}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTrack(null);
                        setAudioTitle('');
                      }}
                      aria-label="Remove selected song"
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {mediaKind === 'photo' ? (
                    <p className="text-xs text-slate-600">
                      This song plays automatically with your photo in the Feed.
                    </p>
                  ) : (
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioReplaceOriginal}
                        onChange={(e) => setAudioReplaceOriginal(e.target.checked)}
                        className="w-4 h-4 accent-[#7542D6]"
                      />
                      Mute original video sound and play song instead
                    </label>
                  )}
                </div>
              ) : (
                <input
                  type="text"
                  maxLength={100}
                  value={audioTitle}
                  onChange={(e) => setAudioTitle(e.target.value)}
                  placeholder="Original WitBox Audio (or tap Add Song above)"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">Hashtags</label>
              <input
                type="text"
                value={videoHashtags}
                onChange={(e) => setVideoHashtags(e.target.value)}
                placeholder="comedy, campus, skit"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
              />
            </div>

            {submitting && videoFile && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                  <span>{mediaKind === 'photo' ? 'Compressing & uploading photo...' : 'Uploading video...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#7542D6] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Publishing to Feed...' : `Publish ${mediaKind === 'photo' ? 'Photo' : 'Video'} to Feed`}
            </button>
          </form>
        ) : mode === 'joke' ? (
          <form onSubmit={handlePublishJoke} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">Joke Setup / Text</label>
              <textarea
                rows={3}
                required
                maxLength={500}
                value={setup}
                onChange={(e) => setSetup(e.target.value)}
                placeholder="Write the joke setup or one-liner..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">Punchline (optional for one-liners)</label>
              <textarea
                rows={2}
                maxLength={400}
                value={punchline}
                onChange={(e) => setPunchline(e.target.value)}
                placeholder="Deliver the punchline..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Category</label>
                <select
                  value={jokeCategory}
                  onChange={(e) => setJokeCategory(e.target.value as JokeCategory)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#7542D6]"
                >
                  {(['General Humour', 'School Humour', 'Everyday Life', 'Work & Tech', 'One-Liners'] as JokeCategory[]).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Tags</label>
                <input
                  type="text"
                  value={jokeTags}
                  onChange={(e) => setJokeTags(e.target.value)}
                  placeholder="pun, monday, class"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish Joke'}
            </button>
          </form>
        ) : (
          <form onSubmit={handlePublishMeme} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2">
                Select Meme Image (JPG, PNG, WebP, GIF · Max 8 MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleMemeFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#F3EDFC] file:text-[#7542D6] hover:file:bg-[#E8DCFA] cursor-pointer"
              />
              <div className="mt-3">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Or paste a direct HTTPS image URL
                </label>
                <input
                  type="url"
                  value={memeExternalUrl}
                  onChange={(e) => {
                    setMemeExternalUrl(e.target.value);
                    if (e.target.value) {
                      setMemeFile(null);
                      setMemePreviewUrl(e.target.value);
                    }
                  }}
                  placeholder="https://example.com/meme.jpg"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                />
              </div>
            </div>

            {memePreviewUrl && (
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 max-h-72 flex items-center justify-center">
                <img src={memePreviewUrl} alt="Meme preview" className="max-h-72 object-contain" />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">Meme Title / Caption</label>
              <input
                type="text"
                required
                maxLength={180}
                value={memeTitle}
                onChange={(e) => setMemeTitle(e.target.value)}
                placeholder="When the Wi-Fi drops during the final slide..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Category</label>
                <select
                  value={memeCategory}
                  onChange={(e) => setMemeCategory(e.target.value as MemeCategory)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#7542D6]"
                >
                  {(['Relatable', 'School', 'Gaming & Tech', 'Reactions', 'Trending'] as MemeCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">Tags</label>
                <input
                  type="text"
                  value={memeTags}
                  onChange={(e) => setMemeTags(e.target.value)}
                  placeholder="mood, monday, coffee"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#7542D6]"
                />
              </div>
            </div>

            {submitting && memeFile && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                  <span>Compressing & uploading image...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#7542D6] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Publishing Meme...' : 'Publish Meme'}
            </button>
          </form>
        )}
      </main>
      <SoundPickerModal
        open={soundPickerOpen}
        selectedTrack={selectedTrack}
        onSelectTrack={(track) => {
          setSelectedTrack(track);
          setAudioTitle(track ? `${track.title} — ${track.artist}` : '');
          setPhotoAudioPlaying(false);
        }}
        onClose={() => setSoundPickerOpen(false)}
      />
      <CameraRecorderModal
        open={cameraOpen}
        selectedTrack={selectedTrack}
        onOpenSoundPicker={() => setSoundPickerOpen(true)}
        onClearSound={() => {
          setSelectedTrack(null);
          setAudioTitle('');
        }}
        onSwitchToUpload={() => {
          setTimeout(() => feedFileInputRef.current?.click(), 80);
        }}
        onCaptureComplete={(file, kind, previewUrl) => {
          if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(videoPreviewUrl);
          }
          setPhotoAudioPlaying(false);
          setVideoFile(file);
          setMediaKind(kind);
          setVideoPreviewUrl(previewUrl);
          setVideoExternalUrl('');
        }}
        onClose={() => setCameraOpen(false)}
      />
    </div>
  );
}
