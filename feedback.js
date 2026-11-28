/* feedback.js —— 设置里的「反馈 / 提 Bug」：点一下就打开 GitHub 的 Issues 提交页，并自动带上版本号和机型。
   仓库地址只在下面 REPO 这一行改（格式：GitHub 用户名/仓库名）。 */
(function () {
    'use strict';
    var REPO = 'liiikkk071/my-api-phone';

    function go(kind) {
        var q = ['template=' + (kind === 'idea' ? 'idea.yml' : 'bug.yml')];
        if (kind !== 'idea') {
            q.push('version=' + encodeURIComponent(String(window.XSJ_VER || '').slice(0, 40)));
            q.push('device=' + encodeURIComponent(String(navigator.userAgent || '').slice(0, 200)));
        }
        var url = 'https://github.com/' + REPO + '/issues/new?' + q.join('&');
        var w = null;
        try { w = window.open(url, '_blank', 'noopener'); } catch (e) { }
        if (!w) location.href = url;
    }

    // 用事件委托：设置页的卡片会被「设置整理」挪来挪去，这样不管挪到哪都能点
    document.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-fb]') : null;
        if (t) go(t.getAttribute('data-fb'));
    });
})();
