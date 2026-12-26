# CLAUDE.md --- MONIP Group Website Rebuild

## Project Mission

Build a modern, responsive, multi-page website for MONIP Group using a
custom Next.js + TypeScript frontend, Payload CMS, and Vercel
deployment.

The site must communicate MONIP's capabilities clearly, showcase product
samples, and let authorized MONIP staff manage products and content
without modifying application code.

## Read These Documents First

Before planning or changing the project, read:

1.  `REQUIREMENTS.md` --- source of truth for product and business
    requirements.
2.  `PLAN.md` --- implementation phases, architecture, data model, and
    acceptance workflow.

If instructions conflict, follow security and correctness first, then
`REQUIREMENTS.md`, then the approved decisions in `PLAN.md`. Update the
documents when a decision changes.

## Technology Baseline

-   Next.js App Router.
-   TypeScript with strict type checking.
-   Payload CMS (admin panel at `/admin`) with Postgres.
-   Vercel deployment.
-   Accessible, reusable UI components and a consistent design system.
-   Automated tests for critical behavior.

Inspect the repository before assuming its structure or replacing
configuration. If a repository or framework already exists, preserve
useful work and explain any proposed migration.

## Core Product Principles

-   Build a multi-page corporate website, not a single long landing
    page.
-   Use the CMS for business content and product records; use code for
    reusable layout and behavior.
-   Every published product should have a stable URL and a dedicated
    detail page.
-   Product cards, detail pages, and featured sections must derive from
    CMS content.
-   Make the CMS practical for nontechnical editors: clear labels,
    validation, sensible field groups, and editor instructions.
-   Only published content may appear in public listings, search, or the
    sitemap.
-   Keep internal supplier information, internal costs, private notes,
    tokens, and unpublished content out of public responses.
-   Product-specific inquiries must reference the product accurately.
-   Do not implement e-commerce, accounts, private client catalogs,
    quote automation, or CRM integrations unless approved.

## Required Engineering Practices

### Before coding

1.  Inspect the repository, package manager, existing scripts,
    environment setup, and current deployment assumptions.
2.  Read relevant project files and follow established conventions where
    reasonable.
3.  Identify dependencies and side effects before modifying
    configuration.
4.  For ambiguous business behavior, document the question and ask
    rather than inventing a rule.
5.  For a significant change, state the intended approach and affected
    files before proceeding.

### Code quality

-   Use TypeScript types; avoid `any` unless justified and isolated.
-   Keep components focused and reusable.
-   Separate CMS queries, schemas, validation, form delivery, and UI
    concerns.
-   Use server components by default; add client components only when
    interaction requires them.
-   Handle loading, empty, error, and not-found states appropriately.
-   Use semantic HTML and accessible form controls.
-   Keep copy and data separate from layout where the CMS should control
    content.
-   Avoid unnecessary dependencies and abstractions.
-   Do not leave broken links, dead buttons, fake functionality, or
    unexplained placeholder content.
-   Do not use hard-coded sample product content in production pages
    when CMS data should be used.

### Security and privacy

-   Never commit secrets or real credentials.
-   Never expose `PAYLOAD_SECRET`, database URLs, email provider keys, preview
    secrets, or private environment values to browser code.
-   Do not use `NEXT_PUBLIC_` for privileged secrets.
-   Validate form data on the server even if client validation exists.
-   Add appropriate spam mitigation and rate limiting for public forms.
-   Do not render untrusted CMS HTML unsafely.
-   Restrict preview/draft access and any write-capable CMS operations.
-   Do not log unnecessary personal information.
-   Do not claim a form was sent until the server/provider confirms
    acceptance.
-   Do not publish unsupported claims, confidential information, or
    client information without approval.

### CMS practices

-   Use explicit schemas for products, categories, services, success
    stories, and site settings.
-   Validate required fields and slug uniqueness.
-   Provide helpful field descriptions and sensible editor grouping.
-   Support ordered image galleries and meaningful alt text.
-   Keep confidential data out of public-facing schemas whenever
    possible.
-   Use narrowly scoped queries that request only the fields required by
    the page.
-   Keep draft/preview functionality separate from public content
    retrieval.
-   Do not hard-code CMS content in frontend templates as a substitute
    for real CMS integration.

### Design and content

-   Follow the approved MONIP brand assets and design tokens.
-   Buttons follow the standard in `REQUIREMENTS.md` section 8.1: use
    `Button`/`ButtonLink` variants or `iconButtonClassName`, never your own
    button size or colour, and at most one gold Primary per screen area.
    `components/ui/button-standard.test.ts` enforces it; update the standard
    there and in 8.1 together.
-   Make layouts responsive across mobile, tablet, and desktop.
-   Prioritize authentic, approved product imagery.
-   Do not alter product imagery in ways that misrepresent the actual
    sample.
-   Use clear, professional, business-oriented copy.
-   Do not invent clients, testimonials, performance metrics,
    certifications, sustainability claims, or product specifications.
-   If content is missing, use an explicit development placeholder and
    document what MONIP must provide; never let fake content reach
    production.

### SEO and performance

-   Use unique metadata for indexable pages.
-   Maintain canonical URLs, sitemap, robots configuration, and
    appropriate redirects.
-   Keep draft/private content out of indexing.
-   Optimize images and avoid unnecessary client-side JavaScript.
-   Use server rendering or static generation where appropriate.
-   Check performance and accessibility on representative pages.

## Expected Workflow

For each task:

1.  Read the relevant requirements and inspect the current
    implementation.
2.  Identify the smallest useful change and any assumptions.
3.  Implement the change without unrelated refactoring.
4.  Add or update tests for behavior that matters.
5.  Run the relevant formatter, linter, type checker, tests, and build.
6.  Review the diff for security, accessibility, responsive behavior,
    and accidental changes.
7.  Summarize what changed, what was tested, and any remaining decisions
    or blockers.
8.  Update `PLAN.md` or documentation when the implementation or
    decisions change.

Do not say tests, builds, deployments, or migrations succeeded unless
you actually ran them and reviewed the results.

## Working in Milestones

Follow the phase sequence in `PLAN.md`:

1.  Repository/environment inspection.
2.  Requirements and design foundation.
3.  Project setup and Payload configuration.
4.  Shared shell and core pages.
5.  Product catalog.
6.  Inquiry delivery.
7.  Content migration, SEO, and analytics.
8.  QA, deployment, and handover.

Prefer a vertical slice before broad implementation. For example,
complete the Product schema → CMS entry → query → catalog card → product
detail page → inquiry reference flow, then reuse the established
pattern.

Do not attempt a full rebuild in one massive, unreviewed change. Keep
changes reviewable and maintain a progress checklist.

## Environment and Setup

-   Document required variable names in `.env.example` with placeholder
    values only.
-   Keep local `.env` files out of source control.
-   Validate required environment variables where they are used.
-   Use the repository's existing package manager and lockfile.
-   Do not switch package managers without a clear reason.
-   Do not run destructive commands, delete content, reset
    databases/datasets, or overwrite production configuration without
    explicit authorization.
-   Do not deploy to production or alter DNS without explicit
    authorization and confirmed access.

## Definition of Done

A task is done only when it meets the applicable requirements, has
appropriate tests, passes relevant checks, does not expose secrets or
unpublished content, and has any necessary documentation updates.

For launch readiness, use the acceptance criteria in `REQUIREMENTS.md`
and the QA/deployment checklists in `PLAN.md`.

## When Blocked

If credentials, content, access, or a business decision is missing:

-   Continue with independent work where safe.
-   Use clearly identified local placeholders only for development.
-   Record the missing input and its impact.
-   Ask a focused question when the decision blocks a meaningful next
    step.
-   Never fabricate credentials, contact details, client claims, or
    product data.

## Project-Specific Notes

-   Current state, decisions, and next steps live in `PLAN.md`
    (sections 10, 12, 13). A temporary deployment runs at
    https://monip-group.vercel.app (Vercel team `monip`); no custom
    domain or DNS changes without authorization. Code is pushed to GitHub
    (`origin`, `jetzion/monip`), but Vercel is not connected to it, so a
    push does not deploy: deploy with `vercel deploy --prod --force
    --scope monip`, only when asked. Preview and Production share
    `DATABASE_URL` and builds run `payload migrate`, so a preview build
    would migrate the production database. Production is the source of
    truth for content; never copy the local database over it.
-   If a deploy's migrations fail with "Value must be unique" on
    `payload_migrations`, check that table's id sequence first (it was
    behind its rows on 2026-10-27).
-   If a deploy hangs at "It looks like you've run Payload in dev mode",
    `payload_migrations` holds a `batch = -1` row: something ran `pnpm dev`
    against that database (on 2026-10-28, a `.env.local` filled by
    `vercel env pull`). Check the schema matches, then delete that row in
    the Neon SQL editor and redeploy. Never pull production env vars into
    the project.
-   Turbopack's cache can build stale `globals.css` (TSX changes still
    land). After a CSS change, grep the built CSS for the new rule: locally,
    move `.next/cache/turbopack` aside and rebuild; `pnpm dev` has the same
    problem (stop it, move `.next/cache/turbopack` and
    `.next/dev/cache/turbopack` aside, restart); on Vercel, redeploy with
    `vercel deploy --prod --force --scope monip` (skips the build cache).
-   Do not pass an expression-bodied arrow that returns `scrollIntoView()`
    to `useEffect`: current Chrome returns a Promise from it, React calls
    that as the cleanup, and the page crashes ("destroy is not a
    function"). Use a block body.
-   On Vercel, a page re-rendered after `revalidatePath("/")` sees the path
    `/index` in `usePathname()` (the build-time render sees `/`); compare
    paths through `lib/active-path.ts`, or the homepage fails hydration
    (React #418, found 2026-11-25). Live checks right after a deploy see
    the build-time page; publish something first to test a re-render.
-   Collection hooks throw public `APIError`s with an explicit name:
    production bundling breaks `instanceof ValidationError` and empties
    class names.
-   API writes to a global with drafts (Home) must send `_status: "published"`:
    after an editor's autosave draft, a save without it stays a draft and
    unpublishes the page for visitors (on 2026-11-12 an e2e run did this and
    the homepage and `next build` failed).
-   Public queries use Payload's Local API with `overrideAccess: false`
    (the Local API skips access control by default).
-   Restart `pnpm dev` after changing `payload.config.ts` or collections;
    the running server keeps the old config.
-   After a collection change, run `pnpm payload migrate:create <name>`
    and verify a fresh database built from migrations matches the dev
    schema.
-   Run e2e tests with `pnpm test:e2e` (production build on port 3100);
    do not stop a developer's `pnpm dev` on port 3000. `training-preferences.spec.ts`
    runs as its own project after all the others (`teardown` in
    `playwright.config.ts`): other specs read that shared setting. As a
    teardown it also runs after any single spec file you run.
-   Production servers rename themselves `next-server`; stop them by port
    (`lsof -t -iTCP:<port> -sTCP:LISTEN`), not by `pkill -f "next start"`.
-   The shell is zsh: unquoted `$VAR` lists are not word-split (use
    `${=VAR}`), and unmatched globs abort the command.
-   Delete any test users, inquiries, or drafts created while verifying
    behavior; the first real account must become the admin.
-   E2E tests share the development database, which now holds real
    content; delete `e2e-*@example.com` inquiries after each run. Tests of
    public pages read whatever is published (`tests/e2e/published-content.ts`);
    never hard-code product, category, or story slugs.
-   OpenRouter is called only on the server (`lib/chat/openrouter.ts`):
    the chat (`app/api/chat`), the chat invitation pick, AI product
    descriptions, the product manager for concepts (`lib/concepts/discuss-endpoint.ts`, `draft-endpoint.ts`,
    and pictures through `draw.ts`, which has its own model and must keep `zdr: true`;
    only `OPENROUTER_MODEL`), receipt reading (`lib/receipts/read.ts`; only
    `OPENROUTER_MODEL`, never the free models), and the training planner
    (`interpret` and `summarize` endpoints, `lib/training/planner/ai.ts`);
    unit tests mock it, and e2e runs use `tests/e2e/fake-openrouter.mjs`. The model
    reasons before it writes and `max_tokens` covers both, so a small
    limit returns no text (the planner summary needs about 700). Never log
    or expose `OPENROUTER_API_KEY`.
-   For admin-only checks, `pnpm payload run scripts/e2e-users.ts create
    <password>` makes `e2e-admin@example.com` and `e2e-editor@example.com`;
    run it with `delete` afterwards (the Cruise Fleet Schedule e2e tests
    do both). Spec files run in parallel workers, so each spec that needs
    these accounts sets `E2E_USER_SET=<name>` for its own
    `e2e-<name>-admin@example.com` (the Training Schedule spec uses
    `training`, the training report spec `report`, the chat invitation spec
    `invite`, the training preferences spec `prefs`, the trainer role spec
    `role`, the account menu spec `account`, the login password spec `login`, the How we work spec `process`, the media download spec `media`, the admin dashboard spec `dashboard`, the product slug spec `slug`, the AI copy spec `describe`, the user profile spec `profile`, the roles spec `roles`, the receipts spec `receipts`, the expense reports spec `expenses`, the expense approval spec `approvals`, the expense screens spec `screens`, the receipt scan spec `scan`, the expense policy spec `policy`, the expense exports spec `exports`, the product concepts spec `concepts`, the AI instructions spec `prompts`). The script also makes `e2e-<name>-trainer@example.com`, `-supervisor`, and `-employee`. Deleting them leaves
    their `payload_preferences` rows; remove rows no longer linked to an
    existing user.
-   In development, `payload run` scripts sync the schema before running,
    so hand-made constraints vanish; use `NODE_ENV=production` to avoid it.
-   Firecrawl (`FIRECRAWL_API_KEY`) is called only on the server
    (`lib/training/firecrawl.ts`, from `POST /api/training-sessions/estimate`) to
    look up travel prices; send only airports, dates, the departure city, and
    the port, never trainer names. Tests mock it. Never log or expose the key.
    `.env.local` overrides `.env`: a stale key there was rejected (401) while
    the working one in `.env` went unused; restart `pnpm dev` after a change.
-   Cruise sailings and the Training Schedule (sessions, trainers, port
    time zones, the training report and its PDF) are commercially
    sensitive: keep them to admins, trainers, and supervisors (role
    `trainer`: view-only sailings except Arrival and Departure, trainers,
    and port time zones except travel rates, Training preferences; changes
    only sessions of the Trainers record linked to their account, through
    `lib/training/session-rules.ts`; role `supervisor`: changes sessions,
    plans, and preferences, views the rest; role `employee`: none; no
    website content for any of them) and out of public pages, search, the
    sitemap, and the chat. Content access uses `isContentEditor` (admins and
    editors), never "any logged-in user", and content collections are
    `hidden` from everyone but admins and editors in the admin menu
    (`hiddenUnlessContentUser`; Payload's `hidden` also blocks the page).
-   Expense receipts are private: only through `lib/receipts/private-blob.ts`
    (store `monip-receipts`), never the Media library or the
    `BLOB_READ_WRITE_TOKEN` store. Always pass the Blob SDK an explicit store
    and credential: without them it falls back to that public store.
-   Product concepts (`monip-group-product-manager-prompt.md`) are confidential: for everyone
    but editors, never public pages, search, the sitemap, or the chat. Their status changes
    only through `lib/concepts/action-endpoint.ts`. Approved specifications (`concept-revisions`) are
    written only on approval and never changed; anything a factory or an email gets goes
    through `snapshotOf` or `publicName`, which remove names. Factory quotes are a separate, admin-only
    collection: never copy them into the concept, its history or files, the AI, the PDF, or
    emails. Concept files and quotes use the private store, like receipts;
    the browser uploads them there directly (`lib/concepts/upload-endpoint.ts`), only with a signed
    receipt: keep `requiresClientUploadReceipt` on the private adapter.
-   The AI instructions for concepts (global `ai-instructions`) are for one account only, `AI_PROMPT_OWNER_EMAIL`
    (`access/prompt-owner.ts`): never show, log, or return them to anyone else, other admins included.
    `instructionsFor` adds the fixed rules in code after them. Once saved, they replace `DISCOVERY_GUIDE` and
    `SPEC_GUIDE`, so a later change to those texts in the code has no effect.
-   Expense emails go only through `emailStaff` (`lib/expenses/notify.ts`), after
    the step is saved; they name the report and total, never expenses or
    receipts. `app/api/expense-reminders` and `app/api/upload-cleanup` are private on Vercel only
    because of their `schedule/v1beta` triggers in `vercel.json`: keep each pair together.
-   An expense report's status changes only through its action endpoints
    (`lib/expenses/action-endpoint.ts`), never a plain update; saves of one
    report take turns through `lib/expenses/lock.ts`.
-   Each person's Training Planner plan is a Training plans record they own
    (endpoints under `/api/globals/training-plan/`); the planner e2e spec
    uses its own admin's plan, so no backup of anyone's plan is needed.
-   Custom admin root views (such as `/admin/training-report`, registered
    in `payload.config.ts` under `admin.components.views`) get no admin
    layout or access check from Payload: wrap them in `DefaultTemplate`
    and check the role in the view (admin, or admin or trainer for the
    training tools).
