(function () {
    if (typeof globalThis === 'undefined') {
        window.globalThis = window;
    }

    function define(target, name, value) {
        if (!target[name]) {
            Object.defineProperty(target, name, {
                value: value,
                writable: true,
                configurable: true
            });
        }
    }

    define(Array.prototype, 'at', function (index) {
        var length = this.length >>> 0;
        var position = Number(index) || 0;
        position = position < 0 ? Math.ceil(position) : Math.floor(position);
        if (position < 0) {
            position += length;
        }
        if (position < 0 || position >= length) {
            return undefined;
        }
        return this[position];
    });

    define(Array.prototype, 'flat', function (depth) {
        var limit = depth === undefined ? 1 : Math.max(0, Math.floor(Number(depth) || 0));
        var result = [];
        function walk(values, level) {
            for (var index = 0; index < values.length; index++) {
                if (!(index in values)) {
                    continue;
                }
                var value = values[index];
                if (level > 0 && Array.isArray(value)) {
                    walk(value, level - 1);
                } else {
                    result.push(value);
                }
            }
        }
        walk(this, limit);
        return result;
    });

    define(Array.prototype, 'flatMap', function (callback, thisArg) {
        return this.map(callback, thisArg).flat(1);
    });

    define(String.prototype, 'padEnd', function (length, pad) {
        var target = Number(length) || 0;
        var text = String(this);
        var filler = pad === undefined ? ' ' : String(pad);
        if (text.length >= target || !filler) {
            return text;
        }
        while (text.length < target) {
            text += filler;
        }
        return text.slice(0, target);
    });

    define(String.prototype, 'padStart', function (length, pad) {
        var target = Number(length) || 0;
        var text = String(this);
        var filler = pad === undefined ? ' ' : String(pad);
        if (text.length >= target || !filler) {
            return text;
        }
        while (text.length < target) {
            text = filler + text;
        }
        return text.slice(text.length - target);
    });

    define(String.prototype, 'replaceAll', function (search, replacement) {
        if (search instanceof RegExp) {
            if (!search.global) {
                throw new TypeError('replaceAll must be called with a global RegExp');
            }
            return this.replace(search, replacement);
        }
        var find = String(search);
        if (!find) {
            return String(this);
        }
        var escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return this.replace(new RegExp(escaped, 'g'), replacement);
    });

    define(Object, 'fromEntries', function (entries) {
        var result = {};
        var iterator = entries[Symbol.iterator]();
        for (var step = iterator.next(); !step.done; step = iterator.next()) {
            result[step.value[0]] = step.value[1];
        }
        return result;
    });

    define(Object, 'values', function (object) {
        return Object.keys(object).map(function (key) {
            return object[key];
        });
    });

    define(Object, 'entries', function (object) {
        return Object.keys(object).map(function (key) {
            return [key, object[key]];
        });
    });

    define(Object, 'getOwnPropertyDescriptors', function (object) {
        var result = {};
        Object.getOwnPropertyNames(object).forEach(function (key) {
            result[key] = Object.getOwnPropertyDescriptor(object, key);
        });
        return result;
    });

    define(Promise.prototype, 'finally', function (callback) {
        return this.then(function (value) {
            return Promise.resolve(callback()).then(function () {
                return value;
            });
        }, function (error) {
            return Promise.resolve(callback()).then(function () {
                throw error;
            });
        });
    });

    define(window, 'queueMicrotask', function (callback) {
        Promise.resolve().then(callback);
    });

    if (!window.TextEncoder) {
        window.TextEncoder = function () {
            this.encoding = 'utf-8';
        };
        window.TextEncoder.prototype.encode = function (value) {
            var text = String(value === undefined ? '' : value);
            var bytes = [];
            for (var index = 0; index < text.length; index++) {
                var code = text.charCodeAt(index);
                if (code < 0x80) {
                    bytes.push(code);
                } else if (code < 0x800) {
                    bytes.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F));
                } else if (code >= 0xD800 && code <= 0xDBFF && index + 1 < text.length) {
                    var next = text.charCodeAt(++index);
                    var point = 0x10000 + ((code - 0xD800) << 10) + (next - 0xDC00);
                    bytes.push(
                        0xF0 | (point >> 18),
                        0x80 | ((point >> 12) & 0x3F),
                        0x80 | ((point >> 6) & 0x3F),
                        0x80 | (point & 0x3F)
                    );
                } else {
                    bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
                }
            }
            return new Uint8Array(bytes);
        };
    }

    if (!window.TextDecoder) {
        window.TextDecoder = function () {
            this.encoding = 'utf-8';
        };
        window.TextDecoder.prototype.decode = function (value) {
            var bytes = value instanceof Uint8Array ? value : new Uint8Array(value || []);
            var text = '';
            for (var index = 0; index < bytes.length; index++) {
                var byte = bytes[index];
                if (byte < 0x80) {
                    text += String.fromCharCode(byte);
                } else if (byte >= 0xC0 && byte < 0xE0 && index + 1 < bytes.length) {
                    text += String.fromCharCode(((byte & 0x1F) << 6) | (bytes[++index] & 0x3F));
                } else if (byte >= 0xE0 && byte < 0xF0 && index + 2 < bytes.length) {
                    text += String.fromCharCode(
                        ((byte & 0x0F) << 12) |
                        ((bytes[++index] & 0x3F) << 6) |
                        (bytes[++index] & 0x3F)
                    );
                } else if (byte >= 0xF0 && byte < 0xF8 && index + 3 < bytes.length) {
                    var point = ((byte & 0x07) << 18) |
                        ((bytes[++index] & 0x3F) << 12) |
                        ((bytes[++index] & 0x3F) << 6) |
                        (bytes[++index] & 0x3F);
                    point -= 0x10000;
                    text += String.fromCharCode(0xD800 + (point >> 10), 0xDC00 + (point & 0x3FF));
                }
            }
            return text;
        };
    }
})();
