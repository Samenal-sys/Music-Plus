let MODE_LIST = 1,
    MODE_LIST_FROM_SUBLIST = 2,
    MODE_SUBLIST = 3,
    MODE_SUBLIST_LIST = 4,
    MODE_SUBLIST_CREATE_LIST = 5,
    MODE_PLAYER = 6,
    MODE_SEARCH_FROM_LIST = 7,
    MODE_SEARCH_FROM_LIST_PICK = 8,
    MODE_SEARCH_FROM_SUBLIST = 9,
    MODE_PICKER = 10;
var ModeManager = {
    _modeStack: [],
    playerTitle: null,
    dropedMode: null,
    withRefresh: !1,
    get currentMode() {
        return this._modeStack[this._modeStack.length - 1];
    },
    get prevMode() {
        return 2 <= this._modeStack.length
            ? this._modeStack[this._modeStack.length - 2]
            : void 0;
    },
    start: function (e, t) {
        ((this._modeStack = [e]), this._updateMode(t));
    },
    setListMode: function (e) {
        this._modeStack = [e];
        e = this.currentMode;
        let t = [
            "list-mode",
            "list-from-sublist-mode",
            "sublist-mode",
            "sublist-list-mode",
            "sublist-create-list-mode",
            "player-mode",
            "search-from-list-mode",
            "search-from-list-pick-mode",
            "search-from-sublist-mode",
            "picker-mode",
        ];
        (t.forEach((e) => {
            document.body.classList.remove(e);
        }),
            document.body.classList.add(t[e - 1]));
    },
    clearState: function () {
        (ListView.needReset && ListView.resetUI(),
            "edit" === ListView.mode &&
                (ListView.toggleAll("deselectAll"), (ListView.mode = "normal")),
            "edit" === SubListView.mode &&
                (ListView.toggleAll("deselectAll"),
                (SubListView.mode = "normal")),
            toPlaylist.state &&
                ((toPlaylist.state = !1), (toPlaylist.source = [])));
    },
    push: function (e, t) {
        ((this.dropedMode = null),
            this._modeStack.push(e),
            this._updateMode(t));
    },
    pop: function () {
        this._modeStack.length <= 1 ||
            (OptionMenu.isActive() && OptionMenu.cancel(),
            (this.dropedMode = this._modeStack.pop()),
            this._updateMode());
    },
    updateTitle: function () {
        (this.currentMode !== MODE_LIST &&
            this.currentMode !== MODE_SEARCH_FROM_LIST) ||
            TitleBar.updateById("music");
    },
    playWithInit: function (t) {
        if (isDongleConnect()) {
            const i = musicdb.enumerate("metadata.title", null, "next", (e) => {
                e &&
                    (musicdb.cancelEnumeration(i),
                    playByDongle({
                        source: [e],
                        focusIndex: 0,
                    }));
            });
        } else
            ModeManager.push(MODE_PLAYER, () => {
                0 === PlayerView.dataSource.length &&
                    musicdb.getAll((e) => {
                        (e.sort((e, t) =>
                            e.metadata.title < t.metadata.title ? -1 : 1,
                        ),
                            (App.knownSongs = e),
                            PlayerView.setSourceType(TYPE_MIX),
                            (PlayerView.dataSource = App.knownSongs),
                            PlayerView.setDBInfo({
                                key: "metadata.title",
                                range: null,
                                direction: "next",
                                option: "title",
                                count: App.knownSongs.length,
                            }),
                            PlayerView.play(0, null, t));
                    });
            });
    },
    updatePlayingIcon: function () {
        this.currentMode === MODE_LIST
            ? ListView.updatePlayingIcon()
            : this.currentMode === MODE_SUBLIST &&
              SubListView.updatePlayingIcon(SubListView.isInMyPlaylist);
    },
    _updateMode: function (e) {
        var t = this.currentMode,
            i = "undefined" != typeof PlayerView;
        let s = document.querySelector('meta[name="theme-color"]');
        (this.updateTitle(),
            t === MODE_LIST &&
                "title" === TabBar.option &&
                this.dropedMode &&
                !this.withRefresh &&
                ListView.isNeedLoadNearestNodes());
        let o = [
            "list-mode",
            "list-from-sublist-mode",
            "sublist-mode",
            "sublist-list-mode",
            "sublist-create-list-mode",
            "player-mode",
            "search-from-list-mode",
            "search-from-list-pick-mode",
            "search-from-sublist-mode",
            "picker-mode",
        ];
        if (
            (o.forEach((e) => {
                document.body.classList.remove(e);
            }),
            document.body.classList.add(o[t - 1]),
            App.pendingPick &&
                (document.body.classList.add("picker-mode"),
                ListView.view.focus()),
            t === MODE_PLAYER)
        ) {
            s.setAttribute("content", "");
            var d = document.getElementById("views-player");
            (d.classList.remove("hidden"),
                OptionMenu.isActive() ||
                    setTimeout(() => {
                        document.hidden
                            ? SoftKeyStore.store(
                                  SoftKeyStore.registeredDOMMap.get(d).keys,
                              )
                            : d.focus();
                    }),
                LazyLoader.load("js/ui/views/player_view.js", () => {
                    (i || PlayerView.init(), e && e());
                }));
        } else {
            switch (
                ("" === s.getAttribute("content") &&
                    s.setAttribute("content", "rgb(255, 255, 255)"),
                t)
            ) {
                case MODE_LIST:
                    ((ListView.searchInput.value = ""),
                        SearchView.searchListView.classList.add("hidden"),
                        ListView.anchor.classList.remove("hidden"),
                        (SubListView.playlistL10nId = null),
                        (SubListView.listNeedReset = !1),
                        (SubListView.needReset = !1),
                        (SubListView.listIndex = null),
                        (SubListView.indexBeforeDelete = 0),
                        "title" === TabBar.option &&
                            this.dropedMode &&
                            (ListView.updatePlayingIcon(),
                            this.dropedMode === MODE_SEARCH_FROM_LIST &&
                                ListView.updateSelectedItems()),
                        setTimeout(() => {
                            (ListView.isFocusingInput &&
                                "playlist" !== TabBar.option) ||
                                ListView.view.focus();
                        }));
                    break;
                case MODE_LIST_FROM_SUBLIST:
                    ((ListView.searchInput.value = ""),
                        SearchView.searchListView.classList.add("hidden"),
                        ListView.anchor.classList.remove("hidden"),
                        ListView.updatePlayingIcon(),
                        ListView.updateSelectedItems(),
                        setTimeout(() => {
                            ListView.isFocusingInput || ListView.view.focus();
                        }));
                    break;
                case MODE_SUBLIST:
                    (SubListView.view.classList.remove("hidden"),
                        SubListView.viewController(
                            MODE_SUBLIST,
                            SubListView.playlistL10nId
                                ? {
                                      playlistL10nId:
                                          SubListView.playlistL10nId,
                                  }
                                : void 0,
                        ),
                        SubListView.updatePlayingIcon(
                            SubListView.isInMyPlaylist,
                        ),
                        SubListView.updateSelectedItems(),
                        setTimeout(() => {
                            SubListView.batchUpdateTimer ||
                                SubListView.isFocusingInput ||
                                SubListView.view.focus();
                        }));
                    break;
                case MODE_SUBLIST_LIST:
                    (SubListView.view.classList.remove("hidden"),
                        SubListView.viewController(MODE_SUBLIST_LIST, {
                            playlistL10nId: PLAYLIST,
                        }),
                        SubListView.updateSelectedItems(),
                        setTimeout(() => SubListView.view.focus()));
                    break;
                case MODE_SUBLIST_CREATE_LIST:
                    (SubListView.view.classList.remove("hidden"),
                        SubListView.viewController(MODE_SUBLIST_CREATE_LIST),
                        setTimeout(() => SubListView.view.focus()));
                    break;
                case MODE_SEARCH_FROM_LIST:
                case MODE_SEARCH_FROM_LIST_PICK:
                    (SearchView.searchListView.classList.remove("hidden"),
                        ListView.anchor.classList.add("hidden"),
                        setTimeout(() => {
                            (ListView.isFocusingInput &&
                                "playlist" !== TabBar.option) ||
                                ListView.view.focus();
                        }));
                    break;
                case MODE_SEARCH_FROM_SUBLIST:
                    (SubListView.viewController(
                        MODE_SEARCH_FROM_SUBLIST,
                        SubListView.playlistL10nId
                            ? {
                                  playlistL10nId: SubListView.playlistL10nId,
                              }
                            : void 0,
                    ),
                        setTimeout(() => {
                            SubListView.isFocusingInput ||
                                SubListView.view.focus();
                        }));
            }
            (document.getElementById("views-player").classList.add("hidden"),
                e && e());
        }
    },
};
