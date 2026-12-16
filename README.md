# holiday-season 🎄

A holiday tree where every ornament is someone's website.

**Tree:** https://dmil.github.io/holiday-season/
**First ornament:** [dmil/holiday-site](https://github.com/dmil/holiday-site)

## How it works

- Each ornament is a fork of [`dmil/holiday-site`](https://github.com/dmil/holiday-site). The original repo is the first ornament, and forks of forks count too.
- An ornament shows the owner's GitHub avatar, shows `@username` on hover, and links to their GitHub Pages site. If they haven't turned on Pages yet, it links to their fork.
- The page asks the GitHub API for forks when it loads, so a new fork appears on the next page load. The deploy workflow also writes a cached `ornaments.json` on every push and every hour. The page falls back to that cache when the visitor hits the unauthenticated API rate limit (60 requests/hour).

## Layout

```
site/            the static site that gets deployed
  index.html
  style.css
  app.js         draws the tree, lays out ornaments
  forks.js       walks the fork network (shared with the build script)
  config.js      which repo's forks become ornaments
scripts/build-ornaments.js   writes site/ornaments.json
.github/workflows/pages.yml  builds + deploys to GitHub Pages
```

## Local preview

```sh
npm run build   # optional: GITHUB_TOKEN=$(gh auth token) npm run build
npm run serve   # http://localhost:8000
```
