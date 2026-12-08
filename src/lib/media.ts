import { auth } from './firebase';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

export const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ALLOWED_VIDEO_MIME = ['video/mp4', 'video/webm', 'video/quicktime'];

export function normalizeMimeType(mime: string): string {
  return (mime || '').split(';')[0].trim().toLowerCase();
}

export function detectFeedMediaKind(file: File): 'video' | 'photo' | null {
  const mime = normalizeMimeType(file.type);
  if (ALLOWED_VIDEO_MIME.includes(mime)) return 'video';
  if (ALLOWED_IMAGE_MIME.includes(mime)) return 'photo';
  const lower = file.name.toLowerCase();
  if (/\.(mp4|webm|mov)$/.test(lower)) return 'video';
  if (/\.(jpe?g|png|webp|gif)$/.test(lower)) return 'photo';
  return null;
}

export function inferMediaTypeFromUrl(url: string): 'video' | 'photo' {
  const clean = url.split('?')[0].toLowerCase();
  if (/\.(jpe?g|png|webp|gif)$/.test(clean)) return 'photo';
  return 'video';
}

export function validateMediaFile(file: File, kind: 'image' | 'video'): string | null {
  const mime = normalizeMimeType(file.type);
  if (kind === 'image') {
    if (!ALLOWED_IMAGE_MIME.includes(mime)) {
      return 'Please select a JPG, PNG, WebP, or GIF image.';
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return 'Image must be 8 MB or smaller.';
    }
    return null;
  }

  if (!ALLOWED_VIDEO_MIME.includes(mime)) {
    return 'Please select an MP4, WebM, or MOV video file.';
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return 'Video must be 40 MB or smaller for mobile-friendly streaming.';
  }
  return null;
}

/**
 * Compresses static raster images (JPG/PNG/WebP) on-device to optimize mobile upload speed.
 * Animated GIFs pass through unchanged.
 */
export async function optimizeImageForUpload(file: File): Promise<File> {
  if (file.type === 'image/gif' || file.size <= 300 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
        },
        'image/webp',
        0.84,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export async function uploadMediaWithProgress(
  file: File,
  kind: 'image' | 'video',
  onProgress: (percent: number) => void,
): Promise<{ url: string; mimeType: string; size: number }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in before uploading media.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading media.');
  }

  const token = await user.getIdToken();
  const payloadFile = kind === 'image' ? await optimizeImageForUpload(file) : file;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      onProgress(100);
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          url?: string;
          mimeType?: string;
          size?: number;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
          resolve({
            url: parsed.url,
            mimeType: parsed.mimeType || payloadFile.type,
            size: parsed.size || payloadFile.size,
          });
        } else {
          reject(new Error(parsed.error || 'Upload failed.'));
        }
      } catch {
        reject(new Error('Unexpected response from media server.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading media. Check your connection.'));
    };

    const formData = new FormData();
    formData.append('kind', kind);
    formData.append('file', payloadFile);
    xhr.send(formData);
  });
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
