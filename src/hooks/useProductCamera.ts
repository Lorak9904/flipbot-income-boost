import { useEffect, useRef, useState } from 'react';

export function useProductCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'opening' | 'ready' | 'failed'>('opening');

  useEffect(() => {
    const preview = video.current;
    let closed = false;
    let stream: MediaStream | undefined;

    function close() {
      closed = true;
      stream?.getTracks().forEach(track => track.stop());
      preview.srcObject = null;
    }

    function fail() {
      if (closed) return;
      close();
      setStatus('failed');
    }

    async function open() {
      // Avoid duplicate permission requests during React's development remount.
      await Promise.resolve();
      if (closed) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (closed) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        stream.getVideoTracks().forEach(track => { track.onended = fail; });
        preview.srcObject = stream;
        await preview.play();
        if (!closed) setStatus('ready');
      } catch {
        fail();
      }
    }
    open();
    return close;
  }, [attempt]);

  function retry() {
    setStatus('opening');
    setAttempt(value => value + 1);
  }

  return { video, status, retry };
}

export async function capturePhoto(video: HTMLVideoElement): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context || video.readyState < video.HAVE_CURRENT_DATA) throw new Error('No camera frame');
  context.drawImage(video, 0, 0);
  const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!jpeg) throw new Error('No camera image');
  return new File([jpeg], `photo-${crypto.randomUUID()}.jpg`, { type: 'image/jpeg' });
}
