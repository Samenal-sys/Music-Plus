/* Offline metadata and lyrics cache. It never stores audio automatically. */
var MusicPlusCache = {
    databaseName: 'musicplus-offline-cache',
    databaseVersion: 1,
    _databasePromise: null,

    open: function () {
        if (this._databasePromise) {
            return this._databasePromise;
        }
        this._databasePromise = new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                reject(new Error('IndexedDB is unavailable on this device'));
                return;
            }
            const request = window.indexedDB.open(this.databaseName, this.databaseVersion);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('metadata')) {
                    db.createObjectStore('metadata', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('lyrics')) {
                    db.createObjectStore('lyrics', { keyPath: 'id' });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error('Could not open cache'));
        });
        return this._databasePromise;
    },

    get: function (storeName, id) {
        return this.open().then(db => new Promise((resolve, reject) => {
            const request = db.transaction(storeName, 'readonly').objectStore(storeName).get(id);
            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        }));
    },

    put: function (storeName, value) {
        return this.open().then(db => new Promise((resolve, reject) => {
            const request = db.transaction(storeName, 'readwrite').objectStore(storeName).put(value);
            request.onsuccess = () => resolve(value);
            request.onerror = () => reject(request.error);
        }));
    },

    all: function (storeName) {
        return this.open().then(db => new Promise((resolve, reject) => {
            const results = [];
            const request = db.transaction(storeName, 'readonly').objectStore(storeName).openCursor();
            request.onsuccess = () => {
                const cursor = request.result;
                if (cursor) {
                    results.push(cursor.value);
                    cursor.continue();
                } else {
                    resolve(results);
                }
            };
            request.onerror = () => reject(request.error);
        }));
    },

    searchMetadata: function (query) {
        const needle = String(query || '').toLocaleLowerCase();
        if (!needle) {
            return Promise.resolve([]);
        }
        return this.all('metadata').then(items => items.filter(item => {
            if (String(item.id || '').indexOf('file:') !== 0) {
                return false;
            }
            const haystack = [item.title, item.artist, item.album, item.name].join(' ').toLocaleLowerCase();
            return haystack.indexOf(needle) !== -1;
        }));
    },

    clear: function () {
        return this.open().then(db => new Promise((resolve, reject) => {
            const transaction = db.transaction(['metadata', 'lyrics'], 'readwrite');
            transaction.objectStore('metadata').clear();
            transaction.objectStore('lyrics').clear();
            transaction.oncomplete = resolve;
            transaction.onerror = () => reject(transaction.error);
        }));
    }
};
