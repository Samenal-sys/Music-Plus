function _dialog() {
    ((this.element = document.querySelector(".dialog-container")),
        (this.content = document.querySelectorAll(
            ".dialog-container .content",
        )[0]),
        (this.contentSecond = document.querySelectorAll(
            ".dialog-container .content",
        )[1]),
        (this.header = document.querySelector("#dialog-header")),
        (this.inputHtml = `<input id="dialog-content-input"
                           class="focusable p-pri"
                           x-inputmode="verbatim"
                           maxlength="40"
                           aria-labelledby="dialog-header"
                           type="text">`));
}
_dialog.prototype = {
    init: function () {
        ((this.onKeyDown = this.onKeyDown.bind(this)),
            this.element.addEventListener("keydown", this.onKeyDown),
            this.updateSoftKeys());
    },
    updateSoftKeys: function (t) {
        "input" === t
            ? SoftKeyStore.register(
                  {
                      left: "cancel",
                      center: "",
                      right: "ok",
                  },
                  this.element,
              )
            : "hint" === t
              ? SoftKeyStore.register(
                    {
                        left: "",
                        center: "ok",
                        right: "",
                    },
                    this.element,
                )
              : /^goto-.*/.test(t)
                ? SoftKeyStore.register(
                      {
                          left: "cancel",
                          center: "",
                          right: t.substring(5),
                      },
                      this.element,
                  )
                : "cancelAndOk" === this.type
                  ? SoftKeyStore.register(
                        {
                            left: "cancel",
                            center: "ok",
                            right: "",
                        },
                        this.element,
                    )
                  : SoftKeyStore.register(
                        {
                            left: "cancel",
                            center: "",
                            right: "delete",
                        },
                        this.element,
                    );
    },
    show: function (t, e, n, i, s = {}) {
        var {
            headerl10nId: o,
            type: a,
            primaryValue: c,
            secondValue: s = "",
        } = s;
        ((this.cancelCallback = n),
            (this.confirmCallback = i),
            (this.inputBox = null),
            this.header.classList.remove("rename-text"),
            (this.type = a),
            t && (this.content.dataset.l10nId = t),
            e && (this.content.dataset.l10nArgs = JSON.stringify(e)),
            (this.contentSecond.dataset.l10nId = s),
            this.contentSecond.classList.toggle("hidden", !s),
            o
                ? "rename" === (this.header.dataset.l10nId = o) &&
                  this.header.classList.add("rename-text")
                : (this.header.dataset.l10nId = "confirmation-title"),
            this.updateSoftKeys(a),
            this.element.classList.remove("hidden"),
            document.hidden
                ? SoftKeyStore.store(
                      SoftKeyStore.registeredDOMMap.get(this.element).keys,
                  )
                : this.element.focus(),
            "input" === a &&
                ((this.content.dataset.l10nId = ""),
                (this.content.innerHTML = this.inputHtml),
                (this.inputBox = document.getElementById(
                    "dialog-content-input",
                )),
                (this.inputBox.value = c || ""),
                this.inputBox.focus(),
                this.inputBox.setSelectionRange(
                    0,
                    this.inputBox.value.length,
                )));
    },
    hide: function () {
        this.element.classList.add("hidden");
    },
    cancel: function () {
        (this.hide(), this.cancelCallback && this.cancelCallback());
    },
    confirm: function () {
        (this.hide(), this.confirmCallback && this.confirmCallback());
    },
    isActive: function () {
        return !this.element.classList.contains("hidden");
    },
    onKeyDown(t) {
        switch (t.key) {
            case "Enter":
                ("hint" !== this.type && "cancelAndOk" !== this.type) ||
                    this.confirm();
                break;
            case "SoftLeft":
                if ("hint" === this.type) return;
                this.cancel();
                break;
            case "Backspace":
                (t.stopPropagation(), t.preventDefault(), this.cancel());
                break;
            case "SoftRight":
                if (
                    (this.inputBox && "" === this.inputBox.value.trim()) ||
                    "hint" === this.type
                )
                    return;
                this.confirm();
        }
    },
};
var Dialog = new _dialog();
Dialog.init();
