function MusicSoftKeyStore() {}
MusicSoftKeyStore.prototype = {
    start: function () {
        ((this.registeredDOMMap = new Map()),
            (this.els = {}),
            ["left", "center", "right"].forEach((t) => {
                this.els[t] = document.getElementById(`software-keys-${t}`);
            }));
    },
    register: function (t, e) {
        var s = this.registeredDOMMap.get(e),
            i = this;
        s
            ? s.updateKeys(t)
            : ((s = {
                  start: function () {
                      (e.addEventListener("focus", this, !0),
                          this.updateKeys(t));
                  },
                  stop: function () {
                      e.removeEventListener("focus", this, !0);
                  },
                  handleEvent: function () {
                      this.check();
                  },
                  check: function () {
                      var t;
                      (document.activeElement !== e &&
                          !e.contains(document.activeElement)) ||
                          ((t = i.recount()), i.store(t));
                  },
                  updateKeys: function (t) {
                      ((this.keys = t), this.check());
                  },
              }),
              this.registeredDOMMap.set(e, s),
              s.start());
    },
    generateKeysInfo: function (t) {
        var e,
            s = [];
        for (e in t) {
            var i = {};
            switch (e) {
                case "left":
                    i.code = "SoftLeft";
                    break;
                case "center":
                    i.code = "Enter";
                    break;
                case "right":
                    i.code = "SoftRight";
            }
            var n =
                (t[e] &&
                    !t[e].startsWith("icon=") &&
                    window.api.l10n.get(t[e])) ||
                t[e];
            ((i.options = {
                name: n,
            }),
                s.push(i));
        }
        return s;
    },
    registerSoftkeys: function (t) {
        t = this.generateKeysInfo(t);
        t.length && window.registerSoftkeys && window.registerSoftkeys(t);
    },
    store: function (e) {
        (this.registerSoftkeys(e),
            ["left", "right", "center"].forEach((t) => {
                (e[t] || (e[t] = ""),
                    (this.els[t].textContent = ""),
                    e[t].startsWith("icon=")
                        ? ((this.els[t].dataset.l10nId = ""),
                          (this.els[t].dataset.icon = e[t].replace(
                              "icon=",
                              "",
                          )))
                        : ((this.els[t].dataset.icon = ""),
                          (this.els[t].dataset.l10nId = e[t])));
            }));
    },
    recount: function () {
        for (
            var t = {}, e = document.activeElement;
            e && e !== document.body;
        ) {
            var s = this.registeredDOMMap.get(e);
            if (s) {
                var i,
                    n = s.keys;
                for (i in n) i in t || (t[i] = n[i]);
            }
            e = e.parentNode;
        }
        return t;
    },
    unregister: function (t) {
        var e = this.registeredDOMMap.get(t);
        e &&
            (e.stop(),
            this.registeredDOMMap.delete(t),
            this.store(this.recount()));
    },
};
var SoftKeyStore = new MusicSoftKeyStore();
SoftKeyStore.start();
