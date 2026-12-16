window.addEventListener("error", function (event) {
  window.startupError = String(event.message || "JavaScript").slice(0, 140);
});
window.addEventListener("unhandledrejection", function (event) {
  window.startupError = String(event.reason || "Startup").slice(0, 140);
});
// Older Android System WebView builds may lack these APIs even on newer phones.
if (!crypto.randomUUID) {
  crypto.randomUUID = function () {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    return Array.from(
      b,
      (n, i) =>
        ([4, 6, 8, 10].includes(i) ? "-" : "") +
        n.toString(16).padStart(2, "0"),
    ).join("");
  };
}
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, "at", {
    configurable: true,
    writable: true,
    value: function (index) {
      const i = Math.trunc(index) || 0;
      return this[i < 0 ? this.length + i : i];
    },
  });
}
if (!Object.hasOwn) {
  Object.hasOwn = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
}
