<episode title="金钱心理学" channel="专注的香蕉">
<setup>
  <character id="fish" library="deepseek"/>
  <location id="vault" ambience="vault-gold" prompt="pixel art, 16-bit retro game style, golden bank vault interior, dramatic warm key light, empty floor in the bottom third, no people, no text">
    <decor name="金柱" position="left" distance="far" size="large" prompt="pixel art game item sprite, ornate vault coin pillar, single object centered, transparent background, no text"/>
    <decor name="行情屏" position="right" distance="far" size="large" prompt="pixel art game item sprite, retro stock chart screen, single object centered, transparent background, no text"/>
  </location>
  <location id="study" ambience="warm-study" prompt="pixel art, 16-bit retro game style, cozy warm study room at night, desk lamp key light, empty floor in the bottom third, no people, no text">
    <decor name="书桌" position="left" distance="far" size="large" prompt="pixel art game item sprite, wooden desk with a warm lamp, single object centered, transparent background, no text"/>
    <decor name="书架" position="right" distance="far" size="large" prompt="pixel art game item sprite, tall wooden bookshelf full of books, single object centered, transparent background, no text"/>
  </location>
  <location id="dusk" ambience="dusk-glow" prompt="pixel art, 16-bit retro game style, peaceful sunset street overlook, golden dusk light, empty floor in the bottom third, no people, no text">
    <decor name="路灯" position="left" distance="far" size="large" prompt="pixel art game item sprite, vintage street lamp glowing, single object centered, transparent background, no text"/>
    <decor name="长椅" position="right" distance="far" size="large" prompt="pixel art game item sprite, wooden park desk bench, single object centered, transparent background, no text"/>
  </location>
  <prop id="jar" name="复利罐" prompt="pixel art game item sprite, empty glass coin jar, single object centered, transparent background, no text">
    <state id="full" name="装满金币" prompt="filled to the top with glowing gold coins"/>
  </prop>
  <prop id="coin" name="核心资产" prompt="pixel art game item sprite, glowing golden coin, single object centered, transparent background, no text"/>
</setup>

<chapter title="反常识真相">
  <scene location="vault" shot="wide" focus="fish">
    <actor character="fish" position="center" enter="walk-left"/>
    <p><act who="fish" do="pose" pose="wave"/>一个扫了一辈子地的清洁工，去世时却留下了 <b>800万美元</b> 遗产。
      <ui id="wealth" component="counter" title="清洁工遗产" icon="coin" anchor="top-right"><value to="800" suffix="万美元"/></ui></p>
    <p><act who="fish" do="emote" emote="?"/>而哈佛毕业的华尔街高管，年薪百万却最终 <b>破产</b>。<end of="wealth"/>
      <ui id="vs" component="versus" anchor="top-right"><item>普通清洁工</item><item>华尔街高管</item><value to="95"/><value to="10"/></ui></p>
  </scene>

  <opening tagline="《金钱心理学》3个改命底层逻辑"/>

  <scene location="vault" shot="medium" focus="fish" transition="dissolve">
    <actor character="fish" position="center-left"/>
    <p><act who="fish" do="pose" pose="point"/>《金钱心理学》一针见血：投资拼的不是智商，而是 <b>你的行为</b>。
      <ui id="c1" component="item-get" title="行为大于智商" icon="key" anchor="top-right"/></p>
    <p>巴菲特 <b>99%</b> 的财富，其实都是 <b>50岁以后</b> 才赚到的。
      <ui id="age" component="counter" title="复利时间" icon="star" anchor="top-right"><value to="50" suffix="岁"/></ui></p>
    <p><act who="fish" do="pose" pose="think"/>他的秘密不是年化最高，而是把雪球稳稳滚了 <b>75年</b>。<value of="age" from="50" to="90" suffix="岁"/></p>
  </scene>

  <scene location="vault" shot="close" focus="jar" transition="zoom">
    <p>前期慢到让人怀疑人生，<prop prop="jar" position="center" size="large" enter="pop" motion="float"/>但只要不中途离场，时间会替你爆发。<state of="jar" to="full" fx="glow"/></p>
    <p>这就是 <b>长期复利</b> 的真正威力。<fx><effect name="复利爆发" bounds="0 17 480 215">
      <layer type="flash" alpha="0.45"/>
      <layer type="sparks" count="38" x="240" y="75"/>
      <layer type="text" x="240" y="110" text="长期复利" size="30" bold color="gold" outline="ink" align="center" enter="slam 280"/>
    </effect></fx></p>
  </scene>
</chapter>

<chapter title="安全边际">
  <scene location="study" shot="medium" focus="fish" transition="slide">
    <actor character="fish" position="center"/>
    <p><ui component="chapter-bar"/><act who="fish" do="pose" pose="think"/>第二条铁律：永远给 <b>意外</b> 留足安全边际。</p>
    <p><act who="fish" do="emote" emote="!"/>书里说，任何计划最重要的部分，就是预料到 <b>计划会落空</b>。
      <ui id="warn" component="warning" text="别把人生杠杆拉满" anchor="top-right"/></p>
    <p><act who="fish" do="pose" pose="point"/>留足现金缓冲，别借钱梭哈，才能在暴跌时 <b>留在牌桌上</b>。<end of="warn"/>
      <stamp tone="green" position="center">留在牌桌上</stamp></p>
    <p><act who="fish" do="say">先活下来！</act>做到这三点，你就已经跑赢了 <b>90%</b> 的人。
      <ui id="sk" component="skill-card" text="保命指南" title="安全边际" icon="shield" level="3" anchor="top-right">
        <item>留够应急现金</item><item>拒绝高倍杠杆</item><item>熬过市场寒冬</item>
      </ui></p>
  </scene>
</chapter>

<chapter title="掌控时间">
  <scene location="dusk" shot="wide" focus="fish" transition="dissolve">
    <actor character="fish" position="center" distance="near"/>
    <p><ui component="chapter-bar"/><act who="fish" do="pose" pose="wave"/>最后，这本书给出了对财富最温柔的定义。</p>
    <p>金钱最高的红利，不是买豪车，而是 <b>掌控自己的时间</b>。
      <ui id="q1" component="dialog" title="金钱心理学" text="财富的最高形式，是每天醒来都能说：今天我想做什么，就做什么。" anchor="bottom"/></p>
    <p><act who="fish" do="pose" pose="cheer"/>攒下每一枚筹码，<prop prop="coin" position="right" size="medium" enter="pop" motion="spin"/>都是在为未来的 <b>自由</b> 投票。<end of="q1"/>
      <ui id="ach" component="unlock" title="财富认知升级" text="成就解锁" anchor="top-right"/></p>
  </scene>
</chapter>
</episode>
