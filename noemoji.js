/* noemoji.js —— 把页面里的彩色 emoji 换成统一的细线条小图标（只处理「测一测」和「飞行棋」两个页面里的界面文字）。
   对话气泡里 TA 自己发的文字不动；没收录的字符也不动。要加新图标：在 PATHS 里写一条 24x24 的线条路径，再在 MAP 里对应上。 */
(function () {
  var PATHS = {
    balloon: 'M12 3c3.3 0 5.500 2.500 5.500 5.800 0 3.600-2.700 6.200-5.500 7.700-2.800-1.500-5.500-4.100-5.500-7.700C6.500 5.500 8.700 3 12 3zM12 16.500l-1 1.500h2l-1-1.500zM12 18c0 1.500 1.500 2 1.500 3.500',
    cards: 'M6 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM19 7.500l1.500 1V19M10.500 9.500l.6 1.700 1.700.6-1.700.6-.6 1.700-.6-1.700-1.700-.6 1.700-.6z',
    plane: 'M17.800 19.200 16 11l3.500-3.500C21 6 21.500 4 21 3c-1-.5-3 0-4.500 1.500L13 8 4.800 6.200c-.5-.1-.9.1-1.100.5l-.3.5c-.2.5-.1 1 .3 1.300L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.500 5.300c.3.400.8.500 1.300.3l.5-.2c.4-.3.6-.7.5-1.200z',
    cloudsun: 'M12 2v2M4.900 4.900l1.400 1.400M20 12h2M19.100 4.900l-1.400 1.400M15.900 12.700a4 4 0 0 0-5.900-4.100M13 22H7a5 5 0 1 1 4.900-6H13a3 3 0 0 1 0 6z',
    stamp: 'M12 3a4 4 0 0 1 4 4c0 1.500-.8 2.800-2 3.500V12h-4v-1.500C8.800 9.800 8 8.500 8 7a4 4 0 0 1 4-4zM6 15h12a1 1 0 0 1 1 1v2H5v-2a1 1 0 0 1 1-1zM5 21h14',
    scale: 'M12 3v18M5 21h14M5 7h14M7 7l-3 7a3 3 0 0 0 6 0L7 7zM17 7l-3 7a3 3 0 0 0 6 0l-3-7z',
    spark: 'M12 3c.6 4.600 2.400 6.400 7 7-4.600.6-6.400 2.400-7 7-.6-4.600-2.400-6.400-7-7 4.600-.6 6.400-2.400 7-7zM19 17v3M17.500 18.500h3',
    sunrise: 'M12 3v3M5.600 8.600 7 10M18.400 8.600 17 10M3 17h18M7 17a5 5 0 0 1 10 0M5 21h14',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400',
    cloud: 'M7 18a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 10a4 4 0 0 1-.5 8H7z',
    rain: 'M7 14a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 6a4 4 0 0 1-.5 8H7zM8 18l-1 2M12 18l-1 2M16 18l-1 2',
    storm: 'M7 13a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 5a4 4 0 0 1-.5 8M12 11l-2.500 4h3L10.500 20',
    rainbow: 'M3 18a9 9 0 0 1 18 0M6.500 18a5.500 5.500 0 0 1 11 0M10 18a2 2 0 0 1 4 0',
    beach: 'M3 19c1.500 0 1.500 1 3 1s1.500-1 3-1 1.500 1 3 1 1.500-1 3-1 1.500 1 3 1M12 4a6 6 0 0 1 6 6H6a6 6 0 0 1 6-6zM12 10v7',
    mountain: 'M3 19l6-11 4 7 2-3 6 7H3z',
    lantern: 'M9 4h6M8 5h8a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM9 15v2h6v-2M12 17v3M10 5v10M14 5v10',
    tree: 'M12 3l5 7h-3l4 6H6l4-6H7l5-7zM12 16v5',
    books: 'M5 4h4v16H5zM9 4h4v16H9zM15 5l4 1-3.500 14-4-1z',
    tent: 'M3 20 12 5l9 15H3zM12 20v-6l-3 6M12 14l3 6',
    camera: 'M4 8h3l1.500-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
    dango: 'M9 6a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM9 18a3 3 0 1 0 6 0 3 3 0 0 0-6 0z',
    leaf: 'M5 19c0-8 4-13 14-14 0 9-4 14-12 14M5 19l7-7',
    gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C10 3 6.500 4 8 7M12 7c2-4 5.500-3 4 0',
    tulip: 'M12 21v-8M8 4c0 5 1.500 8 4 9 2.500-1 4-4 4-9l-2.500 2L12 3.500 10.500 6 8 4zM9 17c1-1 2-1.500 3-1.500M15 17c-1-1-2-1.500-3-1.500',
    shield: 'M12 3l8 3v6c0 4.500-3.200 7.800-8 9-4.800-1.200-8-4.500-8-9V6l8-3z',
    laugh: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 10l1.500 1M15.500 10 14 11M7.500 13.500h9a4.500 4.500 0 0 1-9 0z',
    brain: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 3 3 3 0 0 0 1.500 2.600A3.500 3.500 0 0 0 9 19a2 2 0 0 0 3-1.700V6a2 2 0 0 0-3-2zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 3 3 3 0 0 1-1.500 2.600A3.500 3.500 0 0 1 15 19a2 2 0 0 1-3-1.700V6a2 2 0 0 1 3-2z',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    flame: 'M12 3c1 3.500 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500 0 1.500 1 2.500 2 2.500 0-3-1-5 1-8z',
    cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9zM16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    moon: 'M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z',
    walk: 'M13 4.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM11 21l1-6-2.500-2.500L11 8l3 3 3 .5M9 12l-2 3M13 15l2 6',
    noodle: 'M3 12h18a9 9 0 0 1-18 0zM8 12c0-3 1-5 3-7M13 12c0-3 1-5 3-7M18 3 14 9',
    chat: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 3.500V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    pencil: 'M4 20l1-4L16.500 4.500a2 2 0 0 1 3 3L8 19l-4 1zM14 7l3 3',
    heart: 'M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z',
    party: 'M4 20l4-10 6 6-10 4zM14 4v2M19 9h2M17 5l1.500-1.500M16 11l3-1',
    cake: 'M4 20h16v-6H4zM6 14v-4h12v4M12 10V7M12 4.500v.01',
    mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
    pray: 'M12 21c-3-2-5-4-5-8 0-2 1-3 2-4l3 3 3-3c1 1 2 2 2 4 0 4-2 6-5 8zM12 4v6',
    bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7z',
    swords: 'M5 19 19 5M14 5h5v5M5 5l14 14'
  };
  var MAP = {
    '🎈': 'balloon', '🃏': 'cards', '🛫': 'plane', '✈': 'plane', '⛅': 'cloudsun', '🔏': 'stamp', '⚖': 'scale', '✨': 'spark', '🌅': 'sunrise', '🌇': 'sunrise',
    '☀': 'sun', '☁': 'cloud', '🌧': 'rain', '☔': 'rain', '⛈': 'storm', '🌈': 'rainbow', '🏖': 'beach', '🏔': 'mountain', '🏮': 'lantern', '🌲': 'tree',
    '📚': 'books', '⛺': 'tent', '📷': 'camera', '🍡': 'dango', '🌿': 'leaf', '🍃': 'leaf', '🎁': 'gift', '🌷': 'tulip', '🛡': 'shield', '😆': 'laugh', '🧠': 'brain',
    '🔍': 'search', '🔥': 'flame', '🍵': 'cup', '☕': 'cup', '🎯': 'target', '🌙': 'moon', '🚶': 'walk', '🍜': 'noodle', '💬': 'chat', '✏': 'pencil',
    '🤍': 'heart', '🫶': 'heart', '🎉': 'party', '🍰': 'cake', '🎤': 'mic', '🙏': 'pray', '⚡': 'bolt', '⚔': 'swords'
  };
  var RE = new RegExp('(' + Object.keys(MAP).join('|') + ')\\uFE0F?', 'g');
  var SKIP = 'script,style,textarea,input,svg,.li,.bd-b,.bd-log,.bd-sb,.bd-live,.flv-bub,.tr-bubble';
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + PATHS[k] + '"/></svg>'; }
  function fix(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 3) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = w.nextNode())) { RE.lastIndex = 0; if (RE.test(n.nodeValue)) { var p = n.parentElement; if (p && !p.closest(SKIP)) list.push(n); } }
    list.forEach(function (t) {
      var txt = t.nodeValue, frag = document.createDocumentFragment(), last = 0, m; RE.lastIndex = 0;
      while ((m = RE.exec(txt))) {
        if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
        var s = document.createElement('span'); s.className = 'li'; s.innerHTML = svg(MAP[m[1]]); frag.appendChild(s); last = m.index + m[0].length;
      }
      if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      t.parentNode.replaceChild(frag, t);
    });
  }
  var pend = false, roots = [];
  function schedule(n) { roots.push(n); if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; var r = roots; roots = []; r.forEach(function (x) { if (x.isConnected !== false) fix(x.nodeType === 3 ? x.parentNode : x); }); }); }
  function watch(el) {
    if (!el) return; fix(el);
    new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') schedule(m.target); else m.addedNodes.forEach(function (a) { schedule(a); }); }); }).observe(el, { childList: true, subtree: true, characterData: true });
  }
  function init() { watch(document.getElementById('flightApp')); watch(document.getElementById('tarotApp')); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.NoEmoji = { fix: fix };
})();
