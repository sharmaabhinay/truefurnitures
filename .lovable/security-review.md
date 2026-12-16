# Security review

## Verified fixes
- Authenticated notification actions now enforce order ownership or current staff roles. Trusted, signed payment callbacks use server-only helpers instead of public notification actions.
- Checkout validates bounded inputs, strips unapproved fields, and calculates configuration totals from published catalogue records inside the order transaction.
- Phone ownership is checked against the authentication provider's linked number before ordering. The browser cannot award verification through profile updates.
- Live database rules prohibit direct customer order creation, self-approval of reviews, public subscriber writes, shared-design collection reads, and customer impersonation of staff messages.
- Shared-design links resolve one token-scoped, allowlisted projection.
- Newsletter subscriptions validate email/city and use a normalized-email transaction key. Legacy normalized-email records are checked before creation. New/existing subscribers receive the same response.
- Email names, items, notes and reasons are escaped. Account notification recipients come from verified authentication emails rather than editable profile email addresses.
- Sign-in and consent redirects reject external origins and backslash/encoded normalization tricks.
- Shared CSV exports neutralize spreadsheet formulas. Manufacturer writes strip unsupported properties and bound text, arrays and amounts.
- Customer AI generation and usage now require signed-in ownership; signed-out room generation returns 401.
- Compatible dependency updates removed the previously reported critical dependency advisories. Real environment files are not tracked; source-pattern checks found no embedded private credential values. Firebase browser configuration is intentionally public, not a private credential.

## Verification
- All 139 regression tests passed, including staff purchase separation, JSON-safe tool responses, approved import destinations, file signatures and bounded downloads.
- Preview build log: build OK.
- A temporary real customer signed in, was redirected from Admin to their customer dashboard, and could not call the staff message notification action.
- Two fresh browser sessions submitted the welcome form three times each; the database contained exactly one subscriber record. The success message appeared in both sessions.
- Anonymous room-generation request returned 401.
- Database rules compiled, were deployed to the existing Firebase project and read back successfully. The optional rule-test endpoint denied permission; ruleset creation supplied compilation validation instead.
- Temporary customer and subscription records were deleted.

## Remaining risks and limitations
- Patched parent upgrades and recursive dependency updates resolved the reported advisories. The final production dependency scan reports no known vulnerabilities in 68 dependencies; this is not a guarantee against unknown vulnerabilities.
- Staff retain their catalogue and coupon management permissions but cannot place personal checkout/WhatsApp orders, redeem customer coupons or initiate personal deposits. Claims and trusted role records are checked server-side, including stale customer sessions. A real customer order appeared in My Orders with ₹68,000 total and ₹13,600 deposit due; assigning trusted staff access then blocked a second order in the same session. Temporary account, order and history were removed. This does not prevent collusion through unrelated customer accounts.
- Remote imports now allow only HTTPS media on res.cloudinary.com and photos on images.unsplash.com, reject credentials, custom ports and redirects, and inspect actual media signatures. Downloads are bounded at 20 MiB for images and 100 MiB for videos. Raw files and SVG are rejected. Direct uploads remain available. A real external import was not uploaded during this check.
- Public order-number tracking intentionally exposes only the safe timeline, as requested; workshop media still requires phone/owner verification. The scanner's timeline-access finding remains active rather than silently changing this feature.
- User-facing staff data errors no longer disclose internal collection names; details remain in server diagnostics.
- No standard backend rate-limiting primitive is available. Form deduplication and validation are not bot prevention or a guarantee against bulk spam. No ad-hoc rate limiter was added.
- Real payment settlement and external email/SMS delivery were not exercised in this security check.
- Code updates must be published for the public site. Database rule changes are already live.