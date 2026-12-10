/*
 * Adapter contract for the bundled LuanRT YouTube.js provider:
 *
 *   window.MusicPlusYtmProvider.search(query) -> Promise<items[]>
 *   window.MusicPlusYtmProvider.browse(item)  -> Promise<items[]>
 *   window.MusicPlusYtmProvider.download(track) -> Promise<Blob | {blob, metadata}>
 *
 * Items use { id, title, artist, album, type: 'track'|'album'|'artist' }.
 * The provider is deliberately separate because YouTube stream resolution
 * changes frequently. See ytm_provider.js for the bundled implementation.
 */
var MusicPlusYouTubeView = {
    init: function () {
        this.view = document.getElementById('musicplus-youtube-view');
        this.input = document.getElementById('musicplus-youtube-query');
        this.status = document.getElementById('musicplus-youtube-status');
        this.results = document.getElementById('musicplus-youtube-results');
        this.empty = document.getElementById('musicplus-youtube-empty');
        this.emptyTitle = document.getElementById('musicplus-youtube-empty-title');
        this.emptyHint = document.getElementById('musicplus-youtube-empty-hint');
        this.csvInput = document.getElementById('musicplus-csv-file');
        this.sortMode = 'relevance';
        this.typeFilter = 'all';
        this.allItems = [];
        this.searchGeneration = 0;
        this.history = [];
        this.pageKind = 'results';
        this.artistPage = null;
        this.csvInput.addEventListener('change', this.onCsvChosen.bind(this));
        this.view.addEventListener('keydown', this);
        this.navigator = new SimpleNavigationHelper('.focusable', this.view, null, 0);
    },

    open: function () {
        if (!this.view) {
            this.init();
        }
        this.previousFocus = document.activeElement;
        this.history = [];
        this.pageKind = 'results';
        this.artistPage = null;
        this.hideOtherViews();
        this.view.classList.remove('hidden');
        TitleBar.updateByContent('YouTube Music');
        SoftKeyStore.register({ left: 'opt-back', center: 'search', right: 'options' }, this.view);
        this.input.focus();
        this.search(this.input.value || '');
    },

    hideOtherViews: function () {
        [
            'main-view', 'region-views', 'i-region-views', 'icecast-favorites-view',
            'about-icecast-views', 'musicplus-settings-view', 'musicplus-lyrics-view'
        ].forEach(id => document.getElementById(id).classList.add('hidden'));
    },

    close: function () {
        this.view.classList.add('hidden');
        MainView.view.parentElement.classList.remove('hidden');
        MainView.activate();
        this.history = [];
        this.pageKind = 'results';
        this.artistPage = null;
        this.clearResults();
    },

    provider: function () {
        return window.MusicPlusYtmProvider || null;
    },

    search: function (query) {
        const term = String(query || '').trim();
        const generation = ++this.searchGeneration;
        this.history = [];
        this.pageKind = 'results';
        this.artistPage = null;
        if (!term) {
            this.allItems = [];
            this.render([], 'Songs · Albums · Artists');
            return Promise.resolve([]);
        }
        const provider = this.provider();
        if (!provider || typeof provider.search !== 'function' || !term) {
            return MusicPlusCache.searchMetadata(term).then(cached => {
                this.render(cached, cached.length ? cached.length + ' saved downloads' : 'Offline search');
            }).catch(() => {
                this.render([], 'Offline search unavailable');
            });
        }

        this.status.textContent = 'Searching YouTube Music…';
        return Promise.resolve(provider.search(term)).then(items => {
            if (generation !== this.searchGeneration) {
                return [];
            }
            const normalized = (items || []).map(item => this.normalize(item));
            this.allItems = this.rankItems(normalized, term);
            this.applyResultOptions(term);
            return this.items;
        }).catch(error => {
            console.error('MusicPlus YouTube search failed', error && (error.stack || error.message || error));
            if (generation !== this.searchGeneration) {
                return [];
            }
            return MusicPlusCache.searchMetadata(term).then(cached => {
                this.allItems = cached;
                this.applyResultOptions(term, true);
                if (!cached.length) {
                    this.status.textContent = 'Could not search online. Check your connection and try again.';
                }
            }).catch(() => {
                this.render([], 'Search unavailable');
                this.status.textContent = 'Could not search online. Check your connection and try again.';
            });
        });
    },

    normalize: function (item) {
        const id = String(item.id || item.videoId || item.browseId || [item.title, item.artist].join('|'));
        const rawType = String(item.type || (item.videoId ? 'track' : 'album')).toLowerCase();
        const type = rawType === 'song' || rawType === 'track' ? 'track' :
            rawType === 'artist' || rawType === 'band' ? 'artist' :
            rawType === 'album' ? 'album' : rawType;
        return {
            id,
            title: item.title || item.name || 'Untitled',
            artist: item.artist || item.author || '',
            album: item.album || '',
            type,
            thumbnail: item.thumbnail || '',
            duration: item.duration || 0
        };
    },

    rankItems: function (items, query) {
        const needle = String(query || '').trim().toLocaleLowerCase();
        const typeRank = { artist: 0, album: 1, track: 2 };
        return items.slice().sort((left, right) => {
            const score = item => {
                const title = String(item.title || '').trim().toLocaleLowerCase();
                const artist = String(item.artist || '').trim().toLocaleLowerCase();
                if (item.type === 'artist' && title === needle) return 0;
                if (item.type === 'album' && title === needle) return 1;
                if (item.type === 'track' && title === needle) return 2;
                if (item.type === 'artist' && title.indexOf(needle) === 0) return 3;
                if (item.type === 'album' && title.indexOf(needle) === 0) return 4;
                if (item.type === 'track' && title.indexOf(needle) === 0) return 5;
                if (artist === needle) return 6;
                return 10 + (typeRank[item.type] === undefined ? 3 : typeRank[item.type]);
            };
            return score(left) - score(right) ||
                (typeRank[left.type] === undefined ? 3 : typeRank[left.type]) -
                (typeRank[right.type] === undefined ? 3 : typeRank[right.type]) ||
                String(left.title).localeCompare(String(right.title));
        });
    },

    applyResultOptions: function (query, savedOnly) {
        const filtered = this.allItems.filter(item => this.typeFilter === 'all' || item.type === this.typeFilter);
        if (this.sortMode === 'title') {
            filtered.sort((a, b) => String(a.title).localeCompare(String(b.title)));
        } else if (this.sortMode === 'type') {
            const order = { artist: 0, album: 1, track: 2 };
            filtered.sort((a, b) => (order[a.type] ?? 3) - (order[b.type] ?? 3) || String(a.title).localeCompare(String(b.title)));
        } else {
            const ranked = this.rankItems(filtered, query);
            filtered.splice(0, filtered.length, ...ranked);
        }
        const typeLabels = { all: 'all types', track: 'songs', album: 'albums', artist: 'artists' };
        const label = savedOnly
            ? filtered.length + ' saved downloads'
            : filtered.length + ' ' + typeLabels[this.typeFilter] + (filtered.length === 1 ? '' : ' results');
        this.render(filtered, label);
    },

    typeLabel: function (type) {
        return type === 'album' ? 'Album' : type === 'artist' ? 'Artist' : 'Song';
    },

    formatDuration: function (value) {
        const raw = value && typeof value === 'object' ? value.seconds || value.value : value;
        const seconds = Math.round(Number(raw) || 0);
        if (!seconds || seconds < 0) {
            return '';
        }
        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;
        return minutes + ':' + (remainder < 10 ? '0' : '') + remainder;
    },

    clearResults: function () {
        if (typeof SoftKeyStore !== 'undefined') {
            Array.from(this.results.querySelectorAll('.focusable')).forEach(node => SoftKeyStore.unregister(node));
        }
        while (this.results.firstChild) {
            this.results.removeChild(this.results.firstChild);
        }
    },

    registerRow: function (node, item) {
        if (typeof SoftKeyStore !== 'undefined') {
            SoftKeyStore.register({ center: item.type === 'track' ? 'musicplus-download' : 'musicplus-open' }, node);
        }
        return node;
    },

    createResultRow: function (item, index) {
        const row = document.createElement('li');
        row.className = 'list-item focusable youtube-result';
        row.setAttribute('tabindex', '-1');
        row.dataset.index = index;

        const link = document.createElement('a');
        link.className = 'youtube-result-link';

        const art = document.createElement('span');
        art.className = 'youtube-result-art';
        art.setAttribute('aria-hidden', 'true');
        if (item.thumbnail) {
            const image = document.createElement('img');
            image.className = 'youtube-result-image';
            image.src = item.thumbnail;
            image.alt = '';
            image.addEventListener('error', function () {
                image.remove();
                art.textContent = (item.title || '?').charAt(0).toUpperCase();
            });
            art.appendChild(image);
        } else {
            art.textContent = (item.title || '?').charAt(0).toUpperCase();
        }

        const info = document.createElement('span');
        info.className = 'youtube-result-info';
        const title = document.createElement('bdi');
        title.className = 'list-main-title p-pri primary youtube-result-title';
        title.textContent = item.title;
        const detail = document.createElement('bdi');
        detail.className = 'list-sub-title p-sec youtube-result-detail';
        detail.textContent = [item.artist, item.album]
            .filter((value, position, values) => value && value !== item.title && values.indexOf(value) === position)
            .join(' · ') || this.typeLabel(item.type);
        info.appendChild(title);
        info.appendChild(detail);

        const meta = document.createElement('span');
        meta.className = 'youtube-result-meta';
        const type = document.createElement('span');
        type.className = 'youtube-result-type';
        type.textContent = this.typeLabel(item.type);
        meta.appendChild(type);
        const duration = this.formatDuration(item.duration);
        if (duration) {
            const length = document.createElement('span');
            length.className = 'youtube-result-duration';
            length.textContent = duration;
            meta.appendChild(length);
        }

        link.appendChild(art);
        link.appendChild(info);
        link.appendChild(meta);
        row.appendChild(link);
        this.registerRow(row, item);
        return row;
    },

    createCard: function (item, index, kind) {
        const card = document.createElement('div');
        card.className = 'musicplus-artist-card focusable musicplus-artist-card-' + kind +
            (kind === 'artists' ? ' musicplus-artist-card-round' : '');
        card.setAttribute('tabindex', '-1');
        card.dataset.index = index;
        const art = document.createElement('span');
        art.className = 'musicplus-artist-card-art';
        if (item.thumbnail) {
            const image = document.createElement('img');
            image.src = item.thumbnail;
            image.alt = '';
            image.addEventListener('error', function () {
                image.remove();
                art.textContent = (item.title || '?').charAt(0).toUpperCase();
            });
            art.appendChild(image);
        } else {
            art.textContent = (item.title || '?').charAt(0).toUpperCase();
        }
        const title = document.createElement('bdi');
        title.className = 'musicplus-artist-card-title';
        title.textContent = item.title;
        card.appendChild(art);
        card.appendChild(title);
        if (kind === 'songs') {
            const detail = document.createElement('small');
            detail.className = 'musicplus-artist-card-detail';
            detail.textContent = [item.artist, this.formatDuration(item.duration)].filter(Boolean).join(' · ') || 'Song';
            card.appendChild(detail);
        }
        card.addEventListener('focus', function () {
            const row = card.parentNode;
            if (!row || !row.classList || !row.classList.contains('musicplus-artist-row')) {
                return;
            }
            const left = card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2;
            row.scrollLeft = Math.max(0, left);
        });
        this.registerRow(card, item);
        return card;
    },

    render: function (items, label, focusIndex) {
        const previousRow = this.selectedItem(document.activeElement);
        const previousId = previousRow && previousRow.id;
        this.clearResults();
        this.items = items || [];
        this.items.forEach((item, index) => {
            this.results.appendChild(this.createResultRow(item, index));
        });
        if (this.empty) {
            this.empty.classList.toggle('hidden', this.items.length > 0);
            if (this.emptyTitle) {
                this.emptyTitle.textContent = this.input.value.trim() ? 'No matches found' : 'Find something to listen to';
            }
            if (this.emptyHint) {
                this.emptyHint.textContent = this.input.value.trim()
                    ? 'Try a different song, artist, or album.'
                    : 'Search songs, albums, and artists. Downloads appear in Local Music.';
            }
        }
        this.status.textContent = label;
        this.navigator.refresh([]);
        if (this.items.length && (Number.isInteger(focusIndex) || previousId)) {
            const index = Number.isInteger(focusIndex)
                ? Math.max(0, Math.min(focusIndex, this.items.length - 1))
                : Math.max(0, this.items.findIndex(item => item.id === previousId));
            this.focusResult(index);
        } else if (!this.items.length && !this.input.value.trim()) {
            this.navigator.setFocus(this.input);
        }
    },

    renderArtist: function (page, focusId) {
        this.clearResults();
        this.pageKind = 'artist';
        this.artistPage = page;
        this.items = [];
        if (this.empty) {
            this.empty.classList.add('hidden');
        }

        const hero = document.createElement('div');
        hero.className = 'musicplus-artist-hero';
        if (page.thumbnail) {
            const cover = document.createElement('img');
            cover.className = 'musicplus-artist-hero-image';
            cover.src = page.thumbnail;
            cover.alt = '';
            hero.appendChild(cover);
        }
        const shade = document.createElement('div');
        shade.className = 'musicplus-artist-hero-shade';
        hero.appendChild(shade);
        const heroInfo = document.createElement('div');
        heroInfo.className = 'musicplus-artist-hero-info';
        const heroTitle = document.createElement('bdi');
        heroTitle.className = 'musicplus-artist-hero-title';
        heroTitle.textContent = page.title;
        const heroSub = document.createElement('small');
        heroSub.className = 'musicplus-artist-hero-subtitle';
        heroSub.textContent = page.subtitle && page.subtitle !== page.title ? page.subtitle : 'Artist';
        heroInfo.appendChild(heroTitle);
        heroInfo.appendChild(heroSub);
        hero.appendChild(heroInfo);
        this.results.appendChild(hero);

        const addSection = (title, entries, kind) => {
            if (!entries || !entries.length) {
                return;
            }
            const section = document.createElement('section');
            section.className = 'musicplus-artist-section';
            const heading = document.createElement('h2');
            heading.className = 'musicplus-artist-section-title';
            heading.textContent = title;
            const list = document.createElement('div');
            list.className = 'musicplus-artist-row';
            entries.forEach(item => {
                const index = this.items.length;
                this.items.push(item);
                list.appendChild(this.createCard(item, index, kind));
            });
            section.appendChild(heading);
            section.appendChild(list);
            this.results.appendChild(section);
        };

        addSection('Top songs', (page.topSongs || []).slice(0, 10), 'songs');
        addSection('Albums', page.albums || [], 'albums');
        addSection('Similar artists', page.similarArtists || [], 'artists');
        this.status.textContent = [
            (page.topSongs || []).length + ' songs',
            (page.albums || []).length + ' albums',
            (page.similarArtists || []).length + ' similar'
        ].join(' · ');
        this.navigator.refresh([]);
        let index = 0;
        if (focusId) {
            const found = this.items.findIndex(item => item.id === focusId);
            if (found >= 0) {
                index = found;
            }
        }
        if (this.items.length) {
            this.focusResult(index);
        } else {
            this.navigator.setFocus(this.input);
        }
    },

    focusResult: function (index) {
        const target = Number.isInteger(index) ? index : 0;
        const row = this.results.querySelector('[data-index="' + target + '"]');
        if (row) {
            this.view.focus();
            this.navigator.setFocus(row);
        } else {
            this.navigator.setFocus(this.input);
        }
    },

    selectedItem: function (target) {
        let row = target;
        while (row && row !== this.view && !(row.classList && (row.classList.contains('youtube-result') || row.classList.contains('musicplus-artist-card')))) {
            row = row.parentNode;
        }
        if (!row || row === this.view || !this.items) {
            return null;
        }
        return this.items[Number(row.dataset.index)];
    },

    snapshot: function () {
        const active = this.selectedItem(document.activeElement);
        return {
            kind: this.pageKind === 'artist' ? 'artist' : 'results',
            artistPage: this.pageKind === 'artist' ? this.artistPage : null,
            items: (this.allItems || []).slice(),
            visibleItems: (this.items || []).slice(),
            label: this.status.textContent,
            query: this.input.value,
            sortMode: this.sortMode,
            typeFilter: this.typeFilter,
            focusId: active && active.id
        };
    },

    restore: function (state) {
        this.input.value = state.query || '';
        this.sortMode = state.sortMode || 'relevance';
        this.typeFilter = state.typeFilter || 'all';
        if (state.kind === 'artist' && state.artistPage) {
            this.renderArtist(state.artistPage, state.focusId);
            return;
        }
        this.pageKind = 'results';
        this.artistPage = null;
        this.allItems = (state.items || []).slice();
        this.render((state.visibleItems || []).slice(), state.label || '', 0);
        if (state.focusId) {
            const found = this.items.findIndex(item => item.id === state.focusId);
            if (found >= 0) {
                this.focusResult(found);
            }
        }
    },

    back: function () {
        if (!this.history.length) {
            return false;
        }
        this.restore(this.history.pop());
        return true;
    },

    browse: function (item) {
        const provider = this.provider();
        if (!provider || (typeof provider.browse !== 'function' && typeof provider.artist !== 'function')) {
            this.status.textContent = 'YouTube.js could not open this collection.';
            return;
        }
        const previous = this.snapshot();
        const generation = ++this.searchGeneration;
        const openTracks = () => {
            if (typeof provider.browse !== 'function') {
                throw new Error('Artist pages are not available');
            }
            return Promise.resolve(provider.browse(item)).then(items => {
                if (generation !== this.searchGeneration) {
                    return;
                }
                const normalized = (items || []).map(child => this.normalize(child));
                this.history.push(previous);
                this.pageKind = 'album';
                this.artistPage = null;
                this.allItems = normalized;
                this.typeFilter = 'all';
                this.sortMode = 'relevance';
                this.render(normalized, normalized.length + ' tracks · ' + item.title, 0);
            });
        };
        this.status.textContent = 'Loading ' + item.title + '…';
        const load = item.type === 'artist' && typeof provider.artist === 'function'
            ? Promise.resolve(provider.artist(item)).then(page => {
                if (generation !== this.searchGeneration) {
                    return;
                }
                this.history.push(previous);
                this.renderArtist(page);
            }).catch(openTracks)
            : openTracks();
        load.catch(error => {
            if (generation === this.searchGeneration) {
                this.status.textContent = 'Could not open this collection: ' + error.message;
            }
        });
    },

    showOptions: function () {
        const item = this.selectedItem(document.activeElement);
        const row = item && document.activeElement.closest ? document.activeElement.closest('.youtube-result, .musicplus-artist-card') : null;
        const sortLabels = { relevance: 'Relevance', type: 'Artists · Albums · Songs', title: 'Title A–Z' };
        const filterLabels = { all: 'All results', artist: 'Artists / bands', album: 'Albums', track: 'Songs' };
        const options = [];
        if (this.pageKind === 'artist' && this.artistPage) {
            options.push({ label: 'Download artist: ' + this.artistPage.title, callback: () => this.download(this.artistPage) });
        }
        if (item) {
            const kind = item.type === 'track' ? 'song' : item.type;
            options.push({ label: 'Download ' + kind + ': ' + item.title, callback: () => this.download(item) });
            if (item.type !== 'track') {
                options.push({ label: 'Open ' + item.type + ': ' + item.title, callback: () => this.browse(item) });
            }
        }
        if (this.pageKind !== 'artist') {
            options.push({ label: 'Sort: ' + sortLabels[this.sortMode], callback: () => this.showSortOptions(row) });
            options.push({ label: 'Filter: ' + filterLabels[this.typeFilter], callback: () => this.showFilterOptions(row) });
        }
        options.push({ label: 'Import CSV and download songs', callback: () => this.chooseCsv() });
        OptionMenu.show(options, () => {
            if (row && row.parentNode) {
                this.view.focus();
                this.navigator.setFocus(row);
            } else {
                this.input.focus();
            }
        });
    },

    showSortOptions: function (returnRow) {
        const choices = [
            ['relevance', 'Best match'],
            ['type', 'Artists / bands · albums · songs'],
            ['title', 'Title A–Z']
        ];
        const restore = () => {
            if (returnRow && returnRow.parentNode) {
                this.view.focus();
                this.navigator.setFocus(returnRow);
            } else {
                this.focusResult(0);
            }
        };
        OptionMenu.show(choices.map(([value, label]) => ({
            label: (this.sortMode === value ? '✓ ' : '') + label,
            callback: () => {
                this.sortMode = value;
                this.applyResultOptions(this.input.value, !this.provider());
            }
        })), restore);
    },

    showFilterOptions: function (returnRow) {
        const choices = [
            ['all', 'All results'],
            ['artist', 'Artists / bands'],
            ['album', 'Albums'],
            ['track', 'Songs']
        ];
        const restore = () => {
            if (returnRow && returnRow.parentNode) {
                this.view.focus();
                this.navigator.setFocus(returnRow);
            } else {
                this.focusResult(0);
            }
        };
        OptionMenu.show(choices.map(([value, label]) => ({
            label: (this.typeFilter === value ? '✓ ' : '') + label,
            callback: () => {
                this.typeFilter = value;
                this.applyResultOptions(this.input.value, !this.provider());
            }
        })), restore);
    },

    chooseCsv: function () {
        const activity = typeof WebActivity === 'function' ? new WebActivity('pick', { type: 'text/csv' }) : null;
        if (!activity) {
            this.csvInput.click();
            return;
        }
        activity.start().then(result => {
            const file = result && (result.blob || result.file || result);
            if (file) this.importCsvFile(file);
            else this.csvInput.click();
        }).catch(() => this.csvInput.click());
    },

    onCsvChosen: function () {
        const file = this.csvInput.files && this.csvInput.files[0];
        if (file) this.importCsvFile(file);
        this.csvInput.value = '';
    },

    parseCsv: function (text) {
        const rows = [];
        let row = [];
        let cell = '';
        let quoted = false;
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (quoted) {
                if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
                else if (ch === '"') quoted = false;
                else cell += ch;
            } else if (ch === '"') quoted = true;
            else if (ch === ',') { row.push(cell); cell = ''; }
            else if (ch === '\n' || ch === '\r') {
                if (ch === '\r' && text[i + 1] === '\n') i++;
                row.push(cell); cell = '';
                if (row.some(value => value.trim())) rows.push(row);
                row = [];
            } else cell += ch;
        }
        row.push(cell);
        if (row.some(value => value.trim())) rows.push(row);
        return rows;
    },

    importCsvFile: function (file) {
        const reader = new FileReader();
        this.status.textContent = 'Reading ' + (file.name || 'CSV') + '…';
        reader.onerror = () => { this.status.textContent = 'Could not read that CSV file.'; };
        reader.onload = () => this.importCsvText(String(reader.result || ''));
        reader.readAsText(file);
    },

    importCsvText: function (text) {
        const rows = this.parseCsv(text);
        if (rows.length < 2) {
            this.status.textContent = 'CSV needs a header row and at least one song URL.';
            return;
        }
        const headers = rows[0].map((value, index) => value.trim() || ('Column ' + (index + 1)));
        const urlHeader = headers.findIndex(value => /^(url|link|youtube(?: music)?(?: url)?|video url|watch url)$/i.test(value));
        if (urlHeader >= 0) {
            this.downloadCsvColumn(rows, urlHeader, headers);
            return;
        }
        OptionMenu.show(headers.map((header, index) => ({
            label: 'Use “' + header + '” for song URLs',
            callback: () => this.downloadCsvColumn(rows, index, headers)
        })), () => this.input.focus());
    },

    downloadCsvColumn: function (rows, index, headers) {
        const urls = rows.slice(1).map(row => String(row[index] || '').trim())
            .filter(value => /(?:youtu\.be\/|youtube\.com\/|youtube\.com\/watch\?)/i.test(value));
        if (!urls.length) {
            this.status.textContent = 'No YouTube URLs found in “' + headers[index] + '”.';
            return;
        }
        const provider = this.provider();
        let done = 0;
        let failed = 0;
        this.status.textContent = 'Downloading CSV songs 0/' + urls.length + '…';
        urls.reduce((chain, url) => chain.then(() => provider.downloadUrl(url).then(result => {
            const fallback = result.metadata || { id: result.id, title: result.title || url, type: 'track' };
            return this.saveDownload(result, fallback).then(() => { done++; });
        }).catch(error => {
            failed++;
            console.warn('Music+ CSV song failed', url, error && error.message);
        }).then(() => {
            this.status.textContent = 'Downloading CSV songs ' + (done + failed) + '/' + urls.length + '…';
        })), Promise.resolve()).then(() => {
            this.status.textContent = 'CSV complete · ' + done + ' saved' + (failed ? ' · ' + failed + ' failed' : '') + '. Check Local Music.';
            this.notifyDownload({ type: 'collection', title: 'CSV import' }, done, failed);
        });
    },

    download: function (item) {
        const provider = this.provider();
        if (!provider || typeof provider.download !== 'function') {
            this.status.textContent = 'Could not download this track. Check the connection and storage access.';
            return;
        }
        const progress = { completed: 0 };
        this.status.textContent = 'Preparing ' + item.title + '…';
        this.downloadCollection(item, progress, provider).then(() => {
            this.status.textContent = progress.completed
                ? 'Saved ' + progress.completed + ' track(s) · available in Local Music.'
                : 'No tracks were found in this collection.';
            this.notifyDownload(item, progress.completed, 0);
        }).catch(error => {
            this.status.textContent = 'Download failed: ' + error.message;
        });
    },

    downloadCollection: function (item, progress, provider) {
        if (item.type === 'track') {
            this.status.textContent = 'Downloading ' + item.title + '…';
            return Promise.resolve(provider.download(item)).then(result => this.saveDownload(result, item)).then(() => {
                progress.completed++;
                this.status.textContent = 'Downloaded ' + progress.completed + ': ' + item.title;
            });
        }
        if (typeof provider.browse !== 'function') {
            return Promise.reject(new Error('YouTube.js could not expand this collection'));
        }
        this.status.textContent = 'Loading tracks from ' + item.title + '…';
        return Promise.resolve(provider.browse(item)).then(children => {
            const tracks = (children || []).map(child => this.normalize(child));
            return tracks.reduce((chain, child) => chain.then(() => this.downloadCollection(child, progress, provider)), Promise.resolve());
        });
    },

    notifyDownload: function (item, completed, failed) {
        if (!completed || typeof MusicPlusNotifications === 'undefined') {
            return;
        }
        let body;
        if (item && item.type === 'track') {
            body = [item.title, item.artist].filter(Boolean).join(' · ');
        } else {
            body = (item && item.title ? item.title + ' · ' : '') +
                completed + ' track' + (completed === 1 ? '' : 's') + ' downloaded';
            if (failed) {
                body += ' · ' + failed + ' failed';
            }
        }
        MusicPlusNotifications.show('Download complete', body);
    },

    saveDownload: function (result, fallback) {
        const blob = result instanceof Blob ? result : result && result.blob;
        const metadata = this.normalize(Object.assign({}, fallback, result && result.metadata || {}));
        if (!blob) {
            return Promise.reject(new Error('YouTube.js returned no audio file'));
        }
        return MusicPlusStorage.saveArtwork(metadata.thumbnail, metadata).catch(() => null).then(picture => {
            if (picture) {
                metadata.picture = picture;
            }
            return MusicPlusStorage.save(blob, metadata);
        }).then(saved => {
            metadata.id = 'file:' + saved.path;
            metadata.filePath = saved.path;
            return MusicPlusCache.put('metadata', metadata);
        }).then(() => MusicPlusLyrics.get(metadata).catch(() => null)).then(() => {
            window.musicplusNeedsLibraryScan = true;
        });
    },

    handleEvent: function (event) {
        if (event.type !== 'keydown') {
            return;
        }
        const item = this.selectedItem(event.target);
        switch (event.key) {
            case 'Enter':
                if (event.target === this.input) {
                    event.preventDefault();
                    this.search(this.input.value);
                } else if (item) {
                    event.preventDefault();
                    item.type === 'track' ? this.download(item) : this.browse(item);
                }
                break;
            case 'SoftRight':
                event.preventDefault();
                this.showOptions();
                break;
            case 'ArrowLeft':
            case 'ArrowRight':
            case 'ArrowUp':
            case 'ArrowDown': {
                const card = event.target.closest ? event.target.closest('.musicplus-artist-card') : null;
                const row = card && card.parentNode;
                if (!row || !row.classList.contains('musicplus-artist-row')) {
                    break;
                }
                const rows = Array.from(document.querySelectorAll('.musicplus-artist-row'));
                const rowIndex = rows.indexOf(row);
                const cards = Array.from(row.children);
                const cardIndex = cards.indexOf(card);
                let next = null;
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    next = cards[cardIndex + (event.key === 'ArrowRight' ? 1 : -1)];
                } else {
                    const targetRow = rows[rowIndex + (event.key === 'ArrowDown' ? 1 : -1)];
                    if (targetRow) {
                        const targetCards = Array.from(targetRow.children);
                        next = targetCards[Math.min(cardIndex, targetCards.length - 1)];
                    }
                }
                if (next) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    this.navigator.setFocus(next);
                } else {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                }
                break;
            }
            case 'Backspace':
            case 'SoftLeft':
                if (event.target === this.input && this.input.value && event.key === 'Backspace') {
                    return;
                }
                event.preventDefault();
                if (!this.back()) {
                    this.close();
                }
                break;
        }
    }
};

window.MusicPlusYouTubeView = MusicPlusYouTubeView;
