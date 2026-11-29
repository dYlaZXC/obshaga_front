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

## Swapping to Django

Every mutation goes through methods of `useDorm` (`src/lib/store/dorm-store.ts`).
They will become API calls (TanStack Query + invalidation), with the same method signatures for the screens.
The rules in `lib/domain` are re-implemented in the Django service layer, and the tests in `*.test.ts` serve as the specification.
The demo PIN will be replaced by Django session login (httpOnly cookie).
