/* v43：发现页发布框展开 / 收起 */
(function () {
  'use strict';
  var box = document.getElementById('momentsCompose'), ta = document.getElementById('newPostContent');
  if (!box || !ta) return;
  function open() { box.classList.remove('mm-collapsed'); }
  function fold() { box.classList.add('mm-collapsed'); try { ta.blur(); } catch (e) { } }
  ta.addEventListener('focus', open);
  box.addEventListener('click', function (e) { if (box.classList.contains('mm-collapsed')) { open(); try { ta.focus(); } catch (_) { } } });
  var f = document.getElementById('mmFold'); if (f) f.onclick = function (e) { e.stopPropagation(); fold(); };
  var pb = document.getElementById('postBtn');
  if (pb) pb.addEventListener('click', function () { setTimeout(function () { if (!ta.value.trim()) fold(); }, 60); });
  // 切走再切回来，如果没写东西就保持收起
  document.querySelectorAll('#wechatTabs .tab').forEach(function (t) { t.addEventListener('click', function () { if (!ta.value.trim()) fold(); }); });
})();
