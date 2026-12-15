<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application database
- Core orders, settings and coupons use server-only Data API access: grant service_role privileges and keep RLS enabled without visitor policies, because existing handlers validate access and expose only their intended fields.
- Apply existing legacy SQL through Lovable migrations unchanged; supplement missing privileges and indexes with an additive migration so existing history remains recognizable.

## Administrative presentation
- Keep credential editing on the existing authenticated admin API and encrypted provider helper; editable values must not be placeholders, and credential responses must use no-store.
- Share banner availability/composition in src/lib/banner.ts and rendering in src/components/promo-banner.tsx so admin previews and the public banner agree; movement remains opt-in with visitor pause and reduced-motion support.
- Scope administrative colors to semantic tokens in .admin-shell; leave storefront styling independent.

## Configuration stock
- Keep uploaded `.config` files as the independent `master` product with its own price; generated config/ZIP paths must remain unchanged.
- Stock content is server-only and uploaded one bounded file per authenticated request; hash deduplication keeps inventory counts meaningful.
- Reserve and consume Master stock through transactional database functions; only delivery consumes stock and the order token, preventing duplicate delivery.
- Preserve stock files and delivery history during reuse; automatic return is request-driven after the empty-stock deadline, honoring global mode and per-file permission.
- Public stock responses expose only availability, price and timing; administrative lists are bounded and never include file content.
