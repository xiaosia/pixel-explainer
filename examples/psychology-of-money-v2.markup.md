<episode title="金钱心理学" channel="专注的香蕉">
<setup>
  <character id="fish" library="deepseek"/>
  <character id="wall" name="精英" age="adult" hair="short" hair-color="#1e293b" outfit="suit" outfit-color="#334155" accent="#f43f5e" glasses/>
  <location id="street" ambience="neon-rain" prompt="pixel art, 16-bit retro game style, cyberpunk neon rain street at night, empty floor in the bottom third, no people, no text">
    <decor name="路灯" position="left" distance="far" size="large" prompt="pixel art game item sprite, cyberpunk neon street lamp, single object centered, transparent background, no text"/>
    <decor name="行情牌" position="right" distance="far" size="large" prompt="pixel art game item sprite, retro stock chart screen, single object centered, transparent background, no text"/>
  </location>
  <location id="vault" ambience="vault-gold" prompt="pixel art, 16-bit retro game style, golden bank vault interior, warm key light, empty floor in the bottom third, no people, no text">
    <decor name="金柱" position="left" distance="far" size="large" prompt="pixel art game item sprite, ornate gold coin pillar, single object centered, transparent background, no text"/>
    <decor name="终端机" position="right" distance="far" size="large" prompt="pixel art game item sprite, retro trading computer terminal, single object centered, transparent background, no text"/>
  </location>
  <location id="office" ambience="tense-cold" prompt="pixel art, 16-bit retro game style, cold blue wall street data room, empty floor in the bottom third, no people, no text">
    <decor name="书桌" position="left" distance="far" size="large" prompt="pixel art game item sprite, trading desk with glowing monitor, single object centered, transparent background, no text"/>
    <decor name="书架" position="right" distance="far" size="large" prompt="pixel art game item sprite, tall bookshelf with finance files, single object centered, transparent background, no text"/>
  </location>
  <location id="dusk" ambience="dusk-glow" prompt="pixel art, 16-bit retro game style, peaceful sunset overlook terrace, warm dusk light, empty floor in the bottom third, no people, no text">
    <decor name="长椅" position="left" distance="far" size="large" prompt="pixel art game item sprite, wooden park desk bench, single object centered, transparent background, no text"/>
    <decor name="书桌" position="right" distance="far" size="large" prompt="pixel art game item sprite, cozy wooden coffee table with lamp, single object centered, transparent background, no text"/>
  </location>
  <prop id="jar" name="复利罐" prompt="pixel art game item sprite, empty glass coin jar, single object centered, transparent background, no text">
    <state id="full" name="装满金币" prompt="filled to the top with glowing gold coins"/>
  </prop>
  <prop id="coin" name="筹码金币" prompt="pixel art game item sprite, glowing golden coin, single object centered, transparent background, no text"/>
  <prop id="rocket" name="高倍杠杆" prompt="pixel art game item sprite, red risky leverage rocket, single object centered, transparent background, no text"/>
</setup>

<chapter title="第一关：反常识对决">
  <scene location="street" shot="wide" focus="fish">
    <actor character="fish" position="left" facing="right" enter="walk-left"/>
    <actor character="wall" position="right" facing="left" enter="walk-right"/>
    <p><act who="fish" do="pose" pose="point"/><act who="wall" do="pose" pose="smug"/>扫了一辈子地的清洁工，去世竟留下 <b>800万美元</b>。
      <ui id="c1" component="counter" title="清洁工遗产" icon="coin" anchor="top-right"><value to="800" suffix="万美元"/></ui></p>
    <p><act who="wall" do="emote" emote="sweat"/><act who="wall" do="pose" pose="slump"/><act who="fish" do="jump"/>而哈佛毕业的华尔街高管，年薪百万却最终 <b>破产</b>。<end of="c1"/>
      <metaphor id="m1" variant="pedestals" title="终局对决" slots="fish wall"><item>清洁工 800万</item><item>高管 破产</item></metaphor><verdict of="m1" index="0"/></p>
  </scene>

  <opening tagline="《金钱心理学》3条硬核铁律"/>

  <scene location="vault" shot="medium" focus="fish" transition="dissolve">
    <actor character="fish" position="left" facing="right" enter="walk-left"/>
    <actor character="wall" position="right" facing="left"/>
    <p><ui component="chapter-bar"/><act who="fish" do="walk-to" to="center-left"/><act who="fish" do="find" prop="coin"/>《金钱心理学》说透了：投资拼的不是智商，是 <b>行为</b>。</p>
    <p><act who="fish" do="show" prop="coin"/><act who="wall" do="emote" emote="?"/>巴菲特 <b>99%</b> 的财富，都是 <b>50岁以后</b> 才赚到的。
      <ui id="age" component="counter" title="复利年限" icon="star" anchor="top-right"><value to="50" suffix="岁"/></ui></p>
    <p><act who="fish" do="jump"/><act who="fish" do="say">拿得住才赢！</act>不是年化最高，而是他连续复利了 <b>75年</b>。<value of="age" from="50" to="90" suffix="岁"/></p>
  </scene>

  <scene location="vault" shot="close" focus="jar" transition="zoom">
    <p>前期慢到怀疑人生，<prop prop="jar" position="center" size="large" enter="pop" motion="float"/>熬过临界点才会瞬间 <b>爆发</b>。<state of="jar" to="full" fx="glow"/></p>
    <p>时间会把每一枚硬币，堆成你想象不到的 <b>金币山</b>。
      <metaphor id="m2" variant="coin-pile" title="75年复利" slots="fish"><item>时间复利</item></metaphor></p>
  </scene>
</chapter>

<chapter title="第二关：安全边际">
  <scene location="office" shot="wide" focus="wall" transition="glitch">
    <actor character="fish" position="left" facing="right"/>
    <actor character="wall" position="right" facing="left"/>
    <crowd span="full" size="large" tone="red"><mood>panic</mood></crowd>
    <p><ui component="chapter-bar"/><alert/><act who="wall" do="find" prop="rocket"/><act who="wall" do="say">满仓加杠杆！</act>为什么高智商大佬，反而最容易 <b>归零</b>？</p>
    <p><act who="wall" do="emote" emote="!"/><act who="wall" do="throw" direction="right"/>因为他们把杠杆拉满，像在 <b>仓鼠轮</b> 里赌命狂奔。
      <metaphor id="m3" variant="wheel" title="杠杆陷阱" slots="wall"><item>追涨杀跌</item></metaphor></p>
    <p><act who="fish" do="walk-to" to="center-left"/><act who="fish" do="pose" pose="point"/>一次黑天鹅暴跌，高杠杆直接出局，稳健者却能 <b>活下来</b>。
      <metaphor id="m4" variant="tracks" title="黑天鹅分岔" slots="fish wall"><item>留安全边际</item><item>满仓高杠杆</item></metaphor></p>
    <p><act who="fish" do="pose" pose="hold-up"/><act who="wall" do="pose" pose="shrug"/>书里第二条铁律：永远给意外留余地，<b>留在牌桌上</b>。
      <stamp tone="green" position="center">留在牌桌上</stamp></p>
  </scene>
</chapter>

<chapter title="终章：掌控时间">
  <scene location="dusk" shot="medium" focus="fish" transition="dissolve">
    <actor character="fish" position="center-left" facing="right" enter="walk-left"/>
    <actor character="wall" position="center-right" facing="left"/>
    <p><ui component="chapter-bar"/><act who="fish" do="give" prop="coin" to="wall"/><act who="wall" do="emote" emote="idea"/>最后，这本书给出了对财富 <b>最温柔</b> 的定义。</p>
    <p><act who="fish" do="walk-to" to="center"/><act who="wall" do="pose" pose="wave"/>钱最大的价值不是买豪车，而是 <b>买回你的时间</b>。
      <ui id="q1" component="dialog" title="金钱心理学" text="财富的最高形式，是每天醒来都能说：今天我想做什么，就做什么。" anchor="bottom"/></p>
    <p><act who="fish" do="pose" pose="cheer"/><act who="wall" do="pose" pose="cheer"/><act who="fish" do="say">自由万岁！</act>攒下每一枚筹码，都在为 <b>自由</b> 投票。<end of="q1"/>
      <fx><effect name="财富认知升级" bounds="0 17 480 215">
        <layer type="flash" alpha="0.5"/>
        <layer type="sparks" count="40" x="240" y="70"/>
        <layer type="text" x="240" y="105" text="掌控时间" size="32" bold color="gold" outline="ink" align="center" enter="slam 260"/>
      </effect></fx></p>
  </scene>
</chapter>
</episode>
