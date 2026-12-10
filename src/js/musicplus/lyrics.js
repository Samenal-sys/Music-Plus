var MusicPlusLyrics = {
    keyFor: function (track) {
        return [track.title, track.artist, track.album].map(value => String(value || '').trim().toLocaleLowerCase()).join('|');
    },

    request: function (url) {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', url, true);
            xhr.timeout = 15000;
            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        resolve(JSON.parse(xhr.responseText));
                    } catch (error) {
                        reject(error);
                    }
                } else if (xhr.status === 404) {
                    resolve(null);
                } else {
                    reject(new Error('LRCLIB returned HTTP ' + xhr.status));
                }
            };
            xhr.onerror = () => reject(new Error('Could not reach LRCLIB'));
            xhr.ontimeout = () => reject(new Error('LRCLIB request timed out'));
            xhr.send();
        });
    },

    get: function (track) {
        const id = this.keyFor(track);
        return MusicPlusCache.get('lyrics', id).then(cached => {
            if (cached) {
                return cached;
            }
            const params = [
                'track_name=' + encodeURIComponent(track.title || ''),
                'artist_name=' + encodeURIComponent(track.artist || '')
            ];
            if (track.album) {
                params.push('album_name=' + encodeURIComponent(track.album));
            }
            return this.request('https://lrclib.net/api/search?' + params.join('&')).then(results => {
                if (!Array.isArray(results) || !results.length) {
                    return null;
                }
                const title = String(track.title || '').toLocaleLowerCase();
                const artist = String(track.artist || '').toLocaleLowerCase();
                return results.find(result =>
                    String(result.trackName || '').toLocaleLowerCase() === title &&
                    String(result.artistName || '').toLocaleLowerCase() === artist
                ) || results[0];
            }).then(result => {
                if (!result) {
                    return null;
                }
                const lyrics = {
                    id,
                    title: track.title || result.trackName || '',
                    artist: track.artist || result.artistName || '',
                    album: track.album || result.albumName || '',
                    plainLyrics: result.plainLyrics || '',
                    syncedLyrics: result.syncedLyrics || '',
                    source: 'LRCLIB',
                    cachedAt: Date.now()
                };
                return MusicPlusCache.put('lyrics', lyrics);
            });
        });
    }
};

var MusicPlusLyricsView = {
    open: function (track, returnToPlayer) {
        this.cancelScroll();
        this.detachAudio();
        this.returnToPlayer = Boolean(returnToPlayer);
        this.view = document.getElementById('musicplus-lyrics-view');
        document.getElementById('main-view').classList.add('hidden');
        document.getElementById('region-views').classList.add('hidden');
        document.getElementById('i-region-views').classList.add('hidden');
        document.getElementById('icecast-favorites-view').classList.add('hidden');
        document.getElementById('about-icecast-views').classList.add('hidden');
        document.getElementById('musicplus-youtube-view').classList.add('hidden');
        document.getElementById('musicplus-settings-view').classList.add('hidden');
        this.view.classList.remove('hidden');
        TitleBar.updateByContent('Lyrics');
        SoftKeyStore.register({ left: 'opt-back', center: 'ok', right: '' }, this.view);
        this.view.onkeydown = event => {
            if (event.key === 'Backspace' || event.key === 'SoftLeft' || event.key === 'Enter') {
                event.preventDefault();
                this.close();
            }
        };
        this.titleElement = document.getElementById('musicplus-lyrics-title');
        this.textElement = document.getElementById('musicplus-lyrics-text');
        this.track = track;
        this.trackKey = MusicPlusLyrics.keyFor(track);
        this.lyricLines = [];
        this.activeLine = -1;
        this.generation = (this.generation || 0) + 1;
        const generation = this.generation;
        this.titleElement.textContent = [track.title, track.artist].filter(Boolean).join(' — ') || 'Lyrics';
        this.textElement.textContent = 'Looking for lyrics…';
        this.view.focus();
        this.audio = typeof PlayerView !== 'undefined' ? PlayerView.audio : null;
        this.onAudioTime = () => this.updateFromPlayer();
        if (this.audio) {
            this.audio.addEventListener('timeupdate', this.onAudioTime);
            this.audio.addEventListener('seeked', this.onAudioTime);
            this.audio.addEventListener('playing', this.onAudioTime);
        }
        MusicPlusLyrics.get(track).then(lyrics => {
            if (generation !== this.generation || this.view.classList.contains('hidden')) return;
            this.lyrics = lyrics;
            this.renderLyrics(lyrics);
        }).catch(error => {
            if (generation === this.generation) this.textElement.textContent = 'Lyrics unavailable. ' + error.message;
        });
    },

    parseSynced: function (source) {
        const lines = [];
        String(source || '').split(/\r?\n/).forEach(line => {
            const stamps = [];
            const content = line.replace(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g, (match, minutes, seconds, fraction) => {
                const centiseconds = fraction ? Number(('0.' + fraction)) : 0;
                stamps.push(Number(minutes) * 60 + Number(seconds) + centiseconds);
                return '';
            }).trim();
            stamps.forEach(time => lines.push({ time, text: content }));
        });
        return lines.sort((a, b) => a.time - b.time);
    },

    renderLyrics: function (lyrics) {
        this.cancelScroll();
        this.textElement.textContent = '';
        this.activeLine = -1;
        if (!lyrics) {
            this.textElement.textContent = 'No lyrics found.';
            return;
        }
        this.lyricLines = this.parseSynced(lyrics.syncedLyrics);
        if (this.lyricLines.length) {
            const fragment = document.createDocumentFragment();
            this.lyricLines.forEach((line, index) => {
                const node = document.createElement('div');
                node.className = 'musicplus-lyric-line';
                node.dataset.index = index;
                node.textContent = line.text || '♪';
                fragment.appendChild(node);
            });
            this.textElement.appendChild(fragment);
            this.updateFromPlayer();
            return;
        }
        const plain = String(lyrics.plainLyrics || '').trim();
        if (!plain) {
            this.textElement.textContent = 'No lyrics were provided by LRCLIB.';
            return;
        }
        plain.split(/\r?\n/).forEach(line => {
            const node = document.createElement('div');
            node.className = 'musicplus-lyric-line musicplus-lyric-plain';
            node.textContent = line || '\u00a0';
            this.textElement.appendChild(node);
        });
    },

    currentTrack: function () {
        if (typeof PlayerView === 'undefined' || !PlayerView.dataSource || !PlayerView.dataSource[PlayerView.currentIndex]) return null;
        const metadata = PlayerView.dataSource[PlayerView.currentIndex].metadata || {};
        return { title: metadata.title || '', artist: metadata.artist || '', album: metadata.album || '' };
    },

    updateFromPlayer: function () {
        if (!this.audio || !this.lyrics || !this.lyricLines || !this.lyricLines.length) return;
        const current = this.currentTrack();
        const key = current && MusicPlusLyrics.keyFor(current);
        if (key && key !== this.trackKey) {
            this.open(current, true);
            return;
        }
        const time = Number(this.audio.currentTime) || 0;
        let active = -1;
        for (let index = 0; index < this.lyricLines.length; index++) {
            if (this.lyricLines[index].time > time) break;
            active = index;
        }
        if (active === this.activeLine) return;
        const previous = this.textElement.querySelector('.musicplus-lyric-line.active');
        if (previous) previous.classList.remove('active');
        this.activeLine = active;
        if (active >= 0) {
            const node = this.textElement.children[active];
            if (node) {
                node.classList.add('active');
                const nodeRect = node.getBoundingClientRect();
                const containerRect = this.textElement.getBoundingClientRect();
                const nodeTop = nodeRect.top - containerRect.top + this.textElement.scrollTop;
                const target = nodeTop - Math.max(0, (this.textElement.clientHeight - node.clientHeight) / 2);
                this.scrollTo(target);
            }
        }
    },

    cancelScroll: function () {
        if (this.scrollFrame) {
            cancelAnimationFrame(this.scrollFrame);
            this.scrollFrame = null;
        }
    },

    scrollTo: function (target) {
        this.cancelScroll();
        const element = this.textElement;
        const start = element.scrollTop;
        const max = Math.max(0, element.scrollHeight - element.clientHeight);
        const end = Math.max(0, Math.min(target, max));
        if (Math.abs(end - start) < 1) {
            return;
        }
        const duration = 420;
        const started = Date.now();
        const step = () => {
            const progress = Math.min(1, (Date.now() - started) / duration);
            const eased = progress < 0.5
                ? 2 * progress * progress
                : -1 + (4 - 2 * progress) * progress;
            element.scrollTop = start + (end - start) * eased;
            if (progress < 1) {
                this.scrollFrame = requestAnimationFrame(step);
            } else {
                this.scrollFrame = null;
            }
        };
        this.scrollFrame = requestAnimationFrame(step);
    },

    detachAudio: function () {
        if (this.audio && this.onAudioTime) {
            this.audio.removeEventListener('timeupdate', this.onAudioTime);
            this.audio.removeEventListener('seeked', this.onAudioTime);
            this.audio.removeEventListener('playing', this.onAudioTime);
        }
        this.audio = null;
        this.onAudioTime = null;
    },

    openCurrentSong: function () {
        if (typeof PlayerView === 'undefined' || !PlayerView.dataSource[PlayerView.currentIndex]) {
            return;
        }
        const song = PlayerView.dataSource[PlayerView.currentIndex];
        this.open({
            title: song.metadata && song.metadata.title,
            artist: song.metadata && song.metadata.artist,
            album: song.metadata && song.metadata.album,
            duration: PlayerView.audio && PlayerView.audio.duration
        }, true);
    },

    close: function () {
        this.generation = (this.generation || 0) + 1;
        this.cancelScroll();
        this.detachAudio();
        this.view.classList.add('hidden');
        if (this.returnToPlayer && typeof PlayerView !== 'undefined' && PlayerView.view) {
            document.getElementById('region-views').classList.remove('hidden');
            PlayerView.view.focus();
        } else {
            MainView.view.parentElement.classList.remove('hidden');
            MainView.activate();
        }
    }
};
