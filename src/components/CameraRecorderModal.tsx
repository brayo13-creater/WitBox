import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  SwitchCamera,
  Timer,
  Music2,
  Upload,
  Check,
  RotateCcw,
  Camera,
  Video,
  AlertCircle,
  Square,
} from 'lucide-react';
import { MusicTrack } from '../types/witbox';

export type CameraCaptureMode = '15s' | '30s' | '60s' | 'photo';

interface CameraRecorderModalProps {
  open: boolean;
  selectedTrack: MusicTrack | null;
  onOpenSoundPicker: () => void;
  onClearSound: () => void;
  onSwitchToUpload: () => void;
  onCaptureComplete: (file: File, kind: 'video' | 'photo', previewUrl: string) => void;
  onClose: () => void;
}

function getDurationLimitSeconds(mode: CameraCaptureMode): number {
  if (mode === '15s') return 15;
  if (mode === '30s') return 30;
  if (mode === '60s') return 60;
  return 0;
}

function pickSupportedVideoMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CameraRecorderModal({
  open,
  selectedTrack,
  onOpenSoundPicker,
  onClearSound,
  onSwitchToUpload,
  onCaptureComplete,
  onClose,
}: CameraRecorderModalProps) {
  const [captureMode, setCaptureMode] = useState<CameraCaptureMode>('30s');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [timerSec, setTimerSec] = useState<0 | 3>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [cameraError, setCameraError] = useState('');
  const [micWarning, setMicWarning] = useState('');

  const [capturedUrl, setCapturedUrl] = useState('');
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [capturedKind, setCapturedKind] = useState<'video' | 'photo'>('video');

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const reviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const soundAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordIntervalRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const handedOffRef = useRef(false);
  const capturedUrlRef = useRef('');

  useEffect(() => {
    capturedUrlRef.current = capturedUrl;
  }, [capturedUrl]);

  const stopSoundAudio = useCallback(() => {
    if (soundAudioRef.current) {
      soundAudioRef.current.pause();
      soundAudioRef.current.currentTime = 0;
    }
  }, []);

  const stopAllTimers = useCallback(() => {
    if (recordIntervalRef.current !== null) {
      window.clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  }, []);

  const startCameraStream = useCallback(async () => {
    stopCameraStream();
    setCameraError('');
    setMicWarning('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('In-app camera recording is not supported in this browser. You can upload a video or photo from your device instead.');
      return;
    }

    const wantAudio = captureMode !== 'photo';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: wantAudio,
      });
      streamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        liveVideoRef.current.play().catch(() => {});
      }
    } catch {
      if (wantAudio) {
        try {
          const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode },
            audio: false,
          });
          streamRef.current = videoOnlyStream;
          setMicWarning('Microphone access unavailable — recording video without mic audio.');
          if (liveVideoRef.current) {
            liveVideoRef.current.srcObject = videoOnlyStream;
            liveVideoRef.current.play().catch(() => {});
          }
          return;
        } catch {
          // Fall through to full camera error
        }
      }
      setCameraError(
        'Camera permission was denied or no camera was detected. Allow camera access or upload a video/photo from your device.',
      );
    }
  }, [captureMode, facingMode, stopCameraStream]);

  useEffect(() => {
    if (!open) {
      stopAllTimers();
      stopSoundAudio();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop errors on close
        }
      }
      stopCameraStream();
      setIsRecording(false);
      setCountdown(null);
      setElapsedSec(0);
      if (!handedOffRef.current && capturedUrlRef.current) {
        URL.revokeObjectURL(capturedUrlRef.current);
      }
      handedOffRef.current = false;
      setCapturedUrl('');
      setCapturedFile(null);
      return;
    }

    handedOffRef.current = false;
    if (!capturedUrl) {
      startCameraStream();
    }

    return () => {
      stopAllTimers();
      stopSoundAudio();
      stopCameraStream();
    };
  }, [open, facingMode, captureMode, capturedUrl, startCameraStream, stopAllTimers, stopCameraStream, stopSoundAudio]);

  const stopRecording = useCallback(() => {
    stopAllTimers();
    stopSoundAudio();
    setIsRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }, [stopAllTimers, stopSoundAudio]);

  const takePhoto = useCallback(() => {
    const videoEl = liveVideoRef.current;
    if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
      setCameraError('Camera preview is still starting. Wait a moment and try again.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `witbox_photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const url = URL.createObjectURL(file);
        stopCameraStream();
        setCapturedKind('photo');
        setCapturedFile(file);
        setCapturedUrl(url);
        if (selectedTrack && soundAudioRef.current) {
          soundAudioRef.current.currentTime = 0;
          soundAudioRef.current.play().catch(() => {});
        }
      },
      'image/jpeg',
      0.92,
    );
  }, [facingMode, selectedTrack, stopCameraStream]);

  const beginVideoRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) {
      setCameraError('Camera stream is not ready yet.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setCameraError('Video recording is not supported in this browser. Please upload a video file instead.');
      return;
    }

    const chosenMime = pickSupportedVideoMime();
    const baseMime = chosenMime.split(';')[0] || 'video/webm';
    const ext = baseMime === 'video/mp4' ? 'mp4' : 'webm';

    chunksRef.current = [];
    let recorder: MediaRecorder;
    try {
      recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
    } catch {
      setCameraError('Could not start video recorder on this device. Try uploading a video file instead.');
      return;
    }

    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: baseMime });
      if (blob.size === 0) {
        return;
      }
      const file = new File([blob], `witbox_clip_${Date.now()}.${ext}`, { type: baseMime });
      const url = URL.createObjectURL(file);
      stopCameraStream();
      setCapturedKind('video');
      setCapturedFile(file);
      setCapturedUrl(url);
    };

    recorder.start(250);
    setIsRecording(true);
    setElapsedSec(0);

    if (selectedTrack && soundAudioRef.current) {
      soundAudioRef.current.currentTime = 0;
      soundAudioRef.current.play().catch(() => {});
    }

    const maxSec = getDurationLimitSeconds(captureMode);
    const startTs = Date.now();
    recordIntervalRef.current = window.setInterval(() => {
      const secs = Math.floor((Date.now() - startTs) / 1000);
      setElapsedSec(secs);
      if (maxSec > 0 && secs >= maxSec) {
        stopRecording();
      }
    }, 250);
  }, [captureMode, selectedTrack, stopCameraStream, stopRecording]);

  const handleShutterPress = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (countdown !== null) {
      stopAllTimers();
      setCountdown(null);
      return;
    }

    const executeCapture = () => {
      if (captureMode === 'photo') {
        takePhoto();
      } else {
        beginVideoRecording();
      }
    };

    if (timerSec === 0) {
      executeCapture();
      return;
    }

    setCountdown(timerSec);
    let remaining = timerSec;
    countdownIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        stopAllTimers();
        setCountdown(null);
        executeCapture();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  const handleRetake = () => {
    stopSoundAudio();
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
    }
    setCapturedUrl('');
    setCapturedFile(null);
    setElapsedSec(0);
  };

  const handleUseCaptured = () => {
    if (!capturedFile || !capturedUrl) return;
    stopSoundAudio();
    handedOffRef.current = true;
    onCaptureComplete(capturedFile, capturedKind, capturedUrl);
    onClose();
  };

  if (!open) return null;

  const maxSec = getDurationLimitSeconds(captureMode);
  const progressPct = maxSec > 0 ? Math.min(100, (elapsedSec / maxSec) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D0916] text-white flex flex-col items-center justify-between"
      role="dialog"
      aria-modal="true"
      aria-label="WitBox Camera Studio"
    >
      {selectedTrack && (
        <audio ref={soundAudioRef} src={selectedTrack.previewUrl} loop />
      )}

      {/* Top Overlay Bar */}
      <div className="w-full max-w-[480px] px-4 pt-3 pb-2 z-20 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={isRecording}
          aria-label="Close camera"
          className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white hover:bg-black/75 disabled:opacity-40 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* TikTok-style Add Sound Button at Top Center */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => {
              stopSoundAudio();
              onOpenSoundPicker();
            }}
            className="min-h-[40px] max-w-[210px] px-3.5 py-1.5 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Music2 className="w-3.5 h-3.5 text-[#D4BFFF] shrink-0" />
            <span className="truncate">
              {selectedTrack ? `${selectedTrack.title} — ${selectedTrack.artist}` : 'Add Sound'}
            </span>
          </button>
          {selectedTrack && !isRecording && (
            <button
              type="button"
              onClick={() => {
                stopSoundAudio();
                onClearSound();
              }}
              aria-label="Remove sound"
              className="w-8 h-8 rounded-full bg-black/60 border border-white/15 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right Quick Controls */}
        <div className="flex items-center gap-1.5">
          {!capturedUrl && (
            <>
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                aria-label="Flip camera"
                className="min-w-[42px] min-h-[42px] rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white hover:bg-black/75 disabled:opacity-40 cursor-pointer"
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setTimerSec((t) => (t === 0 ? 3 : 0))}
                aria-label={timerSec === 3 ? 'Disable 3 second countdown' : 'Enable 3 second countdown'}
                className={`min-w-[42px] min-h-[42px] px-2 rounded-full border flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                  timerSec === 3
                    ? 'bg-[#7542D6] border-[#7542D6] text-white'
                    : 'bg-black/50 border-white/15 text-white hover:bg-black/75'
                }`}
              >
                <Timer className="w-4 h-4" />
                {timerSec === 3 && <span>3s</span>}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Viewfinder / Review Frame */}
      <div className="relative flex-1 w-full max-w-[480px] mx-auto my-1 rounded-3xl overflow-hidden bg-black border border-white/10 flex items-center justify-center">
        {/* Recording Top Progress Bar */}
        {(isRecording || elapsedSec > 0) && !capturedUrl && captureMode !== 'photo' && (
          <div className="absolute top-0 inset-x-0 z-20 p-3 space-y-2 bg-gradient-to-b from-black/70 to-transparent">
            <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-[#7542D6] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-center">
              <span className="px-2.5 py-0.5 rounded-md bg-black/65 text-xs font-mono tabular-nums text-white">
                {formatSeconds(elapsedSec)} / {formatSeconds(maxSec)}
              </span>
            </div>
          </div>
        )}

        {micWarning && !cameraError && !capturedUrl && (
          <div className="absolute top-12 inset-x-4 z-20 px-3 py-2 rounded-xl bg-amber-950/90 border border-amber-500/40 text-[11px] text-amber-100 text-center">
            {micWarning}
          </div>
        )}

        {capturedUrl ? (
          capturedKind === 'photo' ? (
            <img
              src={capturedUrl}
              alt="Captured photo preview"
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <video
              ref={reviewVideoRef}
              src={capturedUrl}
              autoPlay
              loop
              playsInline
              muted={Boolean(selectedTrack)}
              onPlay={() => {
                if (selectedTrack && soundAudioRef.current) {
                  soundAudioRef.current.currentTime = 0;
                  soundAudioRef.current.play().catch(() => {});
                }
              }}
              className="w-full h-full object-cover bg-black"
            />
          )
        ) : cameraError ? (
          <div className="p-6 text-center max-w-sm space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-300 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">Camera Unavailable</h3>
            <p className="text-xs text-white/75 leading-relaxed">{cameraError}</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={startCameraStream}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white cursor-pointer"
              >
                Retry Camera
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToUpload();
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#7542D6] hover:bg-[#5B2CB5] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Upload Video or Photo
              </button>
            </div>
          </div>
        ) : (
          <video
            ref={liveVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
          />
        )}

        {/* 3-2-1 Countdown Overlay */}
        {countdown !== null && (
          <div className="absolute inset-0 z-30 bg-black/45 flex items-center justify-center">
            <span className="text-7xl font-extrabold text-white drop-shadow-lg tabular-nums">
              {countdown}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="w-full max-w-[480px] px-4 pt-3 pb-6 z-20 space-y-4">
        {capturedUrl ? (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleRetake}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Retake
            </button>
            <button
              type="button"
              onClick={handleUseCaptured}
              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#7542D6] hover:bg-[#5B2CB5] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Use {capturedKind === 'photo' ? 'Photo' : 'Video'}
            </button>
          </div>
        ) : (
          <>
            {/* Mode Switcher: 15s | 30s | 60s | Photo */}
            <div className="flex items-center justify-center gap-2">
              {(['15s', '30s', '60s', 'photo'] as CameraCaptureMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setCaptureMode(m)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                    captureMode === m
                      ? 'bg-white text-[#171224]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {m === 'photo' ? 'Photo' : m}
                </button>
              ))}
            </div>

            {/* Shutter Row: Upload | Record/Snap | Flip/Mode hint */}
            <div className="flex items-center justify-around">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => {
                  onClose();
                  onSwitchToUpload();
                }}
                className="min-w-[64px] min-h-[48px] flex flex-col items-center justify-center gap-1 text-white/85 hover:text-white cursor-pointer disabled:opacity-40"
              >
                <span className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium">Upload</span>
              </button>

              <button
                type="button"
                disabled={Boolean(cameraError)}
                onClick={handleShutterPress}
                aria-label={
                  isRecording
                    ? 'Stop recording'
                    : captureMode === 'photo'
                      ? 'Take photo'
                      : 'Start recording'
                }
                className="w-20 h-20 rounded-full border-4 border-white/90 flex items-center justify-center p-1.5 cursor-pointer disabled:opacity-40 transition-transform active:scale-95"
              >
                {isRecording ? (
                  <span className="w-8 h-8 rounded-lg bg-red-500 flex items-center justify-center">
                    <Square className="w-3.5 h-3.5 fill-white text-white" />
                  </span>
                ) : captureMode === 'photo' ? (
                  <span className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#171224]">
                    <Camera className="w-7 h-7" />
                  </span>
                ) : (
                  <span className="w-full h-full rounded-full bg-[#7542D6] flex items-center justify-center text-white">
                    <Video className="w-7 h-7" />
                  </span>
                )}
              </button>

              <div className="min-w-[64px] flex flex-col items-center justify-center text-center text-white/70">
                <span className="text-[11px] font-medium">
                  {isRecording ? 'Recording' : captureMode === 'photo' ? 'Snap' : `Max ${captureMode}`}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
