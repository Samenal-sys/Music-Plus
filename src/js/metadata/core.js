var AudioMetadata = (function () {
    var l = navigator.b2g.getDeviceStorage("pictures"),
        c = {},
        f = new Set();
    return {
        parse: function (s) {
            var e = s.name;
            if (
                e &&
                "DCIM/" === e.slice(0, 5) &&
                ".3gp" === e.slice(-4).toLowerCase()
            )
                return Promise.reject(new Error("skipping 3gp video file"));
            if (s.size < 128)
                return Promise.reject(new Error("file is empty or too small"));
            var r,
                t,
                u = {
                    artist: "",
                    album: "",
                    title: "",
                    rated: 0,
                    played: 0,
                };
            return (
                e &&
                    ((r = e.lastIndexOf("/")),
                    (t = e.lastIndexOf(".")) <= r && (t = e.length),
                    (u.title = e.substring(r + 1, t))),
                new Promise((o, a) => {
                    var e = Math.min(65536, s.size);
                    BlobView.get(s, 0, e, (e, r) => {
                        var n, i;
                        if (r) a(r);
                        else
                            try {
                                var t = MetadataFormats.findParser(e);
                                o(
                                    t
                                        ? t.parse(e, u).then((e) =>
                                              (function (e, a) {
                                                  a.title || (a.title = "");
                                                  a.album || (a.album = "");
                                                  a.artist || (a.artist = "");
                                                  e = e.name;
                                                  if (!e)
                                                      return Promise.resolve(a);
                                                  {
                                                      if (!a.picture) {
                                                          var r =
                                                                  e.lastIndexOf(
                                                                      "/",
                                                                  ),
                                                              s = e.substring(
                                                                  0,
                                                                  r + 1,
                                                              );
                                                          return s in c
                                                              ? ((a.picture =
                                                                    c[s]),
                                                                Promise.resolve(
                                                                    a,
                                                                ))
                                                              : new Promise(
                                                                    (n) => {
                                                                        var i =
                                                                                [
                                                                                    "folder.jpg",
                                                                                    "cover.jpg",
                                                                                    "front.jpg",
                                                                                ],
                                                                            o =
                                                                                function (
                                                                                    e,
                                                                                ) {
                                                                                    if (
                                                                                        e ===
                                                                                        i.length
                                                                                    )
                                                                                        return (
                                                                                            (c[
                                                                                                s
                                                                                            ] =
                                                                                                null),
                                                                                            void n(
                                                                                                a,
                                                                                            )
                                                                                        );
                                                                                    var r =
                                                                                            s +
                                                                                            i[
                                                                                                e
                                                                                            ],
                                                                                        t =
                                                                                            l.get(
                                                                                                r,
                                                                                            );
                                                                                    ((t.onsuccess =
                                                                                        function () {
                                                                                            ((a.picture =
                                                                                                {
                                                                                                    flavor: "external",
                                                                                                    filename:
                                                                                                        r,
                                                                                                }),
                                                                                                (c[
                                                                                                    s
                                                                                                ] =
                                                                                                    a.picture),
                                                                                                n(
                                                                                                    a,
                                                                                                ));
                                                                                        }),
                                                                                        (t.onerror =
                                                                                            function () {
                                                                                                o(
                                                                                                    e +
                                                                                                        1,
                                                                                                );
                                                                                            }));
                                                                                };
                                                                        o(0);
                                                                    },
                                                                );
                                                      }
                                                      if (a.picture.blob) {
                                                          r =
                                                              a.artist ||
                                                              a.album
                                                                  ? ((t = (
                                                                        a.artist ||
                                                                        ""
                                                                    ).substr(
                                                                        0,
                                                                        64,
                                                                    )),
                                                                    (n = (
                                                                        a.album ||
                                                                        ""
                                                                    ).substr(
                                                                        0,
                                                                        64,
                                                                    )),
                                                                    t + "." + n)
                                                                  : e.substr(
                                                                        -128,
                                                                    );
                                                          var t =
                                                              a.picture.blob;
                                                          delete a.picture.blob;
                                                          var n =
                                                                  "image/jpeg" ===
                                                                  t.type
                                                                      ? ".jpg"
                                                                      : ".png",
                                                              n =
                                                                  r.replace(
                                                                      /["*\/:<>?\|]/g,
                                                                      "_",
                                                                  ) +
                                                                  "." +
                                                                  t.size +
                                                                  n,
                                                              e = (function (
                                                                  e,
                                                              ) {
                                                                  if (
                                                                      "/" !==
                                                                      e[0]
                                                                  )
                                                                      return "";
                                                                  var r =
                                                                      e.indexOf(
                                                                          "/",
                                                                          1,
                                                                      );
                                                                  if (r < 0) {
                                                                      var t =
                                                                          Error(
                                                                              'handleCoverArt: Bad filename: "' +
                                                                                  e +
                                                                                  '"',
                                                                          );
                                                                      return Promise.reject(
                                                                          t,
                                                                      );
                                                                  }
                                                                  return e.substring(
                                                                      0,
                                                                      r + 1,
                                                                  );
                                                              })(e);
                                                          return (function (
                                                              t,
                                                              e,
                                                              r,
                                                          ) {
                                                              var n =
                                                                  r +
                                                                  ".music/covers/" +
                                                                  e;
                                                              if (f.has(n))
                                                                  return Promise.resolve(
                                                                      n,
                                                                  );
                                                              return new Promise(
                                                                  (e) => {
                                                                      var r =
                                                                          l.get(
                                                                              n,
                                                                          );
                                                                      ((r.onsuccess =
                                                                          function () {
                                                                              (f.add(
                                                                                  n,
                                                                              ),
                                                                                  e(
                                                                                      n,
                                                                                  ));
                                                                          }),
                                                                          (r.onerror =
                                                                              function () {
                                                                                  ((l.addNamed(
                                                                                      t,
                                                                                      n,
                                                                                  ).onerror =
                                                                                      function () {}),
                                                                                      f.add(
                                                                                          n,
                                                                                      ),
                                                                                      e(
                                                                                          n,
                                                                                      ));
                                                                              }));
                                                                  },
                                                              );
                                                          })(t, n, e).then(
                                                              (e) => (
                                                                  (a.picture.filename =
                                                                      e),
                                                                  a
                                                              ),
                                                              (e) => (
                                                                  delete a.picture,
                                                                  a
                                                              ),
                                                          );
                                                      }
                                                  }
                                                  return Promise.resolve(a);
                                              })(s, e),
                                          )
                                        : ((n = s),
                                          ((i =
                                              new Audio()).mozAudioChannelType =
                                              "content"),
                                          ("probably" !==
                                          (n.type && i.canPlayType(n.type))
                                              ? new Promise((e, r) => {
                                                    var t =
                                                        URL.createObjectURL(n);
                                                    ((i.src = t),
                                                        (i.onerror =
                                                            function () {
                                                                (URL.revokeObjectURL(
                                                                    t,
                                                                ),
                                                                    i.removeAttribute(
                                                                        "src",
                                                                    ),
                                                                    i.load(),
                                                                    r(
                                                                        new Error(
                                                                            "Unplayable music file",
                                                                        ),
                                                                    ));
                                                            }),
                                                        (i.oncanplay =
                                                            function () {
                                                                (URL.revokeObjectURL(
                                                                    t,
                                                                ),
                                                                    i.removeAttribute(
                                                                        "src",
                                                                    ),
                                                                    i.load(),
                                                                    e());
                                                            }));
                                                })
                                              : Promise.resolve()
                                          ).then(() => u)),
                                );
                            } catch (e) {
                                a(e);
                            }
                    });
                })
            );
        },
        pictureStorage: l,
    };
})();
