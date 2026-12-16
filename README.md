# Kaity website

Static storefront and customer portal. The public site is hosted at https://rookeh4-lab.github.io/kaity-client-web/index.html; this directory is the source copy, mirrored to the root of the public `kaity-client-web` repository.

## Experience

- Provided K+ artwork, restrained logo motion, short copy and responsive layouts.
- Kaity Client plus Injection (coming soon; no download or purchase action).
- Crystal, Sword and Mace cards. Module chips change the selected module and description; the existing gameplay trailer remains a separate preview. No module-specific video clips were supplied.
- Existing signup, email verification, login, recovery, license redemption and download API connections retained.
- After login, Dashboard opens a standalone, centered key-entry panel for inactive accounts. Successful activation reveals the product/download dashboard. Account and Support remain accessible.
- Reduced-motion preferences disable animations; video pauses outside the viewport. Controls remain keyboard-accessible.

## Configuration

`app.js` uses the existing public `kaity-api` Edge Function URL and official Discord invite. No service-role keys, bot tokens or private signing credentials belong in these files. All authorization and license checks remain server-side. Email delivery and real key redemption depend on that existing backend.

Plans remain unchanged: Weekly $4, Monthly $8, Lifetime $15. Purchases continue through Discord; the website does not collect payment details.

## Verification

Checked desktop and 390px mobile layouts, navigation, signup/login switching, empty-field validation, plan dialog, combat selection and signed-out dashboard redirection. A local fixture exercised signup → verification → dashboard, rejected-key handling, successful key activation and unlocked product state. It created no production account and redeemed no real key. Live endpoints returned expected 400 missing-credentials and 401 unauthorized responses. JavaScript syntax, HTML identifiers, local assets, dashboard bindings and secret scanning were checked.

Publishing this website does not publish a Minecraft JAR, modify the stable client release or change the production API.
