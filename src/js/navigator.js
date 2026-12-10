var SimpleNavigationHelper = function (e, t, i, n) {
    ((this.selector = e),
        (this.element = t),
        (this.scrollSelector = i),
        (this.initialFocusIndex = n || 0),
        this.element.addEventListener("keydown", this),
        (this._mutationObserver = new MutationObserver(
            this.refresh.bind(this),
        )),
        this._mutationObserver.observe(this.element, {
            childList: !0,
            subtree: !0,
            attributes: !0,
        }),
        this.element.addEventListener("focus", this));
};
SimpleNavigationHelper.prototype = {
    loopable: !0,
    setFocus: function (e, t) {
        e &&
            ((this._currentFocus = e),
            (this.element.activeElement = e),
            t ||
                (this.scrollIntoView(e),
                this.element.contains(document.activeElement) && e.focus()));
    },
    destroy: function () {
        this.element &&
            (this.element.removeEventListener("keydown", this),
            this.element.removeEventListener("focus", this),
            (this._candidates = []),
            this._mutationObserver.disconnect(),
            (this._currentFocus = null),
            (this.element.activeElement = null),
            (this.element = null));
    },
    updateCandidates: function () {
        this._candidates = Array.from(
            this.element.querySelectorAll(this.selector),
        );
        for (var e = this._candidates.length; e--;)
            this.isHidden(this._candidates[e]) && this._candidates.splice(e, 1);
    },
    isHidden: function (e) {
        let t = !1;
        for (; e !== document.body;) {
            if (getComputedStyle(e) && "none" === getComputedStyle(e).display) {
                t = !0;
                break;
            }
            e = e.parentNode;
        }
        return t;
    },
    isAriaHiddenByAncestor: function () {
        let e = !1,
            t = this.element;
        for (; t !== document.body;) {
            if ("true" === t.getAttribute("aria-hidden")) {
                e = !0;
                break;
            }
            t = t.parentNode;
        }
        return e;
    },
    refresh(e) {
        if (
            "undefined" == typeof SubListView ||
            !SubListView.batchUpdateTimer
        ) {
            let s = !1,
                o = this.initialFocusIndex;
            var t;

            function i(i, n) {
                this._candidates.some((e, t) => {
                    if (e.dataset[i] && e.dataset[i] == n)
                        return (
                            ModeManager.currentMode === MODE_LIST &&
                                (ListView.focusIndex = Number(e.dataset.index)),
                            (s = !0),
                            (o = t),
                            !0
                        );
                });
            }
            (this.updateCandidates(),
                e.forEach((e) => {
                    [].slice.call(e.removedNodes).forEach((e) => {
                        e.contains(this._currentFocus) &&
                            ((s = !0),
                            (o = this.getElementIndex(this._currentFocus)));
                    });
                }),
                ModeManager.dropedMode &&
                    ModeManager.currentMode !== MODE_SUBLIST_LIST &&
                    "undefined" != typeof PlayerView &&
                    ((ModeManager.dropedMode = null),
                    "title" === TabBar.option ||
                    ModeManager.currentMode === MODE_SUBLIST ||
                    ModeManager.currentMode === MODE_SEARCH_FROM_SUBLIST
                        ? "STOPPED" === PlayerView.playStatus
                            ? (t = this._currentFocus.dataset.index) &&
                              Number(t) >= this.initialFocusIndex &&
                              (ModeManager.currentMode === MODE_LIST &&
                                  (ListView.focusIndex = 0),
                              (s = !0),
                              (o = this.initialFocusIndex))
                            : SubListView.isInMyPlaylist
                              ? i.call(this, "id", PlayerView.playSongId)
                              : i.call(
                                    this,
                                    "songName",
                                    PlayerView.playSongName,
                                )
                        : "playlist" === TabBar.option
                          ? ModeManager.currentMode === MODE_LIST &&
                            i.call(
                                this,
                                "index",
                                ListView.currentTarget.dataset.index,
                            )
                          : i.call(
                                this,
                                "keyRange",
                                ListView.currentTarget.dataset.keyRange,
                            )),
                (!s &&
                    ((this._currentFocus &&
                        this._currentFocus !== this.element) ||
                        !this._candidates.length) &&
                    this.element !== document.activeElement) ||
                    ((t =
                        o === this._candidates.length
                            ? this._candidates[this.initialFocusIndex]
                            : this._candidates[o])
                        ? ((this._currentFocus = t),
                          (this.element.activeElement = t))
                        : ((this._currentFocus = this.element),
                          (this.element.activeElement = null))),
                this.element.contains(document.activeElement) &&
                    this._currentFocus !== document.activeElement &&
                    (this.scrollIntoView(this._currentFocus),
                    this._currentFocus.focus()));
        }
    },
    handleEvent: function (e) {
        if ("keydown" === e.type) this.onKeyDown(e);
        else if ("focus" === e.type) {
            if (this._currentFocus && this._currentFocus !== this.element)
                return (
                    this.scrollIntoView(this._currentFocus),
                    void this._currentFocus.focus()
                );
            let e = this.findNext();
            e
                ? (this.scrollIntoView(e),
                  e.focus(),
                  (this._currentFocus = e),
                  (this.element.activeElement = e))
                : ((this._currentFocus = this.element),
                  (this.element.activeElement = null));
        }
    },
    onKeyDown: function (e) {
        let t = null,
            i = !1;
        switch (e.key) {
            case "ArrowDown":
                ((i = !0), (t = this.findNext()));
                break;
            case "ArrowUp":
                ((i = !0), (t = this.findPrev()));
        }
        (t &&
            ((this._currentFocus = t),
            (this.element.activeElement = t),
            this.scrollElement(t),
            requestAnimationFrame(() => {
                t.focus();
            })),
            i && (e.stopPropagation(), e.preventDefault()));
    },
    scrollElement: function (t) {
        if (this._currentFocus.id.includes("search"))
            this.findScrollElement(
                this._candidates[this.initialFocusIndex].parentNode,
            ).scrollTo(0, 0);
        else {
            let e = this.findScrollElement(t.parentNode);
            if (e) {
                if (
                    this._currentFocus !==
                    this._candidates[this.initialFocusIndex]
                ) {
                    var i = t.getBoundingClientRect(),
                        n = e.getBoundingClientRect(),
                        s = i.top,
                        o = n.top,
                        t = i.height,
                        i = n.height,
                        n = e.scrollTop;
                    return s < o
                        ? e.scrollTo(0, n - (o - s))
                        : i - t < s - o
                          ? e.scrollTo(0, n + (s - o - (i - t)))
                          : void 0;
                }
                e.scrollTo(0, 0);
            }
        }
    },
    findScrollElement: function (e) {
        if (e) {
            if (e.classList && e.classList.contains("musicplus-artist-row")) {
                return this.findScrollElement(e.parentNode);
            }
            return "visible" !== window.getComputedStyle(e).overflowY
                ? e
                : this.findScrollElement(e.parentNode);
        }
    },
    scrollIntoView: function (i, n = !1) {
        if (i)
            if (this.scrollSelector) {
                let e = i,
                    t = !1;
                for (; e !== document.body;) {
                    if (e.matches(this.scrollSelector)) {
                        ((t = !0), e.scrollIntoView(!1));
                        break;
                    }
                    e = e.parentNode;
                }
                t || i.scrollIntoView(n);
            } else i.scrollIntoView(n);
    },
    getInitialFocus: function () {
        var e = this._candidates;
        return e.length ? e[this.initialFocusIndex] : null;
    },
    getElementIndex: function (i) {
        let n = this._candidates,
            s = this.initialFocusIndex;
        return (
            n &&
                n.length &&
                i &&
                n.some((e, t) => e === i && ((s = t % n.length), !0)),
            s
        );
    },
    findNext: function (i) {
        if (!this._candidates || !this._candidates.length) return null;
        i = i || document.activeElement;
        let n = this._candidates,
            s = 0;
        return (
            n.some((e, t) => e === i && ((s = (t + 1) % n.length), !0)),
            n[s] || this.loopable ? n[s] || n[this.initialFocusIndex] : null
        );
    },
    findPrev: function (i) {
        i = i || document.activeElement;
        let n = this._candidates;
        if (!n.length) return null;
        let s = null;
        return (
            n.some(
                (e, t) =>
                    e === i &&
                    ((s = (n.length + t - 1) % n.length),
                    this.loopable || 0 !== t || (s = null),
                    !0),
            ),
            n[s] || this.loopable ? n[s] || n[this.initialFocusIndex] : null
        );
    },
};
