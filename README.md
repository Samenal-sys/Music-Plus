# Music+

Music+ is an ad-free KaiOS music app built by taking the stock Music app's
code and having AI prettify the source, then modifying it: removing ads and
the Icecast/Internet Radio UI, adding YouTube Music search and downloads,
LRCLIB lyrics, a Settings menu, and other usability changes. Edit `src/` and
run `./build.sh`; the packaged app is generated in `dist/`.

## Features

- **Readable, AI-prettified source:** the stock app's code was run through AI
  to prettify and make it easier to work with before the Music+ changes.
- **Ad-free:** no KaiAds SDK, ad slots, ad dependencies, or ad calls.
- **Icecast removed:** the stock Internet Radio/Icecast experience is removed
  from the main menu and navigation.
- **Local Music:** on-device and downloaded songs organised into playlists,
  artists, albums, and songs.
- **YouTube Music:** search for songs, albums, and artists; browse artist
  profiles with horizontal Top songs, Albums, and Similar artists rows.
- **Downloads:** download individual songs, albums, artists, and playlists, or
  import a CSV of YouTube URLs for batch downloading. Files are saved under
  `Music/` on the selected storage.
- **Settings menu:** choose download location (Auto SD / SD card / phone),
  refresh the local library, clear cached details and lyrics, and enable or
  disable download-complete notifications.
- **LRCLIB lyrics:** synced lyrics with active-line highlighting and smooth
  auto-scrolling, plus a plain-lyrics fallback.
- **Offline data:** song metadata, artwork references, and lyrics are cached in
  IndexedDB; cached search results remain available when offline.
- **Artwork and metadata:** downloaded cover art is saved alongside the audio
  and merged into MediaDB metadata.
- **KaiOS polish:** contextual softkeys, improved focus and back navigation,
  artist-page layout, download notifications, and an updated app icon.

## Builds

The default build is Music+:

```sh
./build.sh
```

Two variants can be produced from the same source; both use the `MusicPlus` app
id, so install one at a time:

```sh
VARIANT=music ./build.sh dist-music        # "Music" name with the stock icon
VARIANT=musicplus ./build.sh dist-musicplus # "Music+" name and icon
```

The GitHub Actions workflow builds both, packages them as `Music.zip` and
`MusicPlus.zip`, uploads them as workflow artifacts, and publishes them to a
GitHub release. Pushes to `main` update the `latest` release; tags such as
`v1.0.0` create a versioned release.

## YouTube Music integration

YouTube Music search, artist/album browsing, and audio download are provided
by the bundled LuanRT YouTube.js provider (`src/js/musicplus/ytm_provider.js`).
It needs no API key. Search results, album tracks, and artist catalogs are
cached for offline browsing; lyrics are fetched from LRCLIB after a download.

Audio is resolved through YouTube.js using the tokenless VISIONOS client with
a real visitor session, then fetched in bounded 1 MiB ranges with privileged
`systemXHR` so the app is not blocked by the audio CDN's missing CORS headers.
The manifest includes the `systemXHR` permission.

Player-JS deciphering first tries normal `Function` execution. If KaiOS blocks
it, the provider retries the same code inside a hidden sandboxed iframe.

`src/js/musicplus/youtubei.browser.js` is the esbuild-transpiled browser bundle
of `youtubei.js@18.3.0` (target es2015, IIFE global `YouTubeJS`).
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
