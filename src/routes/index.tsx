import { useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { canonicalLink, ogUrl } from "@/lib/site-url";
import { useFeatures } from "@/lib/brand";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { HeroCarousel } from "@/components/hero-carousel";
import { VideoShowcase } from "@/components/video-showcase";
import { CustomerJourney } from "@/components/customer-journey";
import { CustomerFaqs } from "@/components/customer-faqs";
import { EditableCopy, EditableImage, EditableSectionLink, PageSections } from "@/components/page-sections";
import { formatINR } from "@/lib/format";
import sofaMalwa from "@/assets/sofa-malwa.jpg";
import sofaUjjain from "@/assets/sofa-ujjain.jpg";
import sofaIndore from "@/assets/sofa-indore.jpg";
import fabricBoucle from "@/assets/fabric-boucle.jpg";
import fabricVelvet from "@/assets/fabric-velvet.jpg";
import fabricLinen from "@/assets/fabric-linen.jpg";
import fabricLeather from "@/assets/fabric-leather.jpg";
import showroomIndore from "@/assets/showroom-indore.jpg";
import showroomUjjain from "@/assets/showroom-ujjain.jpg";
import simulatorPreview from "@/assets/simulator-preview.jpg";
import { ShieldCheck, SwatchBook, House } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "True Furniture's — Custom Sofas in Indore & Ujjain" },
      { name: "description", content: "Fully customizable sofas designed in 3D. Choose fabric, colour, size and finish — hand-tailored in Indore & Ujjain." },
      { property: "og:title", content: "True Furniture's — Custom Sofas in Indore & Ujjain" },
      { property: "og:description", content: "Fully customizable sofas designed in 3D. Choose fabric, colour, size and finish — hand-tailored in Indore & Ujjain." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ogUrl("/"),
    ],
    links: [canonicalLink("/")],
  }),
  component: Home,
});

const featured = [
  { slug: "malwa-modular" as const, name: "The Malwa Modular", tagline: "Infinite Configurations", price: 68000, image: sofaMalwa },
  { slug: "ujjain-arch" as const, name: "Ujjain Arch Settee", tagline: "Solid Teak Frame", price: 82000, image: sofaUjjain },
  { slug: "indore-slimline" as const, name: "The Indore Slim-Line", tagline: "Top Grain Leather", price: 145000, image: sofaIndore },
];

const fabrics = [
  { name: "Bouclé", image: fabricBoucle },
  { name: "Velvet", image: fabricVelvet },
  { name: "Linen", image: fabricLinen },
  { name: "Leather", image: fabricLeather },
];

function Home() {
  const features = useFeatures();
  const motionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = motionRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations: Animation[] = [];
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (preference.matches) continue;
        animations.push(entry.target.animate([
          { opacity: 0.35, transform: "translateY(18px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" }));
      }
    }, { threshold: 0.12 });
    root.querySelectorAll("[data-motion-reveal]").forEach((item) => observer.observe(item));
    const stopMotion = () => { if (preference.matches) animations.forEach((animation) => animation.cancel()); };
    preference.addEventListener("change", stopMotion);
    return () => {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
      preference.removeEventListener("change", stopMotion);
    };
  }, []);
  return (
    <div ref={motionRef} className="tf-premium-home bg-background text-foreground">
      <SiteHeader />

      <PageSections page="home" sections={{
        hero: (<>
<HeroCarousel />
        </>),
        featured: (<>
<section className="tf-lookbook py-16 sm:py-24 px-6 md:px-10 max-w-7xl mx-auto">
        <div className="flex flex-wrap justify-between items-end gap-6 mb-10 sm:mb-16">
          <div>
            <span className="tf-atelier-eyebrow"><EditableCopy field="eyebrow" fallback="The Signature Edit" /></span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display mt-3"><EditableCopy field="title" fallback="Considered shapes. Personal spaces." /></h2>
            <p className="text-muted-foreground mt-4 max-w-md leading-relaxed"><EditableCopy field="body" fallback="A collection to make your own, with materials and details chosen around the way you live." /></p>
          </div>
          <EditableSectionLink href="/collections" className="text-xs font-bold uppercase tracking-widest border-b border-[color:var(--brand-dark)] pb-1">
            Explore All
          </EditableSectionLink>
        </div>

        <div className="tf-lookbook-grid">
          {featured.map((s, i) => (
            <Link key={s.slug} to="/products/$slug" params={{ slug: s.slug }} data-motion-reveal className="tf-lookbook-piece group">
              <div className="tf-lookbook-image bg-muted mb-6 overflow-hidden">
                <EditableImage imageKey={`featured:${s.slug}`} src={s.image} alt={s.name} loading="lazy" width={1000} height={1200} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700" />
              </div>
              <p className="tf-atelier-eyebrow mb-3">No. {String(i + 1).padStart(2, "0")} <span aria-hidden="true">—</span> Signature collection</p>
              <div className="tf-lookbook-caption">
                <div className="min-w-0">
                  <h3 className="text-xl font-display">{s.name}</h3>
                  <p className="text-xs text-muted-foreground mt-2">{s.tagline}</p>
                </div>
                <span className="text-sm font-medium whitespace-nowrap">{formatINR(s.price)}</span>
              </div>
              <span className="tf-piece-discover">Discover the piece <span aria-hidden="true">↗</span></span>
            </Link>
          ))}
        </div>
      </section>
        </>),
        video: (<>
<VideoShowcase />
        </>),
        journey: (<>
<CustomerJourney />
        </>),
        design: (<>
{features.design3d && (
      <section className="tf-digital-atelier py-16 sm:py-24 bg-primary text-primary-foreground overflow-hidden">
        <div className="max-w-6xl mx-auto px-6 md:px-10 grid md:grid-cols-2 gap-12 md:gap-16 items-center">
          <div className="relative">
            <div className="absolute -left-6 -top-14 text-[8rem] md:text-[10rem] font-display text-white/5 pointer-events-none select-none leading-none">3D</div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display mb-6 leading-tight relative">
              <EditableCopy field="title" fallback={<>The Digital <br />Atelier Experience</>} />
            </h2>
            <p className="text-white/60 mb-8 leading-relaxed">
              <EditableCopy field="body" fallback="Visualize your masterpiece before a single piece of wood is cut. Choose from premium fabrics, adjust dimensions, and reserve with a small deposit." />
            </p>
            <ul className="space-y-4 mb-10">
              <li className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-[color:var(--brand-accent)]">
                <div className="w-4 h-px bg-[color:var(--brand-accent)]"></div> Real-time 3D Rendering
              </li>
              <li className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest">
                <div className="w-4 h-px bg-white/30"></div> Live Material &amp; Colour Swap
              </li>
              <li className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest">
                <div className="w-4 h-px bg-white/30"></div> Instant Price Quote
              </li>
            </ul>
            <EditableSectionLink href="/design" className="inline-block px-10 py-5 bg-[color:var(--brand-accent)] text-[color:var(--brand-dark)] text-xs font-black uppercase tracking-[0.2em] hover:bg-white transition-colors">
              Open Creator
            </EditableSectionLink>
          </div>
          <div className="relative aspect-square">
            <EditableImage imageKey="design:preview" src={simulatorPreview} alt="3D sofa wireframe preview" loading="lazy" width={800} height={800} className="w-full h-full object-cover border border-white/10" />
          </div>
        </div>
      </section>
      )}
        </>),
        materials: (<>
<section className="tf-material-library py-16 sm:py-24 px-6 md:px-10 max-w-7xl mx-auto">
        <div data-motion-reveal className="tf-material-heading mb-12 sm:mb-16">
          <div>
            <p className="tf-atelier-eyebrow mb-4"><EditableCopy field="eyebrow" fallback="The Material Library" /></p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display"><EditableCopy field="title" fallback={<>A finish you can feel.</>} /></h2>
          </div>
          <p className="text-muted-foreground leading-relaxed max-w-sm"><EditableCopy field="body" fallback="Texture, tone and touch. Explore the materials, then speak with us about the options for your chosen sofa." /></p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {fabrics.map((f) => (
            <div key={f.name} data-motion-reveal className="group">
              <div className="relative aspect-square overflow-hidden">
              <EditableImage imageKey={`material:${f.name.toLowerCase()}`} src={f.image} alt={`${f.name} fabric swatch`} loading="lazy" width={800} height={800} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
              </div>
              <p className="mt-4 pb-4 border-b border-border text-xs font-semibold tracking-widest uppercase text-foreground">{f.name}</p>
            </div>
          ))}
        </div>
        <div className="tf-sample-invitation">
          <div><p className="font-display text-2xl mb-2">Start with the details.</p><p className="text-sm text-muted-foreground leading-relaxed">Ask our team about colours, textures and sample availability before deciding.</p></div>
          <Link to="/contact" className="tf-atelier-link">Enquire about materials <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="tf-craft-notes">
          <div><p className="tf-atelier-eyebrow mb-4">Inside the design</p><h3 className="font-display text-3xl mb-4">More than a silhouette.</h3><p className="text-muted-foreground text-sm leading-relaxed">The right sofa brings structure, comfort and finish together. Discuss the specifications of your chosen piece with our team.</p></div>
          <div className="tf-craft-details">
            <details open><summary><span>01</span> Structure &amp; frame</summary><p>Explore the construction and frame material specified for your selected model. Ask about its support and the warranty that applies.</p></details>
            <details><summary><span>02</span> Comfort &amp; upholstery</summary><p>Compare the seat feel and upholstery options. Confirm the filling, material and care requirements for your chosen configuration.</p></details>
            <details><summary><span>03</span> Proportion &amp; finishing</summary><p>Review dimensions, colour, legs and available finishing details. Check your room measurements and delivery access before confirming.</p></details>
          </div>
        </div>
        <div className="tf-assurance-band">
          <p className="tf-atelier-eyebrow mb-8">Confidence, considered</p>
          <div className="tf-assurance-grid">
            <div data-motion-reveal className="tf-assurance-item">
              <ShieldCheck aria-hidden="true" className="tf-assurance-icon" />
              <h3 className="tf-assurance-title">10-Year Warranty</h3>
              <p className="tf-assurance-copy">Every sofa we make carries a 10-year warranty. Ask our team what it covers before you confirm your order.</p>
            </div>
            <div data-motion-reveal className="tf-assurance-item">
              <SwatchBook aria-hidden="true" className="tf-assurance-icon" />
              <h3 className="tf-assurance-title">Complimentary Samples</h3>
              <p className="tf-assurance-copy">Fabric and leather samples delivered to your home at no cost, so you can judge colour and texture in your own light.</p>
            </div>
            <div data-motion-reveal className="tf-assurance-item">
              <House aria-hidden="true" className="tf-assurance-icon" />
              <h3 className="tf-assurance-title">In-Home Consultation</h3>
              <p className="tf-assurance-copy">Our team can visit to measure your space and talk through the piece, free of charge.</p>
            </div>
          </div>
          <Link to="/contact" className="tf-atelier-link">Request samples or a home visit <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
        </>),
        showrooms: (<>
<section className="tf-showroom-invitation py-16 sm:py-24 bg-muted/30 border-t border-border">
        <div className="max-w-6xl mx-auto px-6 md:px-10">
          <div className="grid md:grid-cols-2 gap-12 md:gap-16">
            <div className="space-y-8">
              <p className="tf-atelier-eyebrow"><EditableCopy field="eyebrow" fallback="Your next chapter, in person" /></p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-display">
                <EditableCopy field="title" fallback={<>Take a seat.<br /><span className="italic">Find your favourite.</span></>} />
              </h2>
              <p className="text-[color:var(--brand-dark)]/60 font-light">
                <EditableCopy field="body" fallback="See the proportions, feel the textures and talk through your ideas. Request a showroom appointment in Indore or Ujjain." />
              </p>
              <div className="space-y-10">
                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="size-2 bg-[color:var(--brand-accent)] rounded-full"></span> Indore Flagship
                  </h4>
                  <p className="text-lg font-display">Scheme No. 54, Vijay Nagar</p>
                  <p className="text-sm text-[color:var(--brand-dark)]/50 mt-1">Mon–Sat: 10:00 AM – 8:00 PM</p>
                </div>
                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest mb-3 flex items-center gap-2">
                    <span className="size-2 bg-[color:var(--brand-accent)] rounded-full"></span> Ujjain Studio
                  </h4>
                  <p className="text-lg font-display">Nanakheda, Near Mahakal Marg</p>
                  <p className="text-sm text-[color:var(--brand-dark)]/50 mt-1">By Appointment Only</p>
                </div>
              </div>
              <EditableSectionLink href={features.bookVisit ? "/book-visit" : "/showrooms"} className="tf-atelier-button">
                {features.bookVisit ? "Request a showroom appointment" : "Explore our showrooms"}
              </EditableSectionLink>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <EditableImage imageKey="showroom:indore" src={showroomIndore} alt="Indore showroom interior" loading="lazy" width={600} height={800} className="w-full h-full object-cover" />
              <EditableImage imageKey="showroom:ujjain" src={showroomUjjain} alt="Ujjain studio interior" loading="lazy" width={600} height={800} className="w-full h-full object-cover mt-8" />
            </div>
          </div>
        </div>
      </section>
        </>),
        testimonial: (<>
<section className="py-16 sm:py-24 px-6 md:px-10 bg-[color:var(--brand-cream)]">
        <div className="max-w-3xl mx-auto text-center">
          <div className="flex justify-center gap-1 mb-8">
            <span className="text-[color:var(--brand-accent)] text-xl">★★★★★</span>
          </div>
          <blockquote className="text-xl sm:text-2xl md:text-3xl font-display leading-relaxed mb-8 italic text-balance">
            <EditableCopy field="title" fallback="“The ability to customize every dimension was the deciding factor for our Ujjain bungalow. The finish is impeccable, and the service was world-class.”" />
          </blockquote>
          <p className="font-bold uppercase tracking-widest text-[10px]"><EditableCopy field="eyebrow" fallback="Ananya Singh — Indore" /></p>
        </div>
      </section>
        </>),
        faqs: (<>
<CustomerFaqs />
        </>),
      }} />

      <SiteFooter />
    </div>
  );
}
