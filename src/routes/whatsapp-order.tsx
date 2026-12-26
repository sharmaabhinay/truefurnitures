import { createFileRoute, Link } from "@tanstack/react-router";
import { canonicalLink, ogUrl } from "@/lib/site-url";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useAuth } from "@/lib/auth/auth-context";
import { listPublishedSofas } from "@/lib/catalog.functions";
import { submitWhatsappOrderRequest } from "@/lib/whatsapp-order.functions";
import { whatsappOrderRequestSchema } from "@/lib/whatsapp-order";
import { formatINR } from "@/lib/format";

type SearchParams = {
  sofa?: string;
  fabric?: string;
  size?: string;
  qty?: string;
};

export const Route = createFileRoute("/whatsapp-order")({
  validateSearch: (s: Record<string, unknown>): SearchParams => {
    const out: SearchParams = {};
    if (typeof s["sofa"] === "string" && s["sofa"]) out.sofa = s["sofa"];
    if (typeof s["fabric"] === "string" && s["fabric"]) out.fabric = s["fabric"];
    if (typeof s["size"] === "string" && s["size"]) out.size = s["size"];
    if (typeof s["qty"] === "string" && s["qty"]) out.qty = s["qty"];
    return out;
  },
  head: () => ({
    meta: [
      { title: "Order via WhatsApp — True Furniture's" },
      { name: "description", content: "Save your custom sofa order request to My Orders and continue directly on WhatsApp." },
      { property: "og:title", content: "Order via WhatsApp — True Furniture's" },
      { property: "og:description", content: "Save your custom sofa order request to My Orders and continue directly on WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      ogUrl("/whatsapp-order"),
    ],
    links: [canonicalLink("/whatsapp-order")],
  }),
  component: WhatsappOrderPage,
});

type SavedResult = {
  orderId: string;
  orderNumber: string;
  sofaName: string;
  total: number;
  deposit: number;
  whatsappUrl: string | null;
};

function WhatsappOrderPage() {
  const search = Route.useSearch();
  const { user, profile, loading: authLoading } = useAuth();
  const getSofas = useServerFn(listPublishedSofas);
  const submitRequest = useServerFn(submitWhatsappOrderRequest);

  const { data: sofas = [], isLoading: sofasLoading } = useQuery({
    queryKey: ["published-sofas"],
    queryFn: () => getSofas(),
  });

  const [sofaId, setSofaId] = useState("");
  const [fabric, setFabric] = useState(search.fabric ?? "Velvet");
  const [size, setSize] = useState(search.size ?? "3-Seater");
  const [quantity, setQuantity] = useState(() => {
    const parsed = Number(search.qty ?? 1);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10 ? parsed : 1;
  });
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState<"Indore" | "Ujjain">("Indore");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState<SavedResult | null>(null);

  useEffect(() => {
    if (sofas.length === 0 || sofaId) return;
    const matched = search.sofa
      ? sofas.find((s) => s.slug === search.sofa || s.id === search.sofa)
      : sofas[0];
    if (matched) setSofaId(matched.id);
  }, [sofas, search.sofa, sofaId]);

  useEffect(() => {
    if (!profile) return;
    setFullName((v) => v || profile.full_name || "");
    setPhone((v) => v || (profile.phone ? profile.phone.replace(/\D/g, "").slice(-10) : ""));
    if (profile.city === "Ujjain") setCity("Ujjain");
  }, [profile]);

  const activeSofa = sofas.find((s) => s.id === sofaId) ?? null;
  const estimatedTotal = activeSofa ? Number(activeSofa.base_price) * quantity : 0;
  const estimatedDeposit = Math.round(estimatedTotal * 0.2);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = whatsappOrderRequestSchema.safeParse({
      sofaId,
      fabric,
      size,
      quantity,
      fullName,
      phone,
      city,
      address,
      notes,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      toast.error("Please check the highlighted fields.");
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await submitRequest({ data: parsed.data });
      setSaved(res);
      toast.success(`Order ${res.orderNumber} saved to My Orders.`);
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your order request.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full px-4 py-3 bg-white border border-[color:var(--brand-dark)]/15 focus:border-[color:var(--brand-dark)] focus:outline-none text-sm";
  const labelCls = "block text-[10px] font-black uppercase tracking-widest mb-2";

  return (
    <div className="min-h-screen bg-[color:var(--brand-cream)] text-[color:var(--brand-dark)] flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 md:px-10 py-10 sm:py-16">
        <span className="tf-chip mb-4">WhatsApp Order Request</span>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-display mt-3 text-balance">
          Order on WhatsApp, tracked in My Orders.
        </h1>
        <p className="text-sm text-[color:var(--brand-dark)]/65 mt-3 max-w-2xl">
          Fill in your sofa selection below. We save your order request straight to your account first, then open a prefilled WhatsApp chat with our team.
        </p>

        {authLoading ? (
          <div className="tf-skeleton h-64 mt-8" />
        ) : !user ? (
          <div className="mt-8 bg-white border border-[color:var(--brand-dark)]/10 p-8 sm:p-10 text-center">
            <h2 className="font-display text-2xl mb-2">Sign in to save your order</h2>
            <p className="text-sm text-[color:var(--brand-dark)]/65 mb-6 max-w-md mx-auto">
              Signing in lets us attach this WhatsApp order request directly to your My Orders page so you can track every step.
            </p>
            <Link
              to="/auth"
              search={{ redirect: "/whatsapp-order" } as never}
              className="inline-block px-6 py-4 bg-[color:var(--brand-dark)] text-white text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-accent)] transition-colors"
            >
              Sign In to Continue
            </Link>
          </div>
        ) : saved ? (
          <section className="mt-8 bg-white border border-[color:var(--brand-dark)]/10 p-6 sm:p-10">
            <p className="text-[10px] font-black uppercase tracking-widest text-[color:var(--brand-accent)]">
              Saved to My Orders · {saved.orderNumber}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl mt-2">{saved.sofaName}</h2>
            <p className="text-sm text-[color:var(--brand-dark)]/70 mt-2">
              Estimated total {formatINR(saved.total)} (20% deposit {formatINR(saved.deposit)}). Tap below to send your prefilled message on WhatsApp.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {saved.whatsappUrl && (
                <a
                  href={saved.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center px-6 py-4 bg-[color:var(--brand-dark)] text-white text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-accent)] transition-colors"
                >
                  Open WhatsApp Chat
                </a>
              )}
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center px-6 py-4 border border-[color:var(--brand-dark)]/20 text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-dark)] hover:text-white transition-colors"
              >
                View in My Orders
              </Link>
            </div>
          </section>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
            <div className="bg-white border border-[color:var(--brand-dark)]/10 p-6 space-y-5">
              <div>
                <label className={labelCls} htmlFor="wa-sofa">Choose Sofa</label>
                <select
                  id="wa-sofa"
                  className={inputCls}
                  value={sofaId}
                  disabled={sofasLoading}
                  onChange={(e) => setSofaId(e.target.value)}
                >
                  {sofas.length === 0 && <option value="">Loading sofas…</option>}
                  {sofas.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {formatINR(Number(s.base_price))}
                    </option>
                  ))}
                </select>
                {errors["sofaId"] && <p className="text-xs text-red-600 mt-1">{errors["sofaId"]}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelCls} htmlFor="wa-fabric">Fabric</label>
                  <input id="wa-fabric" className={inputCls} value={fabric} onChange={(e) => setFabric(e.target.value)} placeholder="e.g. Velvet, Linen" />
                  {errors["fabric"] && <p className="text-xs text-red-600 mt-1">{errors["fabric"]}</p>}
                </div>
                <div>
                  <label className={labelCls} htmlFor="wa-size">Size</label>
                  <input id="wa-size" className={inputCls} value={size} onChange={(e) => setSize(e.target.value)} placeholder="e.g. 3-Seater, L-Shape" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="wa-qty">Quantity</label>
                  <input
                    id="wa-qty"
                    type="number"
                    min={1}
                    max={10}
                    className={inputCls}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                  />
                  {errors["quantity"] && <p className="text-xs text-red-600 mt-1">{errors["quantity"]}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="wa-name">Full Name</label>
                  <input id="wa-name" className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" />
                  {errors["fullName"] && <p className="text-xs text-red-600 mt-1">{errors["fullName"]}</p>}
                </div>
                <div>
                  <label className={labelCls} htmlFor="wa-phone">WhatsApp Mobile</label>
                  <input
                    id="wa-phone"
                    inputMode="numeric"
                    maxLength={10}
                    className={inputCls}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                    placeholder="10-digit number"
                  />
                  {errors["phone"] && <p className="text-xs text-red-600 mt-1">{errors["phone"]}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="wa-city">Delivery City</label>
                  <select id="wa-city" className={inputCls} value={city} onChange={(e) => setCity(e.target.value as "Indore" | "Ujjain")}>
                    <option value="Indore">Indore</option>
                    <option value="Ujjain">Ujjain</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="wa-address">Area / Address (optional)</label>
                  <input id="wa-address" className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Locality or street" />
                </div>
              </div>

              <div>
                <label className={labelCls} htmlFor="wa-notes">Custom Requests (optional)</label>
                <textarea
                  id="wa-notes"
                  rows={3}
                  className={inputCls}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Colour shade, room dimensions, delivery timing…"
                />
              </div>
            </div>

            <aside className="bg-white border border-[color:var(--brand-dark)]/10 p-6 h-fit lg:sticky lg:top-24">
              <h2 className="font-display text-xl mb-4">Request Summary</h2>
              {activeSofa ? (
                <div className="space-y-3 text-sm">
                  {activeSofa.hero_image && (
                    <img src={activeSofa.hero_image} alt={activeSofa.name} className="w-full aspect-[4/3] object-cover mb-2" />
                  )}
                  <p className="font-display text-lg">{activeSofa.name}</p>
                  <div className="flex justify-between text-xs text-[color:var(--brand-dark)]/70">
                    <span>Quantity</span>
                    <span>{quantity}</span>
                  </div>
                  <div className="border-t border-[color:var(--brand-dark)]/10 pt-3 flex justify-between items-baseline">
                    <span className="text-xs font-bold uppercase tracking-widest">Estimated Total</span>
                    <span className="font-display text-xl">{formatINR(estimatedTotal)}</span>
                  </div>
                  <p className="text-xs text-[color:var(--brand-dark)]/60">
                    20% booking deposit ({formatINR(estimatedDeposit)}) can be confirmed after chatting with our team.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[color:var(--brand-dark)]/60">Select a sofa to see its estimated total.</p>
              )}
              <button
                type="submit"
                disabled={submitting || !activeSofa}
                className="mt-6 w-full px-5 py-4 bg-[color:var(--brand-dark)] text-white text-xs font-bold uppercase tracking-widest hover:bg-[color:var(--brand-accent)] transition-colors disabled:opacity-50"
              >
                {submitting ? "Saving Order…" : "Save & Open WhatsApp"}
              </button>
            </aside>
          </form>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}