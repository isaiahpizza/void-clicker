# Void Clicker

Live site (once enabled): `https://isaiahpizza.github.io/void-clicker/`

## Local Development

```bash
npm install
npm run dev
```

## Run GitHub Pages from `main`

This repository is pre-configured to work with **either** GitHub Pages method on `https://github.com/isaiahpizza/void-clicker`:

### Option 1: Deploy from `main` branch (`/docs`)
1. Push this code to the `main` branch of `https://github.com/isaiahpizza/void-clicker`.
2. Open `https://github.com/isaiahpizza/void-clicker/settings/pages`.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Set **Branch** to **`main`** and folder to **`/docs`**, then click **Save**.

Whenever you make edits locally, run `npm run build` before committing so `docs/` stays up to date.

### Option 2: Automatic via GitHub Actions (from `main`)
1. Open `https://github.com/isaiahpizza/void-clicker/settings/pages`.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Every push to `main` automatically builds and publishes the site via `.github/workflows/deploy.yml`.
