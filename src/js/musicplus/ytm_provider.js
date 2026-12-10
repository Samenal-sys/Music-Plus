var MusicPlusYtmProvider = (function () {
    var sessionPromise = null;
    var downloadSessionPromise = null;

    function MiniHeaders(init) {
        this._map = {};
        if (!init) {
            return;
        }
        if (init instanceof MiniHeaders) {
            init.forEach(function (value, name) {
                this.append(name, value);
            }, this);
        } else if (Array.isArray(init)) {
            init.forEach(function (pair) {
                this.append(pair[0], pair[1]);
            }, this);
        } else if (typeof init.forEach === 'function') {
            init.forEach(function (value, name) {
                this.append(name, value);
            }, this);
        } else {
            Object.keys(init).forEach(function (name) {
                this.append(name, init[name]);
            }, this);
        }
    }

    MiniHeaders.prototype.append = function (name, value) {
        var key = String(name).toLowerCase();
        if (this._map[key] === undefined) {
            this._map[key] = String(value);
        } else {
            this._map[key] += ', ' + String(value);
        }
    };

    MiniHeaders.prototype.set = function (name, value) {
        this._map[String(name).toLowerCase()] = String(value);
    };

    MiniHeaders.prototype.get = function (name) {
        var value = this._map[String(name).toLowerCase()];
        return value === undefined ? null : value;
    };

    MiniHeaders.prototype.has = function (name) {
        return this._map[String(name).toLowerCase()] !== undefined;
    };

    MiniHeaders.prototype.delete = function (name) {
        delete this._map[String(name).toLowerCase()];
    };

    MiniHeaders.prototype.forEach = function (callback, thisArg) {
        Object.keys(this._map).forEach(function (name) {
            callback.call(thisArg, this._map[name], name, this);
        }, this);
    };

    MiniHeaders.prototype.keys = function () {
        return Object.keys(this._map);
    };

    MiniHeaders.prototype.values = function () {
        return this.keys().map(function (name) {
            return this._map[name];
        }, this);
    };

    MiniHeaders.prototype.entries = function () {
        return this.keys().map(function (name) {
            return [name, this._map[name]];
        }, this);
    };

    MiniHeaders.prototype[Symbol.iterator] = function () {
        return this.entries()[Symbol.iterator]();
    };

    function MiniRequest(input, init) {
        init = init || {};
        var source = input instanceof MiniRequest ? input : null;
        this.url = String(source ? source.url : (input && input.url) || input || '');
        this.method = String(init.method || (source && source.method) || (input && input.method) || 'GET').toUpperCase();
        this.headers = new MiniHeaders(init.headers || (source && source.headers) || (input && input.headers) || {});
        this.body = init.body !== undefined ? init.body : (source && source.body) || (input && input.body);
        this.redirect = init.redirect || (source && source.redirect) || (input && input.redirect) || 'follow';
        this.credentials = init.credentials || (source && source.credentials) || (input && input.credentials);
    }

    function decodeText(buffer) {
        if (typeof TextDecoder !== 'undefined') {
            return new TextDecoder().decode(new Uint8Array(buffer));
        }
        var bytes = new Uint8Array(buffer);
        var text = '';
        for (var index = 0; index < bytes.length; index++) {
            text += String.fromCharCode(bytes[index]);
        }
        try {
            return decodeURIComponent(escape(text));
        } catch (error) {
            return text;
        }
    }

    function applyHeaders(xhr, headers) {
        if (!headers) {
            return;
        }
        var apply = function (value, name) {
            try {
                xhr.setRequestHeader(name, value);
            } catch (error) {
            }
        };
        if (typeof headers.forEach === 'function') {
            headers.forEach(apply);
        } else if (Array.isArray(headers)) {
            headers.forEach(function (pair) {
                apply(pair[1], pair[0]);
            });
        } else {
            Object.keys(headers).forEach(function (name) {
                apply(headers[name], name);
            });
        }
    }

    function xhrFetch(input, init) {
        init = init || {};
        return new Promise(function (resolve, reject) {
            var request = input instanceof MiniRequest ? input : null;
            var url = String(request ? request.url : (input && input.url) || input || '');
            var method = String(init.method || (request && request.method) || 'GET').toUpperCase();
            var headers = init.headers || (request && request.headers);
            var body = init.body !== undefined ? init.body : (request && request.body);
            var xhr = new XMLHttpRequest({ mozSystem: true });
            xhr.open(method, url, true);
            if (url.indexOf('https://www.youtube.com/') === 0 || url.indexOf('https://music.youtube.com/') === 0) {
                try {
                    xhr.setRequestHeader('Origin', 'https://www.youtube.com');
                } catch (originError) {
                }
            }
            xhr.responseType = 'arraybuffer';
            xhr.timeout = 45000;
            applyHeaders(xhr, headers);
            xhr.onload = function () {
                var buffer = xhr.response || new ArrayBuffer(0);
                if (xhr.status < 200 || xhr.status >= 300) {
                    console.error('MusicPlus YTM HTTP ' + xhr.status + ' ' + method + ' ' + url + ' ' +
                        decodeText(buffer).slice(0, 800));
                }
                var response = {
                    ok: xhr.status >= 200 && xhr.status < 300,
                    status: xhr.status,
                    statusText: xhr.statusText,
                    url: xhr.responseURL || url,
                    headers: {
                        get: function (name) {
                            return xhr.getResponseHeader(name);
                        }
                    },
                    body: null,
                    text: function () {
                        return Promise.resolve(decodeText(buffer));
                    },
                    json: function () {
                        return Promise.resolve(JSON.parse(decodeText(buffer)));
                    },
                    arrayBuffer: function () {
                        return Promise.resolve(buffer);
                    }
                };
                resolve(response);
            };
            xhr.onerror = function () {
                console.error('MusicPlus YTM network error for ' + method + ' ' + url);
                reject(new Error('Network request failed'));
            };
            xhr.ontimeout = function () {
                reject(new Error('Network request timed out'));
            };
            xhr.send(body === undefined ? null : body);
        });
    }


    function randomCpn() {
        var alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
        var value = '';
        for (var index = 0; index < 16; index++) {
            value += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
        }
        return value;
    }

    function audioUrl(format) {
        var url = format.url || '';
        if (url.indexOf('cpn=') === -1) {
            url += (url.indexOf('?') === -1 ? '?' : '&') + 'cpn=' + randomCpn();
        }
        return url;
    }

    function fetchChunk(url, start, end) {
        return new Promise(function (resolve, reject) {
            var xhr = new XMLHttpRequest({ mozSystem: true });
            var ranged = url + (url.indexOf('?') === -1 ? '?' : '&') + 'range=' + start + '-' + end;
            xhr.open('GET', ranged, true);
            xhr.responseType = 'blob';
            xhr.timeout = 120000;
            try {
                xhr.setRequestHeader('Accept', '*/*');
                xhr.setRequestHeader('Origin', 'https://www.youtube.com');
                xhr.setRequestHeader('Referer', 'https://www.youtube.com');
            } catch (error) {
            }
            xhr.onload = function () {
                if (xhr.status === 206 || xhr.status === 200) {
                    resolve({ status: xhr.status, blob: xhr.response });
                } else if (xhr.status === 416) {
                    resolve({ status: 416, blob: null });
                } else {
                    reject(new Error('Audio download failed with HTTP ' + xhr.status));
                }
            };
            xhr.onerror = function () {
                reject(new Error('Could not reach the audio server'));
            };
            xhr.ontimeout = function () {
                reject(new Error('Audio download timed out'));
            };
            xhr.send();
        });
    }

    function fetchAudio(format, mime) {
        var url = audioUrl(format);
        var length = Number(format.content_length) || 0;
        var chunkSize = 1024 * 1024;
        var chunks = [];
        var start = 0;
        function next() {
            if (length && start >= length) {
                return Promise.resolve();
            }
            var end = length ? Math.min(start + chunkSize - 1, length - 1) : start + chunkSize - 1;
            return fetchChunk(url, start, end).then(function (result) {
                if (result.status === 416) {
                    return;
                }
                var blob = result.blob;
                if (!blob || !blob.size) {
                    return;
                }
                chunks.push(blob);
                start += blob.size;
                if (length ? start < length : blob.size >= chunkSize) {
                    return next();
                }
            });
        }
        return next().then(function () {
            return new Blob(chunks, { type: mime });
        });
    }

    function configurePlatform(platform) {
        platform.shim.fetch = xhrFetch;
        platform.shim.Request = MiniRequest;
        platform.shim.Headers = MiniHeaders;
        platform.shim.FormData = platform.shim.FormData || window.FormData || function () {};
        platform.shim.File = platform.shim.File || window.File || function () {};
        platform.shim.CustomEvent = platform.shim.CustomEvent || window.CustomEvent || function () {};
    }

    var evalFallbackInstalled = false;

    function safeScript(code) {
        return String(code).replace(/<\/script/gi, '<\\/script');
    }

    function evalInSandbox(code) {
        return new Promise(function (resolve, reject) {
            var channel = 'musicplus-eval-' + Date.now() + '-' + Math.random().toString(36).slice(2);
            var frame = document.createElement('iframe');
            var settled = false;
            var timer = null;

            function cleanup() {
                if (settled) {
                    return;
                }
                settled = true;
                if (timer) {
                    clearTimeout(timer);
                }
                window.removeEventListener('message', onMessage, false);
                if (frame.parentNode) {
                    frame.parentNode.removeChild(frame);
                }
            }

            function onMessage(event) {
                var data = event && event.data;
                if (!data || data.__musicplusEval !== channel) {
                    return;
                }
                if (event.source && frame.contentWindow && event.source !== frame.contentWindow) {
                    return;
                }
                cleanup();
                if (data.ok) {
                    resolve(data.value);
                } else {
                    reject(new Error(data.error || 'Sandbox evaluation failed'));
                }
            }

            window.addEventListener('message', onMessage, false);
            frame.setAttribute('sandbox', 'allow-scripts');
            frame.setAttribute('aria-hidden', 'true');
            frame.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
            (document.body || document.documentElement).appendChild(frame);
            timer = setTimeout(function () {
                cleanup();
                reject(new Error('Sandbox evaluation timed out'));
            }, 60000);
            var html = '<!doctype html><meta charset="utf-8"><script>(function(){var c=' + JSON.stringify(channel) +
                ';function send(m){try{parent.postMessage(m,"*")}catch(e){}}try{var v=(function(){' + safeScript(code) +
                '})();send({__musicplusEval:c,ok:true,value:{sig:v&&v.sig,n:v&&v.n}})}catch(e){send({__musicplusEval:c,ok:false,error:String(e&&e.message||e)})}})()<\/script>';
            frame.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
        });
    }

    function runPlayerEval(code) {
        return new Promise(function (resolve, reject) {
            var nativeError;
            try {
                resolve(new Function(String(code))());
                return;
            } catch (error) {
                nativeError = error;
            }
            if (typeof document === 'undefined' || typeof window === 'undefined') {
                reject(nativeError);
                return;
            }
            evalInSandbox(code).then(resolve, function (sandboxError) {
                reject(sandboxError || nativeError);
            });
        });
    }

    function installEvalFallback(api) {
        if (evalFallbackInstalled || !api || !api.Platform || !api.Platform.shim) {
            return;
        }
        evalFallbackInstalled = true;
        api.Platform.shim.eval = function (data) {
            if (!data || typeof data.output !== 'string') {
                return Promise.reject(new Error('Missing player script'));
            }
            return runPlayerEval(data.output);
        };
    }

    function session() {
        if (sessionPromise) {
            return sessionPromise;
        }
        var api = window.YouTubeJS;
        if (!api || !api.Innertube) {
            return Promise.reject(new Error('YouTube.js is not available'));
        }
        configurePlatform(api.Platform);
        installEvalFallback(api);
        var options = {
            retrieve_player: false,
            generate_session_locally: true,
            retrieve_innertube_config: false,
            enable_session_cache: true,
            client_type: 'VISIONOS',
            timezone: 'UTC',
            lang: 'en',
            location: 'US',
            user_agent: navigator.userAgent,
            fetch: xhrFetch
        };
        sessionPromise = api.Innertube.create(options).catch(function (error) {
            return api.Innertube.create({
                retrieve_player: false,
                generate_session_locally: true,
                enable_session_cache: true,
                timezone: 'UTC',
                lang: 'en',
                location: 'US',
                user_agent: navigator.userAgent,
                fetch: xhrFetch
            });
        }).catch(function (error) {
            sessionPromise = null;
            throw error;
        });
        return sessionPromise;
    }

    function downloadSession() {
        if (downloadSessionPromise) {
            return downloadSessionPromise;
        }
        var api = window.YouTubeJS;
        if (!api || !api.Innertube) {
            return Promise.reject(new Error('YouTube.js is not available'));
        }
        configurePlatform(api.Platform);
        installEvalFallback(api);
        var base = {
            retrieve_player: true,
            generate_session_locally: false,
            retrieve_innertube_config: false,
            enable_session_cache: true,
            client_type: 'VISIONOS',
            timezone: 'UTC',
            lang: 'en',
            location: 'US',
            user_agent: navigator.userAgent,
            fetch: xhrFetch
        };
        downloadSessionPromise = api.Innertube.create(base).catch(function () {
            var fallback = {};
            Object.keys(base).forEach(function (key) {
                fallback[key] = base[key];
            });
            fallback.retrieve_player = false;
            return api.Innertube.create(fallback);
        }).catch(function (error) {
            downloadSessionPromise = null;
            throw error;
        });
        return downloadSessionPromise;
    }

    function textOf(value) {
        if (value === undefined || value === null) {
            return '';
        }
        if (typeof value === 'string') {
            return value;
        }
        return typeof value.toString === 'function' ? value.toString() : String(value);
    }

    function thumbnailOf(source) {
        if (!source) {
            return '';
        }
        var thumbs = source.thumbnails || (source.thumbnail && source.thumbnail.contents) || source.thumbnail;
        if (Array.isArray(thumbs) && thumbs.length) {
            var item = thumbs[thumbs.length - 1] || thumbs[0];
            if (typeof item === 'string') {
                return item;
            }
            return item.url || item.src || '';
        }
        return source.thumbnail && typeof source.thumbnail === 'string' ? source.thumbnail : '';
    }

    function normalize(item, context) {
        context = context || {};
        var rawType = item.item_type || '';
        var type = rawType === 'album' || rawType === 'artist' ? rawType : 'track';
        var artist = '';
        if (item.artists && item.artists.length) {
            artist = item.artists.map(function (entry) {
                return entry.name;
            }).filter(Boolean).join(', ');
        } else if (item.authors && item.authors.length) {
            artist = item.authors.map(function (entry) {
                return entry.name;
            }).filter(Boolean).join(', ');
        } else if (item.author && item.author.name) {
            artist = item.author.name;
        } else if (context.artist) {
            artist = context.artist;
        }
        var album = (item.album && item.album.name) || context.album || '';
        var id = item.id || (item.endpoint && item.endpoint.payload && (item.endpoint.payload.videoId || item.endpoint.payload.browseId)) || '';
        return {
            id: String(id),
            title: textOf(item.title || item.name) || 'Untitled',
            artist: artist,
            album: album,
            type: type,
            duration: item.duration && item.duration.seconds || 0,
            thumbnail: thumbnailOf(item) || context.thumbnail || '',
            year: item.year || context.year || ''
        };
    }

    function shelfItems(shelf) {
        return shelf && shelf.contents ? shelf.contents : [];
    }

    function unique(items) {
        var seen = {};
        return items.filter(function (item) {
            if (!item.id) {
                return false;
            }
            var key = item.type + ':' + item.id;
            if (seen[key]) {
                return false;
            }
            seen[key] = true;
            return true;
        });
    }

    function search(query) {
        var term = String(query || '').trim();
        if (!term) {
            return Promise.resolve([]);
        }
        return session().then(function (api) {
            var errors = [];
            function run(type) {
                return api.music.search(term, { type: type }).catch(function (error) {
                    errors.push(error);
                    return null;
                });
            }
            return Promise.all([run('song'), run('album'), run('artist')]).then(function (results) {
                var items = [];
                shelfItems(results[0] && results[0].songs).forEach(function (entry) {
                    items.push(normalize(entry));
                });
                shelfItems(results[1] && results[1].albums).forEach(function (entry) {
                    items.push(normalize(entry));
                });
                shelfItems(results[2] && results[2].artists).forEach(function (entry) {
                    items.push(normalize(entry));
                });
                items = unique(items);
                if (!items.length && errors.length) {
                    throw errors[0];
                }
                return items;
            });
        });
    }

    function browseAlbum(api, item) {
        return api.music.getAlbum(item.id).then(function (album) {
            var header = album.header || {};
            var context = {
                album: textOf(header.title) || item.title,
                artist: header.author && header.author.name || item.artist || '',
                thumbnail: thumbnailOf(header) || item.thumbnail || '',
                year: header.year || item.year || ''
            };
            return (album.contents || []).map(function (entry) {
                return normalize(entry, context);
            }).filter(function (entry) {
                return entry.id && entry.type === 'track';
            });
        });
    }

    function browseArtist(api, item) {
        return api.music.getArtist(item.id).then(function (artist) {
            return artist.getAllSongs().then(function (songs) {
                var context = {
                    artist: item.title || item.artist || '',
                    thumbnail: item.thumbnail || thumbnailOf(artist.header) || ''
                };
                return shelfItems(songs).map(function (entry) {
                    return normalize(entry, context);
                }).filter(function (entry) {
                    return entry.id && entry.type === 'track';
                });
            });
        });
    }

    function sectionContents(section) {
        var contents = section && section.contents;
        if (contents && !Array.isArray(contents) && contents.contents) {
            contents = contents.contents;
        }
        return Array.isArray(contents) ? contents : [];
    }

    function asType(items, type) {
        items.forEach(function (item) {
            item.type = type;
        });
        return items;
    }

    function artistPage(api, item) {
        return api.music.getArtist(item.id).then(function (artist) {
            var header = artist.header || {};
            var title = textOf(header.title) || item.title || item.artist || 'Artist';
            var page = {
                id: item.id,
                type: 'artist',
                title: title,
                thumbnail: thumbnailOf(header) || item.thumbnail || '',
                subtitle: textOf(header.subtitle) || textOf(header.description) || 'Artist',
                topSongs: [],
                albums: [],
                similarArtists: []
            };
            var context = { artist: title, thumbnail: page.thumbnail };
            (artist.sections || []).forEach(function (section) {
                var label = textOf(section.title) || '';
                var items = sectionContents(section).map(function (entry) {
                    return normalize(entry, context);
                }).filter(function (entry) {
                    return entry.id;
                });
                if (!items.length) {
                    return;
                }
                if (/top songs|popular/i.test(label)) {
                    page.topSongs = page.topSongs.concat(items.filter(function (entry) {
                        return entry.type === 'track';
                    }));
                } else if (/album|single|\bep\b|release/i.test(label)) {
                    page.albums = page.albums.concat(asType(items, 'album'));
                } else if (/similar|related|fans|also like|you may also/i.test(label)) {
                    page.similarArtists = page.similarArtists.concat(asType(items, 'artist'));
                } else {
                    var albums = items.filter(function (entry) {
                        return entry.type === 'album';
                    });
                    var artists = items.filter(function (entry) {
                        return entry.type === 'artist';
                    });
                    page.albums = page.albums.concat(albums);
                    page.similarArtists = page.similarArtists.concat(artists);
                }
            });
            page.albums = unique(page.albums);
            page.similarArtists = unique(page.similarArtists);
            return artist.getAllSongs().then(function (songs) {
                return shelfItems(songs).map(function (entry) {
                    return normalize(entry, context);
                }).filter(function (entry) {
                    return entry.id && entry.type === 'track';
                });
            }).catch(function () {
                return page.topSongs;
            }).then(function (songs) {
                page.topSongs = unique(songs).slice(0, 12);
                return page;
            });
        });
    }

    function browse(item) {
        if (!item || !item.id) {
            return Promise.resolve([]);
        }
        return session().then(function (api) {
            if (item.type === 'album') {
                return browseAlbum(api, item);
            }
            if (item.type === 'artist') {
                return browseArtist(api, item);
            }
            return [];
        });
    }

    function chooseAudio(info, api, client) {
        var format = null;
        var choices = [
            { type: 'audio', quality: 'best', format: 'mp4' },
            { type: 'audio', quality: 'best' }
        ];
        for (var choice = 0; choice < choices.length && !format; choice++) {
            try {
                format = info.chooseFormat(choices[choice]);
            } catch (error) {
            }
        }
        if (!format) {
            var formats = info.streaming_data && info.streaming_data.adaptive_formats || [];
            var audio = formats.filter(function (entry) {
                return entry.has_audio;
            }).sort(function (left, right) {
                return (right.bitrate || 0) - (left.bitrate || 0);
            });
            format = audio[0] || null;
        }
        if (!format) {
            return Promise.reject(new Error('No audio stream was offered by ' + client));
        }
        if (format.url) {
            return Promise.resolve(format);
        }
        var player = api && api.session && api.session.player;
        if (typeof format.decipher === 'function' && player) {
            return Promise.resolve(format.decipher(player)).then(function (url) {
                format.url = url;
                return format;
            });
        }
        return Promise.reject(new Error('Audio stream needs deciphering but no player is available for ' + client));
    }

    function downloadWithClient(api, item, client) {
        return api.getBasicInfo(item.id, { client: client }).then(function (info) {
            return chooseAudio(info, api, client).then(function (format) {
                var mime = String(format.mime_type || 'audio/mp4').split(';')[0].trim();
                return fetchAudio(format, mime).then(function (blob) {
                    if (!blob.type || blob.type.indexOf('audio/') !== 0) {
                        blob = new Blob([blob], { type: mime });
                    }
                    var basic = info.basic_info || {};
                    return {
                        blob: blob,
                        metadata: {
                            id: item.id,
                            title: basic.title || item.title || 'Untitled',
                            artist: item.artist || basic.author || '',
                            album: item.album || '',
                            duration: basic.duration || item.duration || 0,
                            thumbnail: item.thumbnail || thumbnailOf(basic) || '',
                            year: item.year || ''
                        }
                    };
                });
            });
        });
    }

    function download(item) {
        if (!item || !item.id) {
            return Promise.reject(new Error('This item does not have a downloadable track id'));
        }
        return downloadSession().catch(function () {
            return session();
        }).then(function (api) {
            var clients = ['VISIONOS', 'IOS', 'ANDROID', 'WEB', 'TV'];
            var errors = [];
            function attempt(index) {
                if (index >= clients.length) {
                    var details = errors.map(function (error, errorIndex) {
                        return clients[errorIndex] + ': ' + (error.message || 'stream unavailable');
                    }).join('; ');
                    throw new Error('No playable audio stream was found. ' + details);
                }
                return downloadWithClient(api, item, clients[index]).catch(function (error) {
                    errors.push(error);
                    return attempt(index + 1);
                });
            }
            return attempt(0).catch(function (lastError) {
                throw new Error(lastError.message || 'Audio download failed');
            });
        });
    }

    function downloadUrl(value) {
        var url = String(value || '').trim();
        var videoId = '';
        var match = url.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/i) ||
            url.match(/[?&]v=([A-Za-z0-9_-]{6,})/i) ||
            url.match(/youtube\.com\/(?:shorts|embed)\/([A-Za-z0-9_-]{6,})/i);
        if (match) {
            videoId = match[1];
        } else if (/^[A-Za-z0-9_-]{6,}$/.test(url)) {
            videoId = url;
        }
        if (!videoId) {
            return Promise.reject(new Error('This CSV URL is not a supported YouTube track URL'));
        }
        return download({ id: videoId, type: 'track', title: videoId, artist: '' });
    }

    return {
        search: search,
        browse: browse,
        artist: function (item) {
            return session().then(function (api) {
                return artistPage(api, item);
            });
        },
        download: download,
        downloadUrl: downloadUrl
    };
})();

window.MusicPlusYtmProvider = MusicPlusYtmProvider;
