'use client';

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission === 'denied') {
    return false;
  }

  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

export function sendNotification(title: string, body: string, icon?: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }

  if (Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: icon || '/logo.svg',
      badge: '/logo.svg',
      tag: 'study-planner',
      requireInteraction: true,
      renotify: true,
    });
  }
}

export function playNotificationSound() {
  if (typeof window === 'undefined') return;
  try {
    const audioContext = new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.value = 0.3;

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.3);

    setTimeout(() => {
      const osc2 = audioContext.createOscillator();
      const gain2 = audioContext.createGain();
      osc2.connect(gain2);
      gain2.connect(audioContext.destination);
      osc2.frequency.value = 1000;
      osc2.type = 'sine';
      gain2.gain.value = 0.3;
      osc2.start();
      osc2.stop(audioContext.currentTime + 0.3);
    }, 350);
  } catch {
    // Audio context not available
  }
}

/**
 * Media Session API — shows timer info on Android/iOS lock screen
 * and notification center. Also enables media controls on lock screen.
 */
export function updateMediaSession(options: {
  title: string;
  artist: string;
  isPlaying: boolean;
  elapsedTime?: number;
  totalDuration?: number;
}) {
  if (typeof window === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }

  navigator.mediaSession.metadata = new MediaMetadata({
    title: options.title,
    artist: options.artist,
    album: 'Study Planner',
  });

  const state = options.isPlaying ? 'playing' : 'paused';
  navigator.mediaSession.playbackState = state;

  if (options.totalDuration !== undefined && options.elapsedTime !== undefined) {
    try {
      (navigator.mediaSession as any).setPositionState({
        duration: options.totalDuration,
        playbackRate: 1,
        position: Math.min(options.elapsedTime, options.totalDuration),
      });
    } catch {
      // setPositionState not supported in all browsers
    }
  }
}

/** Clear media session when timer stops */
export function clearMediaSession() {
  if (typeof window === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }
  navigator.mediaSession.playbackState = 'none';
  navigator.mediaSession.metadata = null;
}
