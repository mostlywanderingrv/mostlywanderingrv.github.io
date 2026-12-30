/* Resizes photos and makes the picture used on social media. Drawing a new copy also removes the hidden location data. */
window.Pictures = (function () {
  'use strict';
  function open(file) {
    var fail = function () { throw new Error('This picture could not be opened. Save it as a JPG and try again. iPhone HEIC photos open in Safari but not in Chrome.'); };
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return viaTag(file).catch(fail); });
    return viaTag(file).catch(fail);
  }
  function viaTag(file) {
    return new Promise(function (yes, no) { var i = new Image(); i.onload = function () { yes(i); }; i.onerror = no; i.src = URL.createObjectURL(file); });
  }
  function board(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function out(c, q) { return new Promise(function (yes, no) { c.toBlob(function (b) { b ? yes(b) : no(new Error('The picture could not be saved.')); }, 'image/jpeg', q || 0.82); }); }
  function fill(g, im, x, y, w, h) {
    var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, r = Math.max(w / iw, h / ih), sw = w / r, sh = h / r;
    g.drawImage(im, (iw - sw) / 2, (ih - sh) * (ih > iw ? 0.35 : 0.5), sw, sh, x, y, w, h);
  }
  function fit(im, max) {
    var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, r = Math.min(1, max / Math.max(iw, ih)), c = board(Math.round(iw * r), Math.round(ih * r));
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return out(c).then(function (b) { return { blob: b, w: c.width, h: c.height }; });
  }
  function wide(im) { var c = board(1200, 630); fill(c.getContext('2d'), im, 0, 0, 1200, 630); return out(c); }
  function lines(g, words, max) {
    var all = [], cur = '';
    words.split(/\s+/).forEach(function (w) { var t = (cur + ' ' + w).trim(); if (g.measureText(t).width <= max || !cur) cur = t; else { all.push(cur); cur = w; } });
    return all.concat(cur);
  }
  /* The tall picture for Instagram and TikTok: photo on top, title below, stop sign in the corner */
  function card(im, title, stop) {
    var css = getComputedStyle(document.documentElement), pine = css.getPropertyValue('--pine').trim() || '#1F3B36', aspen = css.getPropertyValue('--aspen').trim() || '#ECB13B', F = '"National Park", sans-serif';
    var ready = document.fonts && document.fonts.load ? Promise.all(['600', '700', '800'].map(function (w) { return document.fonts.load(w + ' 40px "National Park"'); })).catch(function () {}) : Promise.resolve();
    return ready.then(function () {
      var c = board(1080, 1350), g = c.getContext('2d'), size = 84, L;
      g.fillStyle = pine; g.fillRect(0, 0, 1080, 1350); fill(g, im, 0, 0, 1080, 900);
      do { g.font = '700 ' + size + 'px ' + F; L = lines(g, title, 930); if (L.length * size * 1.1 <= 260) break; size -= 4; } while (size > 40);
      g.fillStyle = '#fff'; g.textBaseline = 'top';
      L.forEach(function (t, i) { g.fillText(t, 75, 985 + i * size * 1.1); });
      g.fillStyle = aspen; g.font = '600 42px ' + F; g.fillText('MostlyWandering', 75, 1262);
      var box = function (x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
      g.fillStyle = pine; box(845, 820, 160, 160, 18); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; box(853, 828, 144, 144, 13); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 34px ' + F; g.fillText('Stop', 925, 859); g.font = '800 ' + (String(stop).length > 2 ? 60 : 78) + 'px ' + F; g.fillText(String(stop), 925, 924);
      return out(c, 0.86);
    });
  }
  return { open: open, fit: fit, wide: wide, card: card };
})();
