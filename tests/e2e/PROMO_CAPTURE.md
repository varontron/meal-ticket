# Promo Capture

This workflow captures a screenshot-led promo sequence against a copied browser storage state from a known-good app tab.

## Requirements

- The app dependencies installed via `npm install`
- A copied browser storage state from the tab you want to mirror

## Run It

```bash
npm run promo:capture
```

If you want to watch the browser while it runs:

```bash
npm run promo:capture:headed
```

## Output

The capture spec writes PNGs to `artifacts/promo/`.

Current sequence:

1. `01-settings-overview.png`
2. `02-planner-balance-trends.png`
3. `03-planner-spending-habits.png`
4. `04-adjustments-existing.png`
5. `05-planner-downpayment-impact.png`

## What The Spec Does

- seeds browser `localStorage` and `sessionStorage` from a copied live-tab state
- mirrors the planner settings, goals, category mappings, and existing adjustments from that tab
- captures a smaller set of screenshots that should match the reference browser state much more closely

## Notes

- Demo-account reseeding is optional. Use the current account unless the visuals are stale or inconsistent.
- The promo flow currently optimizes for screenshots first. If you later want short live clips, this same spec is the right place to add them.
