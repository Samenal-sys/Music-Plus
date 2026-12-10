let savemusic,
    allowSave = !1;
const servicesArray = ["devicecapabilityService", "audiovolumeService"],
    promiseOpen = new Promise((a) => {
        navigator.serviceWorker.addEventListener("message", ({ data: e }) => {
            const t = setInterval(() => {
                navigator.serviceWorker.controller &&
                    navigator.serviceWorker.controller.postMessage({
                        isDummy: !0,
                    });
            }, 3e5);
            ((e.postResult = function (e) {
                (navigator.serviceWorker.controller.postMessage({
                    activityHandlerId: this.activityHandlerId,
                    activityResult: e,
                }),
                    clearInterval(t),
                    window.close());
            }),
                a(e));
        });
    });

function handleOpenActivity(i) {
    const e = document.getElementById("header"),
        o = i.source.data;
    let r = o.blob,
        l = null,
        s = !1;
    ((allowSave = o.allowSave),
        r.name ||
            ((r.name = o.filename), void 0 === allowSave && (allowSave = !0)));
    const t = r.name;
    var c;

    function d() {
        o.filename &&
            (function () {
                var e = o.filename.lastIndexOf(".");
                if (-1 < e)
                    return (
                        "ogg" === (e = o.filename.substr(e + 1)) ||
                        MimeMapper.guessTypeFromExtension(e) === o.type
                    );
                return !1;
            })() &&
            getStorageIfAvailable(
                "music",
                r.size,
                (e) => {
                    l = e;
                },
                (e) => {
                    "number" == typeof e && (l = "full");
                },
            );
    }

    function a(e) {
        (ModeManager._modeStack.push(MODE_PLAYER),
            (PlayerView.isopenpick = !0),
            (PlayerView.openPick = i),
            PlayerView.init(),
            PlayerView.setSourceType(TYPE_BLOB),
            (PlayerView.dataSource = e),
            PlayerView.play(),
            PlayerView.view.focus(),
            (PlayerView.onerror = function () {
                Dialog.show(
                    "audioinvalid",
                    null,
                    () => {
                        i.postResult({});
                    },
                    () => {
                        i.postResult({});
                    },
                    {
                        type: "hint",
                    },
                );
            }));
    }
    (d(),
        -1 !== t.indexOf("sdcard")
            ? ((c = t),
              new Promise((e, t) => {
                  let a = c;
                  0 === a.indexOf("/") && (a = a.substring(1, a.length));
                  let n = null;
                  n =
                      0 === a.indexOf("sdcard")
                          ? navigator.b2g.getDeviceStorages("sdcard")[0]
                          : navigator.b2g.getDeviceStorages("sdcard")[1];
                  let i = n.get(c);
                  ((i.onsuccess = function () {
                      e(this.result);
                  }),
                      (i.onerror = function () {
                          t(this.error);
                      }));
              }).then((e) => {
                  ((r = e), a(r));
              }))
            : a(r),
        (savemusic = function () {
            if ("full" !== l) {
                let e = o.filename;
                var t =
                        document.getElementById("player-cover-name").firstChild
                            .textContent,
                    a = document.getElementById("player-cover-artist")
                        .firstChild.textContent,
                    n = e.match(/.+(\..+)$/)[1],
                    n = "downloads/" + (t + "_" + a + n);
                getUnusedFilename(l, n, (e) => {
                    var t = l.addNamed(r, e);
                    ((t.onsuccess = function () {
                        (Toaster.showToast({
                            message:
                                e.substring(e.lastIndexOf("/") + 1) +
                                " " +
                                window.api.l10n.get("saved"),
                            latency: 2e3,
                        }),
                            (s = e),
                            d());
                    }),
                        (t.onerror = function (e) {}));
                });
            } else
                !(function () {
                    var e = navigator.b2g.getDeviceStorage("music").storageName;
                    "sdcard" === e
                        ? Dialog.show(
                              "full-text",
                              null,
                              () => {
                                  PlayerView.view.focus();
                              },
                              () => {
                                  const e = new WebActivity(
                                      "configure-window",
                                      {
                                          target: "device",
                                          section: "mediaStorage",
                                      },
                                  );
                                  (e.start().catch((e) => {}),
                                      i.postResult({}));
                              },
                              {
                                  headerl10nId: "storageFullTitle",
                                  type: "goto-opt-settings",
                              },
                          )
                        : Dialog.show(
                              "full-text-sdcard",
                              null,
                              () => {
                                  PlayerView.view.focus();
                              },
                              () => {
                                  const e = new WebActivity(
                                      "configure-window",
                                      {
                                          target: "device",
                                          section: "mediaStorage",
                                      },
                                  );
                                  (e.start().catch((e) => {}),
                                      i.postResult({}));
                              },
                              {
                                  headerl10nId: "sdcardFullTitle",
                                  type: "goto-opt-settings",
                              },
                          );
                })();
        }.bind(null)),
        e.addEventListener("action", function () {
            (PlayerView.stop(),
                i.postResult({
                    saved: s,
                }));
        }));
}
(document.body.classList.toggle("large-text", navigator.largeTextEnabled),
    window.libSession.initService(servicesArray).then(() => {
        (AudioVolumeManager.init(),
            window.api.l10n.once(() => {
                DeviceCapabilityManager.get("device.key.volume").then((e) => {
                    ((window.hasVolumeKey = e),
                        promiseOpen.then((e) => handleOpenActivity(e)));
                });
            }));
    }),
    (navigator.b2g.audioChannelManager.volumeControlChannel = "content"));
