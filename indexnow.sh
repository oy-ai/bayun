#!/bin/sh
# Tells Bing and the other IndexNow search engines about every page in the published sitemap. Run it after the page is live.
set -eu
key=fe460aecb15e34d4a97e01c0e30b45d9
urls="$(curl -fsS https://oy-ai.dev/sitemap.xml | sed -n 's|.*<loc>\(.*\)</loc>.*|"\1"|p' | paste -sd, -)"
curl -fsS -w '%{http_code}\n' -H 'content-type: application/json' https://api.indexnow.org/indexnow -d "{\"host\":\"oy-ai.dev\",\"key\":\"$key\",\"urlList\":[$urls]}"
