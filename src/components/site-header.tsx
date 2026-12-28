import { useBrand, DEFAULT_FEATURES } from "@/lib/brand";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useQuery, queryOptions } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { COL, fsList, sortRows, where } from "@/lib/db/firestore";
import { useCart } from "@/lib/cart";
import { useCustomerUnread, useAdminUnread } from "@/lib/messages";
import { FiSearch, FiShoppingBag, FiMenu, FiX, FiChevronDown, FiMessageSquare, FiUser, FiPackage, FiHeart, FiMapPin, FiLogOut, FiTruck, FiChevronRight, FiPause, FiPlay } from "react-icons/fi";
import { Button } from "@/components/ui/button";
import { isProductLive } from "@/lib/availability";
import { useSiteNavigation } from "@/lib/use-site-navigation";
import { EditorialLink } from "@/components/editorial-link";

type SearchItem = {
  slug: string;
  name: string;
  tagline: string | null;
  keywords: string[];
};

const searchQuery = queryOptions({
  queryKey: ["search-sofas"],
  queryFn: async (): Promise<SearchItem[]> => {
    const data = await fsList<{ slug: string; name: string; tagline: string | null }>(
      COL.sofas,
      where("is_published", "==", true),
    ).then((r) => sortRows(r.filter((x) => isProductLive(x)), "sort_order")).catch(() => []);
    return (data ?? []).map((s) => ({
      slug: s.slug,
      name: s.name,
      tagline: s.tagline,
      keywords: [
        s.name,
        s.tagline ?? "",
        s.slug.replace(/-/g, " "),
        "sofa",
        "customizable",
        "3d design",
      ].map((k) => k.toLowerCase()),
    }));
  },
});

const STATIC_SUGGESTIONS = [
  { label: "Design in 3D", to: "/design" },
  { label: "L-Sectional Sofa", to: "/design" },
  { label: "Velvet Sofa", to: "/collections" },
  { label: "Leather Sofa", to: "/collections" },
  { label: "Bouclé Fabric", to: "/collections" },
  { label: "Visit Indore Showroom", to: "/showrooms" },
  { label: "Visit Ujjain Studio", to: "/showrooms" },
  { label: "WhatsApp / Contact", to: "/contact" },
] as const;

const SEARCH_HINTS = ["velvet sofas", "leather sofas", "L-sectional sofas", "bouclé fabric", "design in 3D"];

function SearchField({ value, onChange, onFocus, onKeyDown, compact = false }: {
  value: string;
  onChange: NonNullable<ComponentProps<"input">["onChange"]>;
  onFocus?: ComponentProps<"input">["onFocus"];
  onKeyDown: NonNullable<ComponentProps<"input">["onKeyDown"]>;
  compact?: boolean;
}) {
  const [hint, setHint] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const update = () => setPlaying(!motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!playing || value) return;
    const timer = window.setInterval(() => setHint((i) => (i + 1) % SEARCH_HINTS.length), 3500);
    return () => window.clearInterval(timer);
  }, [playing, value]);

  return (
    <div className={`tf-store-search ${compact ? "tf-store-search-compact" : "mb-4"}`}>
      <FiSearch size={16} className="tf-store-search-icon" aria-hidden="true" />
      <div className="tf-store-search-entry">
        <input type="text" value={value} onChange={onChange} onFocus={onFocus} onKeyDown={onKeyDown}
          aria-label="Search sofas and fabrics" placeholder=" " autoComplete="off" className="tf-store-search-input" />
        {!value && <span className="tf-store-search-hint" aria-hidden="true">Try <span key={hint} className={playing ? "tf-store-search-keyword" : ""}>{SEARCH_HINTS[hint]}</span></span>}
      </div>
      {!value && <button type="button" className="tf-store-search-motion" aria-label={playing ? "Pause search suggestions" : "Play search suggestions"}
        onClick={() => setPlaying((p) => !p)}>{playing ? <FiPause size={13} /> : <FiPlay size={13} />}</button>}
    </div>
  );
}

export function SiteHeader() {
  const brand = useBrand();
  const { user, profile, isStaff, signOut } = useAuth();
  const signedIn = !!user;
  const isAdmin = isStaff;
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { count } = useCart();
  const { data: searchItems } = useQuery(searchQuery);
  const { data: unread = 0 } = useCustomerUnread(!isAdmin ? user?.uid : undefined);
  const { data: adminUnread } = useAdminUnread(!!isAdmin);
  const [openGroup, setOpenGroup] = useState<string | null>("Shop");
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Minimal top nav — only the essentials are shown on desktop.
  const f = brand.features ?? DEFAULT_FEATURES;
  const { navigation, cta } = useSiteNavigation(f);
  const primaryNav = navigation.map(item => ({ to: item.url, label: item.label }));
  // The drawer groups everything into collapsible submenus so it never overflows.
  const drawerGroups = [
    {
      title: "Shop",
      items: [
        ...primaryNav,
        ...(f.design3d ? [{ to: "/design", label: "Design Yours" }] : []),
        ...(f.gallery ? [{ to: "/gallery", label: "Real Homes of Indore" }] : []),
        { to: "/track-order", label: "Track order" },
      ],
    },
    {
      title: "Services",
      items: [
        ...(f.hireCarpenter ? [{ to: "/hire-carpenter", label: "Hire a Carpenter" }] : []),
        ...(f.bookVisit ? [{ to: "/book-visit", label: "Book a Visit" }] : []),
        ...(f.showrooms ? [{ to: "/showrooms", label: "Showrooms" }] : []),
      ],
    },
    {
      title: "Company",
      items: [
        { to: "/about", label: "The Atelier" },
        ...(f.blog ? [{ to: "/blog", label: "Journal" }] : []),
        ...(f.careers ? [{ to: "/careers", label: "Careers" }] : []),
        { to: "/faq", label: "FAQ" },
        { to: "/contact", label: "Contact" },
      ],
    },
  ].filter((g) => g.items.length > 0) as { title: string; items: { to: string; label: string }[] }[];


  const suggestions = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    const productMatches = (searchItems ?? [])
      .filter((s) => s.keywords.some((k) => k.includes(query)))
      .slice(0, 5)
      .map((s) => ({ label: s.name, sub: s.tagline ?? "Sofa", to: `/products/${s.slug}` }));
    const staticMatches = STATIC_SUGGESTIONS
      .filter((s) => s.label.toLowerCase().includes(query))
      .slice(0, 4)
      .map((s) => ({ label: s.label, sub: "Suggestion", to: s.to }));
    return [...productMatches, ...staticMatches];
  }, [q, searchItems]);

  const runSearch = () => {
    if (suggestions[0]) {
      navigate({ to: suggestions[0].to as string });
      setSearchOpen(false);
      setOpen(false);
      setQ("");
    }
  };

  return (
    <>
      {brand.announcement_on && brand.announcement && (
        <div className="w-full bg-[color:var(--brand-dark)] text-white text-center text-[11px] sm:text-xs tracking-wide px-4 py-2">
          {brand.announcement}
        </div>
      )}
      <nav aria-label="Main navigation" data-editor-node="header" className="sticky top-0 z-50 grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 md:gap-6 px-4 sm:px-6 md:px-10 py-3 md:py-5 bg-[color:var(--brand-cream)]/85 backdrop-blur-md border-b border-[color:var(--brand-dark)]/5">
        <Link to="/" className="min-w-0 truncate font-display text-xl sm:text-2xl font-bold tracking-tight text-[color:var(--brand-dark)] hover:text-[color:var(--brand-accent)] transition-colors">
          {brand.brand_name}
        </Link>
        <div className="tf-header-links hidden md:flex min-w-0 items-center justify-center gap-x-6 overflow-hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--brand-dark)]">
          {primaryNav.map((n) => (
            <EditorialLink key={`${n.to}-${n.label}`} href={n.to} className="shrink-0 whitespace-nowrap hover:text-[color:var(--brand-accent)] transition-colors">{n.label}</EditorialLink>
          ))}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
          <div ref={searchRef} className="relative hidden min-[1440px]:block">
              <SearchField compact
                value={q}
                onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => { if (e.key === "Enter") runSearch(); if (e.key === "Escape") setSearchOpen(false); }}
              />
            {searchOpen && (q || true) && (
              <div className="absolute top-full right-0 mt-2 w-72 sm:w-80 bg-white border border-[color:var(--brand-dark)]/10 shadow-xl z-50 animate-fade-up">
                {q.trim() === "" ? (
                  <div className="p-3">
                    <p className="text-[9px] font-black uppercase tracking-widest text-[color:var(--brand-dark)]/40 mb-2">Try</p>
                    <div className="flex flex-wrap gap-1.5">
                      {STATIC_SUGGESTIONS.slice(0, 6).map((s) => (
                        <button
                          key={s.label}
                          onClick={() => { navigate({ to: s.to }); setSearchOpen(false); }}
                          className="px-2.5 py-1 text-[10px] uppercase tracking-widest border border-[color:var(--brand-dark)]/15 hover:border-[color:var(--brand-dark)] transition-colors"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="p-4 text-xs text-[color:var(--brand-dark)]/50">No matches. Try &ldquo;velvet&rdquo;, &ldquo;leather&rdquo;, or &ldquo;sectional&rdquo;.</div>
                ) : (
                  <ul className="max-h-80 overflow-y-auto">
                    {suggestions.map((s, i) => (
                      <li key={`${s.label}-${i}`}>
                        <button
                          onClick={() => { navigate({ to: s.to as string }); setSearchOpen(false); setQ(""); }}
                          className="w-full text-left px-4 py-2.5 hover:bg-[color:var(--brand-muted)]/50 flex justify-between items-center gap-3 border-b border-[color:var(--brand-dark)]/5 last:border-b-0"
                        >
                          <span className="text-sm truncate">{s.label}</span>
                          <span className="text-[9px] uppercase tracking-widest text-[color:var(--brand-dark)]/40 shrink-0">{s.sub}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <Link
            to="/cart"
            aria-label="Cart"
            className="relative p-2 text-[color:var(--brand-dark)] hover:text-[color:var(--brand-accent)] transition-colors"
          >
            <FiShoppingBag size={20} />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[color:var(--brand-accent)] text-white text-[10px] font-bold flex items-center justify-center animate-scale-in">
                {count}
              </span>
            )}
          </Link>
          {signedIn ? (
            <>
              {isAdmin && (
                <Link to="/admin" search={{}} className="relative hidden sm:inline-block px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-[color:var(--brand-accent)] hover:text-[color:var(--brand-dark)] transition-colors">
                  Admin
                  {(adminUnread?.count ?? 0) > 0 && (
                    <span className="absolute top-0 right-0 min-w-[16px] h-[16px] px-1 rounded-full bg-[color:var(--brand-accent)] text-white text-[9px] font-bold flex items-center justify-center animate-scale-in">
                      {adminUnread?.count}
                    </span>
                  )}
                </Link>
              )}
              {isAdmin && (
                <button
                  onClick={async () => { await signOut(); }}
                  className="hidden sm:inline-block px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-[color:var(--brand-dark)]/60 hover:text-[color:var(--brand-accent)] transition-colors"
                >
                  Sign out
                </button>
              )}
              {!isAdmin && (
                <div ref={profileRef} className="relative">
                  <Link to="/profile" aria-label="My profile" className="relative flex sm:hidden p-1 text-[color:var(--brand-dark)]">
                    <span className="w-8 h-8 rounded-full bg-[color:var(--brand-dark)] text-[color:var(--brand-cream)] text-[11px] font-bold flex items-center justify-center uppercase">
                      {(profile?.full_name || user?.email || "U").trim().charAt(0)}
                    </span>
                    {unread > 0 && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[color:var(--brand-accent)] ring-2 ring-[color:var(--brand-cream)]" />}
                  </Link>
                  <button
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-expanded={profileOpen}
                    aria-label="Account menu"
                    className="hidden sm:flex items-center gap-2 px-2 py-1.5 text-[color:var(--brand-dark)] hover:text-[color:var(--brand-accent)] transition-colors"
                  >
                    <span className="w-8 h-8 rounded-full bg-[color:var(--brand-dark)] text-white text-[11px] font-bold flex items-center justify-center uppercase ring-2 ring-transparent hover:ring-[color:var(--brand-accent)] transition-all">
                      {(profile?.full_name || user?.email || "U").trim().charAt(0)}
                    </span>
                    <FiChevronDown size={14} className={`hidden sm:block transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`} />
                    {unread > 0 && (
                      <span className="absolute top-0 right-0 min-w-[16px] h-[16px] px-1 rounded-full bg-[color:var(--brand-accent)] text-white text-[9px] font-bold flex items-center justify-center animate-scale-in">
                        {unread}
                      </span>
                    )}
                  </button>
                  {profileOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl overflow-hidden bg-white border border-[color:var(--brand-dark)]/10 shadow-xl z-50 animate-fade-up">
                      <div className="px-4 py-3 border-b border-[color:var(--brand-dark)]/10">
                        <p className="text-sm font-semibold text-[color:var(--brand-dark)] truncate">{profile?.full_name || "Welcome"}</p>
                        {user?.email && <p className="text-[11px] text-[color:var(--brand-dark)]/55 truncate">{user.email}</p>}
                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[color:var(--brand-dark)]/50">
                          {profile?.phone && <span>{profile.phone}{profile.phone_verified ? " ✓" : ""}</span>}
                          {profile?.city && <span className="inline-flex items-center gap-1"><FiMapPin size={10} />{profile.city}</span>}
                        </div>
                      </div>
                      <div className="py-1">
                        {[
                          { to: "/profile", label: "My Account", icon: FiUser },
                          { to: "/dashboard", label: "My Orders", icon: FiPackage },
                          { to: "/my-designs", label: "Saved Designs", icon: FiHeart },
                          { to: "/messages", label: "Messages", icon: FiMessageSquare, badge: unread },
                          { to: "/track-order", label: "Track Order", icon: FiTruck },
                        ].map((item) => (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-[color:var(--brand-dark)]/80 hover:bg-[color:var(--brand-muted)]/50 hover:text-[color:var(--brand-accent)] transition-colors"
                          >
                            <item.icon size={15} className="shrink-0" />
                            <span className="flex-1">{item.label}</span>
                            {item.badge ? (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[color:var(--brand-accent)] text-white text-[10px] font-bold flex items-center justify-center">{item.badge}</span>
                            ) : null}
                          </Link>
                        ))}
                      </div>
                      <button
                        onClick={async () => { setProfileOpen(false); await signOut(); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[color:var(--brand-dark)]/60 hover:bg-[color:var(--brand-muted)]/50 hover:text-[color:var(--brand-accent)] transition-colors border-t border-[color:var(--brand-dark)]/10"
                      >
                        <FiLogOut size={15} /> Sign out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <Link to="/auth" aria-label="Sign in" className="group flex items-center gap-2 p-2 text-[color:var(--brand-dark)] hover:text-[color:var(--brand-accent)] transition-colors">
              <span className="w-8 h-8 rounded-full border border-[color:var(--brand-dark)]/20 flex items-center justify-center group-hover:border-[color:var(--brand-accent)] group-hover:bg-[color:var(--brand-accent)] group-hover:text-white transition-all"><FiUser size={15} /></span>
              <span className="hidden lg:inline text-[10px] font-bold uppercase tracking-widest">Sign in</span>
            </Link>
          )}
          {cta.enabled && (cta.url !== "/design" || f.design3d) && (
          <EditorialLink href={cta.url} className="hidden sm:inline-block max-w-48 px-4 sm:px-6 py-2.5 bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-widest hover:opacity-90 transition-colors break-words">
            {cta.label}
          </EditorialLink>
          )}
          <Button variant="ghost" size="icon"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
            className="text-brand-dark"
          >
            <FiMenu size={22} />
          </Button>
        </div>
      </nav>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Site menu" onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); setSearchOpen(false); } }}>
          <div className="absolute inset-0 bg-[color:var(--brand-dark)]/50 backdrop-blur-sm animate-fade-in" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-full sm:w-[88%] sm:max-w-sm bg-[color:var(--brand-cream)] flex flex-col shadow-2xl animate-slide-in">
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <span className="font-display text-xl font-bold text-[color:var(--brand-dark)]">{brand.brand_name}</span>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="w-9 h-9 rounded-full flex items-center justify-center text-[color:var(--brand-dark)] hover:bg-[color:var(--brand-dark)] hover:text-[color:var(--brand-cream)] hover:rotate-90 transition-all duration-300">
                <FiX size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 pb-6">
              {/* Profile card */}
              {signedIn ? (
                <Link
                  to={isAdmin ? "/admin" : "/profile"}
                  search={isAdmin ? {} : undefined}
                  onClick={() => setOpen(false)}
                  className="group mb-5 flex items-center gap-3 p-4 rounded-xl bg-[color:var(--brand-dark)] text-[color:var(--brand-cream)] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300"
                >
                  <span className="w-12 h-12 shrink-0 rounded-full bg-[color:var(--brand-accent)] text-white text-base font-bold flex items-center justify-center uppercase ring-2 ring-[color:var(--brand-cream)]/20 group-hover:ring-[color:var(--brand-accent)]/60 transition-all">
                    {(profile?.full_name || user?.email || "U").trim().charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold truncate">{profile?.full_name || "Welcome"}</span>
                    {user?.email && <span className="block text-[11px] opacity-60 truncate">{user.email}</span>}
                    {!isAdmin && <span className="block text-[10px] opacity-60">Cart {count} · Orders, designs & messages{unread ? ` · ${unread} unread` : ""}</span>}
                    <span className="mt-1 flex flex-wrap gap-x-3 text-[10px] opacity-60">
                      {profile?.phone && <span>{profile.phone}{profile.phone_verified ? " ✓" : ""}</span>}
                      {profile?.city && <span className="inline-flex items-center gap-1"><FiMapPin size={10} />{profile.city}</span>}
                    </span>
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--brand-accent)] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    {isAdmin ? "Admin" : <>My account <FiChevronRight size={11} /></>}
                  </span>
                </Link>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setOpen(false)}
                  className="group mb-5 flex items-center gap-3 p-4 rounded-xl border border-[color:var(--brand-dark)]/15 bg-white/60 hover:border-[color:var(--brand-accent)] hover:bg-white transition-all duration-300"
                >
                  <span className="w-11 h-11 rounded-full bg-[color:var(--brand-dark)]/5 text-[color:var(--brand-dark)] flex items-center justify-center group-hover:bg-[color:var(--brand-accent)] group-hover:text-white transition-colors">
                    <FiUser size={18} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-[color:var(--brand-dark)]">Sign in or create account</span>
                    <span className="block text-[11px] text-[color:var(--brand-dark)]/55">Track orders, save designs & more</span>
                  </span>
                  <FiChevronRight className="text-[color:var(--brand-dark)]/40 group-hover:text-[color:var(--brand-accent)] group-hover:translate-x-1 transition-all" />
                </Link>
              )}

                <SearchField
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); runSearch(); } }}
                />
              {q.trim() !== "" && suggestions.length > 0 && (
                <ul className="mb-4 rounded-lg overflow-hidden border border-[color:var(--brand-dark)]/10 divide-y divide-[color:var(--brand-dark)]/5 bg-white">
                  {suggestions.map((s, i) => (
                    <li key={`${s.label}-${i}`}>
                      <button
                        onClick={() => { navigate({ to: s.to as string }); setOpen(false); setQ(""); }}
                        className="w-full text-left px-3 py-2.5 hover:bg-[color:var(--brand-muted)]/50 flex justify-between items-center gap-3"
                      >
                        <span className="text-sm truncate">{s.label}</span>
                        <span className="text-[9px] uppercase tracking-widest text-[color:var(--brand-dark)]/40 shrink-0">{s.sub}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {q.trim() !== "" && suggestions.length === 0 && (
                <p role="status" className="mb-4 text-sm text-[color:var(--brand-dark)]/60">No matches. Try &ldquo;velvet&rdquo;, &ldquo;leather&rdquo;, or &ldquo;sectional&rdquo;.</p>
              )}

              {drawerGroups.map((g) => {
                const expanded = openGroup === g.title;
                return (
                  <div key={g.title} className="border-b border-[color:var(--brand-dark)]/10">
                    <button
                      onClick={() => setOpenGroup(expanded ? null : g.title)}
                      aria-expanded={expanded}
                      className="group w-full py-3.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.2em] text-[color:var(--brand-dark)]/60 hover:text-[color:var(--brand-dark)] transition-colors"
                    >
                      {g.title}
                      <FiChevronDown className={`transition-transform duration-300 ${expanded ? "rotate-180 text-[color:var(--brand-accent)]" : ""}`} />
                    </button>
                    {expanded && (
                      <div className="pb-3 flex flex-col animate-fade-up">
                        {g.items.map((n) => (
                          <EditorialLink
                            key={`${n.to}-${n.label}`}
                            href={n.to}
                            onClick={() => setOpen(false)}
                            className="group flex items-center justify-between py-2.5 px-3 -mx-3 rounded-md text-base font-medium text-[color:var(--brand-dark)]/85 hover:bg-white/70 hover:text-[color:var(--brand-accent)] hover:pl-4 transition-all duration-200"
                          >
                            <span>{n.label}</span>
                            <FiChevronRight size={14} className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                          </EditorialLink>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {signedIn && (
                <button
                  onClick={async () => { await signOut(); setOpen(false); }}
                  className="mt-5 w-full flex items-center justify-center gap-2 py-3 rounded-lg border border-[color:var(--brand-dark)]/15 text-xs font-bold uppercase tracking-widest text-[color:var(--brand-dark)]/70 hover:border-destructive hover:text-destructive transition-colors"
                >
                  <FiLogOut size={14} /> Sign out
                </button>
              )}
            </div>
            {cta.enabled && (cta.url !== "/design" || f.design3d) && (
              <div className="p-6 pt-0">
                <EditorialLink href={cta.url} onClick={() => setOpen(false)} className="block text-center px-6 py-4 rounded-lg bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest hover:opacity-90 hover:shadow-lg transition-all break-words">
                  {cta.label}
                </EditorialLink>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}