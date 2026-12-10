# Music+

Music+ is a separate, ad-free KaiOS fork of the stock Music app. Edit `src/`
and run `./build.sh`; the packaged app is generated in `dist/`.

## Current behavior

- No KaiAds SDK, ad slots, ad dependencies, or ad calls are included.
- Metadata and LRCLIB lyrics are cached in IndexedDB; caching never downloads
  audio by itself.
- Download destination defaults to the first SD card when present, otherwise
  internal music storage. Settings can select either destination. Files are
  written under `Music/`.
- YouTube Music search, artist/album browsing, and audio download are provided
  by the bundled LuanRT YouTube.js provider (`src/js/musicplus/ytm_provider.js`).
  It needs no API key. Search results, album tracks, and artist catalogs are
  cached for offline browsing; lyrics are fetched from LRCLIB after a download.
- Audio is resolved through YouTube.js using the tokenless VISIONOS client with
  a real visitor session, then fetched in bounded 1 MiB ranges with privileged
  `systemXHR` so the app is not blocked by the audio CDN's missing CORS headers.
  The manifest includes the `systemXHR` permission.
- Player-JS deciphering first tries normal `Function` execution. If KaiOS blocks
  it, the provider retries the same code inside a hidden sandboxed iframe.
- `src/js/musicplus/youtubei.browser.js` is the esbuild-transpiled browser
  bundle of `youtubei.js@18.3.0` (target es2015, IIFE global `YouTubeJS`).
  `youtubei.shim.js` supplies older-runtime polyfills before that bundle loads.
  The provider contract remains:

  ```js
  search(query)       // Promise<items[]>
  browse(item)        // Promise<items[]>; expands albums and artists
  download(track)     // Promise<Blob | { blob, metadata }>; one track at a time
  ```

  Items use `{ id, title, artist, album, type }`, where `type` is `track`,
  `album`, or `artist`.

YouTube.js still depends on modern browser APIs and on YouTube's current
InnerTube behavior. Download access is currently provided by VISIONOS; if
YouTube changes that or starts requiring PO tokens for it, the provider will
need updating. Test search and download on the target KaiOS build; older Gecko
48 devices may need additional runtime testing even though the bundle is
syntax-transpiled to ES2015.

## Rebuilding the YouTube.js bundle

The checked-in browser bundle is generated from `youtubei.js@18.3.0` with
esbuild. From the app root:

```sh
npm install --no-save youtubei.js@18.3.0 esbuild@0.25.10
npx esbuild node_modules/youtubei.js/bundle/browser.js \
  --bundle --format=iife --global-name=YouTubeJS --target=es2015 \
  --minify --legal-comments=none \
  --outfile=src/js/musicplus/youtubei.browser.js
```

Then rebuild the app with `./build.sh`.
