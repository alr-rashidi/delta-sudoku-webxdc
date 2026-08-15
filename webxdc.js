// webxdc.js shim for browser/dev testing.
// In a real messenger, this file is provided by the host and should NOT be
// included in the .xdc package. This shim lets the app run in a normal browser
// and in the Bolt dev server by providing no-op / local-storage backed stubs.

(function () {
  const KEY = "webxdc-shim-state";
  const listeners = [];
  let serial = 0;

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch (e) {
      return [];
    }
  }
  function save(updates) {
    localStorage.setItem(KEY, JSON.stringify(updates));
  }

  const shim = {
    selfAddr: "self@local",
    selfName: "Me",

    sendUpdate: function (update, descr) {
      const updates = load();
      serial += 1;
      const entry = {
        payload: update.payload,
        serial: serial,
        max_serial: serial,
        info: update.info || "",
        document: update.document || "",
        summary: update.summary || "",
      };
      updates.push(entry);
      save(updates);
      // deliver to local listeners asynchronously
      setTimeout(function () {
        listeners.forEach(function (cb) {
          try {
            cb(entry);
          } catch (e) {
            console.error("listener error", e);
          }
        });
      }, 0);
      return Promise.resolve();
    },

    setUpdateListener: function (cb, serialArg) {
      listeners.push(cb);
      const updates = load();
      const fromSerial = serialArg || 0;
      // deliver existing updates asynchronously
      setTimeout(function () {
        updates
          .filter(function (u) {
            return u.serial > fromSerial;
          })
          .forEach(function (u) {
            try {
              cb(u);
            } catch (e) {
              console.error("listener error", e);
            }
          });
      }, 0);
      return Promise.resolve();
    },

    sendToChat: function (message) {
      // In the browser shim we just offer the file as a download.
      return new Promise(function (resolve, reject) {
        try {
          if (message.file) {
            let blob;
            const f = message.file;
            if (f.blob) {
              blob = f.blob;
            } else if (f.base64) {
              const bin = atob(f.base64);
              const arr = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
              blob = new Blob([arr]);
            } else if (f.plainText != null) {
              blob = new Blob([f.plainText], { type: "text/plain" });
            }
            if (blob) {
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = f.name || "download";
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(function () {
                URL.revokeObjectURL(url);
              }, 1000);
            }
          }
          resolve();
        } catch (e) {
          reject(e);
        }
      });
    },
  };

  window.webxdc = shim;
})();
