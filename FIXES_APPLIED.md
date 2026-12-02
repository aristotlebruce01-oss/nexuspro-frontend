# NexusPro frontend fixes

- `src/App.tsx`: prevent overlapping authenticated bets refreshes and sportsbook-state refreshes; refresh finished-match bet data only once per newly finished match; poll sportsbook state every 15 seconds, cashier settings every 60 seconds, and football news every 5 minutes; skip background refreshes while the tab is hidden.
- `src/components/AdminDashboardView.tsx`: prevent duplicate staff-create submissions, show a creating state, and guard overlapping admin-console data loads. The referral-code field now clearly says it can be left blank for automatic generation.
- No API route paths, request/response shapes, authentication flow, or unrelated frontend behavior were intentionally changed.
