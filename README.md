# NexusPro Sportsbook — Frontend Source

## Structure
- `index.html` — HTML entry point, fonts, title, meta & PWA tags
- `vite.config.ts` — Vite + React + Tailwind v4 + Workbox PWA config (`NetworkOnly` for `/api/*`)
- `tsconfig.json` & `package.json` — TypeScript config and dependencies
- `public/` — App icons, favicon, and PWA icons
- `src/App.tsx` — Main sportsbook state, synced server clock projection, atomic admin controls & routing
- `src/main.tsx` — React root & PWA service worker registration
- `src/index.css` — Tailwind CSS v4 styles and theme utilities
- `src/types/betting.ts` — Shared TypeScript domain interfaces
- `src/hooks/usePWAInstall.ts` — Custom PWA install prompt hook
- `src/utils/` — API client (`api.ts`), formatting (`format.ts`), live clock engine (`matchClock.ts`), market generator (`sportyMarkets.ts`), cashout/settlement evaluator (`ticketLiveEngine.ts`), and sound effects (`sound.ts`)
- `src/components/` — All 26 UI components (MatchList, MarketDrawer, BetslipPanel, MyBetsView, AdminDashboardView, DepositView, WalletModal, FootballNewsSection, VirtualsView, etc.)
- `src/assets/images/` — Local bundled visual assets

## Quick Start (Dev against Backend on port 3000)
```bash
npm install
npm run build
```
In development/production, the frontend talks to `/api/*` on the NexusPro backend (`server.ts`).


## Production deployment (Vercel)
Set the Vercel Root Directory to `nexuspro-frontend`, Framework Preset to Vite, Build Command to `npm run build`, and Output Directory to `dist`. Configure `VITE_API_BASE_URL` to the public Render backend URL (for example `https://nexuspro-backend-czzz.onrender.com`, without a trailing slash). This variable is embedded at build time, so redeploy after changing it.
