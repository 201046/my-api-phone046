# 角色「大脑」结构说明（v49）

TA 每次说话前拿到的提示词，现在只有一个出口，各管各的、不重复：

| 内容 | 谁负责 | 在哪 |
|---|---|---|
| 角色卡、世界书 | 原有 | script.js buildCharacterCard |
| 当前情境 / 时间 / 心情 / 生活 / 朋友圈等 | 原有 | script.js contextTail |
| **记忆（置顶、账本、近期记忆册、长期总结、记事本、通话）** | mind.js memBlock（合并去重，带「几天前」，快到的约定会提醒，旧话会翻原始聊天） | mind.js |
| **时间与现实核对**（用户说的时间 / 问候对不上 → 当场反应） | mind.js notice + truthBlock | mind.js |
| **活人感 + 本人锚** | mind.js liveBlock（取代原来的「说话铁律 / 活人感 / 再强调」） | mind.js |
| 出戏过滤 | mind.js clean | mind.js |
| 整理聊天成记忆（账本 / 近期记忆册 / 长期总结） | 原有（账本整理更勤、会写具体日期、会记 TA 自己的承诺） | memory-plus.js / v35.js |

- 总开关 `mindOn`：聊天详情 → 记忆账本 页面最下面「统一整理」。关掉 = 回到 v48 的做法。
- 同页「提示词体检」可以看到每一段占多少字、有没有重复标题。
- 遮住旧记忆段的方式：contextTail 里用一份拷贝的角色数据调用原函数，不改任何真实数据。
- 想改规则文字：时间 / 信任 / 活人感都在 mind.js 的 truthBlock() / liveBlock() / notice()。
