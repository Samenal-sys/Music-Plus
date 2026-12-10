var _optionMenu = function () {
    ((this.options = []),
        (this.element = document.querySelector(".option-menu-container")),
        (this.content = document.querySelector(
            ".option-menu-container .content",
        )));
};
_optionMenu.prototype = {
    init: function () {
        ((this.onKeyDown = this.onKeyDown.bind(this)),
            this.element.addEventListener("keydown", this.onKeyDown),
            (this.navigator = new SimpleNavigationHelper(
                ".menu-item",
                this.element,
            )),
            this.updateSoftKeys());
    },
    updateSoftKeys: function () {
        SoftKeyStore.register(
            {
                left: "",
                center: "select",
                right: "",
            },
            this.element,
        );
    },
    isActive: function () {
        return !this.element.classList.contains("hidden");
    },
    show: function (t, e) {
        (t && this.buildOptions(t),
            (this.cancelCallback = e),
            this.element.classList.remove("hidden"),
            this.element.focus());
    },
    buildOptions: function (t) {
        var o = document.createDocumentFragment();
        ((this.content.innerHTML = ""),
            (this.options = t),
            this.options.forEach((t, e) => {
                var n = document.createElement("div");
                ((n.className = "menu-item p-pri"),
                    n.setAttribute("tabindex", "-1"),
                    n.setAttribute("data-index", e));
                var i = document.createElement("div");
                ((i.className = "content"),
                    t.label
                        ? (i.textContent = t.label)
                        : (i.setAttribute("data-l10n-id", t.id || ""),
                          i.setAttribute("data-l10n-args", t.l10nArgs || null)),
                    i.setAttribute("role", "menuitem"),
                    0 === e &&
                        ((i.id = "option-menu-first-item"),
                        i.setAttribute(
                            "aria-labelledby",
                            "option-menu-header option-menu-first-item",
                        )),
                    n.appendChild(i),
                    o.appendChild(n));
            }),
            this.content.appendChild(o));
    },
    hide: function () {
        this.element.classList.add("hidden");
    },
    cancel: function () {
        (this.hide(), this.cancelCallback && this.cancelCallback());
    },
    onKeyDown(t) {
        switch (t.key) {
            case "Enter": {
                const restore = this.cancelCallback;
                (t.stopPropagation(), t.preventDefault(), this.hide());
                const option = this.options[+t.target.dataset.index];
                option && option.callback && option.callback();
                if (this.element.classList.contains("hidden") && restore) {
                    this.cancelCallback = null;
                    restore();
                }
                break;
            }
            case "Backspace":
                (t.stopPropagation(), t.preventDefault(), this.cancel());
        }
    },
};
var OptionMenu = new _optionMenu();
OptionMenu.init();
