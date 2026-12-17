import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FiBox, FiGrid, FiPackage, FiSearch, FiTruck, FiUser } from "react-icons/fi";
import { listAdminCustomers, listAdminManufacturers } from "@/lib/admin-data.functions";
import { COL, fsList, fsListSorted } from "@/lib/db/firestore";
import { buildSearchIndex, searchAdmin, type SearchEntry, type SearchKind } from "@/lib/admin-search";
import { dark } from "@/components/admin/ui";

export const OPEN_ADMIN_SEARCH = "tf:admin-search-open";
export const openAdminSearch = () => window.dispatchEvent(new Event(OPEN_ADMIN_SEARCH));

type Row = Record<string, unknown>;
const ICONS: Record<SearchKind, React.ReactNode> = {
  order: <FiPackage />, customer: <FiUser />, product: <FiBox />, manufacturer: <FiTruck />, section: <FiGrid />,
};
const SOURCES = ["orders", "customers", "sofas", "manufacturers"] as const;

/** One search box for orders, customers, sofas, manufacturers and admin sections. */
export function AdminGlobalSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const loadCustomers = useServerFn(listAdminCustomers);
  const loadManufacturers = useServerFn(listAdminManufacturers);

  // Lists load only once search is opened, and are reused for a minute.
  const shared = { enabled: open, staleTime: 60_000 };
  const orders = useQuery({ queryKey: ["admin-orders"], queryFn: () => fsListSorted<Row>(COL.orders, "created_at", "desc"), ...shared });
  const products = useQuery({ queryKey: ["admin-products"], queryFn: () => fsListSorted<Row>(COL.sofas, "sort_order", "asc"), ...shared });
  const customers = useQuery({
    queryKey: ["admin-search-customers"],
    queryFn: async () => {
      try { return (await loadCustomers()) as Row[]; } catch { return fsList<Row>(COL.profiles); }
    },
    ...shared,
  });
  const manufacturers = useQuery({ queryKey: ["admin-search-manufacturers"], queryFn: async () => (await loadManufacturers()) as Row[], ...shared });
  const queries = [orders, customers, products, manufacturers];
  const pending = SOURCES.filter((_, i) => queries[i]?.isPending);
  const loading = pending.length > 0;
  const failed = SOURCES.filter((_, i) => queries[i]?.isError);

  const index = useMemo(
    () => buildSearchIndex({ orders: orders.data ?? [], customers: customers.data ?? [], products: products.data ?? [], manufacturers: manufacturers.data ?? [] }),
    [orders.data, customers.data, products.data, manufacturers.data],
  );
  const groups = useMemo(() => searchAdmin(index, query), [index, query]);
  const flat = useMemo(() => groups.flatMap((g) => g.results), [groups]);

  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing = target instanceof Element && (target.closest('input,textarea,select,[role="textbox"]') || (target instanceof HTMLElement && target.isContentEditable));
      const combo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      if (combo || (event.key === "/" && !typing && !document.querySelector('[role="dialog"],[role="alertdialog"],[data-admin-modal]'))) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener(OPEN_ADMIN_SEARCH, show);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener(OPEN_ADMIN_SEARCH, show); window.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    inputRef.current?.focus();
  }, [open]);
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    document.getElementById(`admin-search-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (entry: SearchEntry) => {
    setOpen(false);
    if (entry.kind === "order") void navigate({ to: "/admin/orders/$id", params: { id: entry.id } });
    else if (entry.kind === "customer") void navigate({ to: "/admin/customers/$id", params: { id: entry.id } });
    else if (entry.kind === "manufacturer") void navigate({ to: "/admin/manufacturers/$id", params: { id: entry.id } });
    else if (entry.kind === "product") void navigate({ to: "/admin", search: { p: "products", open: entry.id } });
    else void navigate({ to: "/admin", search: entry.id === "dashboard" ? {} : { p: entry.id } });
  };

  if (!open) return null;
  const typed = query.trim().length >= 2;
  let position = -1;
  return (
    <div data-admin-modal className="fixed inset-0 z-[1300] flex items-start justify-center bg-black/70 p-3 pt-[8vh] sm:p-6 sm:pt-[12vh]" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search everything"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl"
        style={{ background: dark.card, border: `1px solid ${dark.border}`, color: dark.text }}
      >
        <div className="flex items-center gap-3 border-b px-4" style={{ borderColor: dark.border }}>
          <FiSearch aria-hidden="true" style={{ color: dark.mute }} className="shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (flat.length ? (i + 1) % flat.length : 0)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0)); }
              else if (e.key === "Enter") { const entry = flat[active]; if (entry) go(entry); }
            }}
            role="combobox"
            aria-expanded={flat.length > 0}
            aria-controls="admin-search-results"
            aria-activedescendant={flat.length ? `admin-search-option-${active}` : undefined}
            aria-label="Search orders, customers, sofas and manufacturers"
            placeholder="Search orders, customers, sofas, manufacturers…"
            autoComplete="off"
            className="tf-admin-search-input min-w-0 flex-1 bg-transparent py-4 text-[15px]"
            style={{ color: dark.text }}
          />
          <button type="button" onClick={() => setOpen(false)} className="shrink-0 rounded-md px-2 py-1 text-[11px]" style={{ border: `1px solid ${dark.border}`, color: dark.mute }}>Close</button>
        </div>

        <div id="admin-search-results" role="listbox" aria-label="Search results" className="admin-scroll min-h-0 flex-1 overflow-y-auto p-2">
          {failed.length > 0 && (
            <p role="alert" className="px-3 py-2 text-[12px]" style={{ color: dark.danger }}>
              Couldn’t load {failed.join(", ")}. Results below may be incomplete.
            </p>
          )}
          {typed && loading && flat.length > 0 && (
            <p role="status" className="px-3 py-2 text-[12px]" style={{ color: dark.mute }}>Still loading {pending.join(", ")}…</p>
          )}
          {!typed && <p className="px-3 py-8 text-center text-[13px]" style={{ color: dark.mute }}>Type an order number, name, phone number, city or sofa.</p>}
          {typed && loading && flat.length === 0 && <p className="px-3 py-8 text-center text-[13px]" style={{ color: dark.mute }}>Searching…</p>}
          {typed && !loading && flat.length === 0 && <p className="px-3 py-8 text-center text-[13px]" style={{ color: dark.mute }}>Nothing matches “{query.trim()}”.</p>}
          {groups.map((group) => (
            <div key={group.kind} role="group" aria-label={group.label} className="mb-1">
              <div className="flex items-center justify-between px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ color: dark.mute }}>
                <span>{group.label}</span>
                {group.total > group.results.length && <span>Top {group.results.length} of {group.total}</span>}
              </div>
              {group.results.map((entry) => {
                position += 1;
                const i = position;
                const selected = i === active;
                return (
                  <button
                    key={`${entry.kind}-${entry.id}`}
                    id={`admin-search-option-${i}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(entry)}
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors"
                    style={{ background: selected ? "rgba(200,168,107,0.14)" : "transparent" }}
                  >
                    <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-md" style={{ background: dark.field, color: selected ? dark.accent : dark.mute }}>{ICONS[entry.kind]}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{entry.title}</span>
                      {entry.subtitle && <span className="block truncate text-[11px]" style={{ color: dark.mute }}>{entry.subtitle}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="hidden border-t px-4 py-2 text-[11px] sm:block" style={{ borderColor: dark.border, color: dark.mute }}>
          ↑ ↓ to move · Enter to open · Esc to close · Press / or Ctrl K anywhere in admin
        </div>
      </div>
    </div>
  );
}
