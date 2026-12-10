var AlbumArt = (function () {
    var t = 300,
        n = 300,
        a = {};

    function o(e) {
        ((e = e.metadata),
            (e = e.album || e.artist ? e.album + e.artist : e.title));
        return (
            "/style/images/albumart_0" +
            ((Math.abs(
                (function (e) {
                    var r = 0;
                    if (0 === e.length) return r;
                    for (var t = 0; t < e.length; t++) {
                        var n = e.charCodeAt(t);
                        ((r = (r << 5) - r + n), (r &= r));
                    }
                    return r;
                })(e),
            ) %
                4) +
                1) +
            ".jpg"
        );
    }

    function i(e) {
        var r = e.metadata;
        if (r.picture.filename) return "external." + r.picture.filename;
        if ("embedded" !== r.picture.flavor) return null;
        var t = r.album,
            n = r.artist,
            r = r.picture.end - r.picture.start;
        return t || n
            ? "thumbnail." + t + "." + n + "." + r
            : "thumbnail." + (e.name || e.blob.name);
    }

    function u(e) {
        return e
            ? new Promise((r) => {
                  window.asyncStorage.getItem(e, (e) => {
                      r(e);
                  });
              })
            : Promise.resolve(null);
    }

    function l(r, e) {
        return (
            (o = (a = e).metadata.picture),
            new Promise((r, e) => {
                var t, n;
                o.blob
                    ? r(o.blob)
                    : o.filename
                      ? (((t = AudioMetadata.pictureStorage.get(
                            o.filename,
                        )).onsuccess = function () {
                            r(this.result);
                        }),
                        (t.onerror = function () {
                            e(this.error);
                        }))
                      : o.start
                        ? ((n = a),
                          new Promise((r, t) => {
                              n.blob
                                  ? r(n.blob)
                                  : musicdb.getFile(n.name, (e) => {
                                        e
                                            ? r(e)
                                            : ((e =
                                                  "unable to get file: " +
                                                  n.name),
                                              t(new Error(e)));
                                    });
                          })
                              .then((e) => {
                                  e = e.slice(o.start, o.end, o.type);
                                  r(e);
                              })
                              .catch(e))
                        : ((t = new Error(
                              "unknown picture flavor: " + o.flavor,
                          )),
                          e(t));
            })
                .then((e) => ImageUtils.resizeAndCropToCover(e, t, n))
                .then((e) => (r && window.asyncStorage.setItem(r, e), e))
        );
        var a, o;
    }
    return {
        getCoverURL: function (r, e) {
            if (!r.metadata.picture) return Promise.resolve(e ? null : o(r));
            var t = i(r);
            return t && t in a
                ? Promise.resolve(a[t])
                : u(t)
                      .then((e) => e || l(t, r))
                      .then((e) =>
                          (function (e, r) {
                              r = URL.createObjectURL(r);
                              e && (a[e] = r);
                              return r;
                          })(t, e),
                      );
        },
        getCoverBlob: function (r, e) {
            if (!r.metadata.picture)
                return e
                    ? Promise.resolve(null)
                    : ((n = o(r)),
                      new Promise((e, r) => {
                          var t = new XMLHttpRequest();
                          (t.open("GET", n, !0),
                              (t.responseType = "blob"),
                              (t.onload = function () {
                                  e(t.response);
                              }),
                              (t.onerror = function () {}),
                              t.send());
                      }));
            var n,
                t = i(r);
            return u(t).then((e) => e || l(t, r));
        },
    };
})();
