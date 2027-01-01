import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useBrand } from "@/lib/brand";
import heroSofa from "@/assets/hero-sofa.jpg";
import sofaEmerald from "@/assets/sofa-emerald.jpg";
import sofaIvory from "@/assets/sofa-ivory.jpg";
import { HeroVideo } from "@/components/hero-video";
import { parseVideoSource } from "@/lib/video-media";
import { ProductVideo } from "@/components/product-video";
import { useVideoSettings } from "@/lib/use-video-settings";
import { selectHeroVideo, videoEnabled } from "@/lib/video-settings";
import { Button } from "@/components/ui/button";
import showcaseVideo from "@/assets/sofa-vertical.mp4.asset.json";
import showcasePoster from "@/assets/sofa-vertical.jpg.asset.json";
import { heroSlideVideo } from "@/lib/hero-slide-video";
import { EditableImage, usePageSectionContent } from "@/components/page-sections";
import { EditorialLink } from "@/components/editorial-link";

const slides = [
  {
    image: heroSofa,
    eyebrow: "Fully Customizable Furniture · Indore & Ujjain",
    title: "Every Inch,",
    italic: "Yours to Design.",
    body: "Bespoke sofas — fabric, colour, size, legs, add-ons. Every stitch, every curve, strictly by your rules.",
    cta: "Start 3D Design",
    to: "/design" as const,
  },
  {
    image: sofaEmerald,
    eyebrow: "The Emerald Chesterfield",
    title: "Hand-Tufted",
    italic: "Velvet Craft.",
    body: "Twelve jewel-tone velvets. Hand-tied diamond buttoning. A British classic, reworked in Central India.",
    cta: "View Piece",
    to: "/products/$slug" as const,
    params: { slug: "emerald-chesterfield" },
  },
  {
    image: sofaIvory,
    eyebrow: "The Ivory Curve",
    title: "Sculptural",
    italic: "Organic Modern.",
    body: "A continuous bouclé silhouette. No visible legs. Enough sink to never want to get up.",
    cta: "View Piece",
    to: "/products/$slug" as const,
    params: { slug: "ivory-curve" },
  },
  {
    image: showcasePoster.url,
    eyebrow: "Living Room Inspiration",
    title: "Room to",
    italic: "Make It Yours.",
    body: "Explore sofa styles, fabrics and colours for your space.",
    cta: "Start 3D Design",
    to: "/design" as const,
  },
];

export function HeroCarousel() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const selectSlide = (index: number) => {
    setPlaying(false);
    setI((index + slides.length) % slides.length);
  };
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!reduced.matches);
    const update = () => { if (reduced.matches) setPlaying(false); };
    reduced.addEventListener("change", update);
    return () => reduced.removeEventListener("change", update);
  }, []);
  const brand = useBrand();
  const { section, image, imageAlt } = usePageSectionContent();
  const videoSettings = useVideoSettings();
  const [screen, setScreen] = useState<"desktop" | "tablet" | "mobile">("desktop");
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)");
    const tablet = window.matchMedia("(max-width: 1023px)");
    const update = () => setScreen(mobile.matches ? "mobile" : tablet.matches ? "tablet" : "desktop");
    update();
    mobile.addEventListener("change", update); tablet.addEventListener("change", update);
    return () => { mobile.removeEventListener("change", update); tablet.removeEventListener("change", update); };
  }, []);
  const settings = videoSettings.data ?? { disabled: [] };
  const configuredVideo = selectHeroVideo(settings, screen, brand);
  useEffect(() => {
    // Keep the demo and its retry button mounted until the visitor chooses another slide.
    if (!playing || i === 3) return;
    if (window.parent !== window && new URLSearchParams(window.location.search).get("sectionPreview") === "1") return;
    const t = setTimeout(() => setI((v) => (v + 1) % slides.length), 6500);
    return () => clearTimeout(t);
  }, [i, playing]);
  const selectedVideo = heroSlideVideo(i, configuredVideo, showcaseVideo.url);
  const video = videoEnabled(settings, selectedVideo) ? selectedVideo : "";
  const base = slides[i] ?? slides[0];
  if (!base) return null;
  // The first slide is CMS-driven so admin edits show up on the live site.
  const original =
    i === 0
      ? {
          ...base,
          image: brand.hero_image || base.image,
          eyebrow: brand.hero_badge || base.eyebrow,
          title: brand.hero_headline || base.title,
          italic: brand.hero_italic || base.italic,
          body: brand.hero_subtext || base.body,
          cta: brand.hero_cta || base.cta,
        }
      : base;
  const override = section?.heroSlides?.[i];
  const s = { ...original, image: image(`hero:${i}`, original.image), eyebrow: override?.eyebrow || original.eyebrow, title: override?.title || original.title, italic: override?.italic || original.italic, body: override?.body || original.body, cta: override?.buttonLabel || original.cta };
  const href = override?.buttonUrl || ("params" in original && original.params ? `/products/${original.params.slug}` : "/design");

  return (
    <section aria-label="Featured furniture" aria-roledescription="carousel" style={{ touchAction: "pan-y" }} onPointerDown={(event) => {
      if (event.pointerType === "mouse" || (event.target instanceof Element && event.target.closest("a, button, video"))) return;
      gesture.current = { x: event.clientX, y: event.clientY };
    }} onPointerCancel={() => { gesture.current = null; }} onPointerUp={(event) => {
      const start = gesture.current;
      gesture.current = null;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) selectSlide(i + (dx < 0 ? 1 : -1));
    }} className={`relative flex ${i === 3 ? "min-h-[calc(100svh-72px)] md:min-h-[92vh] flex-col md:flex-row pb-24 md:pb-0" : "min-h-[92vh]"} items-center overflow-hidden bg-[color:var(--brand-cream)]`}>
      {/* background image */}
      <div key={i} className="absolute inset-0">
        {video && i !== 3 ? (parseVideoSource(video)?.kind === "file" ? <HeroVideo key={video} url={video} poster={s.image} /> : <ProductVideo key={video} url={video} title="Homepage sofa video" productId="homepage" />) : <EditableImage imageKey={`hero:${i}`} data-editor-priority src={s.image} alt={override?.alt ?? imageAlt(`hero:${i}`, "")} aria-hidden fetchPriority={i === 0 ? "high" : "auto"} decoding="async" className="w-full h-full object-cover animate-kenburns" />}
        <div className="absolute inset-0 bg-gradient-to-r from-[color:var(--brand-cream)] via-[color:var(--brand-cream)]/70 md:via-[color:var(--brand-cream)]/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--brand-cream)]/60 via-transparent to-transparent md:hidden" />
      </div>

      <div key={`c-${i}`} className={`relative z-10 max-w-2xl px-6 md:px-20 ${i === 3 ? "pt-5 pb-4 md:py-24" : "py-16 sm:py-24"} animate-slide-in`}>
        <span className={`text-[color:var(--brand-accent)] font-semibold tracking-[0.3em] uppercase text-[10px] sm:text-xs block ${i === 3 ? "mb-3 md:mb-6" : "mb-5 sm:mb-6"}`}>
          {s.eyebrow}
        </span>
        <h1 className={`${i === 3 ? "text-3xl mb-3 md:mb-8" : "text-4xl mb-6 sm:mb-8"} sm:text-6xl md:text-7xl lg:text-8xl font-display leading-[0.95] text-balance`}>
          {s.title} <br className="hidden sm:block" />
          <span className="italic font-normal">{s.italic}</span>
        </h1>
        <p className={`${i === 3 ? "text-sm mb-4 md:mb-10" : "text-base mb-8 sm:mb-10"} sm:text-lg text-[color:var(--brand-dark)]/70 max-w-md font-light leading-relaxed`}>
          {s.body}
        </p>
        <div className="flex flex-wrap gap-3 sm:gap-4">
            <EditorialLink href={href} className="px-6 sm:px-8 py-4 bg-primary text-primary-foreground text-[10px] sm:text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-colors">
              {s.cta}
            </EditorialLink>
          <Link to="/collections" className="px-6 sm:px-8 py-4 border border-[color:var(--brand-dark)]/20 text-[10px] sm:text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-dark)] hover:text-white transition-all">
            View Catalog
          </Link>
        </div>
      </div>

      {i === 3 && video && <div className="relative z-10 shrink-0 aspect-[9/16] h-[40svh] max-h-[680px] max-w-[calc(100%-48px)] md:h-[75vh] md:ml-auto md:mr-12 overflow-hidden rounded-2xl shadow-xl">
        <HeroVideo key={video} url={video} poster={s.image} />
      </div>}

      {/* dots */}
      <div className="absolute bottom-4 sm:bottom-6 left-6 md:left-20 z-20 flex items-center rounded-full bg-background/90 text-foreground shadow-sm">
        <Button type="button" variant="ghost" aria-label="Previous slide" onClick={() => selectSlide(i - 1)} className="h-11 w-11 rounded-full p-0"><ChevronLeft aria-hidden="true" /></Button>
        {slides.map((_, idx) => (
          <Button
            type="button"
            variant="ghost"
            key={idx}
            aria-label={`Slide ${idx + 1}`}
            aria-current={i === idx ? "true" : undefined}
            onClick={() => selectSlide(idx)}
            className="h-11 w-11 rounded-full p-0"
          ><span aria-hidden="true" className={`h-1 rounded-full transition-all motion-reduce:transition-none ${i === idx ? "w-7 bg-primary" : "w-3 bg-foreground/30"}`} /></Button>
        ))}
        <Button type="button" variant="ghost" aria-label="Next slide" onClick={() => selectSlide(i + 1)} className="h-11 w-11 rounded-full p-0"><ChevronRight aria-hidden="true" /></Button>
        <Button type="button" variant="ghost" aria-label={playing && i !== 3 ? "Pause slideshow" : "Play slideshow"} onClick={() => {
          if (i === 3) { setI(0); setPlaying(true); }
          else setPlaying(!playing);
        }} className="h-11 w-11 rounded-full p-0">{playing && i !== 3 ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</Button>
      </div>
    </section>
  );
}