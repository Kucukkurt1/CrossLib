"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Minus, Plus, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/** `public/audio/zen-ambient.mp3` */
export const ZEN_AMBIENT_AUDIO_SRC = "/audio/zen-ambient.mp3";

/** Skip leading silence in the encoded file (seconds). Loops restart here, not at 0. */
const ZEN_AMBIENT_TRIM_START_SEC = 2;

function loopStartTimeSec(duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return ZEN_AMBIENT_TRIM_START_SEC;
  return Math.min(ZEN_AMBIENT_TRIM_START_SEC, Math.max(0, duration - 0.25));
}

function seekAmbientToLoopStart(el: HTMLAudioElement) {
  try {
    el.currentTime = loopStartTimeSec(el.duration);
  } catch {
    //
  }
}

const STORAGE_ENABLED = "crosslib:zenMusicEnabled";
/** When set, background music stays muted until turned off here; does not erase the separate on/off preference. */
export const ZEN_MUSIC_STORAGE_ALWAYS_OFF = "crosslib:zenMusicAlwaysOff";
const STORAGE_VOLUME = "crosslib:zenMusicVolume";
const DEFAULT_VOLUME = 0.42;
/** Discrete steps for − / + and the slider (50 ≈ 2% per notch). */
export const ZEN_VOLUME_STEPS = 50;
const VOLUME_STEP = 1 / ZEN_VOLUME_STEPS;

function snapZenVolume(v: number): number {
  const s = 1 / ZEN_VOLUME_STEPS;
  return Math.min(1, Math.max(0, Math.round(v / s) * s));
}

export function readZenMusicAlwaysOff(): boolean {
  try {
    return localStorage.getItem(ZEN_MUSIC_STORAGE_ALWAYS_OFF) === "1";
  } catch {
    return false;
  }
}

function readStoredEnabledRaw(): boolean {
  try {
    return localStorage.getItem(STORAGE_ENABLED) !== "0";
  } catch {
    return true;
  }
}

function readStoredEnabled(): boolean {
  if (readZenMusicAlwaysOff()) return false;
  return readStoredEnabledRaw();
}

function readStoredVolume(): number {
  try {
    const raw = localStorage.getItem(STORAGE_VOLUME);
    if (raw == null) return snapZenVolume(DEFAULT_VOLUME);
    const n = parseFloat(raw);
    if (Number.isNaN(n)) return snapZenVolume(DEFAULT_VOLUME);
    return snapZenVolume(Math.min(1, Math.max(0, n)));
  } catch {
    return snapZenVolume(DEFAULT_VOLUME);
  }
}

type ZenCtx = {
  enabled: boolean;
  toggle: () => void;
  /** Resume playback after mute (e.g. slider dragged up while muted). */
  setEnabled: (next: boolean) => void;
  volume: number;
  setVolume: (v: number) => void;
  nudgeVolume: (delta: number) => void;
};

const ZenContext = createContext<ZenCtx | null>(null);

export function ZenAmbientProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(true);
  const [volume, setVolumeState] = useState(() => snapZenVolume(DEFAULT_VOLUME));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const enabledRef = useRef(true);
  const volumeRef = useRef(snapZenVolume(DEFAULT_VOLUME));

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    const startEnabled = readStoredEnabled();
    const startVolume = readStoredVolume();
    setEnabledState(startEnabled);
    setVolumeState(startVolume);
    enabledRef.current = startEnabled;
    volumeRef.current = startVolume;

    const a = new Audio(ZEN_AMBIENT_AUDIO_SRC);
    /** Manual loop from trim point so leading silence is not repeated. */
    a.loop = false;
    a.preload = "auto";
    a.volume = startVolume;
    a.setAttribute("playsinline", "true");
    audioRef.current = a;

    const restartAmbientLoop = () => {
      if (cancelled || !enabledRef.current) return;
      seekAmbientToLoopStart(a);
      void a.play().catch(() => {});
    };

    /** Re-apply if a browser clears the flag after load. */
    const reinforceLoop = () => {
      a.loop = false;
    };
    a.addEventListener("loadeddata", reinforceLoop);

    const onMeta = () => seekAmbientToLoopStart(a);
    a.addEventListener("loadedmetadata", onMeta);

    /** Native `loop` would rewind to 0 and replay silence; restart from trim instead. */
    const onEnded = () => restartAmbientLoop();
    a.addEventListener("ended", onEnded);

    const onVisibility = () => {
      if (cancelled || document.visibilityState !== "visible" || !enabledRef.current) return;
      if (a.paused && a.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        void a.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const playIfWanted = () => {
      if (!enabledRef.current) return Promise.resolve();
      return a.play().catch(() => {});
    };

    let cancelled = false;
    let detachUnlock: (() => void) | undefined;
    if (startEnabled) {
      void a.play().catch(() => {
        if (cancelled) return;
        const once = () => {
          void playIfWanted();
          window.removeEventListener("pointerdown", once);
        };
        window.addEventListener("pointerdown", once);
        detachUnlock = () => window.removeEventListener("pointerdown", once);
      });
    }

    return () => {
      cancelled = true;
      detachUnlock?.();
      a.removeEventListener("ended", onEnded);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("loadeddata", reinforceLoop);
      document.removeEventListener("visibilitychange", onVisibility);
      a.pause();
      a.removeAttribute("src");
      a.load();
      audioRef.current = null;
    };
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = snapZenVolume(Math.min(1, Math.max(0, v)));
    setVolumeState(clamped);
    volumeRef.current = clamped;
    try {
      localStorage.setItem(STORAGE_VOLUME, String(clamped));
    } catch {
      //
    }
    const el = audioRef.current;
    if (el) el.volume = clamped;
  }, []);

  const applyAudioPlayback = useCallback((want: boolean) => {
    setEnabledState(want);
    enabledRef.current = want;
    const el = audioRef.current;
    if (el) {
      if (want) {
        el.loop = false;
        el.volume = volumeRef.current;
        if (el.ended || el.currentTime < loopStartTimeSec(el.duration) - 0.05) {
          seekAmbientToLoopStart(el);
        }
        void el.play().catch(() => {
          console.warn(
            `[CrossLib] Could not play "${ZEN_AMBIENT_AUDIO_SRC}". Is the file in public/audio?`
          );
        });
      } else {
        el.pause();
      }
    }
  }, []);

  const applyEnabled = useCallback(
    (next: boolean) => {
      if (next && readZenMusicAlwaysOff()) {
        toast.message("Müzik kapalı / Music stays off", {
          description:
            "Ayarlar’dan «Arka plan müziğini daima kapalı tut» seçeneğini kapatın. / In Settings, turn off “Keep background music off.”",
        });
        return;
      }
      try {
        localStorage.setItem(STORAGE_ENABLED, next ? "1" : "0");
      } catch {
        //
      }
      applyAudioPlayback(next);
    },
    [applyAudioPlayback]
  );

  useEffect(() => {
    const handler = () => {
      applyAudioPlayback(readStoredEnabled());
    };
    window.addEventListener("crosslib-zen-always-off", handler);
    return () => window.removeEventListener("crosslib-zen-always-off", handler);
  }, [applyAudioPlayback]);

  const toggle = useCallback(() => {
    applyEnabled(!enabledRef.current);
  }, [applyEnabled]);

  const setPlaybackEnabled = useCallback(
    (next: boolean) => {
      applyEnabled(next);
    },
    [applyEnabled]
  );

  const nudgeVolume = useCallback(
    (delta: number) => {
      const next = Math.min(1, Math.max(0, volumeRef.current + delta));
      setVolume(next);
      if (!enabledRef.current && next > 0 && !readZenMusicAlwaysOff()) applyEnabled(true);
    },
    [setVolume, applyEnabled]
  );

  return (
    <ZenContext.Provider
      value={{ enabled, toggle, setEnabled: setPlaybackEnabled, volume, setVolume, nudgeVolume }}
    >
      {children}
    </ZenContext.Provider>
  );
}

function useZenAmbient(): ZenCtx {
  const ctx = useContext(ZenContext);
  if (!ctx) {
    throw new Error("ZenAmbientNavbarButton must be used inside ZenAmbientProvider");
  }
  return ctx;
}

/** Navbar: background music on/off, looped track, volume +/- and slider (persisted in localStorage). */
export function ZenAmbientNavbarButton() {
  const { enabled, toggle, setEnabled, volume, setVolume, nudgeVolume } = useZenAmbient();
  const holdRafRef = useRef<number | null>(null);
  const holdStateRef = useRef<{
    dir: -1 | 1;
    lastNudgeAt: number;
    intervalMs: number;
  } | null>(null);
  const volRef = useRef(volume);
  const enRef = useRef(enabled);
  volRef.current = volume;
  enRef.current = enabled;

  const stopVolumeHold = useCallback(() => {
    if (holdRafRef.current != null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStateRef.current = null;
  }, []);

  const runVolumeHoldLoop = useCallback(() => {
    const st = holdStateRef.current;
    if (!st) return;
    const now = performance.now();
    const v = volRef.current;
    const on = enRef.current;
    const cap = st.dir < 0 ? v <= 0 || !on : v >= 1;
    if (cap) {
      stopVolumeHold();
      return;
    }
    if (now - st.lastNudgeAt >= st.intervalMs) {
      nudgeVolume(st.dir * VOLUME_STEP);
      volRef.current = snapZenVolume(volRef.current + st.dir * VOLUME_STEP);
      st.lastNudgeAt = now;
      st.intervalMs = Math.max(32, st.intervalMs * 0.93);
    }
    holdRafRef.current = requestAnimationFrame(runVolumeHoldLoop);
  }, [nudgeVolume, stopVolumeHold]);

  const startVolumeHold = useCallback(
    (dir: -1 | 1) => {
      stopVolumeHold();
      nudgeVolume(dir * VOLUME_STEP);
      holdStateRef.current = {
        dir,
        lastNudgeAt: performance.now(),
        intervalMs: 220,
      };
      holdRafRef.current = requestAnimationFrame(runVolumeHoldLoop);
    },
    [nudgeVolume, runVolumeHoldLoop, stopVolumeHold]
  );

  useEffect(() => () => stopVolumeHold(), [stopVolumeHold]);

  return (
    <div
      className="flex items-center rounded-xl border border-white/[0.08] bg-black/25 p-0.5 backdrop-blur-sm"
      role="group"
      aria-label="Background music"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-white/5 hover:text-foreground"
        onPointerDown={(e) => {
          if (!enabled || volume <= 0) return;
          e.preventDefault();
          (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
          startVolumeHold(-1);
        }}
        onPointerUp={(e) => {
          try {
            (e.currentTarget as HTMLButtonElement).releasePointerCapture(e.pointerId);
          } catch {
            //
          }
          stopVolumeHold();
        }}
        onPointerCancel={stopVolumeHold}
        disabled={!enabled || volume <= 0}
        aria-label="Lower music volume (hold to speed up)"
        title="Lower volume — hold to speed up"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={enabled ? "Turn off background music" : "Turn on background music"}
        title={
          enabled
            ? "Turn off background music (Whitesand — Circle of Life)"
            : "Turn on background music"
        }
        className={cn(
          "relative h-8 w-8 shrink-0 text-muted-foreground hover:bg-white/5 hover:text-foreground",
          enabled && "text-sky-300/90 hover:text-sky-200"
        )}
      >
        {enabled ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-white/5 hover:text-foreground"
        onPointerDown={(e) => {
          if (volume >= 1) return;
          e.preventDefault();
          (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
          startVolumeHold(1);
        }}
        onPointerUp={(e) => {
          try {
            (e.currentTarget as HTMLButtonElement).releasePointerCapture(e.pointerId);
          } catch {
            //
          }
          stopVolumeHold();
        }}
        onPointerCancel={stopVolumeHold}
        disabled={volume >= 1}
        aria-label="Raise music volume (hold to speed up)"
        title="Raise volume — hold to speed up"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </Button>
      <label className="mx-1 hidden min-w-0 items-center sm:flex" title="Music volume">
        <span className="sr-only">Music volume</span>
        <input
          type="range"
          min={0}
          max={ZEN_VOLUME_STEPS}
          step={1}
          value={Math.round((enabled ? volume : 0) * ZEN_VOLUME_STEPS)}
          onChange={(e) => {
            const next = Number(e.target.value) / ZEN_VOLUME_STEPS;
            setVolume(next);
            if (!enabled && next > 0) setEnabled(true);
          }}
          className="h-1.5 w-14 cursor-pointer accent-sky-400 sm:w-20"
        />
      </label>
    </div>
  );
}
