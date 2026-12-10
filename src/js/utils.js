function formatTime(e) {
    if (!isNaN(e)) {
        var t = (e = Math.floor(e)) % 60,
            a = Math.floor(e / 60) % 60,
            e = Math.floor(e / 3600);
        return 0 === e
            ? (a < 10 ? "0" + a : a) + ":" + (t < 10 ? "0" + t : t)
            : (e < 10 ? "0" + e : e) +
                  ":" +
                  (a < 10 ? "0" + a : a) +
                  ":" +
                  (t < 10 ? "0" + t : t);
    }
}

function createListElement(e, a, t, n, i, l) {
    var s = document.createElement("li");
    ((s.className = "list-item focusable"),
        s.setAttribute("tabindex", "-1"),
        (s.dataset.index = t),
        (s.dataset.option = e),
        a.id && (s.dataset.id = a.id),
        i && (s.dataset.selected = "true"),
        void 0 !== l && (s.dataset.originIndex = l));
    var o,
        d = document.createElement("a");
    if (
        ((d.dataset.index = t),
        (d.dataset.option = e),
        d.setAttribute("role", "option"),
        0 === t)
    )
        switch (ModeManager.currentMode) {
            case MODE_LIST:
                ((s.id = "list-first-item"),
                    d.setAttribute(
                        "aria-labelledby",
                        TabBar.activateId + " list-first-item",
                    ));
                break;
            case MODE_SUBLIST:
                ((s.id = "sublist-first-item"),
                    d.setAttribute(
                        "aria-labelledby",
                        "title-text sublist-first-item",
                    ));
                break;
            case MODE_SUBLIST_LIST:
            case MODE_PICKER:
                ((s.id = "sublist-list-first-item"),
                    d.setAttribute(
                        "aria-labelledby",
                        "title-text sublist-list-first-item",
                    ));
        }

    function r(e, t) {
        var a = e.textContent,
            n = a.toLocaleLowerCase(),
            i = Normalizer.toAscii(n).indexOf(t);
        0 <= i &&
            (((n = document.createElement("span")).className =
                "search-highlight"),
            (e.innerHTML = ""),
            e.appendChild(n),
            n.insertAdjacentText("beforebegin", a.substring(0, i)),
            n.insertAdjacentText("afterbegin", a.substring(i, i + t.length)),
            n.insertAdjacentText("afterend", a.substring(i + t.length)));
    }
    switch ((s.appendChild(d), e)) {
        case "playlist":
            (((o = document.createElement("bdi")).className =
                "list-playlist-title p-pri"),
                a.metadata.l10nId
                    ? ((o.textContent = window.api.l10n.get(a.metadata.l10nId)),
                      (o.dataset.l10nId = a.metadata.l10nId))
                    : ((o.textContent =
                          a.metadata.title ||
                          window.api.l10n.get("unknownTitle")),
                      (o.dataset.l10nId = a.metadata.title
                          ? ""
                          : "unknownTitle")),
                (d.dataset.keyRange = "all"),
                (d.dataset.option = a.option),
                (s.dataset.keyRange = "all"),
                (s.dataset.option = a.option),
                d.appendChild(o));
            break;
        case "artist":
        case "album":
        case "title":
            var c,
                u = document.createElement("div");
            if (
                ((u.className = "check-icon"),
                u.setAttribute("aria-labelledby", "title-text"),
                u.setAttribute("role", "checkbox"),
                u.setAttribute("aria-checked", !!i),
                "title" === e)
            )
                s.insertBefore(u, d);
            else {
                let t = document.createElement("img");
                (t.setAttribute("aria-hidden", !0),
                    (t.className = "list-album-art"),
                    s.insertBefore(t, d),
                    s.insertBefore(u, t),
                    AlbumArt.getCoverURL(a).then((e) => {
                        showImage(t, e);
                    }));
            }
            ("artist" === e
                ? (((c = document.createElement("bdi")).className =
                      "list-single-title p-pri primary"),
                  (c.textContent =
                      a.metadata.artist ||
                      window.api.l10n.get("unknownArtist")),
                  (c.dataset.l10nId = a.metadata.artist ? "" : "unknownArtist"),
                  n && r(c, n))
                : ((g = document.createElement("bdi")),
                  (c = document.createElement("bdi")),
                  (g.className = "list-main-title p-pri primary"),
                  (c.className = "list-sub-title p-sec"),
                  "album" === e
                      ? ((g.textContent =
                            a.metadata.album ||
                            window.api.l10n.get("unknownAlbum")),
                        (g.dataset.l10nId = a.metadata.album
                            ? ""
                            : "unknownAlbum"))
                      : ((g.textContent =
                            a.metadata.title ||
                            window.api.l10n.get("unknownTitle")),
                        (g.dataset.l10nId = a.metadata.title
                            ? ""
                            : "unknownTitle")),
                  (c.textContent =
                      a.metadata.artist ||
                      window.api.l10n.get("unknownArtist")),
                  (c.dataset.l10nId = a.metadata.artist ? "" : "unknownArtist"),
                  n && r(g, n),
                  "title" === e &&
                      (((m = document.createElement("div")).className =
                          "list-playing-icon"),
                      m.setAttribute("data-icon", "sound-max"),
                      s.appendChild(m),
                      (s.dataset.songName = a.name)),
                  d.appendChild(g)),
                d.appendChild(c),
                (d.dataset.keyRange = a.metadata[e]),
                (d.dataset.option = e),
                (s.dataset.keyRange = a.metadata[e]),
                (s.dataset.option = e));
            break;
        case "list":
        case "song":
        case "song-index":
        case "song-track":
        case "song-multi-title":
        case "song-multi-title-track":
        case "song-multi-title-index":
            var m,
                p = a.metadata.title || window.api.l10n.get("unknownTitle"),
                u = document.createElement("div");
            ((u.className = "check-icon hidden"),
                u.setAttribute("aria-labelledby", "title-text"),
                u.setAttribute("role", "checkbox"),
                u.setAttribute("aria-checked", !!i),
                ((m = document.createElement("div")).className =
                    "list-playing-icon"),
                m.setAttribute("data-icon", "sound-max"));
            var g = document.createElement("bdi");
            ("song-index" === e || "song-multi-title-index" === e
                ? ((g.textContent = t + 1), d.appendChild(g))
                : ("song-track" !== e && "song-multi-title-track" !== e) ||
                  ((g.textContent = a.metadata.tracknum), d.appendChild(g)),
                (o = document.createElement("bdi")),
                "list" === e
                    ? ((g.className = "list-listname-index p-pri"),
                      (o.className = "list-listname-title p-pri"))
                    : ((g.className = "list-song-index p-pri"),
                      (o.className = "list-song-title p-pri primary")),
                (o.textContent = p),
                (o.dataset.l10nId = a.metadata.title ? "" : "unknownTitle"),
                /song-multi-title/.test(e)
                    ? (((p = document.createElement("div")).className =
                          "song-info"),
                      ((c = document.createElement("bdi")).className =
                          "list-sub-title p-sec"),
                      (c.textContent =
                          a.metadata.artist ||
                          window.api.l10n.get("unknownArtist")),
                      (c.dataset.l10nId = a.metadata.artist
                          ? ""
                          : "unknownArtist"),
                      d.appendChild(p),
                      p.appendChild(o),
                      p.appendChild(c))
                    : d.appendChild(o),
                "list" === e
                    ? s.appendChild(u)
                    : (s.insertBefore(u, d), s.appendChild(m)),
                a.name
                    ? (s.dataset.songName = a.name)
                    : a.listName && (s.dataset.listName = a.listName));
    }
    return s;
}

function showImage(a, e, n) {
    (a.classList.remove(n),
        (a.src = ""),
        "fadeIn" === n && (a.style.opacity = 0),
        a.addEventListener("load", function e(t) {
            t.target.removeEventListener("load", e);
            a.classList.add(n);
        }),
        (a.src = e));
}

function startActivity(l, s) {
    l.metadata.locked ||
        musicdb.getFile(l.name, (i) => {
            AlbumArt.getCoverBlob(l).then((e) => {
                var t = l.name,
                    a = t.substring(t.lastIndexOf("/") + 1),
                    e = {
                        type: "audio/*",
                        number: 1,
                        blobs: [i],
                        filenames: [a],
                        filepaths: [t],
                        metadata: [
                            {
                                title: l.metadata.title,
                                artist: l.metadata.artist,
                                album: l.metadata.album,
                                picture: e,
                            },
                        ],
                    };
                const n = new WebActivity(s, e);
                n.start().catch((e) => {});
            });
        });
}

function createHash(t) {
    let a = "";
    var n = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    for (let e = 0; e < t; e++)
        a += n.charAt(Math.floor(Math.random() * n.length));
    return a;
}

function marquee(l, s) {
    let o;
    (Array.prototype.some.call(
        document.styleSheets,
        (e) =>
            !!e.href.endsWith("main.css") &&
            (Array.prototype.some.call(e.rules, (e) => {
                if (7 === e.type && "marquee" === e.name) return ((o = e), !0);
            }),
            !0),
    ),
        document.body.addEventListener(
            "focus",
            (t) => {
                if (t.target.classList.contains("list-item")) {
                    let e = t.target.querySelector("bdi.primary");
                    var a, n, i;
                    e &&
                        (e.classList.remove("animate-marquee"),
                        (n = e.scrollWidth),
                        e.offsetWidth < n &&
                            ((e.dataset.text = e.textContent),
                            e.classList.add("animate-marquee"),
                            (n =
                                100 *
                                    (
                                        (i = (a = e.scrollWidth - n) / l) /
                                            (t = i + s) -
                                        1e-4
                                    ).toFixed(4) +
                                "%"),
                            (i = 100 * (i / t).toFixed(4) + "%"),
                            (e.style["animation-duration"] = t + "s"),
                            o.deleteRule(o.cssRules[2].keyText),
                            o.deleteRule(o.cssRules[1].keyText),
                            o.appendRule(`${n} {text-indent: -${a}px}`),
                            o.appendRule(`${i} {text-indent: 0}`)));
                }
            },
            !0,
        ));
}

function playByDongle(e) {
    let t = (
        ModeManager.currentMode === MODE_SEARCH_FROM_LIST ||
        ModeManager.currentMode === MODE_SEARCH_FROM_SUBLIST
            ? SearchView
            : e
    ).dataSource;
    e.source && (t = e.source);
    let a, n;
    (ModeManager.currentMode === MODE_PLAYER
        ? ((a = e.playSongName),
          (n = e.nameText.textContent),
          setTimeout(() => {
              ModeManager.prevMode === MODE_SUBLIST_LIST
                  ? (ModeManager.start(MODE_LIST),
                    (TabBar.activeTab = TabBar.tabList.indexOf(TAB_SONGS)))
                  : ModeManager.pop();
          }))
        : ((a = t[e.focusIndex].name), (n = t[e.focusIndex].metadata.title)),
        "undefined" != typeof PlayerView &&
            "PLAYING" === PlayerView.playStatus &&
            PlayerView.pause());
    const i = new WebActivity("show", {
        type: "dongle/controller",
        mediaType: "audio",
        mediaList: [
            {
                path: a,
                title: n,
            },
        ],
    });
    i.start().catch((e) => {});
}

function isDongleConnect() {
    return navigator.dongleManager && navigator.dongleManager.dongleStatus;
}

function setElClassesByCond(e, t) {
    for (className in e)
        e[className]
            ? t.classList.add(className)
            : t.classList.remove(className);
}

function isOnline() {
    return (
        navigator.connection &&
        ("cellular" === navigator.connection.type ||
            ("wifi" === navigator.connection.type &&
                navigator.b2g.wifiManager.hasInternet))
    );
}
let audioChannel = null;

function setAudioChannel() {
    return (
        (audioChannel = audioChannel || new AudioChannelClient("content")),
        audioChannel
    );
}
let audioChannelManager = null;

function setHeadPhoneListener() {
    if (!audioChannelManager)
        ((audioChannelManager = navigator.b2g.audioChannelManager),
            (audioChannelManager.onheadphoneschange = () => {
                if (!audioChannelManager.headphones) {
                    if ("undefined" != typeof PlayerView) {
                        const t = () => {
                            "PLAYING" === PlayerView.playStatus
                                ? PlayerView.pause()
                                : "mozinterruptbegin" ===
                                      PlayerView.playStatus &&
                                  ((PlayerView.unplugPromise = new Promise(
                                      (e) => {
                                          PlayerView.unplugResolve = e;
                                      },
                                  )),
                                  PlayerView.unplugPromise.then(() => {
                                      (PlayerView.pause(),
                                          (PlayerView.unplugPromise = null),
                                          (PlayerView.unplugResolve = null));
                                  }));
                        };
                        "undefined" != typeof MusicComms && MusicComms.enabled
                            ? MusicComms.isA2dpConnected((e) => {
                                  e || t();
                              })
                            : t();
                    }
                    "undefined" != typeof IceCastModulePlayerView &&
                        IceCastModulePlayerView.audio &&
                        IceCastModulePlayerView.playStatus ===
                            STATIONSTATUS_PLAYING &&
                        IceCastModulePlayerView.pauseAudio();
                }
            }));
}
let hasShowDataWarning = !1;

function showDataWarning(e, t) {
    "cellular" !== navigator.connection.type || hasShowDataWarning
        ? t && t()
        : Dialog.show(
              "data-usage-warning",
              null,
              () => {
                  e && e();
              },
              () => {
                  ((hasShowDataWarning = !0), t && t());
              },
              {
                  headerl10nId: "data-usage-title",
                  type: "cancelAndOk",
              },
          );
}
