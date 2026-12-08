# Architecture decisions

- Keep verified product reviews in dedicated `product_reviews` and `review_reports` tables; purchase eligibility is enforced in the database to prevent forged verified badges.
- Store review image paths in the private `reviews` bucket and render only short-lived signed URLs; customer photos must not become permanently public assets.
- Preserve protected deep links in session storage before login; shared product URLs must return to the intended product after authentication.- Price negotiations live in `price_offers` and are only created/answered/paid through security-definer RPCs; negotiated prices never touch the public product price.
- New orders start with `vendor_acceptance = 'en_attente'`; invoices are served only by `get_order_invoice`, which refuses unaccepted orders and non-parties.
- "Sur commande" orders get their advance/protected split from the `orders_apply_fulfillment` insert trigger, and all money moves only through security-definer RPCs (`vendor_decide_order`, `confirm_delivery`, `_refund_order`, `admin_resolve_order_dispute`); direct client/vendor writes to order money/status columns are blocked by `orders_guard_direct_update`, so every payment path stays atomic and single-release.
- Database payment scenarios live in `tests/db/*.sql` as DO blocks that always end with an exception (full rollback); run them with the SQL tool and read the PASS/FAIL list from the error message.

- Render platform branding through the shared BrandLogo component and asset pointers; keep local resized app icons in public so favicon and manifest discovery stay reliable.
- Keep email confirmation and recovery in Cloud Auth; public callbacks revalidate users, never assign roles, and persist signup legal-version snapshots only after confirmation. Hosted token expiry and server rate limits remain authoritative; browser cooldowns are UX only.
- Use the shared logoutToEntry helper for account exit controls to cancel requests, clear private cache and replace navigation with the entry page consistently.
- Keep product-chat automatic answers deterministic from freshly read product fields in authenticated server functions; persist paired questions/answers separately with participant-only reads and service-only writes so neither party can impersonate automation or alter ordinary chat behavior.
- Guest (signed-out) catalogue, product, shop and rule reads go only through the anon-executable `public_storefront` / `public_marketplace_rules` RPCs; anon gets no table grants, and product/shop pages never redirect to sign-in for viewing — only purchase, message and reaction actions call the login prompt, which stores the pending selection for resume.
- Compute delivery charges inside every address-validated payment RPC; group cart lines in one checkout transaction so server-stamped orders charge shipping once per vendor/address without trusting client fee exemptions.
- Guard seller approval and support labels in the database; count authenticated product interactions atomically once per user/product/kind/day to prevent repeated counter inflation.
- Derive loyalty coupon eligibility and percentage only from paid, buyer-confirmed delivered orders with positive net spend and no open dispute; serialize issuance per user, because caller-reported activity must never award financial value.
