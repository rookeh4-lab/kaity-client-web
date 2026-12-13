# Kaity Client Website

Static storefront and landing page for Kaity Client (`website/`).

## Configuration

Set your official Discord invite link in `website/app.js`:

```js
const KAITY_CONFIG = {
  discordInviteUrl: 'https://discord.gg/kaityclient',
  githubRepoUrl: 'https://github.com/rookeh4-lab/Kaity-Client',
};
```

## Plans

- **Weekly**: $4 / 7 days
- **Monthly**: $8 / 30 days
- **Lifetime**: $15 one-time

## Hosting from GitHub

1. **Cloudflare Pages / Vercel / Netlify**: Connect `rookeh4-lab/Kaity-Client`, set the publish/root directory to `website` with no build step required.
2. **GitHub Pages**: Push to `main` (or trigger `.github/workflows/deploy-website.yml` manually under **Actions -> Deploy Kaity Website**). If the repository is private, GitHub Pages requires a plan that supports private Pages, or mirror/publish `website/` to a public Pages repo.
