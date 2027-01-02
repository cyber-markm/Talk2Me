"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Loader2,
  Plus,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { findOfflineClipsForPhrase } from "@/lib/offline-audio-lookup";
import {
  playElementUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import type { AccentId, PhrasebookItem } from "@/lib/types";

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

interface PhrasebookDrawerProps {
  items: PhrasebookItem[];
  accentId: AccentId;
  speechSpeed: "normal" | "slow";
  apiConfigured: boolean | null;
  isOnline: boolean;
  onToggleMastered: (id: string) => void;
  onDelete: (id: string) => void;
  onAddManual: (phrase: string, note: string) => void;
  onClose: () => void;
}

type FilterTab = "practice" | "mastered" | "all";

export function PhrasebookDrawer({
  items,
  accentId,
  speechSpeed,
  apiConfigured,
  isOnline,
  onToggleMastered,
  onDelete,
  onAddManual,
  onClose,
}: PhrasebookDrawerProps) {
  const [tab, setTab] = useState<FilterTab>("practice");
  const [showAdd, setShowAdd] = useState(false);
  const [newPhrase, setNewPhrase] = useState("");
  const [newNote, setNewNote] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const playbackSeqRef = useRef(0);
  const pairTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const accent = getAccentById(accentId);
  const usingNaturalVoice = isOnline && apiConfigured !== false;
  const playbackRate = speechSpeed === "slow" ? 0.8 : 1.0;

  const filtered = items.filter((item) => {
    if (tab === "practice") return !item.mastered;
    if (tab === "mastered") return item.mastered;
    return true;
  });

  const practiceCount = items.filter((i) => !i.mastered).length;
  const masteredCount = items.filter((i) => i.mastered).length;

  const getAudioElement = () => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      audioRef.current = el;
    }
    return audioRef.current;
  };

  const stopPlayback = () => {
    playbackSeqRef.current += 1;
    if (pairTimerRef.current !== null) {
      clearTimeout(pairTimerRef.current);
      pairTimerRef.current = null;
    }
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // ignore if media not yet ready
      }
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setLoadingId(null);
    setPlayingId(null);
  };

  useEffect(() => {
    const cache = blobCacheRef.current;
    return () => {
      playbackSeqRef.current += 1;
      if (pairTimerRef.current !== null) {
        clearTimeout(pairTimerRef.current);
        pairTimerRef.current = null;
      }
      const el = audioRef.current;
      if (el) {
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.removeAttribute("src");
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playBrowserFallback = (id: string, text: string, seq: number) => {
    if (seq !== playbackSeqRef.current) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setLoadingId(null);
      setPlayingId(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = accent.languageCode;
      utterance.rate = speechSpeed === "slow" ? 0.78 : 0.94;
      const voices = window.speechSynthesis.getVoices();
      const match =
        voices.find(
          (v) => v.lang.toLowerCase() === accent.languageCode.toLowerCase()
        ) ?? voices.find((v) => v.lang.toLowerCase().startsWith("en-"));
      if (match) utterance.voice = match;
      utterance.onend = () => {
        if (seq === playbackSeqRef.current) setPlayingId(null);
      };
      utterance.onerror = () => {
        if (seq === playbackSeqRef.current) setPlayingId(null);
      };
      setLoadingId(null);
      setPlayingId(id);
      window.speechSynthesis.speak(utterance);
    } catch {
      if (seq === playbackSeqRef.current) {
        setLoadingId(null);
        setPlayingId(null);
      }
    }
  };

  const speakPhrase = async (item: PhrasebookItem) => {
    if (playingId === item.id || loadingId === item.id) {
      stopPlayback();
      return;
    }

    stopPlayback();
    const seq = playbackSeqRef.current;
    const el = getAudioElement();

    const playUrl = (url: string) => {
      if (seq !== playbackSeqRef.current) return;
      el.onended = () => {
        if (seq === playbackSeqRef.current) setPlayingId(null);
      };
      el.onerror = () => {
        if (seq === playbackSeqRef.current) {
          playBrowserFallback(item.id, item.phrase, seq);
        }
      };
      setLoadingId(null);
      setPlayingId(item.id);
      void playElementUrl(el, url, playbackRate).catch(() => {
        if (seq === playbackSeqRef.current) {
          playBrowserFallback(item.id, item.phrase, seq);
        }
      });
    };

    // 1. Instant offline multi-accent playback for saved drills, pairs, upgrades & shadowing lines
    const offlineUrls = findOfflineClipsForPhrase(accentId, item.phrase);
    if (offlineUrls.length === 1) {
      setPlayingId(item.id);
      const resolved = await resolveCachedAudioUrl(offlineUrls[0], 4000);
      if (seq !== playbackSeqRef.current) return;
      if (resolved) {
        playUrl(resolved);
        return;
      }
    } else if (offlineUrls.length === 2) {
      setPlayingId(item.id);
      const [firstRes, secondRes] = await Promise.all([
        resolveCachedAudioUrl(offlineUrls[0], 4000),
        resolveCachedAudioUrl(offlineUrls[1], 4000),
      ]);
      if (seq !== playbackSeqRef.current) return;
      if (firstRes && secondRes) {
        el.onended = () => {
          if (seq !== playbackSeqRef.current) return;
          pairTimerRef.current = setTimeout(() => {
            pairTimerRef.current = null;
            if (seq !== playbackSeqRef.current) return;
            playUrl(secondRes);
          }, speechSpeed === "slow" ? 550 : 350);
        };
        el.onerror = () => {
          if (seq === playbackSeqRef.current) {
            playBrowserFallback(item.id, item.phrase, seq);
          }
        };
        void playElementUrl(el, firstRes, playbackRate).catch(() => {
          if (seq === playbackSeqRef.current) {
            playBrowserFallback(item.id, item.phrase, seq);
          }
        });
        return;
      }
    }

    if (!usingNaturalVoice) {
      playBrowserFallback(item.id, item.phrase, seq);
      return;
    }

    const cacheKey = `${accentId}:${item.phrase.trim().toLowerCase()}`;
    const cachedUrl = blobCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      playUrl(cachedUrl);
      return;
    }

    // Prime persistent HTMLAudioElement synchronously inside the user tap so mobile browsers allow playback after fetch
    el.onended = null;
    el.onerror = null;
    el.dataset.resolvedUrl = "";
    el.src = SILENT_WAV_DATA_URI;
    void el
      .play()
      .then(() => {
        if (seq === playbackSeqRef.current && el.src === SILENT_WAV_DATA_URI) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {});

    setLoadingId(item.id);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch("/api/phrasebook-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phrase: item.phrase, accentId }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Audio unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      blobCacheRef.current.set(cacheKey, url);
      playUrl(url);
    } catch {
      playBrowserFallback(item.id, item.phrase, seq);
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPhrase.trim();
    if (!cleaned) return;
    onAddManual(cleaned, newNote.trim());
    setNewPhrase("");
    setNewNote("");
    setShowAdd(false);
    setTab("practice");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#050914]/50 backdrop-blur-[2px] dark:bg-black/70">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E0D3] bg-[#F6F3EC] shadow-xl dark:border-[#1A2640] dark:bg-[#050914]">
        <div className="safe-pt flex items-center justify-between gap-2 border-b border-[#E6E0D3] bg-[#FCFBF8] px-5 py-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              <Bookmark className="h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              My Phrasebook
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {usingNaturalVoice
                ? `Active accent: ${accent.shortLabel} · Saved on your device`
                : `Active accent: ${accent.shortLabel} · Works 100% offline`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPlayback();
              onClose();
            }}
            className="shrink-0 rounded-xl p-2 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
            aria-label="Close phrasebook"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter tabs + Add button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D3] bg-[#FCFBF8] px-4 py-3 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div className="inline-flex rounded-xl border border-[#E6E0D3] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
            {[
              { id: "practice" as FilterTab, label: `Practice (${new Intl.NumberFormat().format(practiceCount)})` },
              { id: "mastered" as FilterTab, label: `Done (${new Intl.NumberFormat().format(masteredCount)})` },
              { id: "all" as FilterTab, label: "All" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold tabular-nums transition ${
                  tab === t.id
                    ? "bg-white text-[#0B1324] shadow-xs dark:bg-[#162544] dark:text-[#F4F2EC]"
                    : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0B162C] px-3 py-1.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        {/* Manual Add Form */}
        {showAdd && (
          <form
            onSubmit={handleSubmit}
            className="space-y-2 border-b border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]"
          >
            <input
              type="text"
              enterKeyHint="next"
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              placeholder="Phrase or word to remember..."
              maxLength={180}
              className="w-full rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
            />
            <input
              type="text"
              enterKeyHint="done"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Short tip or meaning (optional)"
              maxLength={220}
              className="w-full rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#EAE5D9] dark:text-slate-300 dark:hover:bg-[#121D35]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B162C] px-3.5 py-1.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
              >
                Save Phrase
              </button>
            </div>
          </form>
        )}

        {/* Items list */}
        <div className="safe-pb flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-[#F6F3EC] p-4 dark:bg-[#050914]">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Bookmark className="h-8 w-8 text-slate-400 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                {items.length === 0
                  ? "Your Phrasebook is empty"
                  : tab === "mastered"
                    ? "No mastered phrases yet"
                    : "All caught up!"}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                {items.length === 0
                  ? "Save tricky words from Sound Drills, finish a live call or teleprompter reading, or tap Add above to build your own list."
                  : "Upgrades and words to practice from your calls & teleprompter readings show up here automatically."}
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const isLoading = loadingId === item.id;
              const isPlaying = playingId === item.id;
              return (
                <div
                  key={item.id}
                  className="glass-card space-y-2 rounded-2xl p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      title={`${item.kind === "upgrade" ? "Better Way" : "Practice"} · ${item.sourceTitle}`}
                      className="min-w-0 truncate rounded-md bg-[#F2EFE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0B162C] dark:bg-[#121D35] dark:text-slate-300"
                    >
                      {item.kind === "upgrade" ? "Better Way" : "Practice"} ·{" "}
                      {item.sourceTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (playingId === item.id || loadingId === item.id) {
                          stopPlayback();
                        }
                        onDelete(item.id);
                      }}
                      className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                      aria-label="Remove phrase"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {item.original && (
                    <p className="text-xs text-slate-500 line-through [overflow-wrap:anywhere] dark:text-slate-400">
                      {item.original}
                    </p>
                  )}

                  <p className="text-sm font-bold leading-snug text-[#0B1324] [overflow-wrap:anywhere] dark:text-[#F4F2EC]">
                    &ldquo;{item.phrase}&rdquo;
                  </p>

                  {item.note && (
                    <p className="text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-400">
                      {item.note}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void speakPhrase(item)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        isPlaying || isLoading
                          ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                          : "border-[#E2DCD0] bg-[#F9F7F2] text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
                      }`}
                    >
                      {isLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8C6B23] dark:text-[#D8BE82]" />
                      ) : isPlaying ? (
                        <Square className="h-3 w-3 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                      )}
                      {isLoading ? "Loading..." : isPlaying ? "Stop" : "Listen"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMastered(item.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                        item.mastered
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200"
                          : "border-[#E2DCD0] bg-[#F9F7F2] text-[#0B1324] hover:border-emerald-500 hover:text-emerald-700 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {item.mastered ? "Mastered" : "Mark Done"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
