import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { canonicalLink, ogUrl, pageUrl } from "@/lib/site-url";
import { useQuery, queryOptions } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { COL, fsFindOne, fsList, where, limit, sortRows } from "@/lib/db/firestore";
import { formatINR, estimatedDelivery } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { CartQuantityControl } from "@/components/cart-quantity";
import { productLines } from "@/lib/cart-lines";
import { useAuth } from "@/lib/auth/auth-context";
import { toast } from "sonner";
import sofaMalwa from "@/assets/sofa-malwa.jpg";
import sofaUjjain from "@/assets/sofa-ujjain.jpg";
import sofaIndore from "@/assets/sofa-indore.jpg";
import sofaEmerald from "@/assets/sofa-emerald.jpg";
import sofaIvory from "@/assets/sofa-ivory.jpg";
import sofaTerracotta from "@/assets/sofa-terracotta.jpg";
import fabricBoucle from "@/assets/fabric-boucle.jpg";
import fabricVelvet from "@/assets/fabric-velvet.jpg";
import fabricLinen from "@/assets/fabric-linen.jpg";
import fabricLeather from "@/assets/fabric-leather.jpg";
import showroomIndore from "@/assets/showroom-indore.jpg";
import { isProductLive } from "@/lib/availability";
import { useFeatures } from "@/lib/brand";
import { getPublishedSofa, listPublishedSofas } from "@/lib/catalog.functions";
import { clientPublishedSofa, clientPublishedSofas } from "@/lib/catalog-fallback";
import { logVisitor } from "@/lib/visitor-tracker";
import { ProductGallery } from "@/components/product-gallery";
import { ProductVideo } from "@/components/product-video";
import { CustomerFaqs } from "@/components/customer-faqs";
import { EditableCopy, EditableSectionLink, PageSections } from "@/components/page-sections";
import { ShieldCheck, SwatchBook, House } from "lucide-react";
import { AiTool } from "@/components/ai-tool";


const heroImages: Record<string, string> = {
  "malwa-modular": sofaMalwa,
  "ujjain-arch": sofaUjjain,
  "indore-slimline": sofaIndore,
  "emerald-chesterfield": sofaEmerald,
  "ivory-curve": sofaIvory,
  "terracotta-sectional": sofaTerracotta,
};

const fabricSwatches: Record<string, string> = {
  boucle: fabricBoucle,
  velvet: fabricVelvet,
  linen: fabricLinen,
  leather: fabricLeather,
};

type Sofa = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  base_price: number;
  sale_price: number | null;
  hero_image: string | null;
  gallery: string[] | null;
  model_url: string | null;
  video_url?: string | null;
  social_video_url?: string | null;
  full_description: string | null;
  description: string | null;
  features: string[] | null;
  dimensions: string | null;
  materials: string | null;
  delivery_days: number | null;
  seo_title: string | null;
  seo_description: string | null;
  product_options: unknown | null;
};

type SpecRow = { key: string; val: string };
type FabricVariant = { name: string; priceAdjust: number };
type ProductOptions = {
  badge?: string;
  collection?: string;
  warranty?: string;
  specs?: SpecRow[];
  fabrics?: FabricVariant[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseProductOptions(value: unknown | null | undefined): ProductOptions {
  return isRecord(value) ? (value as unknown as ProductOptions) : {};
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function uniqueImages(images: Array<string | null | undefined>) {
  return Array.from(new Set(images.filter((src): src is string => Boolean(src))));
}

const sofaQuery = (slug: string) =>
  queryOptions({
    queryKey: ["sofa", slug],
    queryFn: async (): Promise<Sofa | null> => {
      let data: (Sofa & { is_published?: boolean }) | null = null;
      try {
        data = (await getPublishedSofa({ data: { slug } })) as (Sofa & { is_published?: boolean }) | null;
      } catch {
        data = null;
      }
      if (data) return data;
      return (await clientPublishedSofa<Sofa>(slug)) as Sofa | null;
    },
  });

type RelatedSofa = { id: string; slug: string; name: string; tagline: string | null; base_price: number };
type Review = { id: string; rating: number; title: string | null; body: string; city: string | null; created_at: string; images: unknown };

const relatedQuery = (slug: string) =>
  queryOptions({
    queryKey: ["sofa-related", slug],
    queryFn: async (): Promise<RelatedSofa[]> => {
      try {
        let rows = (await listPublishedSofas()) as unknown as RelatedSofa[];
        if (!rows || rows.length === 0) rows = (await clientPublishedSofas<RelatedSofa>()) as RelatedSofa[];
        return rows.filter((r) => r.slug !== slug).slice(0, 3);
      } catch {
        return [];
      }
    },
  });


export const Route = createFileRoute("/products/$slug")({
  loader: async ({ params, context }) => {
    // Never hard-404 here: when the server-side catalogue read is unavailable the
    // browser retries with the Firestore SDK inside the component.
    const data = await context.queryClient.ensureQueryData(sofaQuery(params.slug));
    return data ?? null;
  },
  head: ({ params, loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Sofa unavailable — True Furniture's" }, { name: "description", content: "This sofa is currently unavailable. Explore the True Furniture's catalogue." }, { property: "og:title", content: "Sofa unavailable — True Furniture's" }, { property: "og:description", content: "Explore the True Furniture sofa catalogue." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] };
    }
    const title = loaderData.seo_title ?? `${loaderData.name} — True Furniture's`;
    const desc = loaderData.seo_description ?? loaderData.tagline ?? "Fully customizable sofa hand-tailored in Indore & Ujjain.";
    const path = `/products/${params.slug}`;
    const hero = loaderData.hero_image;
    const image = hero?.startsWith("https://") ? hero : hero?.startsWith("/") ? pageUrl(hero) : null;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        ...(image ? [
          { property: "og:image", content: image },
          { name: "twitter:image", content: image },
        ] : []),
        ogUrl(path),
        { property: "product:price:amount", content: String(loaderData.base_price) },
        { property: "product:price:currency", content: "INR" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [canonicalLink(path)],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: loaderData.name,
            description: desc,
            brand: { "@type": "Brand", name: "True Furniture's" },
            category: "Sofa",
            url: pageUrl(path),
            ...(image ? { image } : {}),
            offers: {
              "@type": "Offer",
              priceCurrency: "INR",
              price: loaderData.base_price,
              availability: "https://schema.org/InStock",
              areaServed: "Indore, Ujjain, Madhya Pradesh",
            },
          }),
        },
      ],
    };
  },
  component: ProductPage,
});

function ProductPage() {
  const features = useFeatures();
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  // Seed from the server-rendered loader result so the first browser render matches the HTML.
  const loaded = Route.useLoaderData();
  const { data: sofa, isLoading: sofaLoading } = useQuery({ ...sofaQuery(slug), initialData: loaded ?? undefined });
  const { data: related } = useQuery(relatedQuery(slug));
  const sofaId = sofa?.id;
  const { data: reviews } = useQuery({
    queryKey: ["sofa-reviews", sofaId],
    enabled: Boolean(sofaId),
    queryFn: async (): Promise<Review[]> => {
      if (!sofaId) return [];
      try {
        const rows = sortRows(
          await fsList<Review>(COL.reviews, where("sofa_id", "==", sofaId), where("approved", "==", true)),
          "created_at",
          "desc",
        );
        return rows.slice(0, 6);
      } catch {
        return [];
      }
    },
  });
  const cart = useCart();
  const [activeImage, setActiveImage] = useState(0);
  const [fabric, setFabric] = useState("boucle");
  // The delivery date depends on `new Date()`, whose local-timezone string differs
  // between the SSR Worker and the visitor's browser → hydration mismatch.
  // Compute it only after mount so server and client first-render match.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Record one product view per loaded product so admins see real page traffic.
  useEffect(() => {
    if (!sofa?.id) return;
    logVisitor({
      type: "product_view",
      page: window.location.pathname,
      item: sofa.name,
      sofaId: sofa.id,
      slug: sofa.slug,
    });
  }, [sofa?.id, sofa?.name, sofa?.slug]);

  const options = useMemo(() => parseProductOptions(sofa?.product_options), [sofa?.product_options]);
  const fabricOptions = useMemo(() => {
    if (Array.isArray(options.fabrics) && options.fabrics.length > 0) {
      return options.fabrics
        .filter((f) => typeof f.name === "string" && f.name.trim())
        .map((f) => {
          const key = slugify(f.name);
          return {
            key,
            label: f.name,
            priceAdjust: Number(f.priceAdjust) || 0,
            swatch: fabricSwatches[key] ?? null,
          };
        });
    }
    return (Object.keys(fabricSwatches) as Array<keyof typeof fabricSwatches>).map((key) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      priceAdjust: 0,
      swatch: fabricSwatches[key],
    }));
  }, [options]);

  useEffect(() => {
    if (fabricOptions.length > 0 && !fabricOptions.some((f) => f.key === fabric)) {
      setFabric(fabricOptions[0].key);
    }
  }, [fabric, fabricOptions]);

  if (!sofa) {
    return (
      <div className="min-h-screen bg-[color:var(--brand-cream)] flex flex-col">
        <SiteHeader />
        <main className="flex-1 grid place-items-center px-6 py-24 text-center">
          {sofaLoading ? (
            <div className="space-y-4 w-full max-w-md">
              <div className="h-64 bg-[color:var(--brand-muted)] animate-pulse" />
              <div className="h-4 w-2/3 mx-auto bg-[color:var(--brand-muted)] animate-pulse" />
              <div className="h-4 w-1/3 mx-auto bg-[color:var(--brand-muted)] animate-pulse" />
            </div>
          ) : (
            <div className="max-w-md space-y-4">
              <h1 className="font-serif text-3xl">This piece isn't available</h1>
              <p className="text-sm opacity-70">
                It may have been renamed or taken off the collection. Browse the full collection to find your sofa.
              </p>
              <Link to="/collections" className="inline-block px-6 py-3 bg-[color:var(--brand-dark)] text-white text-[11px] font-bold uppercase tracking-widest">
                View collections
              </Link>
            </div>
          )}
        </main>
        <SiteFooter />
      </div>
    );
  }

  const uploadedImages = uniqueImages([sofa.hero_image, ...(sofa.gallery ?? [])]);
  const hero = uploadedImages[0] ?? heroImages[sofa.slug] ?? sofaMalwa;
  const otherAngles = Object.entries(heroImages)
    .filter(([k]) => k !== sofa.slug)
    .map(([, v]) => v)
    .slice(0, 2);
  const activeFabric = fabricOptions.find((f) => f.key === fabric) ?? fabricOptions[0];
  const gallery = uniqueImages([
    hero,
    ...uploadedImages.slice(1),
    showroomIndore,
    activeFabric?.swatch,
    ...(uploadedImages.length > 1 ? [] : otherAngles),
  ]).map((src, i) => ({
    src,
    label: i === 0 ? "Main" : src === activeFabric?.swatch ? `${activeFabric?.label ?? "Fabric"} detail` : `Gallery ${i + 1}`,
  }));
  const price = Number(sofa.base_price);
  const sale = sofa.sale_price ? Number(sofa.sale_price) : null;
  const configuredPrice = (sale ?? price) + (activeFabric?.priceAdjust ?? 0);
  const deposit = Math.round(configuredPrice * 0.2);
  // Include saved customiser builds, but keep each configuration's quantity separate.
  const savedCartLines = productLines(cart.items, sofa.id);
  const eta = mounted ? estimatedDelivery(sofa.delivery_days ?? 30) : null;
  const specRows = Array.isArray(options.specs) && options.specs.length > 0
    ? options.specs.filter((s) => s.key?.trim() || s.val?.trim())
    : [
        sofa.dimensions ? { key: "Dimensions", val: sofa.dimensions } : null,
        sofa.materials ? { key: "Materials", val: sofa.materials } : null,
      ].filter((s): s is SpecRow => Boolean(s));

  return (
    <div className="min-h-screen bg-[color:var(--brand-cream)] text-[color:var(--brand-dark)]">
      <SiteHeader />

      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pt-6 text-[10px] font-bold uppercase tracking-widest text-[color:var(--brand-dark)]/50">
        <Link to="/">Home</Link> <span className="mx-2">/</span>
        <Link to="/collections">Collections</Link> <span className="mx-2">/</span>
        <span className="text-[color:var(--brand-dark)]">{sofa.name}</span>
      </div>

      <PageSections page="product" sections={{
        main: (<>
<section className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-8 md:py-12 grid gap-8 md:gap-12 lg:grid-cols-2">
        {/* Gallery carousel */}
        <div className="min-w-0 space-y-6">
        <ProductGallery
          images={gallery}
          activeImage={activeImage}
          setActiveImage={setActiveImage}
          sofaName={sofa.name}
          sofaSlug={sofa.slug}
          show3d={features.viewIn3d}
        />
        {(sofa.video_url || sofa.social_video_url) && <section className="space-y-4"><h2 className="font-display text-xl">See {sofa.name} in motion</h2>{sofa.video_url && <ProductVideo key={sofa.video_url} url={sofa.video_url} productId={sofa.id} title={`${sofa.name} product video`} />}{sofa.social_video_url && <ProductVideo key={sofa.social_video_url} url={sofa.social_video_url} productId={sofa.id} vertical title={`${sofa.name} vertical video`} />}</section>}
        </div>

        {/* Details */}
        <div className="tf-product-details min-w-0 animate-fade-up delay-100">
          <span className="tf-product-tagline tf-chip mb-4">{sofa.tagline ?? "Signature Piece"}</span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display mt-4 mb-4 text-balance">{sofa.name}</h1>

          <div className="tf-product-price flex items-baseline gap-3 mb-6">
            {sale ? (
              <>
                <span className="text-3xl font-display">{formatINR(configuredPrice)}</span>
                <span className="text-lg text-[color:var(--brand-dark)]/40 line-through">{formatINR(price)}</span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--brand-accent)]">Save {formatINR(price - sale)}</span>
              </>
            ) : (
              <span className="text-3xl font-display">{formatINR(configuredPrice)}</span>
            )}
            <span className="text-xs text-[color:var(--brand-dark)]/50">· incl. GST</span>
          </div>

          <p className="tf-product-description text-center text-[color:var(--brand-dark)]/70 leading-relaxed mb-8">
            {sofa.full_description ?? sofa.description ?? sofa.tagline}
          </p>

          {/* Fabric picker */}
          <AiTool key={sofa.slug} task="question" label="Ask AI about this sofa" slug={sofa.slug} />
          <div className="tf-product-fabrics mb-8">
            <p className="text-[10px] font-black uppercase tracking-widest mb-3">Choose Fabric</p>
            <div className="flex flex-wrap gap-3">
              {fabricOptions.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFabric(f.key)}
                  aria-label={f.label}
                  aria-pressed={fabric === f.key}
                  className={`size-12 sm:size-14 shrink-0 overflow-hidden border-2 transition-transform hover:scale-105 ${fabric === f.key ? "border-[color:var(--brand-dark)]" : "border-transparent"}`}
                >
                  {f.swatch ? (
                    <img src={f.swatch} alt={f.label} className="w-full h-full object-cover" />
                  ) : (
                    <span className="w-full h-full grid place-items-center bg-[color:var(--brand-muted)] text-[10px] font-bold uppercase">
                      {f.label.slice(0, 2)}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="text-xs text-[color:var(--brand-dark)]/50 mt-2 capitalize">
              {activeFabric?.label ?? fabric} · {activeFabric?.priceAdjust ? `+ ${formatINR(activeFabric.priceAdjust)}` : "included in base price"}
            </p>
          </div>

          {/* Delivery card */}
          <div className="border border-[color:var(--brand-dark)]/10 p-5 mb-6 flex items-start gap-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="shrink-0 mt-1"><path d="M3 7h13v10H3zM16 10h4l1 3v4h-5"/><circle cx="6.5" cy="17.5" r="1.5"/><circle cx="17.5" cy="17.5" r="1.5"/></svg>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest">Expected Delivery</p>
              <p className="font-display text-lg mt-1">By {eta ?? "—"}</p>
              <p className="text-xs text-[color:var(--brand-dark)]/50 mt-1">Free white-glove delivery in Indore &amp; Ujjain · {sofa.delivery_days} days build time</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 mb-3">
            {savedCartLines.length > 0 ? (
              <div className="flex-1 min-w-0 space-y-3">
                {savedCartLines.map((line) => (
                  <div key={line.id} className="space-y-2">
                    <p className="text-xs leading-5 text-muted-foreground break-words">
                      {[line.fabric, line.size, line.color, ...(line.addons ?? [])].filter(Boolean).join(" · ")}
                    </p>
                    <CartQuantityControl line={line} deposit={Math.round(line.unitPrice * 0.2)} />
                  </div>
                ))}
              </div>
            ) : (
              <button
                onClick={() => {
                  cart.add({
                    sofaId: sofa.id,
                    slug: sofa.slug,
                    name: sofa.name,
                    image: hero,
                    unitPrice: configuredPrice,
                    fabric: activeFabric?.label ?? fabric,
                  });
                  toast.success(`${sofa.name} added to cart`);
                  setTimeout(() => navigate({ to: "/cart" }), 750);
                }}
                className="flex-1 px-6 py-4 bg-[color:var(--brand-dark)] text-white text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-accent)] transition-colors"
              >
                Add to Cart · Deposit {formatINR(deposit)}
              </button>
            )}
            <button
              onClick={() => {
                if (savedCartLines.length === 0) cart.add({
                  sofaId: sofa.id,
                  slug: sofa.slug,
                  name: sofa.name,
                  image: hero,
                  unitPrice: configuredPrice,
                  fabric: activeFabric?.label ?? fabric,
                });
                if (!user) navigate({ to: "/auth", search: { redirect: "/checkout" } as never });
                else navigate({ to: "/checkout" });
              }}
              className="flex-1 px-6 py-4 bg-[color:var(--brand-accent)] text-white text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-dark)] transition-colors hover-lift"
            >
              Buy Now · Pay {formatINR(deposit)}
            </button>
          </div>
          <div className="mb-8 grid gap-3 sm:grid-cols-2">
            <Link
              to="/whatsapp-order"
              search={{ sofa: sofa.slug, fabric: activeFabric?.label ?? fabric }}
              className="block text-center px-6 py-4 border border-[color:var(--brand-dark)]/20 text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-dark)] hover:text-white transition-colors"
            >
              Order via WhatsApp
            </Link>
            <Link to="/showrooms" className="block text-center px-6 py-4 border border-[color:var(--brand-dark)]/20 text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-dark)] hover:text-white transition-colors">
              Book Showroom Visit
            </Link>
          </div>


          {features.viewIn3d && (
          <Link
            to="/configure/$slug"
            params={{ slug: sofa.slug }}
            className="mb-8 -mt-2 group flex items-center justify-between gap-4 px-5 py-4 border border-[color:var(--brand-dark)] hover:bg-[color:var(--brand-dark)] hover:text-white transition-colors"
          >
            <span className="flex items-center gap-3">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12"/><path d="M21 7l-9 5-9-5"/></svg>
              <span>
                <span className="block text-xs font-bold uppercase tracking-widest">Customize in 3D</span>
                <span className="block text-[10px] opacity-70">Fabric · Color · Size · Add-ons — price updates live</span>
              </span>
            </span>
            <span className="text-lg group-hover:translate-x-1 transition-transform">→</span>
          </Link>
          )}

          {/* Specs */}
          <div className="tf-product-specs border-t border-[color:var(--brand-dark)]/10 pt-6 space-y-4 text-sm">
            {specRows.map((row) => (
              <div key={`${row.key}-${row.val}`} className="grid grid-cols-3 gap-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-[color:var(--brand-dark)]/50">{row.key}</span>
                <span className="col-span-2">{row.val}</span>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-3">
              <span className="text-[10px] font-black uppercase tracking-widest text-[color:var(--brand-dark)]/50">Warranty</span>
              <span className="col-span-2">10-year warranty</span>
            </div>
          </div>
          <div className="tf-product-assurances">
            <p className="tf-product-assurance"><ShieldCheck aria-hidden="true" /> 10-year warranty</p>
            <p className="tf-product-assurance"><SwatchBook aria-hidden="true" /> Free fabric &amp; leather sample delivery</p>
            <p className="tf-product-assurance"><House aria-hidden="true" /> Free in-home measurement visit</p>
          </div>
         </div>
      </section>
        </>),
        features: (<>
{sofa.features && sofa.features.length > 0 && (
        <section className="bg-muted/40 py-10 sm:py-20" aria-labelledby="product-benefits-title">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10">
            <h2 id="product-benefits-title" className="text-2xl sm:text-3xl md:text-4xl font-display mb-5 sm:mb-10 text-balance"><EditableCopy field="title" fallback="Why this piece is worth it." /></h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 sm:gap-5">
              {sofa.features.filter((f) => !/warranty/i.test(f)).map((f) => (
                <li key={f} className="flex items-start gap-3 border-b border-border py-4 last:border-b-0 sm:block sm:bg-background sm:p-6 sm:border sm:last:border-b">
                  <span aria-hidden="true" className="shrink-0 text-accent text-xl leading-6 sm:text-2xl sm:mb-3 sm:block">✦</span>
                  <p className="min-w-0 text-sm leading-6 break-words">{f}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
        </>),
        reviews: (<>
{reviews && reviews.length > 0 && (
        <section className="py-16 sm:py-20 max-w-6xl mx-auto px-4 sm:px-6 md:px-10">
          <div className="mb-8">
            <span className="tf-chip mb-2"><EditableCopy field="eyebrow" fallback="From Real Homes" /></span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-display mt-3 text-balance"><EditableCopy field="title" fallback="What owners are saying." /></h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.map((r) => {
              const imgs = Array.isArray(r.images) ? (r.images as string[]) : [];
              return (
                <article key={r.id} className="bg-white border border-[color:var(--brand-dark)]/10 p-6">
                  <div className="text-[color:var(--brand-accent)] mb-2 tracking-widest">{"★".repeat(r.rating)}<span className="text-[color:var(--brand-dark)]/20">{"★".repeat(5 - r.rating)}</span></div>
                  {r.title && <h3 className="font-display text-lg mb-1">{r.title}</h3>}
                  <p className="text-sm text-[color:var(--brand-dark)]/70 leading-relaxed">{r.body}</p>
                  {imgs.length > 0 && (
                    <div className="flex gap-2 mt-3">
                      {imgs.slice(0, 3).map((u) => <img key={u} src={u} alt="" className="size-16 object-cover" />)}
                    </div>
                  )}
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--brand-dark)]/50 mt-4">{r.city ?? "Verified owner"}</p>
                </article>
              );
            })}
          </div>
        </section>
      )}
        </>),
        faqs: (<>
<CustomerFaqs />
        </>),
        related: (<>
{related && related.length > 0 && (
        <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="tf-chip mb-2"><EditableCopy field="eyebrow" fallback="You May Also Like" /></span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-display mt-3 text-balance"><EditableCopy field="title" fallback="More silhouettes to customize." /></h2>
            </div>
            <EditableSectionLink href="/collections" className="text-[10px] font-bold uppercase tracking-widest border-b border-[color:var(--brand-dark)] pb-1">View all →</EditableSectionLink>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {related.map((r) => {
              const img = heroImages[r.slug] ?? sofaMalwa;
              return (
                <Link key={r.id} to="/products/$slug" params={{ slug: r.slug }} className="group hover-lift block">
                  <div className="aspect-[4/5] bg-[color:var(--brand-muted)] mb-4 overflow-hidden">
                    <img src={img} alt={r.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700" />
                  </div>
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-display text-lg">{r.name}</h3>
                      <p className="text-[10px] uppercase tracking-widest text-[color:var(--brand-dark)]/40 mt-1">{r.tagline}</p>
                    </div>
                    <span className="text-sm font-medium whitespace-nowrap">{formatINR(Number(r.base_price))}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
        </>),
      }} />

      <SiteFooter />
    </div>
  );
}