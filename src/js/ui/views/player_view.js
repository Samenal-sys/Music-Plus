const TYPE_MIX = "mix",
    TYPE_LIST = "list",
    TYPE_SINGLE = "single",
    TYPE_BLOB = "blob",
    REPEAT_OFF = 0,
    REPEAT_LIST = 1,
    REPEAT_SONG = 2,
    PLAYSTATUS_STOPPED = "STOPPED",
    PLAYSTATUS_PLAYING = "PLAYING",
    PLAYSTATUS_PAUSED = "PAUSED",
    PLAYSTATUS_FWD_SEEK = "FWD_SEEK",
    PLAYSTATUS_REV_SEEK = "REV_SEEK",
    INTERRUPT_BEGIN = "mozinterruptbegin";
let PlayerView = {
    get view() {
        return document.getElementById("views-player");
    },
    get audio() {
        return document.getElementById("player-audio");
    },
    get playSongName() {
        return this.playingBlob ? this.playingBlob.name : "";
    },
    get playSongId() {
        return this._playSongId;
    },
    set playSongId(e) {
        return ((this._playSongId = e), this._playSongId);
    },
    get playStatus() {
        return this._playStatus;
    },
    set playStatus(e) {
        var t = this._playStatus;
        ((this._playStatus = e),
            t !== INTERRUPT_BEGIN &&
                this._playStatus !== INTERRUPT_BEGIN &&
                this.updateSoftKeys());
    },
    get dataSource() {
        return this._dataSource;
    },
    set dataSource(e) {
        document.body.classList.contains("search-from-sublist-mode")
            ? (this._dataSource = SearchView.dataSource)
            : (this._dataSource = e);
    },
    get isGhost() {
        return (
            -1 === this.currentIndex ||
            (ModeManager.withRefresh &&
                this.dataSource[this.currentIndex] &&
                this.playSongName !== this.dataSource[this.currentIndex].name)
        );
    },
    init: function () {
        ((this.name = document.getElementById("player-cover-name")),
            (this.artist = document.getElementById("player-cover-artist")),
            (this.album = document.getElementById("player-cover-album")),
            (this.nameText = document.querySelector("#player-cover-name bdi")),
            (this.artistText = document.querySelector(
                "#player-cover-artist bdi",
            )),
            (this.albumText = document.querySelector(
                "#player-cover-album bdi",
            )),
            (this.playerReadout = document.querySelector("#player-readout")),
            (this.cover = document.getElementById("player-cover")),
            (this.coverImage = document.getElementById("player-cover-image")),
            (this.offscreenImage = new Image()),
            (this.repeatButton = document.getElementById(
                "player-album-repeat",
            )),
            (this.shuffleButton = document.getElementById(
                "player-album-shuffle",
            )),
            (this.caption = document.getElementById("player-cover-caption")),
            (this.playerseek = document.getElementById("player-seek")),
            (this.seekRegion = document.getElementById("player-seek-bar")),
            (this.seekBar = document.getElementById(
                "player-seek-bar-progress",
            )),
            (this.seekElapsed = document.getElementById("player-seek-elapsed")),
            (this.seekRemaining = document.getElementById(
                "player-seek-remaining",
            )),
            this.isopenpick &&
                window.hasVolumeKey &&
                !allowSave &&
                (this.noOptions = !0),
            (this.isTouching = !1),
            (this.isFastSeeking = !1),
            (this.stopFastSeekingFlag = !1),
            (this.longPressTimer = null),
            (this.playStatus = PLAYSTATUS_STOPPED),
            (this.pausedPosition = null),
            (this.handle = null),
            (this.dataSource = []),
            (this.playingBlob = null),
            (this.currentIndex = 0),
            this.setSeekBar(0, 0, 0),
            (this.intervalID = null),
            (this.dataSourceBeforeStop = []),
            (this.indexBeforeStop = 0),
            this.setOptions(),
            this.view.addEventListener("contextmenu", this),
            this.view.addEventListener("keydown", this),
            this.view.addEventListener("keyup", this),
            this.seekRegion.addEventListener("touchstart", this),
            this.seekRegion.addEventListener("touchmove", this),
            this.seekRegion.addEventListener("touchend", this),
            this.audio.addEventListener("play", this),
            this.audio.addEventListener("pause", this),
            this.audio.addEventListener("playing", this),
            this.audio.addEventListener("durationchange", this),
            this.audio.addEventListener("timeupdate", this),
            this.audio.addEventListener("ended", this),
            this.audio.addEventListener("mozinterruptbegin", this),
            this.audio.addEventListener("mozinterruptend", this),
            (this.onerror = function () {
                const e = document.activeElement;
                var t = () => {
                    (this.stop(!0),
                        ModeManager.currentMode !== MODE_PLAYER &&
                            (e.focus(), ModeManager.updatePlayingIcon()));
                };
                Dialog.show("audioinvalid", null, t, t, {
                    type: "hint",
                });
            }),
            window.addEventListener("visibilitychange", this),
            (this.endedTimer = null),
            setHeadPhoneListener(),
            (this._audioChannelClient = setAudioChannel()));
    },
    updateSoftKeys: function () {
        ("undefined" == typeof App && !this.isopenpick) ||
            (this.isopenpick
                ? SoftKeyStore.register(
                      {
                          left: "",
                          center:
                              this.playStatus === PLAYSTATUS_PAUSED
                                  ? "icon=play"
                                  : "icon=pause",
                          right: this.noOptions ? "" : "options",
                      },
                      this.view,
                  )
                : SoftKeyStore.register(
                      {
                          left: App.pendingPick ? "cancel" : "opt-library",
                          center:
                              this.playStatus === PLAYSTATUS_PAUSED ||
                              this.playStatus === PLAYSTATUS_STOPPED
                                  ? "icon=play"
                                  : "icon=pause",
                          right: App.pendingPick ? "done" : "options",
                      },
                      this.view,
                  ));
    },
    checkSCOStatus: function () {
        "undefined" != typeof MusicComms &&
            MusicComms.enabled &&
            this.seekRegion.parentNode.classList.toggle(
                "disabled",
                MusicComms.isSCOEnabled,
            );
    },
    clean: function () {
        (this.handle && musicdb.cancelEnumeration(this.handle),
            (this.dataSource = []),
            (this.playingBlob = null));
    },
    setSourceType: function (e) {
        this.sourceType = e;
    },
    setDBInfo: function (e) {
        ((this.DBInfo = e), (this.dataSource.length = e.count));
    },
    showInfo: function () {
        (this.cover.classList.add("slideOut"),
            this.playerseek.classList.add("slideOut"),
            this.caption.classList.add("slideOut"));
    },
    setInfo: function (e) {
        var t = e.metadata;
        if ("undefined" != typeof ModeManager)
            ((ModeManager.playerTitle = t.title),
                ModeManager.updateTitle(),
                t.locked ||
                ("undefined" != typeof App && App.pendingPick) ||
                this.isopenpick
                    ? (this.artist.classList.add("hidden-cover-share"),
                      this.album.classList.add("hidden-cover-share"))
                    : (this.artist.classList.remove("hidden-cover-share"),
                      this.album.classList.remove("hidden-cover-share")));
        else {
            let e = document.querySelector("#title-text");
            ((e.textContent = t.title || window.api.l10n.get("unknownTitle")),
                (e.dataset.l10nId = t.title ? "" : "unknownTitle"));
        }
        var [i, s, a] = [
            t.title || window.api.l10n.get("unknownTitle"),
            t.artist || window.api.l10n.get("unknownArtist"),
            t.album || window.api.l10n.get("unknownAlbum"),
        ];
        ((this.nameText.textContent = i),
            (this.nameText.dataset.l10nId = t.title ? "" : "unknownTitle"),
            (this.artistText.textContent = s),
            (this.artistText.dataset.l10nId = t.artist ? "" : "unknownArtist"),
            (this.albumText.textContent = a),
            (this.albumText.dataset.l10nId = t.album ? "" : "unknownAlbum"),
            (this.playerReadout.textContent = `${i} ${s} ${a}`),
            this.setCoverImage(e));
    },
    setCoverImage: function (e) {
        function t(e) {
            e.target.removeEventListener("load", t);
            e = "url(" + this.offscreenImage.src + ")";
            ((this.coverImage.style.backgroundImage = e),
                this.coverImage.classList.add("fadeIn"));
        }
        ((this.offscreenImage.src = ""),
            this.coverImage.classList.remove("fadeIn"),
            AlbumArt.getCoverURL(e).then((e) => {
                (this.offscreenImage.addEventListener("load", t.bind(this)),
                    (this.offscreenImage.src = e));
            }));
    },
    setOptions: function (e) {
        var t = e && e.repeat ? e.repeat : REPEAT_OFF,
            e = !(!e || !e.shuffle) && e.shuffle;
        (this.setRepeat(t), this.setShuffle(e));
    },
    setRepeat: function (e) {
        let t = ["repeat-off", "repeat-list", "repeat-song"];
        (t.forEach((e) => {
            this.repeatButton.classList.remove(e);
        }),
            (this.repeatOption = e),
            this.repeatButton.classList.add(t[this.repeatOption]),
            this.repeatButton.setAttribute(
                "data-l10n-id",
                t[this.repeatOption],
            ));
    },
    setShuffle: function (e, t) {
        ((this.shuffleOption = e),
            this.shuffleOption
                ? (this.shuffleButton.classList.add("shuffle-on"),
                  this.shuffleButton.classList.remove("disable"),
                  1 < arguments.length
                      ? this.shuffleList(this.currentIndex)
                      : this.shuffleList())
                : (this.shuffleButton.classList.remove("shuffle-on"),
                  this.shuffleButton.classList.add("disable")),
            this.shuffleButton.setAttribute(
                "aria-pressed",
                this.shuffleOption,
            ));
    },
    shuffleList: function (t) {
        if (0 !== this.dataSource.length) {
            ((this.shuffleIndex = 0), (this.shuffledList = []));
            for (let e = 0; e < this.dataSource.length; e++)
                this.shuffledList.push(e);
            if (0 < arguments.length) {
                let e = this.shuffledList.splice(t, 1);
                (i(this.shuffledList),
                    (this.shuffledList = e.concat(this.shuffledList)));
            } else i(this.shuffledList);
        }

        function i(t) {
            for (let e = t.length - 1; 1 <= e; e--) {
                var i,
                    s = Math.floor(Math.random() * (e + 1));
                s < e && ((i = t[s]), (t[s] = t[e]), (t[e] = i));
            }
        }
    },
    getMetadata: function (e, t) {
        AudioMetadata.parse(e).then(
            function (e) {
                t(e);
            },
            function (e) {
                this.onerror && this.onerror(e);
            }.bind(this),
        );
    },
    setAudioSrc: function (e) {
        let t = URL.createObjectURL(e);
        ((this.playingBlob = e),
            this.audio.removeAttribute("src"),
            this.audio.load(),
            "undefined" != typeof IceCastModulePlayerView &&
                IceCastModulePlayerView.audio &&
                IceCastModulePlayerView.pauseAudio(),
            (this.audio.mozAudioChannelType = "content"),
            (this.audio.src = t),
            this.audio.load(),
            this._audioChannelClient.requestChannel(),
            this.audio.play(),
            (this.audio.onloadeddata = function () {
                URL.revokeObjectURL(t);
            }),
            (this.audio.onerror = function (e) {
                this.onerror && this.onerror(e);
            }.bind(this)),
            this.setSeekBar(0, 0, 0),
            this.endedTimer &&
                (clearTimeout(this.endedTimer), (this.endedTimer = null)));
    },
    updateRemoteMetadata: function () {
        if ("undefined" != typeof MusicComms && 0 !== this.dataSource.length) {
            var e = this.dataSource[this.currentIndex],
                i = e.metadata;
            let t = {
                title: i.title || window.api.l10n.get("unknownTitle"),
                artist: i.artist || window.api.l10n.get("unknownArtist"),
                album: i.album || window.api.l10n.get("unknownAlbum"),
                duration: 1e3 * this.audio.duration,
                mediaNumber: this.currentIndex + 1,
                totalMediaCount: this.dataSource.length,
            };
            0 === this.audio.currentTime
                ? AlbumArt.getCoverBlob(e).then((e) => {
                      ((t.picture = e), MusicComms.notifyMetadataChanged(t));
                  })
                : MusicComms.notifyMetadataChanged(t);
        }
    },
    updateRemotePlayStatus: function () {
        var e;
        "undefined" != typeof MusicComms &&
            ((e = this.pausedPosition || this.audio.currentTime),
            (e = {
                playStatus: this.playStatus,
                duration: 1e3 * this.audio.duration,
                position: 1e3 * e,
            }),
            (this.pausedPosition =
                this.playStatus === PLAYSTATUS_PLAYING
                    ? null
                    : this.audio.currentTime),
            MusicComms.notifyStatusChanged(e));
    },
    getSongData: function (i, s) {
        var e = this.DBInfo,
            t = this.dataSource[i];
        if (t) s(t);
        else {
            ListView.cancelEnumeration();
            let t = musicdb.advancedEnumerate(
                e.key,
                e.range,
                e.direction,
                i,
                (e) => {
                    (musicdb.cancelEnumeration(t),
                        (this.dataSource[i] = e),
                        s(e));
                },
            );
        }
    },
    getFile: function (e, t) {
        musicdb.getFile(e.name, t, () => {
            (this.dataSource.splice(this.currentIndex, 1),
                this.currentIndex--,
                this.next());
        });
    },
    play: function (t, i, s, a) {
        (window.performance.mark("music-play-start"),
            this.checkSCOStatus(),
            this.showInfo(),
            (t = t < 0 ? 0 : t),
            0 < arguments.length
                ? this.getSongData(t, (e) => {
                      ((this._playSongId = e.id || ""),
                          (this.currentIndex = t),
                          this.setInfo(e),
                          e.metadata.played++,
                          musicdb.updateMetadata(e.name, e.metadata),
                          a ||
                          !i ||
                          !this.playingBlob ||
                          e.name !== this.playingBlob.name ||
                          (this.playStatus !== PLAYSTATUS_PAUSED &&
                              this.playStatus !== PLAYSTATUS_PLAYING)
                              ? this.getFile(e, (e) => {
                                    (this.setAudioSrc(e),
                                        (this.sourceType === TYPE_SINGLE ||
                                            MusicComms.isSCOEnabled ||
                                            s) &&
                                            this.pause());
                                })
                              : "picker" !== ListView.mode &&
                                ("undefined" !=
                                    typeof IceCastModulePlayerView &&
                                    IceCastModulePlayerView.audio &&
                                    IceCastModulePlayerView.pauseAudio(),
                                setTimeout(() => {
                                    (this._audioChannelClient.requestChannel(),
                                        this.audio.play());
                                })));
                  })
                : this.sourceType !== TYPE_BLOB || this.audio.src
                  ? ("undefined" != typeof IceCastModulePlayerView &&
                        IceCastModulePlayerView.audio &&
                        IceCastModulePlayerView.pauseAudio(),
                    setTimeout(() => {
                        (this._audioChannelClient.requestChannel(),
                            this.audio.play());
                    }))
                  : this.getMetadata(this.dataSource, (e) => {
                        (this.setInfo({
                            metadata: e,
                            name: this.dataSource.name,
                            blob: this.dataSource,
                        }),
                            this.setAudioSrc(this.dataSource));
                    }));
    },
    pause: function () {
        (window.performance.mark("music-pause-start"),
            this.checkSCOStatus(),
            this._audioChannelClient.abandonChannel(),
            this.audio.pause());
    },
    stop: function (e = !1) {
        (this.pause(),
            this.audio.removeAttribute("src"),
            this.audio.load(),
            (this.dataSourceBeforeStop = this.dataSource),
            (this.indexBeforeStop = this.currentIndex),
            this.clean(),
            (this.playStatus = PLAYSTATUS_STOPPED),
            this.updateRemotePlayStatus(),
            e &&
                ModeManager.currentMode === MODE_PLAYER &&
                (ModeManager.prevMode === MODE_SUBLIST && SubListView.needReset
                    ? SubListView.activate(
                          "list",
                          SubListView.currentTarget,
                          null,
                          null,
                          "next",
                          () => {
                              ((SubListView.needReset = !1), ModeManager.pop());
                          },
                      )
                    : ModeManager.pop()));
    },
    next: function (e) {
        if (
            (window.performance.mark("music-next-start"),
            this.sourceType === TYPE_BLOB || this.sourceType === TYPE_SINGLE)
        )
            return (this.setAudioSrc(this.playingBlob), void this.pause());
        var t = this.shuffleOption ? this.shuffleIndex : this.currentIndex;
        if (this.repeatOption !== REPEAT_SONG || !e)
            if (t >= this.dataSource.length - 1) {
                if (this.repeatOption !== REPEAT_LIST)
                    return void this.stop(!0);
                this.shuffleOption
                    ? this.shuffleList(this.shuffledList[0])
                    : (this.currentIndex = 0);
            } else
                this.shuffleOption ? this.shuffleIndex++ : this.currentIndex++;
        t = this.shuffleOption
            ? this.shuffledList[this.shuffleIndex]
            : this.currentIndex;
        this.play(t);
    },
    previous: function () {
        var e;
        5 < this.audio.currentTime
            ? this.play(this.currentIndex)
            : ((this.shuffleOption ? this.shuffleIndex : this.currentIndex) <= 0
                  ? ((e =
                        this.repeatOption === REPEAT_LIST
                            ? this.dataSource.length - 1
                            : 0),
                    this.shuffleOption
                        ? (this.shuffleIndex = e)
                        : (this.currentIndex = e))
                  : this.shuffleOption
                    ? this.shuffleIndex--
                    : this.currentIndex--,
              (e = this.shuffleOption
                  ? this.shuffledList[this.shuffleIndex]
                  : this.currentIndex),
              this.play(e));
    },
    startFastSeeking: function (e) {
        ((this.isTouching = !0), (this.isFastSeeking = !0));
        let t = e * (this.audio.duration / 50 + 1);
        ((this.prevPlayStatus = this.playStatus),
            (this.playStatus = e ? PLAYSTATUS_FWD_SEEK : PLAYSTATUS_REV_SEEK),
            this.updateRemotePlayStatus(),
            (this.intervalID = window.setInterval(() => {
                var e = this.audio.currentTime + t;
                e >= this.audio.duration
                    ? ((this.stopFastSeekingFlag = !0),
                      this.stopFastSeeking(),
                      this.next(!0))
                    : this.seekAudio(e);
            }, 200)));
    },
    stopFastSeeking: function () {
        ((this.isTouching = !1),
            (this.isFastSeeking = !1),
            this.intervalID && window.clearInterval(this.intervalID),
            (this.playStatus = this.prevPlayStatus),
            (this.prevPlayStatus = null),
            this.updateRemotePlayStatus());
    },
    updateSeekBar: function () {
        this.isTouching ||
            ("undefined" != typeof ModeManager &&
                ModeManager.currentMode !== MODE_PLAYER) ||
            this.seekAudio();
    },
    seekAudio: function (e) {
        void 0 !== e &&
            4 == this.audio.readyState &&
            (this.audio.currentTime = Math.floor(e));
        let t = this.audio.startTime;
        t = t || 0;
        let i;
        i = isNaN(this.audio.duration)
            ? 0
            : this.audio.duration === 1 / 0
              ? 0 < this.audio.buffered.length
                  ? this.audio.buffered.end(this.audio.buffered.length - 1)
                  : 0
              : this.audio.duration;
        e = this.audio.currentTime;
        this.setSeekBar(t, i, e);
    },
    setSeekBar: function (e, t, i) {
        ((this.seekBar.min = e),
            (this.seekBar.max = t),
            (this.seekBar.value = i));
        e = formatTime(i);
        "00:01" === (this.seekElapsed.textContent = e) &&
            (0 <
                window.performance.getEntriesByName("music-play-start", "mark")
                    .length &&
                (window.performance.mark("music-play-end"),
                window.performance.measure(
                    "performance-music-play",
                    "music-play-start",
                    "music-play-end",
                ),
                window.performance.clearMarks("music-play-start"),
                window.performance.clearMarks("music-play-end")),
            0 <
                window.performance.getEntriesByName("music-next-start", "mark")
                    .length &&
                (window.performance.mark("music-next-end"),
                window.performance.measure(
                    "performance-music-next",
                    "music-next-start",
                    "music-next-end",
                ),
                window.performance.clearMarks("music-next-start"),
                window.performance.clearMarks("music-next-end")));
        i = t - i;
        this.seekRemaining.textContent = 0 < i ? "-" + formatTime(i) : "---:--";
    },
    handleEvent: function (e) {
        var t,
            i = e.target;
        if (i)
            switch (e.type) {
                case "play":
                    ((this.playStatus = PLAYSTATUS_PLAYING),
                        this.updateRemotePlayStatus(),
                        ModeManager.updatePlayingIcon());
                    break;
                case "pause":
                    (this.endedTimer &&
                        (clearTimeout(this.endedTimer),
                        (this.endedTimer = null)),
                        (this.playStatus = PLAYSTATUS_PAUSED),
                        this.updateRemotePlayStatus(),
                        ModeManager.updatePlayingIcon(),
                        0 <
                            window.performance.getEntriesByName(
                                "music-pause-start",
                                "mark",
                            ).length &&
                            (window.performance.mark("music-pause-end"),
                            window.performance.measure(
                                "performance-music-pause",
                                "music-pause-start",
                                "music-pause-end",
                            ),
                            window.performance.clearMarks("music-pause-start"),
                            window.performance.clearMarks("music-pause-end")));
                    break;
                case "contextmenu":
                    "player-controls-next" === i.id
                        ? this.startFastSeeking(1)
                        : "player-controls-previous" === i.id &&
                          this.startFastSeeking(-1);
                    break;
                case "durationchange":
                case "timeupdate":
                    (this.updateSeekBar(),
                        ("durationchange" !== e.type &&
                            0 !== this.audio.currentTime) ||
                            this.updateRemoteMetadata(),
                        this.audio.currentTime >= this.audio.duration - 1 &&
                            null === this.endedTimer &&
                            ((t =
                                this.audio.duration -
                                this.audio.currentTime +
                                1),
                            (this.endedTimer = setTimeout(() => {
                                this.next(!0);
                            }, 1e3 * t))));
                    break;
                case "ended":
                    this.endedTimer || this.next(!0);
                    break;
                case "visibilitychange":
                    document.hidden
                        ? this.audio.removeEventListener("timeupdate", this)
                        : (this.audio.addEventListener("timeupdate", this),
                          this.updateSeekBar());
                    break;
                case "mozinterruptbegin":
                    ("undefined" != typeof MusicComms &&
                        (MusicComms.mozinterruptbegin = !0),
                        (this.playStatus = INTERRUPT_BEGIN),
                        this.updateRemotePlayStatus());
                    break;
                case "mozinterruptend":
                    ("undefined" != typeof MusicComms &&
                        (MusicComms.mozinterruptbegin = !1),
                        (this.playStatus = PLAYSTATUS_PLAYING),
                        this.updateRemotePlayStatus(),
                        this.unplugResolve && this.unplugResolve());
                    break;
                case "keydown":
                    if (this.isFastSeeking) return void e.preventDefault();
                    switch (e.key) {
                        case "SoftLeft":
                            App.pendingPick
                                ? (this.pause(), ModeManager.pop())
                                : (SubListView.needReset &&
                                      (SubListView.needReset = !1),
                                  SubListView.isInMyPlaylist &&
                                      (SubListView.listIndex = null),
                                  (TabBar.activeTab = 0));
                            break;
                        case "SoftRight":
                            if ("undefined" != typeof App && App.pendingPick) {
                                let i = this.dataSource[this.currentIndex],
                                    s = this.playingBlob;
                                ("video/ogg" === s.type &&
                                    (s = new File([s], s.name, {
                                        type: "audio/ogg",
                                    })),
                                    AlbumArt.getCoverBlob(i).then((e) => {
                                        var t = i.metadata;
                                        (this.stop(),
                                            App.pendingPick.postResult({
                                                type: s.type,
                                                blob: s,
                                                name: t.title || "",
                                                metadata: {
                                                    title: t.title,
                                                    artist: t.artist,
                                                    album: t.album,
                                                    picture: e,
                                                },
                                            }));
                                    }));
                            } else
                                this.noOptions ||
                                    OptionMenu.show(
                                        this.buildOptionMenu(),
                                        () => {
                                            this.view.focus();
                                        },
                                    );
                            break;
                        case "Backspace":
                            if (this.isopenpick)
                                return (
                                    e.preventDefault(),
                                    void this.openPick.postResult({})
                                );
                            (e.preventDefault(),
                                ModeManager.withRefresh
                                    ? ((ModeManager._modeStack = [
                                          MODE_LIST,
                                          MODE_PLAYER,
                                      ]),
                                      ListView.navigator.destroy(),
                                      ListView.clean(),
                                      ModeManager.pop(),
                                      ListView.resetUI())
                                    : ModeManager.prevMode === MODE_SUBLIST &&
                                        SubListView.needReset
                                      ? SubListView.activate(
                                            "list",
                                            SubListView.currentTarget,
                                            null,
                                            null,
                                            "next",
                                            () => {
                                                ((SubListView.needReset = !1),
                                                    ModeManager.pop());
                                            },
                                        )
                                      : ("picker" === ListView.mode &&
                                            this.pause(),
                                        ModeManager.pop()));
                            break;
                        case "Enter":
                        case "HeadsetHook":
                            this.togglePlay();
                            break;
                        case "ArrowUp":
                            (AudioVolumeManager.requestVolumeUp(),
                                e.preventDefault());
                            break;
                        case "ArrowDown":
                            (AudioVolumeManager.requestVolumeDown(),
                                e.preventDefault());
                            break;
                        case "ArrowLeft":
                        case "ArrowRight":
                            this.longPressTimer ||
                                this.isFastSeeking ||
                                (this.longPressTimer = window.setTimeout(() => {
                                    this.startFastSeeking(
                                        "ArrowLeft" === e.key ? -1 : 1,
                                    );
                                }, 500));
                    }
                    break;
                case "keyup":
                    if (
                        (this.longPressTimer &&
                            (window.clearTimeout(this.longPressTimer),
                            (this.longPressTimer = null)),
                        ("ArrowLeft" !== e.key && "ArrowRight" !== e.key) ||
                            !this.isFastSeeking)
                    ) {
                        if (!this.isopenpick && !App.pendingPick) {
                            if (this.stopFastSeekingFlag)
                                return void (this.stopFastSeekingFlag = !1);
                            switch (e.key) {
                                case "ArrowLeft":
                                    this.previous();
                                    break;
                                case "ArrowRight":
                                    this.next();
                            }
                        }
                    } else this.stopFastSeeking();
            }
    },
    togglePlay: function () {
        this.playStatus === PLAYSTATUS_PLAYING
            ? this.pause()
            : this.playStatus === PLAYSTATUS_STOPPED
              ? ((this.dataSource = this.dataSourceBeforeStop),
                this.play(this.indexBeforeStop, !0))
              : isDongleConnect()
                ? playByDongle(this)
                : this.play();
    },
    buildOptionMenu: function () {
        if (this.isopenpick) {
            let e = [];
            return (
                allowSave &&
                    e.push({
                        id: "save",
                        callback: () => {
                            (this.view.focus(), savemusic());
                        },
                    }),
                hasVolumeKey ||
                    e.unshift({
                        id: "opt-volume",
                        callback: () => {
                            (AudioVolumeManager.requestVolumeShow(),
                                this.view.focus());
                        },
                    }),
                e
            );
        }
        var e = {
                id: "opt-repeat" + ["all", "one", "off"][this.repeatOption],
                callback: () => {
                    (this.setRepeat(++this.repeatOption % 3),
                        this.view.focus());
                },
            },
            t = {
                id: "opt-share",
                callback: () => {
                    (this.view.focus(),
                        startActivity(
                            this.dataSource[this.currentIndex],
                            "share",
                        ));
                },
            },
            i = {
                id: "opt-addtoplaylist",
                callback: () => {
                    let e = JSON.parse(
                        JSON.stringify(this.dataSource[this.currentIndex]),
                    );
                    ((e.id = createHash(HASH_NUM)),
                        toPlaylist.source.push(e),
                        (toPlaylist.state = !0),
                        SubListView.activate(
                            "lists",
                            null,
                            null,
                            null,
                            null,
                            () => {
                                ((SubListView.mode = "edit"),
                                    ModeManager.push(MODE_SUBLIST_LIST));
                            },
                        ));
                },
            },
            s = {
                id: "opt-setring",
                callback: () => {
                    (this.view.focus(),
                        startActivity(
                            this.dataSource[this.currentIndex],
                            "set-ringtone",
                        ));
                },
            };
        let a;
        return (
            (a = MainView.bLowMemoryDevice || this.isGhost ? [] : [t, s]),
            a.unshift({
                id: "musicplus-lyrics",
                callback: () => MusicPlusLyricsView.openCurrentSong(),
            }),
            toPlaylist.enabled && !this.isGhost
                ? a.unshift(e, i)
                : a.unshift(e),
            a.unshift({
                id: this.shuffleOption ? "opt-shuffleoff" : "opt-shuffleon",
                callback: () => {
                    (this.setShuffle(!this.shuffleOption), this.view.focus());
                },
            }),
            hasVolumeKey ||
                a.unshift({
                    id: "opt-volume",
                    callback: () => {
                        (AudioVolumeManager.requestVolumeShow(),
                            this.view.focus());
                    },
                }),
            a
        );
    },
};
window.PlayerView = PlayerView;
