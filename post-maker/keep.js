/* Remembers small things on this computer: your draft, your site address and your key (only if you say so). */
window.Keep = {
  practice: false,
  get: function (name) { try { return JSON.parse(localStorage.getItem('mw-' + name)); } catch (e) { return null; } },
  set: function (name, value) { try { localStorage.setItem('mw-' + name, JSON.stringify(value)); } catch (e) { /* storage is full or turned off */ } },
  drop: function (name) { try { localStorage.removeItem('mw-' + name); } catch (e) { /* nothing to remove */ } }
};
