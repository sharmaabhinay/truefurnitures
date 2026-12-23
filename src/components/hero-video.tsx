import { useEffect, useRef, useState } from "react";
import { videoId } from "@/lib/video-settings";
import { logVisitor } from "@/lib/visitor-tracker";

export function HeroVideo({ url, poster }: { url: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const counted = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const play = () => {
      if (document.visibilityState === "visible" && !reduced.matches) {
        video.muted = true;
        void video.play().catch(() => {});
      } else video.pause();
    };
    document.addEventListener("visibilitychange", play);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) play();
      else video.pause();
    });
    observer.observe(video);
    return () => { document.removeEventListener("visibilitychange", play); observer.disconnect(); video.pause(); };
  }, [url]);
  if (failed) return <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />;
  // The clip is shown whole; a blurred copy of the scene fills the rest of the frame so
  // there is no cropping and no empty band around a video of a different shape.
  return (
    <div className="absolute inset-0 overflow-hidden">
      <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl" />
      <video ref={ref} src={url} poster={poster} muted loop playsInline preload="auto" aria-label="Homepage sofa video" onError={() => setFailed(true)} onPlaying={() => {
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
    </div>
  );
}
