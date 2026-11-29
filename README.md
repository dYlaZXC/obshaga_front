# Общага — frontend MVP

A management interface for a dormitory: a bed board, residents, payments, debts and WhatsApp chats.
For now it runs on demo data stored in the browser (localStorage). The backend will be Django + DRF.

```bash
yarn install
yarn dev            # http://localhost:3000, demo PIN 1234
yarn test           # unit tests (Vitest)
yarn coverage
E2E_CHROME=/usr/bin/google-chrome yarn e2e   # Playwright, desktop + mobile
```

## Structure

```
src/
  app/(app)/            routes: / board residents money chats (client-only, see layout.tsx)
  components/
    app/                shell: sidebar, mobile menu, ⌘K search, notifications, PIN screen
    board/ home/ residents/ money/ chats/   screens
    dialogs/            check-in/booking, payment, extension, move, eviction, apartment
    ui/                 primitives: Button, Sheet (native <dialog>), Segmented, BedPip…
  lib/
    types.ts            domain types = future DRF serializers
    domain/             PURE logic, covered by tests — port to Django 1:1
      billing.ts        "paid until", debt, advance, payment schedule
      actions.ts        check-in, booking, payment, extension, move, eviction, chat
      selectors.ts      bed statuses, counters, debtors, check-outs, arrivals
      money.ts          month summary
    mock/               demo data generator (deterministic, dates relative to today)
    store/              zustand: mock backend over localStorage
```

## Business rules (to agree on before Django)

- Rent is charged monthly, in advance, from the check-in date. A month is due once it has started.
- A month that starts after the planned check-out or after eviction is not charged.
- A payment first pays off old debts (from previous beds), and only the remainder goes to the current stay.
- On a move, the advance carries over to the new bed. The new bed charges its own price from the move date.
- Bed statuses are layered: occupancy (free / booked / busy / leaving / blocked) is the fill; debt and cleaning are separate markers. Every save re-checks the whole period for overlaps. Full status dictionary and the board spec: [docs/shahmatka.md](docs/shahmatka.md).

## Django

Signed in, the app talks to Django (`experimental_admin_back`, app `dorms`) straight from the browser: `https://exp-admin.smartalmaty.kz` in production, `http://127.0.0.1:8000` in development, or `NEXT_PUBLIC_DJANGO_API_URL`.
Every mutation still goes through `useDorm` (`src/lib/store/dorm-store.ts`): the rule runs locally first, then on the server, and the server's patch is applied.
The rules in `lib/domain` are mirrored in `dorms/{domain,actions}.py`; change both together. Sign-in and tokens: [docs/auth.md](docs/auth.md).
