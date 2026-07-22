########################################################### FinanceTracker — Frontend ###########################################################

Web UI for FinanceTracker: a personal finance dashboard for tracking expenses, income, receivables, and budgets. Built with Next.js (App Router), React, Tailwind CSS, and shadcn/radix UI components.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19, TypeScript
- **Styling:** Tailwind CSS + `tailwindcss-animate`
- **UI components:** shadcn/ui-style components on Radix UI primitives (`components/ui/`)
- **Data fetching/state:** TanStack React Query
- **Forms/validation:** react-hook-form + zod
- **Charts:** Recharts
- **Other:** Framer Motion (animation), date-fns, lucide-react / react-icons (icons), Sonner / react-toastify (toasts)

## Project Structure

```
frontend/
├── app/
│   ├── layout.tsx        # Root layout, fonts, providers
│   ├── page.tsx          # Home route → renders HomePage/FinanceDashboard
│   ├── auth/page.tsx     # Login / signup / OTP verification flow
│   ├── providers.tsx     # React Query provider, etc.
│   └── not-found.tsx     # 404 page
├── components/
│   ├── FinanceDashboard.tsx        # Main dashboard shell
│   ├── ExpenseForm.tsx / ExpenseList.tsx / ExpenseStats.tsx
│   ├── IncomeForm.tsx / IncomeList.tsx
│   ├── BudgetSetup.tsx
│   ├── ReceivablesOwedSection.tsx
│   ├── CustomCategoryModal.tsx / ManageParentGroupsModal.tsx / ExpenseCategoryCombobox.tsx
│   ├── CategorizePastExpensesModal.tsx / EditExpenseDialog.tsx / DisablePrivacyModal.tsx
│   ├── auth-page.tsx / home-page.tsx / not-found-content.tsx
│   └── ui/                          # Reusable shadcn/radix primitives (button, dialog, table, etc.)
├── hooks/                # Custom hooks (e.g. useJustSignedIn, use-mobile, use-toast)
├── lib/
│   ├── api.ts              # Fetch wrapper, auth token handling, API base URL resolution
│   ├── types.ts            # Shared TypeScript types (Expense, Income, AppUser, ...)
│   ├── categoryGroups.ts / customCategoryDefs.ts
│   ├── jwt-expiry.ts        # Client-side JWT expiry checks
│   └── utils.ts
└── next.config.ts        # Dev proxy: /api/* → local Express backend
```

## Getting Started

### Prerequisites
- Node.js 18+
- The [backend API](../backend/README.md) running locally (or a deployed backend URL)

### Setup

```bash
cd frontend
npm install
npm run dev   # http://localhost:3000
```

By default in dev, requests to `/api/*` are proxied by Next.js (see `next.config.ts`) to the local Express server on `http://127.0.0.1:5000`. Start the backend first:

```bash
cd backend && npm start
```

### Environment Variables

Env files are loaded by mode — `npm run dev` reads `.env.development`, `npm run build`/`start` reads `.env.production`. See `.env.example` for the full explanation. Key variables:

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Browser | Base API URL. Leave **unset** in dev to use the same-origin `/api` proxy. Set to the deployed backend URL in production. |
| `INTERNAL_API_URL` | Server (SSR) | API URL used for server-side fetches. |
| `FINANCETRACKER_BACKEND_ORIGIN` / `BACKEND_URL` | Server | Overrides the dev proxy target (e.g. Docker, LAN, non-default port). |

For a one-off local override, create a gitignored `.env.local`.

**Do not** set `NEXT_PUBLIC_API_URL=http://localhost:3000/api` — that points at Next.js itself, not the API, and will 404.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server with hot reload |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Auth Notes

- JWT is stored in `localStorage` (key defined in `lib/api.ts`) — simple for a single-user SPA, but readable by any script on the origin. For multi-user production hardening, migrate to httpOnly + Secure cookies with CSRF protection.
- `lib/jwt-expiry.ts` + a custom `financeflow-auth-expired` event handle proactive session-expiry detection and redirect to `/auth`.

## Deployment

Deployed to Vercel in production, talking to a Render-hosted backend:
- Set `NEXT_PUBLIC_API_URL` (and `INTERNAL_API_URL` if using SSR fetches) to the deployed backend URL.
- Ensure the backend's `CORS_ORIGIN` includes this app's deployed URL.
