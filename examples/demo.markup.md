<episode title="滚雪球" channel="像素财经">
<setup>
  <character id="hero" name="阿明" age="adult" hair="short" hair-color="#2b2b2b" outfit="hoodie" outfit-color="#3a6ea5"/>
  <location id="room" ambience="warm-study" prompt="pixel art, 16-bit retro game style, cyberpunk small apartment at night, empty floor in the bottom third, desk lamp key light, no people, no text">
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
