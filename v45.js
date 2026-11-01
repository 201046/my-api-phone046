/* v45.js —— 小行为：让「实时互动」不再沉在页面最底下
   1) 经典飞行棋：对局页撑满一屏（棋盘自动缩放），TA 的聊天条固定在下面，不用翻页。
   2) 测一测：互动区点一下标题可以收起/展开。 */
(function () {
  function fitGame() {
    var app = document.getElementById('flightApp'), root = document.getElementById('flightRoot'); if (!app || !root) return;
    var has = !!root.querySelector('.fl-game');
    app.classList.toggle('fl-fit', has);
    if (has) { root.style.setProperty('--fl-top', Math.max(0, Math.round(root.getBoundingClientRect().top - app.getBoundingClientRect().top)) + 'px'); }
  }
  function boot() {
    var root = document.getElementById('flightRoot');
    if (root) { new MutationObserver(fitGame).observe(root, { childList: true }); fitGame(); }
    document.addEventListener('click', function (e) {
      var w = e.target.closest && e.target.closest('.tr-inter .tr-who'); if (!w) return;
      var s = w.closest('.tr-inter'); if (s) s.classList.toggle('min');
    });
    window.addEventListener('resize', fitGame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
