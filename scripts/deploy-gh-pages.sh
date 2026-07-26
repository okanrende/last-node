#!/usr/bin/env bash
set -euo pipefail
# Publishes dist/ to the gh-pages branch. Requires GH_TOKEN or gh auth.
# Never writes tokens into the repository.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
npm run build
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -R dist/. "$TMP/"
# Avoid Jekyll processing on Pages
touch "$TMP/.nojekyll"
cd "$TMP"
git init
git checkout -b gh-pages
git -c user.email="sottingrace@gmail.com" -c user.name="fiyinfoluwa okanrende" add -A
git -c user.email="sottingrace@gmail.com" -c user.name="fiyinfoluwa okanrende" commit -m "deploy: publish production build to GitHub Pages"
if [ -z "${GH_TOKEN:-}" ]; then
  echo "Set GH_TOKEN to push (fine-grained PAT with Contents: write)."
  exit 1
fi
git push --force "https://x-access-token:${GH_TOKEN}@github.com/okanrende/last-node.git" gh-pages
echo "Published. Site: https://okanrende.github.io/last-node/"
