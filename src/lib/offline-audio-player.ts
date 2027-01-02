"use client";

const blobUrlCache = new Map<string, string>();
const inFlightCache = new Map<string, Promise<string | null>>();

export async function resolveCachedAudioUrl(
  staticUrl: string,
  timeoutMs = 4000
): Promise<string | null> {
  if (typeof window === "undefined" || !staticUrl) return null;

  const existing = blobUrlCache.get(staticUrl);
  if (existing) return existing;

  const pending = inFlightCache.get(staticUrl);
  if (pending) return pending;

  const promise = (async (): Promise<string | null> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(staticUrl, {
        signal: controller.signal,
        cache: "force-cache",
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      const url = URL.createObjectURL(blob);
      blobUrlCache.set(staticUrl, url);
      return url;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
      inFlightCache.delete(staticUrl);
    }
  })();

  inFlightCache.set(staticUrl, promise);
  return promise;
}

export async function resolveCachedAudioUrlWithRetry(
  staticUrl: string,
  timeoutMs = 8000
): Promise<string | null> {
  const first = await resolveCachedAudioUrl(staticUrl, timeoutMs);
  if (first) return first;
  await new Promise((r) => window.setTimeout(r, 250));
  return resolveCachedAudioUrl(staticUrl, timeoutMs);
}

export function prefetchAudioUrl(staticUrl: string | undefined): void {
  if (!staticUrl || typeof window === "undefined") return;
  if (blobUrlCache.has(staticUrl) || inFlightCache.has(staticUrl)) return;
  void resolveCachedAudioUrl(staticUrl, 5000);
}

export function playElementUrl(
  el: HTMLAudioElement,
  resolvedUrl: string,
  rate: number
): Promise<void> {
  el.playbackRate = rate;
  if (el.dataset.resolvedUrl === resolvedUrl && el.readyState >= 2) {
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // ignore seek errors
    }
    el.playbackRate = rate;
    return el.play();
  }
  el.dataset.resolvedUrl = resolvedUrl;
  el.src = resolvedUrl;
  el.playbackRate = rate;
  return el.play();
}
