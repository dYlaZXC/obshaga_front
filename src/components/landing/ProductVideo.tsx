"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * The real demo on video (recorded by scripts/record-demo.mjs). Muted and
 * looping, it plays only while on screen; nothing but the poster loads until
 * then. With reduced motion it waits for the play button.
 */
export function ProductVideo({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPausedByUser, setIsPausedByUser] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || isPausedByUser || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // hidden (display: none, phones): never intersects, so it never loads
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => setIsPlaying(false));
      else video.pause();
    }, { threshold: 0.25 });
    io.observe(video);
    return () => io.disconnect();
  }, [isPausedByUser]);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) {
      setIsPausedByUser(false);
      void video.play().catch(() => setIsPlaying(false));
    } else {
      setIsPausedByUser(true);
      video.pause();
    }
  };

  return (
    <div className={cn("relative overflow-hidden rounded-[22px] border border-line-strong/70 bg-surface shadow-float", className)}>
      <video ref={ref} className="block aspect-video w-full" src="/video/obshaga-demo.mp4" poster="/video/obshaga-demo.jpg"
        muted loop playsInline preload="none" width={1920} height={1080}
        onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)}
        aria-label="Видео: работа в Общаге — шахматка, заселение, оплата долга, ремонт, деньги за месяц" />
      <button type="button" onClick={toggle} aria-label={isPlaying ? "Пауза" : "Смотреть видео"}
        className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-ink/85 text-paper shadow-float backdrop-blur transition-[background-color,transform] duration-(--duration-fast) hover:bg-ink active:scale-95">
        {isPlaying ? <Pause size={18} aria-hidden /> : <Play size={18} className="translate-x-px" aria-hidden />}
      </button>
    </div>
  );
}
