var MusicPlusSettingsView = {
    init: function () {
        this.view = document.getElementById('musicplus-settings-view');
        this.storageRow = document.getElementById('musicplus-storage-setting');
        this.notifyRow = document.getElementById('musicplus-notify-setting');
        this.rescanRow = document.getElementById('musicplus-rescan-library');
        this.cacheRow = document.getElementById('musicplus-cache-setting');
        this.clearRow = document.getElementById('musicplus-clear-cache');
        this.storageValue = document.getElementById('musicplus-storage-value');
        this.notifyValue = document.getElementById('musicplus-notify-value');
        this.rescanDetail = document.getElementById('musicplus-rescan-detail');
        this.clearDetail = document.getElementById('musicplus-clear-detail');
        this.view.addEventListener('keydown', this);
        this.navigator = new SimpleNavigationHelper('.focusable', this.view, null, 0);
        this.update();
    },

    open: function () {
        if (!this.view) {
            this.init();
        }
        [
            'region-views', 'i-region-views', 'icecast-favorites-view', 'about-icecast-views',
            'musicplus-youtube-view', 'musicplus-lyrics-view'
        ].forEach(id => document.getElementById(id).classList.add('hidden'));
        this.view.classList.remove('hidden');
        MainView.view.parentElement.classList.add('hidden');
        TitleBar.updateByContent('Music+ Settings');
        SoftKeyStore.register({ left: 'opt-back', center: 'select', right: '' }, this.view);
        this.navigator.refresh([]);
        this.navigator.setFocus(
            this.storageRow.classList.contains('focusable') ? this.storageRow : this.rescanRow,
            true
        );
        this.view.focus();
    },

    update: function () {
        const current = MusicPlusSettings.read().downloadLocation;
        const locations = MusicPlusStorage.locations();
        const hasChoices = locations.length > 1;
        const labels = {
            auto: locations.some(location => location.id === 'sdcard') ? 'Auto SD' : 'Phone',
            sdcard: 'SD card',
            internal: 'Phone'
        };
        this.storageValue.textContent = labels[current] || labels.auto;
        this.notifyValue.textContent = MusicPlusSettings.read().notifyOnComplete ? 'On' : 'Off';
        this.storageRow.classList.toggle('disabled', !hasChoices);
        this.storageRow.classList.toggle('focusable', hasChoices);
        this.storageRow.setAttribute('aria-disabled', hasChoices ? 'false' : 'true');
        this.navigator && this.navigator.refresh([]);
    },

    cycleStorage: function () {
        const locations = MusicPlusStorage.locations();
        if (locations.length < 2) {
            return;
        }
        const available = ['auto'].concat(locations.map(location => location.id));
        const current = MusicPlusSettings.read().downloadLocation;
        const index = available.indexOf(current);
        const next = available[(index + 1) % available.length];
        MusicPlusSettings.write({ downloadLocation: next });
        this.update();
    },

    toggleNotifications: function () {
        const enabled = !MusicPlusSettings.read().notifyOnComplete;
        MusicPlusSettings.write({ notifyOnComplete: enabled });
        if (enabled && window.MusicPlusNotifications) {
            MusicPlusNotifications.requestPermission();
        }
        this.update();
    },

    rescanLibrary: function () {
        if (typeof musicdb === 'undefined' || !musicdb || typeof musicdb.scan !== 'function' ||
            typeof MediaDB === 'undefined' || musicdb.state !== MediaDB.READY) {
            this.rescanDetail.textContent = 'Open Local Music once to start the library.';
            return;
        }
        this.rescanDetail.textContent = 'Scanning for songs…';
        let finished = false;
        const previousOnScanEnd = musicdb.onscanend;
        const done = () => {
            if (finished) {
                return;
            }
            finished = true;
            window.musicplusNeedsLibraryScan = false;
            musicdb.onscanend = previousOnScanEnd;
            this.rescanDetail.textContent = 'Library refreshed. Check Local Music.';
            setTimeout(() => {
                this.rescanDetail.textContent = 'Scan for downloaded songs.';
            }, 2500);
        };
        musicdb.onscanend = function (event) {
            if (previousOnScanEnd) {
                previousOnScanEnd.call(this, event);
            }
            done();
        };
        musicdb.active = false;
        musicdb.scan();
        setTimeout(done, 12000);
    },

    clearCache: function () {
        this.clearDetail.textContent = 'Clearing…';
        MusicPlusCache.clear().then(() => {
            this.update();
            this.clearDetail.textContent = 'Saved details and lyrics cleared.';
            setTimeout(() => {
                this.clearDetail.textContent = 'Downloaded audio files are kept.';
            }, 1800);
        }).catch(error => {
            this.clearDetail.textContent = 'Cache unavailable.';
            console.error('Music+ cache clear failed', error);
        });
    },

    close: function () {
        this.view.classList.add('hidden');
        MainView.view.parentElement.classList.remove('hidden');
        MainView.activate();
    },

    handleEvent: function (event) {
        if (event.type !== 'keydown') {
            return;
        }
        const row = event.target.closest ? event.target.closest('.musicplus-setting-row') : event.target;
        switch (event.key) {
            case 'Enter':
                if (row === this.storageRow) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.cycleStorage();
                } else if (row === this.notifyRow) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.toggleNotifications();
                } else if (row === this.rescanRow) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.rescanLibrary();
                } else if (row === this.clearRow) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.clearCache();
                }
                break;
            case 'Backspace':
            case 'SoftLeft':
                event.preventDefault();
                this.close();
                break;
        }
    }
};

window.MusicPlusSettingsView = MusicPlusSettingsView;
