var MusicPlusSettings = {
    key: 'musicplus.settings.v1',
    defaults: {
        downloadLocation: 'auto',
        cacheMetadata: true,
        notifyOnComplete: true
    },

    read: function () {
        try {
            return Object.assign({}, this.defaults, JSON.parse(localStorage.getItem(this.key) || '{}'));
        } catch (error) {
            return Object.assign({}, this.defaults);
        }
    },

    write: function (changes) {
        const next = Object.assign({}, this.read(), changes);
        localStorage.setItem(this.key, JSON.stringify(next));
        return next;
    }
};

var MusicPlusStorage = {
    safeName: function (value) {
        return String(value || 'Unknown').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'Unknown';
    },

    isNotFoundError: function (error) {
        return !!error && (error.name === 'NotFoundError' || error.name === 'NOT_FOUND_ERR' ||
            /notfound/i.test(String(error.message || '')));
    },

    locations: function () {
        const found = [{ id: 'internal', label: 'Internal storage', storage: this.getInternalStorage() }];
        const cards = this.getSdCards();
        if (cards.length) {
            found.push({ id: 'sdcard', label: 'SD card', storage: cards[0] });
        }
        return found.filter(location => location.storage);
    },

    getInternalStorage: function () {
        try {
            return navigator.b2g && navigator.b2g.getDeviceStorage('music');
        } catch (error) {
            return null;
        }
    },

    getSdCards: function () {
        try {
            if (!navigator.b2g) {
                return [];
            }
            const internal = this.getInternalStorage();
            const internalName = internal && internal.storageName;
            return navigator.b2g.getDeviceStorages('music').filter(storage =>
                !internalName || storage.storageName !== internalName
            );
        } catch (error) {
            return [];
        }
    },

    selectedLocation: function () {
        const locations = this.locations();
        const selected = MusicPlusSettings.read().downloadLocation;
        if (selected === 'sdcard') {
            return locations.find(item => item.id === 'sdcard') || null;
        }
        if (selected === 'internal') {
            return locations.find(item => item.id === 'internal') || null;
        }
        return locations.find(item => item.id === 'sdcard') || locations[0] || null;
    },

    save: function (blob, metadata) {
        const location = this.selectedLocation();
        if (!location) {
            return Promise.reject(new Error('No writable music storage is available'));
        }
        const artist = this.safeName(metadata.artist || 'Unknown Artist');
        const title = this.safeName(metadata.title || 'Unknown Title');
        const extension = this.extensionFor(blob.type);
        const filename = artist + ' - ' + title + extension;
        return this.addUnique(location.storage, blob, 'Music/' + filename, location.id, 0);
    },

    saveArtwork: function (url, metadata) {
        if (!url || !navigator.b2g) {
            return Promise.resolve(null);
        }
        let music;
        let pictures;
        try {
            music = this.selectedLocation();
            const stores = navigator.b2g.getDeviceStorages('pictures') || [];
            pictures = stores.find(storage => music && storage.storageName === music.storage.storageName) ||
                navigator.b2g.getDeviceStorage('pictures');
        } catch (error) {
            return Promise.resolve(null);
        }
        if (!pictures) {
            return Promise.resolve(null);
        }
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest({ mozSystem: true });
            xhr.open('GET', url, true);
            xhr.responseType = 'blob';
            xhr.timeout = 20000;
            xhr.onload = () => {
                if (xhr.status < 200 || xhr.status >= 300 || !xhr.response) {
                    reject(new Error('Could not download album art'));
                    return;
                }
                resolve(xhr.response);
            };
            xhr.onerror = () => reject(new Error('Could not reach album art server'));
            xhr.ontimeout = () => reject(new Error('Album art request timed out'));
            xhr.send();
        }).then(blob => {
            const extension = blob.type === 'image/png' ? '.png' : '.jpg';
            const name = 'MusicPlus-' + this.safeName((metadata.artist || '') + '-' + (metadata.album || metadata.title)) + extension;
            return this.addUnique(pictures, blob, name, 'pictures', 0).then(saved => ({
                flavor: 'external',
                filename: saved.path
            }));
        });
    },

    addUnique: function (storage, blob, path, locationId, attempt) {
        const dot = path.lastIndexOf('.');
        const suffix = attempt ? ' (' + (attempt + 1) + ')' : '';
        const candidate = attempt ? path.slice(0, dot) + suffix + path.slice(dot) : path;
        return new Promise((resolve, reject) => {
            const check = storage.get(candidate);
            check.onsuccess = () => resolve(this.addUnique(storage, blob, path, locationId, attempt + 1));
            check.onerror = () => {
                if (check.error && !this.isNotFoundError(check.error)) {
                    reject(check.error);
                    return;
                }
                const request = storage.addNamed(blob, candidate);
                request.onsuccess = () => resolve({ path: candidate, location: locationId, storage });
                request.onerror = () => reject(request.error || new Error('Could not save downloaded audio'));
            };
        });
    },

    extensionFor: function (mimeType) {
        const extensions = {
            'audio/mp4': '.m4a',
            'audio/aac': '.aac',
            'audio/mpeg': '.mp3',
            'audio/ogg': '.ogg',
            'audio/webm': '.webm',
            'audio/flac': '.flac'
        };
        return extensions[mimeType] || '.audio';
    }
};


var MusicPlusNotifications = {
    icon: function () {
        try {
            return new URL('style/icons/music_56.png', window.location.href).href;
        } catch (error) {
            return 'style/icons/music_56.png';
        }
    },

    requestPermission: function () {
        if (typeof Notification === 'undefined') {
            return Promise.resolve('unsupported');
        }
        if (Notification.permission !== 'default') {
            return Promise.resolve(Notification.permission);
        }
        return new Promise(function (resolve) {
            try {
                const result = Notification.requestPermission(function (permission) {
                    resolve(permission || Notification.permission);
                });
                if (result && typeof result.then === 'function') {
                    result.then(resolve, function () {
                        resolve(Notification.permission);
                    });
                }
            } catch (error) {
                resolve(Notification.permission);
            }
        });
    },

    show: function (title, body, tag) {
        if (!MusicPlusSettings.read().notifyOnComplete || typeof Notification === 'undefined') {
            return Promise.resolve(false);
        }
        return this.requestPermission().then(function (permission) {
            if (permission !== 'granted') {
                return false;
            }
            try {
                const notification = new Notification(title, {
                    body: body,
                    icon: MusicPlusNotifications.icon(),
                    tag: tag || 'musicplus-download'
                });
                notification.onclick = function () {
                    try {
                        window.focus();
                        notification.close();
                    } catch (error) {}
                };
                setTimeout(function () {
                    try {
                        notification.close();
                    } catch (error) {}
                }, 7000);
                return true;
            } catch (error) {
                console.warn('Music+ notification failed', error);
                return false;
            }
        });
    }
};

window.MusicPlusNotifications = MusicPlusNotifications;
