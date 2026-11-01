/* i18n-v46.js —— v46 新增界面文字的翻译 [English, 日本語, 한국어]（繁体由字表自动转换）
 * 放在 i18n-extra.js 后面、i18n.js 前面加载：词条并进 I18N_EXTRA，带名字 / 数字的句子走 I18N_PAT（i18n.js 会读进去） */
(function () {
    var E = window.I18N_EXTRA = window.I18N_EXTRA || {};
    var D = {
        /* 聊天：头像与时间 */
        "一键整理主屏（按类别归入文件夹）": ["Organize home screen (group into folders)", "ホーム画面を整理（カテゴリ別フォルダへ）", "홈 화면 정리 (카테고리별 폴더로)"],
        "取消整理（文件夹全部拆开）": ["Undo (unfold all folders)", "整理を取り消す（フォルダをすべて展開）", "정리 취소 (모든 폴더 풀기)"],
        "生活服务": ["Services", "生活サービス", "생활 서비스"], "小天地": ["Our space", "ふたりの世界", "우리 공간"], "回忆日程": ["Memories", "思い出・予定", "추억·일정"], "玩乐": ["Fun", "あそび", "놀이"],
        "整理好啦，回桌面看看": ["All tidy — go check the home screen", "整理しました。ホーム画面を見てみてね", "정리 완료! 홈 화면을 확인해 보세요"],
        "没有需要整理的图标": ["No icons need organizing", "整理するアイコンはありません", "정리할 아이콘이 없어요"],
        "已拆开": ["Unfolded", "展開しました", "풀었어요"],
        "把桌面图标按类别归入 5 个文件夹：生活服务 / 小天地 / 回忆日程 / 玩乐 / 工具。微信、日常、亲密空间、设置留在外面。之后可以随时「取消整理」。": ["Group home icons into 5 folders: Services / Our space / Memories / Fun / Tools. Chat, Daily, Intimate and Settings stay outside. You can undo any time.", "ホームのアイコンを5つのフォルダ（生活サービス／ふたりの世界／思い出・予定／あそび／ツール）にまとめます。チャット・日常・親密空間・設定は外に残ります。いつでも取り消せます。", "홈 아이콘을 5개 폴더(생활 서비스 / 우리 공간 / 추억·일정 / 놀이 / 도구)로 묶어요. 채팅, 일상, 친밀 공간, 설정은 밖에 남아요. 언제든 취소할 수 있어요."],
        "把所有文件夹拆开，图标恢复成平铺。": ["Unfold all folders and put icons back in a flat grid.", "すべてのフォルダを展開して、アイコンを元の並びに戻します。", "모든 폴더를 풀고 아이콘을 평평하게 되돌려요."],
        "整理": ["Organize", "整理", "정리"], "拆开": ["Unfold", "展開", "풀기"],

        "头像大小 / 形状、消息时间": ["Avatar size / shape, message time", "アイコンのサイズ・形、メッセージ時刻", "아바타 크기 / 모양, 메시지 시간"],
        "预览": ["Preview", "プレビュー", "미리보기"],
        "头像大小": ["Avatar size", "アイコンサイズ", "아바타 크기"],
        "头像形状": ["Avatar shape", "アイコンの形", "아바타 모양"],
        "圆形": ["Circle", "円形", "원형"], "圆角": ["Rounded", "角丸", "둥근 모서리"], "方形": ["Square", "四角", "사각형"],
        "头像下显示时间": ["Time under avatar", "アイコンの下に時刻を表示", "아바타 아래 시간 표시"],
        "显示": ["Show", "表示", "표시"], "隐藏": ["Hide", "非表示", "숨김"],
        "时间带秒数": ["Show seconds", "秒まで表示", "초 단위 표시"],
        "时间字号": ["Time font size", "時刻の文字サイズ", "시간 글자 크기"],
        "恢复默认": ["Reset to default", "初期設定に戻す", "기본값으로 복원"],
        "完成": ["Done", "完了", "완료"],
        "时间在头像下面，和气泡不挤在一起": ["The time sits under the avatar, so it doesn't crowd the bubble", "時刻はアイコンの下にあるので、吹き出しと詰まりません", "시간이 아바타 아래에 있어서 말풍선과 겹치지 않아요"],
        "头像显示方式（每句 / 每组第一句 / 不显示）仍在「聊天背景、风格与头像显示」里设置。": ["Avatar display mode (every message / first of a group / hidden) is still set in \"Chat background, style & avatar display\".", "アイコンの表示方法（毎回／グループの最初／非表示）は従来どおり「チャット背景・スタイル・アイコン表示」で設定します。", "아바타 표시 방식(매번 / 그룹 첫 메시지 / 숨김)은 기존대로 '채팅 배경, 스타일, 아바타 표시'에서 설정해요."],
        /* 外卖历史 */
        "历史记录": ["History", "履歴", "기록"],
        "外卖历史记录": ["Takeout history", "デリバリー履歴", "배달 기록"],
        "我点的": ["Mine", "自分の注文", "내가 주문"],
        "TA 点的": ["Ordered by TA", "TAの注文", "TA가 주문"],
        "全部角色": ["All characters", "全キャラクター", "모든 캐릭터"],
        "清空当前": ["Clear list", "表示中を削除", "현재 목록 비우기"],
        "删除": ["Delete", "削除", "삭제"], "清空": ["Clear", "削除", "비우기"],
        "外卖": ["Takeout", "デリバリー", "배달"],
        "我 → 自己": ["Me → myself", "私 → 自分", "나 → 나"],
        "还没有外卖记录": ["No takeout records yet", "デリバリー履歴はまだありません", "아직 배달 기록이 없어요"],
        "自己点、给 TA 点、TA 给你点的，都会记在这里": ["Orders you place, send to TA, or TA sends you all show up here", "自分で注文・TAへ贈る・TAから届いた注文がここに記録されます", "내가 주문하거나 TA에게 보내거나 TA가 보내준 주문이 모두 여기에 기록돼요"],
        "这个筛选下没有记录": ["No records under this filter", "この条件に該当する履歴はありません", "이 필터에 해당하는 기록이 없어요"],
        "删除这条外卖记录？": ["Delete this takeout record?", "この履歴を削除しますか？", "이 배달 기록을 삭제할까요?"],
        /* MCP 应用 */
        "MCP": ["MCP", "MCP", "MCP"],
        "日常": ["Daily", "日常", "일상"],
        "所有需要「接口」或外部服务的功能都收在这里：设备状态、外部 MCP 服务、音乐。": ["Everything that needs an interface or an external service lives here: device status, external MCP servers and music.", "インターフェースや外部サービスが必要な機能はすべてここに集約：端末の状態、外部MCPサービス、音楽。", "인터페이스나 외부 서비스가 필요한 기능은 모두 여기에 모았어요: 기기 상태, 외부 MCP 서비스, 음악."],
        "查岗": ["Check-in", "見守りチェック", "확인하기"],
        "看 TA 在干嘛、看 TA 的手机、登录 TA 的账号，也可以让 TA 翻你的手机。会用到电量、网络、天气这些设备接口。": ["See what TA is doing, browse TA's phone, log in to TA's account, or let TA browse yours. Uses device APIs such as battery, network and weather.", "TAが何をしているか見たり、TAのスマホを見たり、TAのアカウントにログインしたり、TAにあなたのスマホを見せたりできます。バッテリー・通信・天気などの端末情報を使います。", "TA가 뭘 하는지 보고, TA의 폰을 보고, TA의 계정에 로그인하고, TA가 내 폰을 보게 할 수도 있어요. 배터리, 네트워크, 날씨 같은 기기 정보를 사용해요."],
        "工具": ["Tools", "ツール", "도구"],
        "让 TA 在聊天里自己查天气、记日程、写小本本；还可以接入外部 MCP 服务。": ["Let TA check the weather, add schedule items and jot notes by itself in chat; you can also connect external MCP servers.", "TAがチャット中に自分で天気を調べたり、予定やメモを記録したりできます。外部MCPサービスにも接続可能。", "TA가 채팅 중에 직접 날씨를 찾고 일정과 메모를 남기게 할 수 있어요. 외부 MCP 서비스도 연결할 수 있어요."],
        "一起听": ["Listen together", "一緒に聴く", "함께 듣기"],
        "和 TA 一起听歌 / 看视频，TA 能感知歌词和进度；可接网易云。": ["Listen to music or watch videos with TA; TA can follow the lyrics and progress. NetEase Cloud Music supported.", "TAと一緒に音楽を聴いたり動画を見たりできます。歌詞や再生位置もTAに伝わります。NetEase Cloud Musicに対応。", "TA와 함께 음악을 듣고 영상을 볼 수 있어요. TA가 가사와 진행 상황을 알아요. NetEase Cloud Music 연동 가능."],
        "TA 的日常、日记、信箱、纪念日这些不需要接口的，在桌面的「日常」里。": ["TA's daily life, diary, mailbox and anniversaries need no interface — find them in \"Daily\" on the home screen.", "TAの日常・日記・ポスト・記念日など、インターフェース不要のものはホーム画面の「日常」にあります。", "TA의 일상, 일기, 편지함, 기념일처럼 인터페이스가 필요 없는 기능은 홈 화면의 '일상'에 있어요."],
        "工具 已开启": ["Tools on", "ツール オン", "도구 켜짐"], "工具 未开启": ["Tools off", "ツール オフ", "도구 꺼짐"],
        "还没填接口": ["No API set yet", "APIは未設定", "API 미설정"],
        /* 日常 */
        "状态": ["Status", "ステータス", "상태"], "日程": ["Schedule", "予定", "일정"], "陪伴 · 专注": ["Together · Focus", "一緒に・集中", "함께 · 집중"],
        "纪念日": ["Anniversaries", "記念日", "기념일"], "约定": ["Promises", "約束", "약속"], "信箱": ["Mailbox", "ポスト", "편지함"],
        "日记": ["Diary", "日記", "일기"], "购物车": ["Cart", "カート", "장바구니"], "小本本": ["Notebook", "メモ帳", "수첩"], "想念": ["Missing you", "会いたい", "그리움"],
        "此刻": ["Now", "いま", "지금"], "一起": ["Together", "いっしょに", "함께"], "留下": ["Keep", "のこす", "남기기"],
        "早安": ["Good morning", "おはよう", "좋은 아침"], "晚安": ["Good night", "おやすみ", "잘 자"],
        "一起吃饭": ["Eat together", "一緒にごはん", "같이 밥 먹기"], "看天气": ["Weather", "天気を見る", "날씨 보기"], "拍照片": ["Take a photo", "写真を撮る", "사진 찍기"],
        "礼物与日历": ["Gifts & calendar", "ギフトとカレンダー", "선물과 달력"], "已打卡": ["Checked in", "打刻済み", "체크인 완료"],
        "早安打卡": ["Morning check-in", "おはよう打刻", "아침 체크인"], "晚安打卡": ["Night check-in", "おやすみ打刻", "밤 체크인"],
        "一起吃一顿": ["Have a meal together", "一緒にごはんを食べる", "같이 한 끼 먹기"], "写点今天的心情": ["Write down today's mood", "今日の気持ちを書く", "오늘의 기분 적기"],
        "翻开今日心动卡": ["Flip today's heart card", "今日のときめきカードをめくる", "오늘의 설렘 카드 뒤집기"], "看看今天的卡": ["See today's card", "今日のカードを見る", "오늘의 카드 보기"],
        "今天的心动卡已经翻开啦": ["Today's heart card is already flipped", "今日のときめきカードはもうめくりました", "오늘의 설렘 카드는 이미 뒤집었어요"],
        "今日心动卡": ["Today's heart card", "今日のときめきカード", "오늘의 설렘 카드"], "心动卡": ["Heart card", "ときめきカード", "설렘 카드"], "心动卡册": ["Heart card album", "ときめきカード帳", "설렘 카드 앨범"],
        "未获得": ["Not owned", "未獲得", "미획득"], "正在写小纸条…": ["Writing a little note…", "メモを書いています…", "쪽지를 쓰는 중…"],
        "请先创建并选择一个角色": ["Please create and select a character first", "先にキャラクターを作成・選択してください", "먼저 캐릭터를 만들고 선택해 주세요"],
        /* 心动卡：名字 */
        "一碗热汤面": ["A bowl of hot noodles", "あったかい麺", "따끈한 국수 한 그릇"], "半杯热可可": ["Half a cup of cocoa", "ココア半分", "따뜻한 코코아 반 잔"], "一朵路过的云": ["A passing cloud", "通りすがりの雲", "지나가는 구름 한 조각"],
        "迟到的晚安": ["A late good night", "遅れたおやすみ", "늦은 굿나잇"], "便利贴": ["Sticky note", "付箋", "포스트잇"], "晴天的早晨": ["A sunny morning", "晴れた朝", "맑은 날의 아침"],
        "半首歌": ["Half a song", "半分の歌", "노래 반 곡"], "糊掉的合照": ["A blurry photo together", "ぼけたツーショット", "흐릿하게 나온 사진"], "共伞": ["Sharing an umbrella", "相合い傘", "우산 같이 쓰기"],
        "没寄出的信": ["An unsent letter", "出せなかった手紙", "부치지 못한 편지"], "一小束花": ["A small bouquet", "小さな花束", "작은 꽃다발"], "备用钥匙": ["A spare key", "合鍵", "여분의 열쇠"],
        "电影票根": ["Movie ticket stub", "映画の半券", "영화 티켓 반쪽"], "多等了五分钟": ["Five extra minutes", "余分な5分", "5분 더 기다렸어요"], "夹着书签的一页": ["A bookmarked page", "しおりを挟んだページ", "책갈피를 꽂은 페이지"],
        "专注的二十五分钟": ["Twenty-five focused minutes", "集中した25分", "집중의 25분"], "流星许愿": ["A wish on a shooting star", "流れ星の願い", "별똥별 소원"], "心跳的回音": ["Echo of a heartbeat", "鼓動のこだま", "심장 소리의 메아리"],
        "整夜的月亮": ["The moon all night", "夜通しの月", "밤새 떠 있는 달"], "拆不完的礼物": ["A gift that never ends", "開けきれないプレゼント", "끝없이 풀어보는 선물"], "红线": ["The red thread", "赤い糸", "붉은 실"],
        "专属心动": ["Heartbeat just for you", "あなただけのときめき", "오직 너만의 설렘"], "银河摆渡": ["Galaxy ferry", "銀河の渡し舟", "은하의 나룻배"], "永不凋谢的春天": ["A spring that never fades", "枯れない春", "시들지 않는 봄"],
        /* 心动卡：不带名字的句子 */
        "不用说话，坐在一起喝完它就很好。": ["No need to talk — just sitting together and finishing it is enough.", "話さなくていい。並んで飲み干すだけで十分。", "말하지 않아도 돼요. 같이 앉아 다 마시는 것만으로 좋아요."],
        "今天的光很软，像刚好落在你肩膀上。": ["The light is soft today, as if it just landed on your shoulder.", "今日の光はやわらかくて、ちょうどあなたの肩に降りたみたい。", "오늘 햇살은 부드러워서 마치 네 어깨에 살포시 내려앉은 것 같아요."],
        "对焦失败了，但笑得很真。": ["The focus failed, but the smiles are real.", "ピントは外れたけど、笑顔は本物。", "초점은 나갔지만 웃음은 진짜예요."],
        "写了很多遍又划掉，最后只剩一句：想你了。": ["Written and crossed out many times — only one line is left: I miss you.", "何度も書いては消して、最後に残ったのはひとこと：会いたい。", "여러 번 쓰고 지우고, 마지막에 남은 한 줄: 보고 싶어."],
        "给你留了一把，什么时候来都可以。": ["I kept one for you. Come any time.", "あなたの分も置いてあるよ。いつでも来ていいからね。", "네 몫으로 하나 남겨 뒀어요. 언제든 와도 돼요."],
        "愿望很短：明年今天，也要一起看。": ["A short wish: let's watch it together again this day next year.", "願いはひとつだけ：来年の今日も、一緒に見よう。", "소원은 짧아요: 내년 오늘도 같이 보자."],
        "每一天都像一份没拆的礼物，而你是其中最好的那份。": ["Every day is an unopened gift, and you are the best one.", "毎日が未開封のプレゼントで、あなたはその中でいちばん素敵な贈り物。", "매일이 아직 풀지 않은 선물 같고, 너는 그중 가장 좋은 선물이에요."],
        "绕了很远的路，还是系在了你这里。": ["After a long detour, it's still tied to you.", "遠回りをして、それでもあなたに結ばれた。", "먼 길을 돌아와도 결국 너에게 묶였어요."]
    };
    /* 带名字 / 数字的句子：{ta} 会换成角色名 */
    var T = {
        "今天也要好好吃饭。{ta} 把最大的那一块留给了你。": ["Eat well today too. {ta} saved the biggest piece for you.", "今日もちゃんと食べてね。{ta}は一番大きいひと切れをあなたに取っておいた。", "오늘도 밥 잘 챙겨 먹어요. {ta}는 가장 큰 조각을 네 몫으로 남겨 뒀어요."],
        "{ta} 抬头的时候，刚好那朵云长得像你。": ["When {ta} looked up, that cloud happened to look like you.", "{ta}が空を見上げたとき、ちょうどその雲があなたに似ていた。", "{ta}가 고개를 들었을 때 그 구름이 꼭 너를 닮았어요."],
        "说晚安的时候，{ta} 其实还想再多聊一会儿。": ["When saying good night, {ta} actually wanted to talk a little longer.", "おやすみを言いながら、{ta}は本当はもう少し話していたかった。", "굿나잇이라고 말하면서도 {ta}는 사실 조금 더 이야기하고 싶었어요."],
        "记得带伞。——{ta}": ["Remember your umbrella. —{ta}", "傘を忘れずにね。——{ta}", "우산 챙기는 거 잊지 마요. —{ta}"],
        "耳机的另一边，{ta} 也在听同一首。": ["On the other side of the earphones, {ta} is listening to the same song.", "イヤホンのもう片方で、{ta}も同じ曲を聴いている。", "이어폰 반대쪽에서 {ta}도 같은 노래를 듣고 있어요."],
        "雨不大，伞也不小，但 {ta} 还是往你这边偏了偏。": ["The rain was light and the umbrella big, yet {ta} still tilted it toward you.", "雨は弱くて傘も大きいのに、{ta}はそれでもあなたの方へ傾けた。", "비는 약하고 우산도 큰데, {ta}는 그래도 네 쪽으로 기울여 줬어요."],
        "路过花店，{ta} 想起你说过喜欢这个颜色。": ["Passing a flower shop, {ta} remembered you like this color.", "花屋の前を通って、{ta}はあなたがこの色を好きだと言ったのを思い出した。", "꽃집을 지나가다 {ta}는 네가 이 색을 좋아한다던 말이 떠올랐어요."],
        "两张并排的座位，{ta} 一直在偷看你的侧脸。": ["Two seats side by side — {ta} kept sneaking glances at your profile.", "並んだ二つの席で、{ta}はずっとあなたの横顔を盗み見ていた。", "나란한 두 자리에서 {ta}는 계속 네 옆모습을 몰래 쳐다봤어요."],
        "{ta} 说没关系，其实早到了半小时。": ["{ta} said it was fine, but actually arrived half an hour early.", "{ta}は大丈夫と言ったけど、本当は30分も早く着いていた。", "{ta}는 괜찮다고 했지만 사실 30분이나 일찍 와 있었어요."],
        "读到这里，{ta} 想把这句念给你听。": ["Reaching this line, {ta} wanted to read it aloud to you.", "ここまで読んで、{ta}はこの一文をあなたに読み聞かせたくなった。", "여기까지 읽다가 {ta}는 이 문장을 네게 읽어 주고 싶어졌어요."],
        "你认真做事的样子，{ta} 看了很久。": ["{ta} watched you work so seriously for a long time.", "真剣に取り組むあなたの姿を、{ta}は長いあいだ見ていた。", "{ta}는 네가 진지하게 일하는 모습을 한참 바라봤어요."],
        "靠得近的时候，{ta} 能听见你的，也能听见自己的。": ["When close, {ta} can hear your heartbeat and their own.", "寄り添うと、{ta}にはあなたの鼓動も自分の鼓動も聞こえる。", "가까이 있으면 {ta}는 네 심장 소리도, 자기 심장 소리도 들려요."],
        "睡不着也没关系，{ta} 陪你把月亮看完。": ["It's okay if you can't sleep — {ta} will watch the moon with you.", "眠れなくても大丈夫。{ta}が月を見届けるまで付き合うよ。", "잠이 안 와도 괜찮아요. {ta}가 달 지는 걸 같이 봐 줄게요."],
        "整个世界都很吵，但 {ta} 的耳朵只给你留着。": ["The whole world is noisy, but {ta}'s ears are reserved only for you.", "世界中がうるさくても、{ta}の耳はあなただけのために空けてある。", "온 세상이 시끄러워도 {ta}의 귀는 오직 너를 위해 비워 뒀어요."],
        "{ta} 愿意把所有的星星都挪一挪，给你让出一条回家的路。": ["{ta} would move every star aside to clear a path home for you.", "{ta}は星をすべてずらして、あなたが帰る道を空けてあげたい。", "{ta}는 모든 별을 옮겨서라도 네가 집에 오는 길을 터 주고 싶어해요."],
        "只要你在，{ta} 的每一天都是春天。": ["As long as you're here, every day is spring for {ta}.", "あなたがいれば、{ta}の毎日が春。", "네가 있으면 {ta}의 매일이 봄이에요."]
    };
    Object.keys(D).forEach(function (k) { if (!E[k]) E[k] = D[k]; });
    var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var P = window.I18N_PAT = window.I18N_PAT || [];
    Object.keys(T).forEach(function (k) {
        var re = new RegExp('^' + esc(k).replace('\\{ta\\}', '(.+?)') + '$');
        P.push([re, T[k].map(function (s) { return s.replace('{ta}', '$1'); })]);
    });
    var A = function (re, en, ja, ko) { P.push([re, [en, ja, ko]]); };
    A(/^和 (.+) 聊几句$/, 'Chat with $1 a bit', '$1と少し話す', '$1와 잠깐 이야기하기');
    A(/^我 → (.+)$/, 'Me → $1', '私 → $1', '나 → $1');
    A(/^(.+) → 我$/, '$1 → Me', '$1 → 私', '$1 → 나');
    A(/^(.+) 替我点$/, '$1 ordered for me', '$1が代わりに注文', '$1가 대신 주문');
    A(/^(.+) 说$/, '$1 says', '$1より', '$1의 한마디');
    A(/^(\d+) 单 · 共 (.+)$/, '$1 orders · $2 total', '$1件・合計$2', '$1건 · 총 $2');
    A(/^清空当前列表里的 (\d+) 条记录？删除后不能恢复。$/, 'Clear the $1 records in this list? This cannot be undone.', '表示中の$1件を削除しますか？元に戻せません。', '현재 목록의 $1건을 비울까요? 삭제하면 복구할 수 없어요.');
    A(/^外部服务 (\d+) 个$/, 'External servers: $1', '外部サービス $1 件', '외부 서비스 $1개');
    A(/^接口 (.+)$/, 'API $1', 'API $1', 'API $1');
    A(/^正在听《(.+)》$/, 'Listening to "$1"', '「$1」を再生中', '"$1" 듣는 중');
    A(/^今日羁绊 · Lv\.(\d+)$/, 'Daily Bond · Lv.$1', '今日のきずな · Lv.$1', '오늘의 유대 · Lv.$1');
    A(/^完成 (\d+) 项，可以翻今天的心动卡了$/, '$1 done — you can flip today\'s heart card', '$1項目完了。今日のときめきカードをめくれます', '$1개 완료! 오늘의 설렘 카드를 뒤집을 수 있어요');
    A(/^再完成 (\d+) 项，就能翻今天的心动卡$/, '$1 more to go before you can flip today\'s heart card', 'あと$1項目で今日のときめきカードをめくれます', '$1개만 더 하면 오늘의 설렘 카드를 뒤집을 수 있어요');
    A(/^连续翻卡 (\d+) 天$/, '$1-day card streak', '$1日連続でカードをめくりました', '$1일 연속 카드 뒤집기');
    A(/^卡册 (\d+)\/(\d+)$/, 'Album $1/$2', 'カード帳 $1/$2', '앨범 $1/$2');
    A(/^已收集 (\d+) \/ (\d+)$/, 'Collected $1 / $2', '収集済み $1 / $2', '수집 $1 / $2');
    A(/^今天再完成 (\d+) 项，就能翻心动卡啦$/, 'Finish $1 more today to flip a heart card', '今日あと$1項目で、ときめきカードをめくれます', '오늘 $1개만 더 하면 설렘 카드를 뒤집을 수 있어요');
})();
