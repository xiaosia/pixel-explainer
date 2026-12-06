/** 写作说明第三部分：游戏界面组件。 */
export const markupGuideUi = `
## 游戏界面组件（<ui component="…">）
由你决定哪一句需要，不要全程常驻。anchor：top-left | top-right | side-left | side-right | bottom（程序自动避让；画面中央留给角色与道具，不写 center）。
icon：coin heart trophy star sword lock key shield question bag。tone：cyan | orange | green | red | white。
- chapter-bar：顶部章节条，每章开头显示约 2 秒，不需要其他属性。
- counter：资源计数。title（≤8字）、icon，<value> 至少 1 个；再次出现时 from 可省略，会接着上一次的数滚动。
- float-text：飘字，text 写 +100、-20%、MISS（≤8字），tone 用 green 涨、red 跌、orange 强调；约 1 秒。
- dialog：对话框，title 写说话人，text 写台词或引文（≤40字）。金句、引文都用它。
- choice：选择框，title 写问题，2 到 4 个 <item>（≤8字），<pick> 选中。confirm：红框确认弹窗，写法同 choice，制造犹豫感。
- skill-card：技能卡，text 写“技能一”，title 写技能名（≤8字），icon，level 0 到 3 星，最多 3 个 <item>（≤9字）随台词逐条出现。清单、步骤用它。
- item-get：获得提示，title 写获得的东西或概念，icon。新概念登场用它。
- unlock：成就解锁，title 写成就名，text 写“成就解锁”。
- gauge：数值条（血条、信心值、恐慌值），title（≤6字），tone 决定颜色，<value> 的 to 为 0 到 100。
- exp：经验条，title，text 写“Lv.5”，<value> 的 to 为 0 到 100，涨满会闪；用于成长、积累、复利。
- quest：任务追踪，title（≤12字），1 到 4 个 <item>（≤12字），每项在所在句打勾，全部完成变绿。
- buff：增益或减益，title 写名称，text 写效果（≤12字），tone 用 red 减益、green 增益。
- item-card：物品详情，title，text 写说明（≤24字），icon，level 为稀有度 0 到 4。介绍一个概念或工具。
- inventory：背包格子，title，1 到 8 个 <item>，每个在所在句弹入。
- level-card：关卡卡，text 写“第一关”，title 写关卡名（≤14字），约 2.5 秒；用于章节开场。
- timer：计时器，<value> 的 prefix、suffix 写“第”“天”之类。combo：连击数，text 写 COMBO，<value> 的 to 为连击数。
- level-up：升级，title 写 LEVEL UP，text 写一句说明。save：存档点，title 写“存档”，text 写“已保存”，用于阶段结论。
- result：结算，title 写“结算”，text 写评级 S/A/B，level 0 到 3 星，最多 5 个 <item>。game-over：失败界面，text 写一句说明。
- warning：警告框，text 写警告内容（≤28字）。pause：暂停，压暗全画面，一期最多 1 次。loading：加载条，title 写“计算中”。
- letterbox：电影遮幅，可与任何元素同屏，只营造电影感。
以下更重，每种一期最多 1 到 2 次：
- versus：对战，恰好 2 个 <item>（左右对手），两个 <value> 依次给两边血量 0 到 100。
- scale：天平，恰好 2 个 <item>，两个 <value> 依次给两边分量，横梁倒向重的一边。
- craft：合成，2 到 3 个 <item> 材料，text 写成品名，icon、level 写成品图标与稀有度。
- gacha：抽卡，text 写抽到的结果（≤12字），level 稀有度 0 到 4。
- stat-panel：属性面板，title 写对象名，2 到 6 个 <item> 属性名，<value> 依次给每项数值（0 到 100）。
- skill-tree：技能树，3 到 6 个 <item>（第 1 个是根），每项在所在句点亮。level-map：关卡地图，3 到 6 个 <item> 沿途关卡，依次走过。
- leaderboard：排行榜，2 到 6 个 <item> 按名次，<value> 依次给分数，<pick> 高亮一行。equip：装备栏，1 到 6 个 <item>，依次装上。
`;

/** 写作说明第四部分：特效。 */
export const markupGuideEffects = `
## 特效 <fx>
关键时刻的全屏动画，压在场景之上。全片 2 到 5 个，只给反转、揭秘、高潮、点题、数字暴涨暴跌、情绪爆发。不要和界面组件同一句出现。
三种写法任选，库里有合适的优先用写法一；要专门定制、又不想自己画图层时用写法二。
写法一：用特效库里的关键时刻特效 <fx use="库特效编号"/>（只能用文末清单里用途为 moment 的编号）。
写法二：写定制特效提示词，由程序里的特效设计专家按描述现场设计：<fx id="rain">屏幕从中间裂开，金币像瀑布一样从裂缝倒出，堆成一座小山，山顶插着写“复利”的小旗</fx>
  这样写的 <fx> 一期最多 5 个。提示词 ≤80 字，写成能画出来的具体画面：出现什么像素元素、怎么动、最后定格成什么样子，可以点名一两个关键字或真实数字。
  好的例子：“红色 K 线像闪电一样劈下来，把画面劈成两半，碎片带着‘-50%’向四周飞散”；“巨大的倒计时 3、2、1 砸下来，最后变成‘破产’印章盖在屏幕中央”。
  不要写“很酷的特效”“炫一点”这类空话，也不要写与这句口播无关的效果。
写法三：自己画图层，在 <fx> 里写 <effect>：
<fx id="crash">
  <effect name="K线劈屏" bounds="0 17 480 215">
    <layer type="flash" alpha="0.6"/>
    <layer type="rect" x="0" y="17" width="480" height="215" color="ink" alpha="0.5" enter="fade 200"/>
    <layer type="icon" shape="arrow" x="240" y="110" scale="6" color="red" enter="slam 300" loop="shake 2 400"/>
    <layer type="text" x="240" y="150" text="-50%" size="32" bold color="red" outline="ink" align="center" enter="slam" from="start+300"/>
    <layer type="sparks" count="30" x="240" y="110" from="start+300"/>
  </effect>
</fx>
- 画面 480×270，左上角为原点；顶部 y<17 是章节条，底部 y>232 是字幕区，不要压住。bounds 是主要内容所在矩形“x y 宽 高”。
- 图层从下往上画，最多 60 层。公共属性：x y width height；from / to 时间锚点（start、end，可带毫秒偏移如 start+300、end-200，缺省整段）；
  enter="类型 毫秒"：none fade pop slam slide-left slide-right slide-up slide-down drop grow-x grow-y type（逐字）；
  exit="类型 毫秒"：none fade shrink slide-left slide-right slide-up slide-down；loop="类型 幅度 周期毫秒"：bob pulse blink shake sway。
- type：panel 游戏窗口（accent 边框色、tab 角标文字）| text（text、size 10 到 32、font sans|mono、bold、color、outline 描边色或 none、align left|center|right、wrap 每行字数）|
  rect 色块（color、alpha 0 到 1）| bar 进度条（color、background、value="progress" 随时间涨满或 0 到 1 的数）|
  icon 像素图标（shape：coin gem star check cross heart lock arrow，color，scale 1 到 6）| sparks 火花（count 4 到 40，在 from 时刻炸开）| flash 全屏闪白（alpha）。
- 颜色写色板名或 #rrggbb：ink 近黑、navy、steel、cyan、ice、magenta、pink、orange、gold、green、red、white、dim、panel、border。
- 文字里可用 {text}（这几句口播全文）、{keyword}（第一个关键词）、{keywords}。
- 卡片定制版式：quote、checklist、compare、big-number 可以加 effect="版式提示词（≤60字）"，由特效设计专家设计，如 effect="像格斗游戏选人界面，左右两张角色卡"；
  一期最多 2 张，其余卡片不写，用内置版式。也可以写 use="库特效编号" 用库里的卡片特效。
- 节奏：0 到 300 毫秒砸入或裂开，中段有持续小动画，结尾定格成一个看得懂的画面（大字、印章、物件），最后 200 毫秒退场。数字必须与台词一致。
`;

/** 写作说明结尾：一个最小但完整的示例。 */
export const markupGuideExample = `
## 示例
<episode title="滚雪球" channel="像素财经">
<setup>
  <character id="hero" name="阿明" age="adult" hair="short" hair-color="#2b2b2b" outfit="hoodie" outfit-color="#3a6ea5"/>
  <location id="room" ambience="none" prompt="pixel art, 16-bit retro game style, cyberpunk small apartment at night, empty floor in the bottom third, desk lamp key light, no people, no text">
    <decor name="书桌" position="left" distance="far" size="large" prompt="pixel art game item sprite, wooden desk with a lamp, single object centered, transparent background, no text"/>
    <decor name="书架" position="right" distance="far" size="large" prompt="pixel art game item sprite, tall bookshelf, single object centered, transparent background, no text"/>
  </location>
  <prop id="jar" name="存钱罐" prompt="pixel art game item sprite, empty glass coin jar, single object centered, transparent background, no text">
    <state id="full" name="装满" prompt="filled to the top with glowing gold coins"/>
  </prop>
</setup>
<chapter title="湿雪">
  <scene location="room" shot="medium" focus="hero">
    <actor character="hero" position="center"/>
    <p>巴菲特 <b>99%</b> 的财富，<act who="hero" do="emote" emote="!"/>是 50 岁以后赚到的。
      <ui id="age" component="counter" title="年龄" icon="star" anchor="top-right"><value to="50" suffix="岁"/></ui></p>
    <p><act who="hero" do="pose" pose="think"/>为什么偏偏是后半生？<value of="age" from="50" to="90" suffix="岁"/></p>
  </scene>
  <opening tagline="看懂复利的三个秘密"/>
  <scene location="room" shot="close" focus="jar" transition="zoom">
    <p>答案藏在这个存钱罐里。<prop prop="jar" position="center" size="large" enter="pop"/></p>
    <p>每天放进一枚硬币，<state of="jar" to="full" fx="glow"/>十年后它会满到装不下。</p>
    <p>这就是<b>复利</b>。<fx><effect name="金币雨" bounds="0 17 480 215">
      <layer type="sparks" count="40" x="240" y="60"/>
      <layer type="text" x="240" y="100" text="{keyword}" size="32" bold color="gold" outline="ink" align="center" enter="slam 300"/>
    </effect></fx></p>
  </scene>
</chapter>
</episode>
`;
