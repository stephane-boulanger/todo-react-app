# Lighthouse reports

| Report | Profile | Accessibility | Best practices |
| --- | --- | --- | --- |
| [mobile.html](mobile.html) | Lighthouse default: emulated mobile, simulated slow 4G | 100 | 100 |
| [desktop.html](desktop.html) | `--preset=desktop` | 100 | 100 |

Lighthouse 13.8.0, headless Chrome, on the production build served locally, 15 December 2026, after the visual pass.
Only the two categories above were run.

```bash
npm run build && npm run preview -- --port 4173 &
npx lighthouse@13.8.0 http://localhost:4173/ --only-categories=accessibility,best-practices \
  --output=html --output-path=docs/lighthouse/mobile.html --chrome-flags="--headless=new"
npx lighthouse@13.8.0 http://localhost:4173/ --preset=desktop --only-categories=accessibility,best-practices \
  --output=html --output-path=docs/lighthouse/desktop.html --chrome-flags="--headless=new"
```

Download a report and open it in a browser to read it.
