import { useEffect, useRef, useState } from "react";
import { videoId } from "@/lib/video-settings";
import { logVisitor } from "@/lib/visitor-tracker";

export function HeroVideo({ url, poster }: { url: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const counted = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [needsPlay, setNeedsPlay] = useState(true);
  const [autoplay, setAutoplay] = useState(false);
  const attemptPlay = useRef<() => void>(() => {});
  const userStarted = useRef(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let disposed = false;
    userStarted.current = false;
    setFailed(false);
    setAutoplay(!reduced.matches);
    setNeedsPlay(true);
    video.defaultMuted = true;
    const play = () => {
      if (visible && document.visibilityState === "visible" && (!reduced.matches || userStarted.current)) {
        video.muted = true;
        void video.play().then(() => { if (!disposed) setNeedsPlay(false); }).catch(() => { if (!disposed) setNeedsPlay(true); });
      } else video.pause();
    };
    attemptPlay.current = play;
    document.addEventListener("visibilitychange", play);
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      play();
    });
    observer.observe(video);
    return () => { disposed = true; attemptPlay.current = () => {}; document.removeEventListener("visibilitychange", play); observer.disconnect(); video.pause(); };
  }, [url]);
  // The clip is shown whole; a blurred copy of the scene fills the rest of the frame so
  // there is no cropping and no empty band around a video of a different shape.
  return (
    <div className="absolute inset-0 overflow-hidden">
      <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl" />
      <video ref={ref} src={url} poster={poster} autoPlay={autoplay} muted loop playsInline preload="auto" aria-label="Homepage sofa video" onCanPlay={() => attemptPlay.current()} onPause={() => setNeedsPlay(true)} onError={() => { setFailed(true); setNeedsPlay(true); }} onPlaying={() => {
        setNeedsPlay(false);
        setFailed(false);
        const video = ref.current;
        if (!video || counted.current === url || document.visibilityState !== "visible") return;
        const rect = video.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) return;
        counted.current = url;
        let hash = 2166136261;
        for (const char of url) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
        window.__lovableEvents?.track?.("project.homepage_video_viewed", { video_id: (hash >>> 0).toString(16), placement: "homepage" });
        logVisitor({ type: "video_play", item: videoId(url), page: "/" });
      }} className="relative h-full w-full object-contain" />
      {needsPlay && <button type="button" aria-label="Play sofa demo" className="absolute inset-0 z-20 m-auto min-h-12 h-fit w-fit rounded-full bg-primary px-5 py-3 text-sm text-primary-foreground shadow-lg" onClick={() => {
        const video = ref.current;
        if (!video) return;
        userStarted.current = true;
        if (failed || video.error) {
          setFailed(false);
          video.load();
        }
        video.muted = true;
        void video.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true));
      }}>{failed ? "Retry demo" : "Play demo"}</button>}
    </div>
  );
}
