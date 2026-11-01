/* netease.js —— 网易云接入：自备「中转接口」+ 扫码登录 + 搜索 / 歌单 / 播放链接 / 歌词
 * DEFAULT_BASE 留空 = 玩家自己填接口地址；想给所有玩家用你自己的接口，就在这里填，例如 'https://xxx.vercel.app'
 * 登录凭证（cookie）只存在这台手机的 store 里，不会发给小手机服务器以外的任何地方（只会发给你填的接口）。 */
(function () {
    'use strict';
    const DEFAULT_BASE = '';
    const g = (k) => { try { return store.getItem(k) || ''; } catch (e) { return ''; } };
    const s = (k, v) => { try { v ? store.setItem(k, v) : store.removeItem(k); } catch (e) {} };
    const N = window.NCM = {};
    N.defaultBase = DEFAULT_BASE;
    N.base = () => (g('ncm_base') || DEFAULT_BASE).replace(/\/+$/, '');
    N.setBase = (u) => s('ncm_base', String(u || '').trim().replace(/\/+$/, ''));
    N.cookie = () => g('ncm_cookie');
    N.uid = () => g('ncm_uid');
    N.loggedIn = () => !!N.cookie();
    N.logout = () => { s('ncm_cookie', ''); s('ncm_uid', ''); };

    async function api(path, params, noCookie) {
        const b = N.base(); if (!b) throw new Error('还没填接口地址');
        const q = new URLSearchParams(Object.assign({}, params || {}, { timestamp: Date.now() }));
        if (!noCookie && N.cookie()) q.set('cookie', N.cookie());
        if (/vercel\.app/i.test(b)) q.set('randomCNIP', 'true');
        let r; try { r = await fetch(b + path + '?' + q.toString(), { cache: 'no-store' }); } catch (e) { throw new Error('连不上接口：确认地址是 https 开头，并且已经部署成功'); }
        try { return await r.json(); } catch (e) { throw new Error('接口返回的不是数据，地址可能填错了'); }
    }
    const song = (x) => ({ id: x.id, name: x.name || '未知', ar: (x.ar || x.artists || []).map(a => a.name).join(' / '), pic: (x.al && x.al.picUrl) || (x.album && x.album.picUrl) || '' });

    N.ping = () => api('/cloudsearch', { keywords: 'a', limit: 1 }, true);
    N.qrStart = async () => {
        const k = await api('/login/qr/key', {}, true); const key = k && k.data && k.data.unikey; if (!key) throw new Error('取不到二维码，接口可能被限流了，稍后再试');
        const c = await api('/login/qr/create', { key: key, qrimg: true }, true); return { key: key, img: c && c.data && c.data.qrimg };
    };
    // 返回：800 过期 / 801 等待扫码 / 802 已扫待确认 / 803 成功
    N.qrCheck = async (key) => {
        const j = await api('/login/qr/check', { key: key }, true);
        if (j.code === 803 && j.cookie) { s('ncm_cookie', j.cookie); try { const a = await api('/user/account'); const p = a && (a.profile || (a.data && a.data.profile)); if (p && p.userId) s('ncm_uid', String(p.userId)); } catch (e) {} }
        return j.code;
    };
    N.search = async (kw) => { const j = await api('/cloudsearch', { keywords: kw, limit: 20 }); return ((j.result && j.result.songs) || []).map(song); };
    N.playlists = async () => { if (!N.uid()) return []; const j = await api('/user/playlist', { uid: N.uid(), limit: 40 }); return (j.playlist || []).map(p => ({ id: p.id, name: p.name, n: p.trackCount })); };
    N.tracks = async (id) => { const j = await api('/playlist/track/all', { id: id, limit: 60 }); return (j.songs || []).map(song); };
    // 每次播放前现取（链接大约 20 分钟就过期）
    N.songUrl = async (id) => {
        const j = await api('/song/url/v1', { id: id, level: 'exhigh' }); const d = j && j.data && j.data[0];
        if (!d || !d.url) return { url: '' };
        return { url: String(d.url).replace(/^http:/i, 'https:'), trial: !!d.freeTrialInfo };
    };
    N.lyric = async (id) => { const j = await api('/lyric', { id: id }); return (j && j.lrc && j.lrc.lyric) || ''; };
})();
