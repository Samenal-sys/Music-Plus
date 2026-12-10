var MetadataFormats = (function () {
    var a = [
        {
            file: "js/metadata/id3v2.js",
            get module() {
                return ID3v2Metadata;
            },
            match: function (t) {
                return "ID3" === t.getASCIIText(0, 3);
            },
        },
        {
            file: "js/metadata/ogg.js",
            get module() {
                return OggMetadata;
            },
            match: function (t) {
                return "OggS" === t.getASCIIText(0, 4);
            },
        },
        {
            file: "js/metadata/flac.js",
            get module() {
                return FLACMetadata;
            },
            match: function (t) {
                return "fLaC" === t.getASCIIText(0, 4);
            },
        },
        {
            file: "js/metadata/mp4.js",
            get module() {
                return MP4Metadata;
            },
            match: function (t) {
                return "ftyp" === t.getASCIIText(4, 4);
            },
        },
        {
            file: "js/metadata/id3v1.js",
            get module() {
                return ID3v1Metadata;
            },
            match: function (t) {
                return 65522 == (65526 & t.getUint16(0, !1));
            },
        },
    ];

    function r(t) {
        this._formatInfo = t;
    }
    return (
        (r.prototype = {
            parse: function (a, r) {
                var n = this._formatInfo;
                return new Promise((t, e) => {
                    LazyLoader.load(n.file, () => {
                        t(n.module.parse(a, r));
                    });
                });
            },
        }),
        {
            findParser: function (t) {
                for (var e = 0; e < a.length; e++)
                    if (a[e].match(t)) return new r(a[e]);
                return null;
            },
        }
    );
})();
