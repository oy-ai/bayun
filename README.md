# bayun

The konyok landing page: https://oy-ai.dev/

`index.html` is the English text and the template; `i18n/<lang>.json` holds the translations. `node build.mjs site` builds all pages,
`node build.mjs --check` lists what still needs translating after the English text changed.

Link previews (`share/`, one per language, with the words at the top of the page) and icons are rendered from `share-src/`: `CHROME=/path/to/chrome share-src/render.sh`.

All measured figures come from `bench/release-series.json`: charts, tables, the text and the link preview. After a new measurement replace that file and run `share-src/render.sh`. The build stops when a claim on the page no longer holds or the picture shows old figures.

`fe460aecb15e34d4a97e01c0e30b45d9.txt` is the public IndexNow key. After a change is live, `./indexnow.sh` tells Bing and the others.
