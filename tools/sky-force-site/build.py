"""Builds the stand-alone Sky Force site (its own address, without the other games).
Usage: python3 tools/sky-force-site/build.py <out folder> (deploy.py calls it)"""
import pathlib, shutil, sys
R = pathlib.Path(__file__).resolve().parents[2]
out = pathlib.Path(sys.argv[1]); shutil.copytree(R / 'tools/sky-force-site/game', out, dirs_exist_ok=True)
URL = 'https://sholtim-bashamaim.pages.dev/'
s = (out / 'index.html').read_text()
link = '<a class="btn" href="../games/">כל המשחקים</a>'
n = s.count('../games/'); assert s.count(link) == n and n, 'links back to the games page changed'
s = s.replace(link, '')
D = 'מטוסי קרב, מסוקים, מפציץ חמקן, AC-130 ורחפנים. 32 משימות וטיסה חופשית מעל הארץ, על שטח אמיתי, ישר מהדפדפן.'
s = s.replace('</head>', f'''<meta property="og:type" content="website"><meta property="og:title" content="שולטים בשמיים"><meta property="og:description" content="{D}">
<meta property="og:url" content="{URL}"><meta property="og:image" content="{URL}og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
</head>''', 1)
# visit counter (worker.js). Opening the site once with ?me=1 stops counting that browser, ?me=0 counts it again
s = s.replace('</body>', '''<script>(()=>{const m=new URLSearchParams(location.search).get('me');try{if(m!==null){m==='0'?localStorage.removeItem('sky-me'):localStorage.setItem('sky-me','1');history.replaceState(null,'',location.pathname);alert(m==='0'?'מעכשיו הכניסות מהמכשיר הזה כן נספרות.':'סומן. הכניסות מהמכשיר הזה לא ייספרו.')}if(localStorage.getItem('sky-me'))return}catch{}
const hit=e=>fetch('/hit?e='+e,{method:'POST',keepalive:true}).catch(()=>{});hit('open');document.getElementById('go').addEventListener('click',()=>hit('play'),{once:true})})()</script>
</body>''', 1)
assert "'/hit?e='" in s
(out / 'index.html').write_text(s)
shutil.copy(pathlib.Path(__file__).with_name('og.jpg'), out / 'og.jpg')
