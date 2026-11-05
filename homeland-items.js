/* homeland-items.js —— 小家园的像素家具目录（原创像素画，逐像素用代码画出）
   anchor：落地家具以「底边中心」为锚点，墙饰以「正中心」为锚点。
   draw(P, 主色, {on, dp, now, frame})；anim:true 的会随时间换帧；pal:false 表示不可换色 */
(function () {
    'use strict';
    const A = window.HLA; if (!A) return;
    const S = A.shade, ITEMS = {};
    const CATS = [['seat', '座椅沙发'], ['bed', '床'], ['table', '桌柜'], ['light', '灯光'], ['plant', '绿植'], ['rug', '地毯'], ['wall', '墙饰'], ['toy', '小物宠物'], ['out', '庭院']];
    function def(k, o) { o.k = k; o.layer = o.layer || 'floor'; o.where = o.where || 'in'; o.price = o.price || 0; ITEMS[k] = o; }
    const sit = (dx, lift, dy, act) => ({ dx: dx, dy: dy == null ? 1 : dy, lift: lift, pose: 'sit', act: act });
    const stand = (dx, act, dy) => ({ dx: dx, dy: dy == null ? 5 : dy, lift: 0, pose: 'stand', act: act });
    const lie = (dx, lift, dy, act, blanket) => ({ dx: dx, dy: dy == null ? 1 : dy, lift: lift, pose: 'sleep', act: act, blanket: blanket !== false });
    const wood = '#c99a6b';

    // ===== 座椅 =====
    def('sofa', { n: '布艺沙发', cat: 'seat', w: 36, h: 22, price: 0, c: '#f3e6d6', use: 'sofa', spots: [sit(-9, 5), sit(9, 5)], draw(P, c) { P.rr(2, 0, 32, 14, S(c, -.04)); P.rr(0, 8, 7, 14, S(c, -.12)); P.rr(29, 8, 7, 14, S(c, -.12)); P.b(7, 13, 22, 8, S(c, .16)); P.r(18, 14, 1, 7, S(c, -.16)); P.r(2, 20, 3, 2, S(c, -.45)); P.r(31, 20, 3, 2, S(c, -.45)); P.rr(9, 6, 8, 7, '#f0a9b8'); P.p(10, 7, '#fbd3dc'); } });
    def('armchair', { n: '单人椅', cat: 'seat', w: 22, h: 22, price: 8, c: '#f6c9d4', use: 'sofa', spots: [sit(0, 5)], draw(P, c) { P.rr(2, 0, 18, 14, S(c, -.04)); P.rr(0, 8, 5, 14, S(c, -.12)); P.rr(17, 8, 5, 14, S(c, -.12)); P.b(5, 13, 12, 8, S(c, .16)); P.r(2, 20, 2, 2, S(c, -.45)); P.r(18, 20, 2, 2, S(c, -.45)); } });
    def('beanbag', { n: '懒人沙发', cat: 'seat', w: 24, h: 14, price: 10, c: '#cfdeeb', use: 'sofa', spots: [sit(0, 4)], draw(P, c) { P.e(12, 8, 12, 6.5, c); P.e(12, 5, 8, 4, S(c, .1)); P.l(6, 6, 18, 6, S(c, -.2)); P.p(7, 4, S(c, .45)); P.p(8, 3, S(c, .45)); } });
    def('stool', { n: '小圆凳', cat: 'seat', w: 10, h: 12, price: 4, c: '#ffd9a0', use: 'sofa', spots: [sit(0, 7)], draw(P, c) { P.e(5, 2.5, 5, 2.5, S(c, .1)); P.b(0, 3, 10, 3, c); P.r(1, 6, 2, 6, S(c, -.3)); P.r(7, 6, 2, 6, S(c, -.3)); } });
    def('bench', { n: '户外长椅', cat: 'out', where: 'out', w: 30, h: 20, price: 12, c: wood, use: 'bench', spots: [sit(-7, 5), sit(7, 5)], draw(P, c) { P.r(2, 0, 2, 11, S(c, -.25)); P.r(26, 0, 2, 11, S(c, -.25)); P.b(0, 0, 30, 4, c); P.b(0, 5, 30, 3, S(c, .05)); P.b(0, 11, 30, 4, S(c, .12)); P.b(2, 15, 3, 5, S(c, -.25)); P.b(25, 15, 3, 5, S(c, -.25)); } });

    // ===== 床 =====
    const bed = (P, c, w, dbl) => { const h = dbl ? 30 : 26, t = h - 24; P.b(0, 4 + t, 4, 20, '#a8754f'); P.b(w - 4, 12 + t, 4, 12, '#a8754f'); P.b(4, 12 + t, w - 8, 12, '#fff6ea'); P.b(18, 12 + t, w - 22, 12, c); for (let i = 0; i < 4; i++) P.r(19 + i * 6, 12 + t, 2, 12, S(c, .12)); P.r(18, 12 + t, w - 22, 1, S(c, .3)); P.e(11, 11 + t, 6, 3, '#ffffff'); if (dbl) P.e(11, 6 + t, 6, 2.5, '#fffaf0'); P.r(1, 23 + t, 3, 1, '#6b4a3a'); P.r(w - 3, 23 + t, 2, 1, '#6b4a3a'); };
    def('bed1', { n: '单人床', cat: 'bed', w: 44, h: 26, price: 0, c: '#f0a9b8', use: 'bed', spots: [lie(-9, 12, 1, '在床上睡觉')], draw(P, c) { bed(P, c, 44, false); } });
    def('bed2', { n: '双人床', cat: 'bed', w: 58, h: 32, price: 40, c: '#9bbbd9', use: 'bed', spots: [lie(-14, 14, 1, '在床上睡觉'), lie(-14, 19, 0, '在床上睡觉')], draw(P, c) { bed(P, c, 58, true); } });

    // ===== 桌柜 =====
    def('teatable', { n: '茶桌', cat: 'table', w: 42, h: 22, price: 0, c: '#e7cfae', use: 'tea', spots: [sit(-16, 5, 1, '在喝茶'), sit(16, 5, 1, '在喝茶')], draw(P, c) { P.b(0, 12, 9, 10, '#ffd9a0'); P.b(33, 12, 9, 10, '#f6c9d4'); P.r(18, 11, 6, 9, S(c, -.25)); P.e(21, 20, 7, 2, S(c, -.22)); P.rr(10, 7, 22, 5, c); P.r(15, 4, 4, 3, '#ffffff'); P.r(23, 5, 3, 2, '#ffffff'); P.p(16, 2, '#dcd5e0'); P.p(17, 1, '#dcd5e0'); } });
    def('desk', { n: '书桌', cat: 'table', w: 38, h: 32, price: 14, c: '#e7cfae', use: 'desk', spots: [sit(0, 4, 9, '在书桌前写东西')], draw(P, c) { P.b(0, 14, 38, 4, c); P.b(1, 18, 3, 13, S(c, -.25)); P.b(34, 18, 3, 13, S(c, -.25)); P.b(23, 18, 11, 8, S(c, -.1)); P.p(28, 21, '#8a6e50'); P.b(3, 1, 14, 11, '#4a4a55'); P.r(4, 2, 12, 8, '#bfe3f5'); P.r(5, 3, 6, 1, '#fff'); P.r(9, 12, 4, 2, '#4a4a55'); P.b(21, 8, 9, 6, '#f0a9b8'); P.b(22, 5, 7, 3, '#ffe08a'); P.b(11, 22, 14, 3, '#9bbbd9'); P.r(12, 25, 2, 6, '#7e93a6'); P.r(22, 25, 2, 6, '#7e93a6'); } });
    def('dining', { n: '餐桌', cat: 'table', w: 48, h: 24, price: 18, c: '#d9b890', use: 'tea', spots: [sit(-18, 5, 1, '在吃饭'), sit(18, 5, 1, '在吃饭')], draw(P, c) { P.b(0, 12, 9, 12, '#f0a9b8'); P.b(39, 12, 9, 12, '#bfe0b4'); P.b(8, 10, 32, 4, c); P.b(10, 14, 3, 10, S(c, -.25)); P.b(35, 14, 3, 10, S(c, -.25)); P.e(17, 8, 4, 1.6, '#fff'); P.e(31, 8, 4, 1.6, '#fff'); P.r(23, 4, 2, 5, '#8fc096'); P.e(24, 3, 2.4, 2, '#f6a9bd'); } });
    def('coffee', { n: '小茶几', cat: 'table', w: 26, h: 13, price: 6, c: '#d9c7ad', draw(P, c) { P.rr(0, 3, 26, 4, c); P.b(2, 7, 3, 6, S(c, -.25)); P.b(21, 7, 3, 6, S(c, -.25)); P.b(5, 0, 5, 3, '#ffffff'); P.b(13, 1, 8, 2, '#f0a9b8'); P.b(14, 0, 6, 1, '#9bbbd9'); } });
    def('shelf', { n: '书架', cat: 'table', w: 26, h: 44, price: 16, c: '#e7cfae', use: 'shelf', spots: [stand(0, '在书架前翻书')], draw(P, c) { P.b(0, 0, 26, 44, c); P.r(2, 2, 22, 40, S(c, -.3)); const cols = ['#f0a9b8', '#9bbbd9', '#ffe08a', '#8fc096', '#c7b8e6', '#ffd9a0']; for (let r = 0; r < 4; r++) { const y = 2 + r * 10; P.r(2, y + 9, 22, 1, S(c, -.12)); let x = 3; for (let i = 0; i < 7; i++) { const w = 2 + ((i + r) % 2), h = 6 + ((i * 3 + r) % 3); P.r(x, y + 9 - h, w, h, cols[(i + r * 2) % 6]); x += w + 1; if (x > 21) break; } } } });
    def('tvstand', { n: '电视柜', cat: 'table', w: 40, h: 30, price: 22, c: '#e7cfae', use: 'tv', anim: true, spots: [stand(0, '在看电视', 6)], draw(P, c, o) { P.b(1, 19, 38, 11, c); P.b(3, 21, 16, 8, S(c, -.12)); P.b(21, 21, 16, 8, S(c, -.12)); P.p(10, 25, '#8a6e50'); P.p(28, 25, '#8a6e50'); P.r(18, 16, 4, 3, '#4a4a55'); P.b(3, 0, 34, 17, '#3a3a45'); const on = o && o.on; P.r(5, 2, 30, 13, on ? '#ffe9b8' : '#232634'); if (on) { P.r(5, 9, 30, 6, '#8fc096'); P.r(5, 12, 30, 3, '#6fae82'); P.e(12 + ((o.frame || 0) * 2), 5, 3, 3, '#ffffff'); P.r(20, 6, 8, 3, '#f6a9bd'); } else { P.l(7, 4, 12, 3, '#3e4258'); } } });
    def('dresser', { n: '五斗柜', cat: 'table', w: 28, h: 24, price: 10, c: '#f3e6d6', use: 'dresser', spots: [stand(0, '在翻衣柜')], draw(P, c) { P.b(0, 0, 28, 24, c); P.b(2, 2, 24, 9, S(c, -.07)); P.b(2, 12, 24, 9, S(c, -.07)); P.r(13, 6, 2, 1, '#b58863'); P.r(13, 16, 2, 1, '#b58863'); P.r(2, 22, 2, 2, S(c, -.4)); P.r(24, 22, 2, 2, S(c, -.4)); } });
    def('wardrobe', { n: '大衣柜', cat: 'table', w: 26, h: 46, price: 20, c: '#f3e6d6', use: 'dresser', spots: [stand(0, '在挑今天穿什么')], draw(P, c) { P.b(0, 0, 26, 46, c); P.b(2, 2, 10, 40, S(c, -.06)); P.b(14, 2, 10, 40, S(c, -.06)); P.r(10, 22, 1, 4, '#b58863'); P.r(15, 22, 1, 4, '#b58863'); P.r(2, 44, 3, 2, S(c, -.4)); P.r(21, 44, 3, 2, S(c, -.4)); } });
    def('fridge', { n: '小冰箱', cat: 'table', w: 20, h: 38, price: 18, c: '#cfe8e0', use: 'fridge', spots: [stand(0, '在翻冰箱找零食')], draw(P, c) { P.b(0, 0, 20, 38, c); P.r(1, 14, 18, 1, S(c, -.3)); P.r(15, 5, 2, 6, S(c, -.4)); P.r(15, 18, 2, 8, S(c, -.4)); P.b(4, 4, 7, 5, '#f6a9bd'); P.r(2, 36, 3, 2, S(c, -.5)); P.r(15, 36, 3, 2, S(c, -.5)); } });
    def('counter', { n: '小厨台', cat: 'table', w: 42, h: 32, price: 22, c: '#f3e6d6', use: 'counter', spots: [stand(-7, '在做饭', 6), stand(8, '在做饭', 6)], draw(P, c) { P.b(0, 14, 42, 18, c); P.b(0, 12, 42, 3, '#d9c7ad'); P.b(2, 17, 17, 12, S(c, -.07)); P.b(22, 17, 17, 12, S(c, -.07)); P.b(26, 6, 12, 6, '#8a8a95'); P.r(28, 4, 8, 2, '#4a4a55'); P.e(8, 8, 4, 3.5, '#e87f8f'); P.b(14, 6, 6, 6, '#bfe0b4'); P.p(9, 3, '#dcd5e0'); P.p(10, 2, '#dcd5e0'); } });
    def('piano', { n: '小钢琴', cat: 'table', w: 38, h: 32, price: 45, c: '#4a4a55', use: 'piano', spots: [sit(0, 4, 9, '在弹琴')], draw(P, c) { P.b(0, 0, 38, 22, c); P.b(3, 2, 32, 7, S(c, .12)); P.b(0, 14, 38, 5, '#ffffff'); [5, 10, 19, 24, 29].forEach(x => P.r(x, 14, 2, 3, c)); P.b(2, 19, 4, 13, S(c, -.1)); P.b(32, 19, 4, 13, S(c, -.1)); P.b(13, 24, 12, 4, '#f0a9b8'); } });
    def('fireplace', { n: '壁炉', cat: 'table', w: 34, h: 38, price: 50, c: '#e9c9b2', use: 'fire', anim: true, glow: { x: 17, y: 26, r: 36, c: '#ffb45c', a: .6, always: true }, spots: [stand(-20, '在壁炉边取暖', 5), stand(20, '在壁炉边取暖', 5)], draw(P, c, o) { P.b(0, 0, 34, 38, c); P.b(-1, 0, 36, 4, S(c, -.12)); P.rr(7, 12, 20, 26, '#3a2f3a'); const f = (o && o.frame) || 0; P.r(12, 32, 10, 5, '#d9742a'); P.r(13, 28 - f, 8, 5 + f, '#ffb45c'); P.r(15, 24 - f * 2, 4, 6 + f, '#ffe08a'); P.p(13 + f, 26, '#ffb45c'); P.b(4, 5, 7, 6, '#f6c9d4'); P.b(14, 4, 4, 7, '#9bbbd9'); P.b(21, 6, 7, 5, '#ffe08a'); } });

    // ===== 灯光 =====
    def('flamp', { n: '落地灯', cat: 'light', w: 14, h: 46, price: 0, c: '#fff0c9', glow: { x: 7, y: 8, r: 34, c: '#ffe3a0', a: .55 }, draw(P, c) { P.r(6, 10, 2, 34, '#b9a58e'); P.b(1, 0, 12, 4, c); P.b(2, 4, 10, 4, S(c, -.06)); P.b(3, 8, 8, 2, S(c, -.14)); P.e(7, 44.5, 5, 1.6, '#b9a58e'); } });
    def('lantern', { n: '纸灯笼', cat: 'light', layer: 'wall', where: 'in', w: 14, h: 26, price: 10, c: '#ffd9b3', glow: { x: 7, y: 15, r: 24, c: '#ffc58a', a: .5 }, draw(P, c) { P.r(6, 0, 2, 5, '#b9a58e'); P.b(3, 4, 8, 2, '#b58863'); P.e(7, 14, 7, 8, c); P.l(1, 12, 13, 12, S(c, -.2)); P.l(1, 16, 13, 16, S(c, -.2)); P.b(3, 21, 8, 2, '#b58863'); P.r(6, 23, 2, 3, '#e87f8f'); } });
    def('nightlamp', { n: '床头灯', cat: 'light', w: 14, h: 22, price: 8, c: '#f6c9d4', glow: { x: 7, y: 6, r: 22, c: '#ffe3a0', a: .5 }, draw(P, c) { P.b(1, 11, 12, 11, '#d9b890'); P.r(3, 15, 8, 1, '#b58863'); P.r(6, 6, 2, 5, '#b9a58e'); P.b(2, 0, 10, 6, c); P.r(3, 5, 8, 1, S(c, -.18)); } });
    def('stringlight', { n: '星星灯串', cat: 'light', layer: 'wall', w: 60, h: 12, price: 12, c: '#ffe08a', glow: { x: 30, y: 6, r: 30, c: '#ffe08a', a: .32 }, draw(P, c) { for (let i = 0; i < 60; i++) { const y = Math.round(2 + Math.sin(i / 60 * Math.PI * 3.1) * 2.2 + 2); P.p(i, y, '#c9b79b'); } [5, 17, 29, 41, 53].forEach((x, i) => { const y = Math.round(2 + Math.sin(x / 60 * Math.PI * 3.1) * 2.2 + 2); P.r(x - 1, y + 1, 3, 3, i % 2 ? c : '#fff4b0'); P.p(x, y + 4, c); }); } });
    def('neon', { n: '爱心霓虹灯', cat: 'light', layer: 'wall', w: 20, h: 18, price: 24, c: '#ff8fb1', glow: { x: 10, y: 9, r: 26, c: '#ff8fb1', a: .45, always: true }, draw(P, c) { P.t(0, 0, ['.XXXX..XXXX.', 'XWWWWXXWWWWX', 'XWWXXXXXXWWX', 'XWXXXXXXXXWX', '.XWXXXXXXWX.', '..XWXXXXWX..', '...XWXXWX...', '....XWWX....', '.....XX.....'].map(r => r.replace(/X/g, 'P')), { P: c, W: S(c, .5) }); P.t(1, 1, ['..', '..'], {}); } });
    def('lamppost', { n: '庭院路灯', cat: 'out', where: 'out', w: 10, h: 44, price: 14, c: '#ffe3a0', glow: { x: 5, y: 6, r: 30, c: '#ffe3a0', a: .55 }, draw(P, c) { P.r(4, 12, 2, 31, '#5a5a66'); P.e(5, 43, 4, 1.4, '#5a5a66'); P.b(1, 4, 8, 8, c); P.b(0, 2, 10, 2, '#5a5a66'); P.r(4, 0, 2, 2, '#5a5a66'); } });

    // ===== 绿植 =====
    def('plant1', { n: '小盆栽', cat: 'plant', where: 'both', w: 14, h: 22, price: 0, c: '#8fc096', use: 'plant', spots: [stand(10, '在给植物浇水', 2)], draw(P, c) { P.b(3, 14, 8, 8, '#e8b79c'); P.r(2, 13, 10, 2, '#d99c80'); P.e(7, 8, 3, 5, c); P.e(3.5, 9, 2.4, 3.6, S(c, -.1)); P.e(10.5, 9, 2.4, 3.6, S(c, .1)); P.p(6, 5, S(c, .4)); } });
    def('monstera', { n: '龟背竹', cat: 'plant', where: 'both', w: 24, h: 34, price: 14, c: '#6fae82', use: 'plant', spots: [stand(14, '在给龟背竹浇水', 2)], draw(P, c) { P.b(7, 24, 10, 10, '#d9c7ad'); P.r(6, 22, 12, 3, '#c9b79b'); P.l(12, 22, 12, 12, S(c, -.25)); P.e(6, 12, 5.5, 4.5, c); P.e(18, 10, 5.5, 4.5, S(c, .06)); P.e(12, 6, 5, 5, S(c, -.04)); P.e(9, 17, 4, 3.2, S(c, .08)); P.r(5, 12, 2, 1, S(c, -.3)); P.r(17, 10, 2, 1, S(c, -.3)); } });
    def('palm', { n: '大叶植物', cat: 'plant', where: 'both', w: 22, h: 46, price: 22, c: '#7fb38a', use: 'plant', spots: [stand(14, '在照看大植物', 2)], draw(P, c) { P.b(5, 36, 12, 10, '#c9a27a'); P.r(4, 34, 14, 3, '#b58863'); P.l(11, 34, 11, 14, '#8a6e50'); P.e(11, 9, 5, 9, c); P.e(5, 18, 4, 7, S(c, -.08)); P.e(17, 18, 4, 7, S(c, .06)); P.e(6, 28, 4, 6, S(c, .1)); P.e(16, 28, 4, 6, S(c, -.06)); P.l(11, 2, 11, 16, S(c, -.3)); } });
    def('cactus', { n: '仙人掌', cat: 'plant', where: 'both', w: 12, h: 18, price: 5, c: '#8fc096', draw(P, c) { P.b(1, 11, 10, 7, '#f0a9b8'); P.b(4, 1, 5, 11, c); P.b(0, 5, 3, 6, c); P.b(9, 6, 3, 5, c); P.p(6, 0, '#f6a9bd'); P.p(5, 4, '#fff'); P.p(7, 7, '#fff'); } });
    def('hanging', { n: '吊兰', cat: 'plant', layer: 'wall', w: 16, h: 26, price: 8, c: '#8fc096', draw(P, c) { P.r(7, 0, 2, 5, '#c9b79b'); P.b(3, 5, 10, 5, '#e8b79c'); P.l(5, 10, 3, 20, c); P.l(8, 10, 8, 24, c); P.l(11, 10, 13, 19, c); P.r(2, 19, 3, 2, S(c, .1)); P.r(7, 23, 3, 2, S(c, .1)); P.r(12, 18, 3, 2, S(c, .1)); } });

    // ===== 地毯 =====
    def('rug1', { n: '圆形地毯', cat: 'rug', layer: 'rug', w: 54, h: 17, price: 0, c: '#f6d3dc', use: 'rug', spots: [sit(-9, 1, 3, '坐在地毯上'), sit(9, 1, 3, '坐在地毯上')], draw(P, c) { P.e(27, 8.5, 27, 8.5, c); P.e(27, 8.5, 20, 6, S(c, .3)); P.e(27, 8.5, 11, 3.4, S(c, .05)); } });
    def('rug2', { n: '条纹地毯', cat: 'rug', layer: 'rug', w: 58, h: 18, price: 8, c: '#cfdeeb', use: 'rug', spots: [sit(-10, 1, 3, '坐在地毯上'), sit(10, 1, 3, '坐在地毯上')], draw(P, c) { P.b(3, 0, 52, 18, c); for (let i = 3; i < 17; i += 4) P.r(3, i, 52, 2, '#ffffff'); P.r(0, 2, 3, 2, S(c, -.1)); P.r(55, 2, 3, 2, S(c, -.1)); } });
    def('rug3', { n: '云朵地毯', cat: 'rug', layer: 'rug', w: 54, h: 18, price: 12, c: '#fff6ea', use: 'rug', spots: [sit(-9, 1, 3, '坐在地毯上'), sit(9, 1, 3, '坐在地毯上')], draw(P, c) { P.e(10, 11, 9, 6, c); P.e(24, 7, 12, 7, c); P.e(40, 8, 11, 7, c); P.e(28, 12, 20, 5, c); P.p(26, 8, '#f0a9b8'); P.r(25, 8, 3, 1, '#f0a9b8'); P.r(26, 9, 1, 1, '#f0a9b8'); } });
    def('picnic', { n: '野餐垫', cat: 'out', layer: 'rug', where: 'out', w: 50, h: 17, price: 6, c: '#f0a9b8', use: 'rug', spots: [sit(-9, 1, 3, '坐在野餐垫上'), sit(9, 1, 3, '坐在野餐垫上')], draw(P, c) { P.b(2, 0, 46, 17, '#ffffff'); for (let i = 2; i < 48; i += 8) P.r(i, 0, 4, 17, c); for (let j = 3; j < 17; j += 8) P.r(2, j, 46, 3, S(c, .1)); P.e(14, 8, 3, 2, '#ffd9a0'); P.e(34, 8, 3, 2, '#bfe0b4'); } });

    // ===== 墙饰 =====
    def('window', { n: '落地窗', cat: 'wall', layer: 'wall', w: 36, h: 40, price: 0, c: '#f0a9b8', anim: false, draw(P, c, o) { const x = P.ctx; P.r(0, 0, 36, 40, '#ffffff'); x.save(); x.translate(3, 3); A.drawSky(x, 30, 32, (o && o.dp) || 'day'); x.restore(); P.r(17, 3, 2, 32, '#ffffff'); P.r(3, 18, 30, 2, '#ffffff'); P.b(0, 0, 9, 36, c); P.b(27, 0, 9, 36, c); [3, 6].forEach(i => { P.r(i, 2, 1, 32, S(c, -.15)); P.r(36 - i - 1, 2, 1, 32, S(c, -.15)); }); P.b(-1, 0, 38, 2, '#b58863'); P.b(1, 37, 34, 3, '#d9c7ad'); } });
    def('frame', { n: '装饰画', cat: 'wall', layer: 'wall', w: 22, h: 18, price: 0, c: '#cfe3d2', draw(P, c) { P.b(0, 0, 22, 18, '#d9c7ad'); P.r(2, 2, 18, 14, '#fff'); P.r(2, 10, 18, 6, c); P.e(8, 14, 6, 3, S(c, -.12)); P.r(14, 4, 3, 3, '#ffd9a0'); } });
    def('poster', { n: '小海报', cat: 'wall', layer: 'wall', w: 18, h: 24, price: 4, c: '#9bbbd9', draw(P, c) { P.b(0, 0, 18, 24, c); P.e(9, 9, 4, 4, '#fff'); P.r(0, 18, 18, 6, S(c, -.2)); P.r(3, 3, 12, 1, '#fff'); P.r(5, 20, 8, 1, '#fff'); } });
    def('photos', { n: '照片墙', cat: 'wall', layer: 'wall', w: 38, h: 26, price: 10, c: '#f6c9d4', draw(P, c) { P.b(0, 4, 12, 10, '#fff'); P.r(2, 6, 8, 6, c); P.b(14, 0, 10, 14, '#fff'); P.r(16, 2, 6, 9, S(c, -.12)); P.e(19, 6, 2, 2, '#fff'); P.b(26, 8, 12, 10, '#fff'); P.r(28, 10, 8, 6, S(c, .2)); P.t(6, 16, ['.PP.PP.', 'PPPPPPP', '.PPPPP.', '..PPP..', '...P...'], { P: '#f0829c' }); } });
    def('clock', { n: '挂钟', cat: 'wall', layer: 'wall', w: 16, h: 16, price: 6, c: '#fff6ea', anim: true, draw(P, c, o) { const d = (o && o.now) || new Date(), m = d.getMinutes(), h = d.getHours() % 12 + m / 60; P.e(8, 8, 8, 8, '#b58863'); P.e(8, 8, 6.2, 6.2, c); const hx = Math.round(8 + Math.sin(h / 12 * 6.2832) * 3), hy = Math.round(8 - Math.cos(h / 12 * 6.2832) * 3), mx = Math.round(8 + Math.sin(m / 60 * 6.2832) * 5), my = Math.round(8 - Math.cos(m / 60 * 6.2832) * 5); P.l(8, 8, mx, my, '#e87f8f'); P.l(8, 8, hx, hy, '#4a4a55'); P.p(8, 8, '#4a4a55'); P.p(8, 2, '#b58863'); P.p(8, 13, '#b58863'); P.p(2, 8, '#b58863'); P.p(13, 8, '#b58863'); } });
    def('flags', { n: '爱心彩旗', cat: 'wall', layer: 'wall', w: 50, h: 14, price: 4, c: '#f0a9b8', draw(P, c) { for (let i = 0; i < 50; i++) P.p(i, Math.round(2 + Math.sin(i / 50 * Math.PI) * 3), '#d9c7ad'); [[4, c], [13, '#cfdeeb'], [22, '#ffe08a'], [31, S(c, .1)], [40, '#bfe0b4']].forEach(f => { const y = Math.round(2 + Math.sin((f[0] + 3) / 50 * Math.PI) * 3) + 1; P.r(f[0], y, 7, 2, f[1]); P.r(f[0] + 1, y + 2, 5, 2, f[1]); P.r(f[0] + 2, y + 4, 3, 1, f[1]); P.p(f[0] + 3, y + 5, f[1]); }); } });
    def('wshelf', { n: '墙上置物架', cat: 'wall', layer: 'wall', w: 34, h: 16, price: 8, c: '#e7cfae', draw(P, c) { P.b(0, 11, 34, 3, c); P.b(3, 14, 2, 2, S(c, -.25)); P.b(29, 14, 2, 2, S(c, -.25)); P.b(3, 2, 4, 9, '#f0a9b8'); P.b(8, 4, 3, 7, '#9bbbd9'); P.b(14, 6, 6, 5, '#ffffff'); P.r(15, 5, 4, 1, '#ffffff'); P.e(26, 7, 2.5, 4, '#8fc096'); } });
    def('mirror', { n: '穿衣镜', cat: 'wall', layer: 'wall', w: 18, h: 30, price: 12, c: '#e7cfae', draw(P, c) { P.rr(0, 0, 18, 30, c); P.r(2, 2, 14, 26, '#dff0f6'); P.l(4, 12, 10, 6, '#ffffff'); P.l(4, 17, 7, 14, '#ffffff'); } });
    def('wreath', { n: '花环', cat: 'wall', layer: 'wall', w: 18, h: 18, price: 6, c: '#8fc096', draw(P, c) { P.e(9, 9, 8.5, 8.5, c); P.e(9, 9, 5, 5, 'rgba(0,0,0,0)'); P.clr(5, 5, 8, 8); [[3, 5], [14, 4], [15, 11], [9, 15], [3, 12], [8, 2]].forEach((p, i) => P.r(p[0], p[1], 2, 2, ['#f0a9b8', '#ffe08a', '#fff'][i % 3])); P.r(7, 15, 4, 2, '#e87f8f'); } });

    // ===== 小物 / 宠物 =====
    // （小猫咪 / 小狗狗 / 小兔子的定义在下面「宠物与花色」一节里）
    // ===== 宠物与花色（可在「布置」里选中宠物后换宠物、换花色；老存档没有 pat 字段 = 纯色，和以前一模一样）=====
    const PET_KINDS = [['cat', '小猫咪'], ['dog', '小狗狗'], ['rabbit', '小兔子']];
    const CAT_PATS = [['plain', '纯色'], ['tabby', '虎斑'], ['calico', '三花'], ['tortie', '玳瑁'], ['cow', '奶牛'], ['point', '重点色'], ['socks', '踏雪'], ['black', '黑猫']];
    const DOG_PATS = [['plain', '纯色'], ['spot', '斑点'], ['patch', '黑白花'], ['saddle', '黑背'], ['husky', '哈士奇']];
    const RABBIT_PATS = [['plain', '纯色'], ['cow', '奶牛']];
    const INK = '#3a343d';
    function catLook(t, c) {
        const L = { body: c, a: null, b: null, earL: c, earR: c, feet: S(c, .35), chest: S(c, .45), eye: '#2a2230', tail: c, tail2: S(c, -.15), tip: null };
        switch (t) {
            case 'calico': L.body = '#fff7ec'; L.a = '#e9a35f'; L.b = INK; L.earL = L.a; L.earR = L.b; L.feet = L.chest = '#ffffff'; L.tail = L.a; L.tail2 = S(L.a, -.15); break;
            case 'tortie': L.body = '#4c4045'; L.a = '#d98b4e'; L.earL = L.a; L.earR = L.body; L.feet = L.chest = S(L.body, .18); L.eye = '#ffd25a'; L.tail = L.body; L.tail2 = S(L.body, -.2); break;
            case 'cow': L.body = '#fffaf4'; L.a = INK; L.earL = L.a; L.earR = L.body; L.feet = L.chest = '#ffffff'; L.tail = L.a; L.tail2 = S(L.a, -.2); break;
            case 'point': L.body = S(c, .5); L.a = '#6b4f45'; L.earL = L.earR = L.a; L.feet = L.a; L.chest = S(c, .6); L.eye = '#6aa8e8'; L.tail = L.a; L.tail2 = S(L.a, -.2); break;
            case 'socks': L.feet = L.chest = '#ffffff'; L.tip = '#ffffff'; break;
            case 'black': L.body = '#3b3640'; L.earL = L.earR = L.body; L.feet = L.chest = S(L.body, .12); L.eye = '#ffd25a'; L.tail = L.body; L.tail2 = S(L.body, -.2); break;
            case 'tabby': L.a = S(c, -.3); L.tail2 = L.a; break;
        }
        return L;
    }
    def('cat', { n: '小猫咪', cat: 'toy', where: 'both', w: 18, h: 14, price: 18, c: '#f1c58f', anim: true, pats: CAT_PATS, fixed: ['calico', 'tortie', 'cow', 'black'], draw(P, c, o) {
        const f = (o && o.frame) || 0, t = (o && o.pat) || 'plain', L = catLook(t, c);
        P.e(8, 9, 7, 4.6, L.body); P.e(4, 5, 4, 3.6, L.body); P.r(1, 1, 2, 2, L.earL); P.r(6, 1, 2, 2, L.earR);
        if (t === 'calico') { P.e(2.5, 3, 1.8, 1.2, L.a); P.e(6.8, 3.2, 1.2, 1.2, L.b); P.e(6, 8, 3, 2, L.a); P.e(11, 9.5, 2.6, 2.2, L.b); }
        else if (t === 'tortie') { P.e(2.8, 3.4, 1.6, 1.3, L.a); P.e(9, 7.5, 3, 1.8, L.a); P.e(12.2, 10.4, 2, 1.5, L.a); }
        else if (t === 'cow') { P.e(2.2, 3.2, 1.8, 1.5, L.a); P.e(7, 8, 2.6, 2, L.a); P.e(12, 10, 2.4, 2, L.a); }
        else if (t === 'point') { P.e(4, 6.3, 2, 1.8, L.a); }
        else if (t === 'tabby') { [[7, 5, 2], [9, 5, 2], [11, 6, 2], [13, 7, 2]].forEach(q => P.r(q[0], q[1], 1, q[2], L.a)); P.r(3, 2, 1, 1, L.a); P.r(5, 2, 1, 1, L.a); P.r(4, 3, 1, 1, L.a); }
        else if (t === 'socks') { P.e(4, 7, 1.5, 1, '#ffffff'); }
        P.p(2, 2, '#f6a9bd'); P.p(3, 5, L.eye); P.p(6, 5, L.eye); P.p(4, 7, '#f08a9a');
        P.l(14, 11 - f, 17, 8 - f * 2, L.tail); P.l(15, 11 - f, 17, 9 - f * 2, L.tail2); if (L.tip) P.p(17, 8 - f * 2, L.tip);
        P.r(3, 11, 3, 2, L.feet); P.r(8, 12, 3, 2, L.feet); P.r(3, 8, 2, 2, L.chest);
    } });
    function dogLook(t, c) {
        const L = { body: c, ear: S(c, -.28), leg: S(c, -.1), a: null, tail: c };
        switch (t) {
            case 'spot': L.body = '#fff8ee'; L.a = INK; L.ear = INK; L.leg = '#fff1dc'; L.tail = L.body; break;
            case 'patch': L.body = '#fffaf2'; L.a = INK; L.ear = INK; L.leg = '#fff1dc'; L.tail = INK; break;
            case 'saddle': L.a = S(c, -.32); L.ear = L.a; break;
            case 'husky': L.body = '#9aa3b0'; L.a = '#ffffff'; L.ear = '#6f7886'; L.leg = '#ffffff'; L.tail = L.body; break;
        }
        return L;
    }
    def('dog', { n: '小狗狗', cat: 'toy', where: 'both', w: 20, h: 16, price: 20, c: '#f3e6d6', anim: true, pats: DOG_PATS, fixed: ['spot', 'patch', 'husky'], draw(P, c, o) {
        const f = (o && o.frame) || 0, t = (o && o.pat) || 'plain', L = dogLook(t, c);
        P.e(10, 10, 7.5, 4.8, L.body); P.e(5, 6, 4.2, 4, L.body); P.b(0, 4, 3, 6, L.ear); P.b(8, 3, 3, 5, t === 'patch' ? S(L.body, -.1) : L.ear);
        if (t === 'spot') { P.e(9, 8, 1.4, 1.2, L.a); P.e(14, 10.5, 1.6, 1.3, L.a); P.e(12, 12.5, 1.2, 1, L.a); P.e(6.5, 3.5, 1.2, 1.1, L.a); }
        else if (t === 'patch') { P.e(11, 9, 4.5, 2.6, L.a); P.e(2, 4, 1.8, 1.6, L.a); }
        else if (t === 'saddle') { P.e(11, 8, 5, 2.4, L.a); }
        else if (t === 'husky') { P.e(5, 8, 2.6, 1.8, L.a); P.r(5, 3, 1, 3, L.a); P.e(9, 12, 3, 2, L.a); }
        P.p(4, 6, '#2a2230'); P.p(7, 6, '#2a2230'); P.r(4, 8, 3, 2, '#3a2f3a');
        P.l(17, 9 - f, 19, 6 - f, L.tail); P.r(4, 13, 3, 3, L.leg); P.r(12, 13, 3, 3, L.leg);
    } });
    def('rabbit', { n: '小兔子', cat: 'toy', where: 'both', w: 16, h: 16, price: 16, c: '#f3ece4', anim: true, pats: RABBIT_PATS, fixed: ['cow'], draw(P, c, o) {
        const f = (o && o.frame) || 0, t = (o && o.pat) || 'plain', cow = t === 'cow', body = cow ? '#fffaf4' : c;
        P.e(8, 11, 5.5, 4, body); P.e(8, 6, 3.8, 3.2, body); P.e(6, 2.6, 1.1, 2.6, cow ? INK : body); P.e(10, 2.6, 1.1, 2.6, body);
        P.r(6, 1, 1, 3, '#f6a9bd'); P.r(10, 1, 1, 3, '#f6a9bd');
        if (cow) { P.e(11, 10, 2, 1.8, INK); P.e(5.5, 4.6, 1.3, 1.1, INK); }
        P.p(6, 6, '#2a2230'); P.p(10, 6, '#2a2230'); P.p(8, 7, '#f08a9a');
        P.e(14, 12 - f, 1.7, 1.7, '#ffffff'); P.r(4, 14, 3, 2, S(body, -.08)); P.r(9, 14, 3, 2, S(body, -.08));
    } });
    def('teddy', { n: '泰迪熊', cat: 'toy', where: 'both', w: 14, h: 16, price: 8, c: '#d9a77a', draw(P, c) { P.e(7, 11, 4.6, 4.8, c); P.e(7, 5, 4.4, 4, c); P.e(3, 2, 2, 2, c); P.e(11, 2, 2, 2, c); P.e(7, 6, 2.2, 1.6, S(c, .4)); P.p(5, 4, '#2a2230'); P.p(9, 4, '#2a2230'); P.p(7, 6, '#2a2230'); P.r(0, 9, 2, 4, c); P.r(12, 9, 2, 4, c); P.r(5, 9, 4, 1, '#e87f8f'); } });
    def('books', { n: '书堆', cat: 'toy', where: 'both', w: 14, h: 10, price: 3, c: '#9bbbd9', draw(P, c) { P.b(0, 6, 14, 4, c); P.b(1, 3, 12, 3, '#f0a9b8'); P.b(2, 0, 10, 3, '#ffe08a'); P.r(1, 8, 12, 1, '#fff'); } });
    def('cushion', { n: '大抱枕', cat: 'toy', w: 16, h: 12, price: 4, c: '#f6c9d4', draw(P, c) { P.rr(0, 0, 16, 12, c); P.l(5, 6, 10, 6, S(c, -.2)); P.p(4, 3, S(c, .4)); } });
    def('tpot', { n: '茶具', cat: 'toy', w: 14, h: 10, price: 5, c: '#ffffff', draw(P, c) { P.e(6, 6, 5, 3.6, c); P.r(4, 1, 4, 2, '#e87f8f'); P.r(10, 4, 3, 1, c); P.p(13, 3, c); P.r(1, 5, 1, 2, c); P.r(2, 9, 8, 1, '#d9d2dc'); } });

    // ===== 庭院 =====
    def('tree', { n: '大树', cat: 'out', where: 'out', w: 46, h: 58, price: 22, c: '#7fbf7a', draw(P, c) { P.b(20, 30, 6, 28, '#a8714d'); P.l(23, 40, 15, 34, '#a8714d'); P.l(23, 44, 30, 38, '#a8714d'); P.e(23, 20, 18, 16, c); P.e(10, 28, 10, 8, S(c, -.1)); P.e(36, 28, 10, 8, S(c, .06)); P.e(18, 10, 10, 8, S(c, .1)); P.e(31, 14, 9, 7, S(c, -.04)); [[12, 22], [25, 12], [32, 24], [18, 30]].forEach(p => P.r(p[0], p[1], 2, 1, S(c, .4))); [[16, 18], [28, 26], [8, 30]].forEach(p => P.r(p[0], p[1], 2, 1, S(c, -.3))); } });
    def('bush', { n: '灌木丛', cat: 'out', where: 'out', w: 24, h: 16, price: 4, c: '#8fc096', draw(P, c) { P.e(6, 10, 6, 5, c); P.e(12, 7, 7, 6, S(c, .08)); P.e(18, 10, 6, 5, c); P.b(2, 11, 20, 5, c); P.r(8, 5, 2, 2, '#f6a9bd'); P.r(15, 9, 2, 2, '#ffe08a'); } });
    def('flowers', { n: '花坛', cat: 'out', where: 'out', w: 34, h: 16, price: 8, c: '#f0a9b8', draw(P, c) { P.b(0, 9, 34, 7, '#c99a6b'); P.r(0, 9, 34, 2, '#b58863'); [4, 10, 16, 22, 28].forEach((x, i) => { P.r(x + 1, 4 + (i % 2) * 2, 1, 6, '#6fae82'); P.r(x - 1, 1 + (i % 2) * 2, 5, 3, i % 2 ? c : S(c, .15)); P.r(x, 0 + (i % 2) * 2, 3, 5, i % 2 ? c : S(c, .15)); P.p(x + 1, 2 + (i % 2) * 2, '#ffe08a'); }); } });
    def('sunflower', { n: '向日葵', cat: 'out', where: 'out', w: 20, h: 30, price: 6, c: '#ffd25a', draw(P, c) { P.r(5, 10, 2, 20, '#6fae82'); P.r(14, 15, 2, 15, '#6fae82'); P.e(4, 21, 4, 2, '#6fae82'); P.e(6, 6, 6, 6, c); P.e(6, 6, 3, 3, '#8a5a3c'); P.e(15, 11, 4.6, 4.6, c); P.e(15, 11, 2.2, 2.2, '#8a5a3c'); } });
    def('fence', { n: '小篱笆', cat: 'out', where: 'out', w: 36, h: 18, price: 3, c: '#fff6ea', draw(P, c) { P.r(0, 5, 36, 2, S(c, -.12)); P.r(0, 11, 36, 2, S(c, -.12)); for (let i = 0; i < 6; i++) { P.b(1 + i * 6, 2, 4, 16, c); P.r(2 + i * 6, 1, 2, 1, c); } } });
    def('mailbox', { n: '信箱', cat: 'out', where: 'out', w: 12, h: 22, price: 5, c: '#e87f8f', draw(P, c) { P.b(5, 10, 2, 12, '#8a6e50'); P.b(0, 2, 12, 8, c); P.r(2, 5, 6, 1, S(c, -.3)); P.r(10, 0, 1, 5, '#8a6e50'); P.r(11, 0, 3, 2, '#ffe08a'); } });
    def('pond', { n: '小池塘', cat: 'out', layer: 'rug', where: 'out', w: 46, h: 15, price: 16, c: '#a8d4ee', draw(P, c) { P.e(23, 7.5, 23, 7.5, '#e7cfae'); P.e(23, 7.5, 20.5, 6, c); P.e(23, 6.5, 15, 3.4, S(c, .3)); P.e(14, 8, 4, 1.6, '#8fc096'); P.e(30, 5, 3.4, 1.4, '#8fc096'); P.r(13, 7, 2, 2, '#f6a9bd'); } });
    def('campfire', { n: '篝火', cat: 'out', where: 'out', w: 16, h: 14, price: 14, c: '#ffb45c', use: 'fire', anim: true, glow: { x: 8, y: 8, r: 34, c: '#ffb45c', a: .55, always: true }, spots: [sit(-17, 1, 3, '围着篝火取暖'), sit(17, 1, 3, '围着篝火取暖')], draw(P, c, o) { const f = (o && o.frame) || 0; P.l(2, 12, 13, 9, '#8a6e50'); P.l(13, 12, 2, 9, '#6b4a3a'); P.r(5, 7 - f, 6, 5 + f, c); P.r(7, 4 - f, 3, 6 + f, '#ffe08a'); P.p(6 + f * 2, 5, c); [0, 4, 12].forEach(x => P.r(x, 12, 3, 2, '#9a9aa6')); } });
    def('tent', { n: '小帐篷', cat: 'out', where: 'out', w: 42, h: 32, price: 26, c: '#f6c9d4', use: 'tent', spots: [stand(0, '在帐篷边发呆', 6)], draw(P, c) { for (let j = 0; j < 30; j++) { const half = Math.round(1 + j * 0.66); P.r(21 - half, 31 - j, half * 2, 1, j % 6 === 5 ? S(c, -.1) : c); } for (let j = 0; j < 30; j++) { const half = Math.round(1 + j * 0.66); P.r(21 - half, 31 - j, Math.floor(half * .6), 1, S(c, .18)); } P.r(21, 0, 1, 3, '#8a6e50'); P.r(22, 0, 4, 2, '#e87f8f'); P.r(14, 22, 14, 10, '#5a4a58'); P.r(20, 20, 2, 12, S('#5a4a58', .2)); } });
    def('swing', { n: '秋千', cat: 'out', where: 'out', w: 42, h: 46, price: 30, c: '#f0a9b8', use: 'swing', spots: [sit(0, 11, 2, '在荡秋千')], draw(P, c) { P.l(3, 45, 10, 1, '#a8714d'); P.l(4, 45, 11, 1, '#a8714d'); P.l(38, 45, 31, 1, '#a8714d'); P.l(37, 45, 30, 1, '#a8714d'); P.b(8, 0, 26, 3, '#a8714d'); P.r(16, 3, 1, 26, '#c9b79b'); P.r(25, 3, 1, 26, '#c9b79b'); P.b(14, 29, 14, 3, c); } });
    def('hammock', { n: '吊床', cat: 'out', where: 'out', w: 46, h: 32, price: 28, c: '#9bbbd9', use: 'hammock', spots: [lie(0, 12, 1, '在吊床上晃悠', false)], draw(P, c) { P.b(0, 0, 3, 32, '#a8714d'); P.b(43, 0, 3, 32, '#a8714d'); for (let i = 3; i < 43; i++) { const y = Math.round(8 + Math.sin((i - 3) / 40 * Math.PI) * 10); P.r(i, y, 1, 4, c); P.p(i, y + 4, S(c, -.2)); } } });

    window.HLI = { ITEMS, CATS, PET_KINDS };
    window.HLA.itemSprite = (function () {
        const cache = {};
        return function (k, color, st) {
            const d = ITEMS[k]; if (!d) return null; st = st || {};
            const fr = d.anim ? (st.frame || 0) : 0, key = k + '|' + color + '|' + (d.pats ? (st.pat || '') : '') + '|' + (st.on ? 1 : 0) + '|' + fr + '|' + (k === 'window' ? st.dp : '') + '|' + (k === 'clock' ? Math.floor((st.now || new Date()).getTime() / 60000) : '');
            if (cache[key]) return cache[key];
            if (Object.keys(cache).length > 400) Object.keys(cache).slice(0, 200).forEach(x => delete cache[x]);
            return (cache[key] = A.mk(d.w, d.h, (P) => d.draw(P, color || d.c, { on: st.on, dp: st.dp, now: st.now || new Date(), frame: fr, pat: st.pat })));
        };
    })();
})();
