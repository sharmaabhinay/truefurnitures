<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the home splash in the shared root as a one-time document-entry overlay, released by first-screen paint, font and priority-image readiness with an independent 1.8-second cap; never wait for store settings or window.load, so background resources cannot block entry.
- Product 3D viewers must use the product's supplied model and show an unavailable/error state instead of substituting generic geometry; this prevents a misleading product preview.
- Cart additions and storefront quantity controls share pure configuration matching; this prevents editing a different fabric, size, colour or add-on line.
- Product detail pages list saved cart builds by product identity with configuration labels and separate quantity controls; this surfaces customiser additions without merging distinct builds.
- Product photo galleries use the installed Embla carousel with shared selection for touch, keyboard and thumbnails; this keeps gesture handling consistent without a custom swipe engine.
- Customer preparation FAQs live in one shared data module, reused by home, product pages and the FAQ page; this prevents answers drifting between customer entry points.
- The home customer journey uses lazy-loaded illustrative photographs and one-shot IntersectionObserver reveals with reduced-motion support; this avoids delaying the splash or repeatedly animating content.
- Home and product sections render through the shared page-layout registry; keep their arrangements in a dedicated site-settings document so unrelated CMS saves cannot overwrite them. Editor previews use same-origin parent-frame messages and never persist before Save.
- Use dnd-kit sortable with pointer and keyboard sensors for page-section ordering; keep accessible move buttons as a non-drag alternative.
- Product analytics aggregation lives in a browser-safe pure module with UTC buckets and shared product identity matching; required data reads must surface failures rather than produce fabricated zero totals.
- Admin analytics reads narrow visitor events server-side (by `time` window or `type`), share a per-worker cache, retry once and fall back to flagged last-good data, and poll slowly; every Firestore document read counts against the database quota.
- Product analytics charts use the installed Recharts library and scoped semantic analytics tokens; this provides accessible interactive charts without a custom plotting engine.
- Admin file selection reuses the File Manager library in product forms; selection changes only the product draft until Save.
- Mount one staff-gated reminder watcher under the root auth provider; reminders survive page navigation, unlock audio on interaction, and deduplicate each scheduled revision.
- Mount one staff-gated keyboard listener under the root auth provider; use validated per-account browser preferences and delay ambiguous sequences so single-key navigation does not swallow invoice shortcuts.
- Admin image previews share a portal-based accessible dialog above admin forms; opening an image never selects it or changes a product draft.
- Generate order invoices client-side from recorded amounts with locally served combined Latin/Devanagari fonts embedded without subsetting and a reference-only QR; pre-generate before download to preserve mobile user activation and never fabricate GST details. Full embedding preserves merged glyph IDs in PDF viewers.
- AI tools use shared validated RPC boundaries and server-only Groq streaming with a project secret; missing credentials disable generation without fabricated answers, public advice reads published facts server-side, and staff drafts never save or send automatically.
- The room-photo advisor alone uses server-only AI Gateway Responses with validated ephemeral images, streamed reasoning, strict catalogue-grounded results and its own existing AI switch/usage identity; this keeps other provider integrations unchanged.
- AI usage is persisted server-side and aggregated by tool/person with measured active session time; blocked requests remain distinct from completed answers.
- Store individual AI switches in a dedicated site-settings document, patch only the changed tool, and enforce persisted values on session opening and generation; unrelated CMS saves cannot re-enable tools.
- Run unit tests with the standalone Vitest config, without the Start RPC transform, so server action mocks test handlers instead of generated network stubs.
- Page Editor owns layout and brand/content subsections; content saves retain the existing settings document, while layouts remain isolated to prevent accidental overwrites.
- Keep Page Editor tab navigation in a presentation-only control so its mobile and keyboard behavior can be checked without loading protected store data.
- Page Editor uses complete scoped surface/foreground tokens and a shared sticky save toolbar; this prevents inherited admin colors from hiding controls and keeps saving reachable during long edits.
- Keep product editor tabs in a presentation-only control with wrapping mobile rows and roving keyboard focus so every section stays reachable without protected data in layout checks.
- Checkout coupon checks run again inside an atomic order transaction and use a per-account checkout receipt for retry idempotency; client discounts never determine recorded totals.
- Mount one customer WhatsApp CTA in the shared root, using the saved brand number and shared visitor storage; staff reports aggregate UTC events and treat clicks only as handoffs, not confirmed messages.
- Product and homepage videos reuse signed Cloudinary uploads or same-origin asset paths; validate the media and canonical social embeds, defer third-party players until requested, and keep homepage playback muted with reduced-motion and image fallbacks to avoid slowing entry.
- Licensed illustrative sofa footage uses CDN asset pointers on hero slide four, loads only when selected, and retains source attribution separately; CMS screen-specific videos remain on slide one without disabling carousel navigation.
- Video frames fit their clip: the product-video frame takes the clip's own aspect ratio (capped for portrait clips) and hero/showcase footage plays whole over a blurred fill, so nothing is cropped or letterboxed.
- Product video visibility uses the last saved settings, not background query errors; transient refresh failures must not unmount a playing clip or override an explicit disable.
- Order tracking requires the order's saved phone or its signed-in owner before any lookup result, answers misses and mismatches identically, and returns an explicit safe projection; guessable order numbers reveal nothing.
- Customer-home submissions use server-only Firestore access and validated Cloudinary image uploads; require a delivered owner order and consent, and publish only after staff moderation to prevent spoofed purchase claims or unreviewed photos.
- Keep dashboard presentation separate from protected reads, using scoped analytics tokens and responsive order rows; this allows layout checks without fabricating live store data or changing business calculations.
- The storefront header renders saved navigation in one row and reveals links by width with CSS breakpoints; every link stays in the menu so hidden links remain reachable.
- Mount one staff-gated new-order watcher under the root auth provider; it announces only orders created after the page opened so old orders never re-alert.
- Checkout derives catalogue prices transactionally and verifies linked phones; trusted staff roles cannot place personal purchases, use customer coupons or initiate deposits, preventing self-discounts.
- Subscription writes use normalized-email transaction keys; shared designs expose token-scoped projections; AI sessions require their signed-in owner; notification RPCs authorize owners or staff and use server-only helpers for signed webhooks; email text and CSV cells are escaped to prevent injection.
- Remote imports use approved HTTPS CDNs, no redirects, bounded downloads and media signatures before upload; this prevents arbitrary fetches and executable imports.

- Keep workspace metadata in staff-only admin_notes to reuse its access rules.
- Staff order stage changes from any screen go through the shared transition rule and record builders in admin-workspace inside one server transaction; this keeps the order page, board and bulk moves from diverging in rules, history or audit.
