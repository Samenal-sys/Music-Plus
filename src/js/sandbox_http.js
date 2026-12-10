(function () {
    var channel = window.name || 'musicplus-http';
    function send(message) {
        message.__musicplusHttp = channel;
        try {
            parent.postMessage(message, '*');
        } catch (error) {
        }
    }
    window.addEventListener('message', function (event) {
        var data = event && event.data;
        if (!data || data.__musicplusHttp !== channel || data.type !== 'request') {
            return;
        }
        try {
            var xhr = new XMLHttpRequest({ mozSystem: true });
            xhr.open(data.method || 'GET', data.url, true);
            xhr.responseType = 'arraybuffer';
            xhr.timeout = data.timeout || 60000;
            if (data.headers) {
                Object.keys(data.headers).forEach(function (name) {
                    try {
                        xhr.setRequestHeader(name, data.headers[name]);
                    } catch (error) {
                    }
                });
            }
            xhr.onload = function () {
                var bytes = new Uint8Array(xhr.response || new ArrayBuffer(0));
                var binary = '';
                var size = 32768;
                for (var index = 0; index < bytes.length; index += size) {
                    binary += String.fromCharCode.apply(null, bytes.subarray(index, index + size));
                }
                send({
                    type: 'response',
                    id: data.id,
                    status: xhr.status,
                    statusText: xhr.statusText,
                    url: xhr.responseURL || data.url,
                    headers: xhr.getAllResponseHeaders(),
                    body: btoa(binary)
                });
            };
            xhr.onerror = function () {
                send({ type: 'response', id: data.id, status: 0, error: 'network' });
            };
            xhr.ontimeout = function () {
                send({ type: 'response', id: data.id, status: 0, error: 'timeout' });
            };
            xhr.send(data.body === undefined ? null : data.body);
        } catch (error) {
            send({ type: 'response', id: data.id, status: 0, error: String(error && error.message || error) });
        }
    }, false);
    send({ type: 'ready' });
})();
