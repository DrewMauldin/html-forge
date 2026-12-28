// Every template exports as an ordinary, editable HTML document.
export function template(kind, photos) {
  const [mountain, hike, lake] = photos
  const base = (title, css, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#18231f}
.slide{width:100%;min-height:100vh;position:relative;display:flex;justify-content:center;align-items:flex-start;flex-direction:column;overflow:hidden;padding:7vw;isolation:isolate}
h1,h2,h3,p,figure{margin:0}h1,h2{font-size:7vw;letter-spacing:-.055em;line-height:1.02}p{font-size:2vw;line-height:1.45}
${css}
@media print{.slide{break-after:page;min-height:100vh;print-color-adjust:exact;-webkit-print-color-adjust:exact}}
</style>
</head>
<body>
${body}
</body>
</html>`
  if (kind === 'blank')
    return base('Untitled', '', '<section class="slide"><h1>Untitled slide</h1></section>')
  if (kind === 'page')
    return base(
      'New page',
      'body{margin:8vw auto;width:min(84vw,800px)}h1{font-size:clamp(36px,6vw,92px)}p{font-size:20px;margin:1.4em 0}a{color:inherit}',
      `<main><h1>New page</h1><p>Double-click this paragraph to start writing.</p><a href="#more">Read more</a></main>`,
    )
  if (kind === 'brief')
    return base(
      'Project brief',
      `.slide{background:#f1efe8;color:#18203d}.slide:nth-child(odd){background:#17352f;color:#f4f2df}
small{position:absolute;top:6vw;letter-spacing:.2em;font:bold 1.5vw monospace}h1{font-size:10vw;color:#e1fb6a}p{margin-top:2.5vw;max-width:62vw}.data{font-size:17vw;font-weight:bold;line-height:.95;letter-spacing:-.06em;color:#1a5247}`,
      `<section class="slide"><small>STRATEGY / 01</small><h1>Project brief</h1><p>What needs to change, and who will benefit?</p></section>
<section class="slide"><small>BASELINE / 02</small><h2 class="data">12 days</h2><p>Sample turnaround time. Replace this figure with your measured baseline.</p></section>
<section class="slide"><small>DECISION / 03</small><h2>Agree on a pilot</h2><p>Name an owner, set a review date and decide how you will measure the outcome.</p></section>`,
    )
  return base(
    'Alpine Journal',
    `.slide{background:#f6f1e5;padding:6.5vw}
.photo{position:absolute;inset:0;width:100%;height:100%;z-index:-2;object-fit:cover}
.cover,.water{color:white;justify-content:flex-end;padding-bottom:10.7vw}
.cover:before,.water:before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#06111508 5%,#0b141310 40%,#030e11a8 100%);z-index:-1}
.kicker,footer,.stamp{font:bold 1.31vw/1.35 Arial,sans-serif;letter-spacing:.21em;text-transform:uppercase}
.kicker{margin-bottom:1.55vw;display:flex;align-items:center;gap:1.4vw}
.kicker:before{content:"";width:3.65vw;height:.21vw;background:#fc8849}
h1,h2{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:-.05em;line-height:1.06}
h1{font-size:10vw}h2{font-size:6.7vw}p{font-size:2.18vw;line-height:1.45;margin-top:1.6vw}
footer{position:absolute;bottom:3.8vw;left:6.5vw;right:6.5vw;display:flex;justify-content:space-between;font-size:1.18vw;letter-spacing:.17em}
.stamp{position:absolute;top:5vw;left:6.5vw;display:flex;align-items:center;gap:1.1vw}
.stamp svg{width:4.4vw;height:3vw}
.split img{position:absolute;right:0;top:0;width:46%;height:100%;object-fit:cover}
.split p{width:38vw;font-size:1.85vw}
.dark{background:#102c2c;color:#f8f4e8}.dark .kicker{color:#ffa266}
.numbers{width:100%;display:flex;justify-content:space-between;border-top:1px solid #ffffff55;padding-top:4vw;margin-top:5vw}
.numbers strong{font:6.6vw Georgia,serif;letter-spacing:-.03em}.numbers p{font-size:1.6vw;color:#cad9cd;margin-top:.85vw}
.end{align-items:center;text-align:center}.end h2{font-style:italic;font-size:8vw}.end p{width:56vw}`,
    `<section class="slide cover" data-title="The Dolomites">
  <img class="photo" src="${mountain}" alt="The last light on the peaks of the Dolomites">
  <div class="stamp"><svg viewBox="0 0 48 31" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true"><path d="M2 27 17 5l7 11 6-9 16 20H2Z M16 27l8-11 7 11M10 16l7-1 4 4"/></svg>Alpine Journal</div>
  <div class="kicker">Field notes &nbsp; / &nbsp; Vol. 01</div>
  <h1>The Dolomites</h1>
  <p>A journey through the Italian Alps</p>
  <footer><span>46°37′ N &nbsp; 12°18′ E</span><span>01 &nbsp; / &nbsp; 05</span></footer>
</section>
<section class="slide split" data-title="Into the mountains">
  <img src="${hike}" alt="A lone walker on a high ridge">
  <div class="kicker">01 &nbsp; The trail</div>
  <h2>Into the<br>mountains</h2>
  <p>We left the village before sunrise. By the time we reached the ridge, the clouds had settled into the valley below.</p>
  <footer><span>Alpine Journal</span></footer>
</section>
<section class="slide dark" data-title="The route">
  <div class="kicker">02 &nbsp; The route</div>
  <h2>On foot, by the numbers</h2>
  <div class="numbers"><div><strong>05</strong><p>Days on the trail</p></div><div><strong>68 km</strong><p>Distance walked</p></div><div><strong>3,240 m</strong><p>Elevation gained</p></div></div>
  <footer><span>Alpine Journal</span><span>03 &nbsp; / &nbsp; 05</span></footer>
</section>
<section class="slide water" data-title="Lago di Braies">
  <img class="photo" src="${lake}" alt="Boats tied up on still water">
  <div class="kicker">03 &nbsp; The lake</div>
  <h2>Lago di Braies</h2>
  <p>Before the first boat left the jetty.</p>
  <footer><span>Alpine Journal</span><span>04 &nbsp; / &nbsp; 05</span></footer>
</section>
<section class="slide end" data-title="The long way home">
  <div class="kicker">Field notes &nbsp; / &nbsp; Vol. 01</div>
  <h2>The long way home</h2>
  <p>At the last fork in the track, we took the path that stayed in the sun a little longer.</p>
  <footer><span>Alpine Journal</span><span>05 &nbsp; / &nbsp; 05</span></footer>
</section>`,
  )
}
