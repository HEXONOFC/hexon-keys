const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

// ── In-memory key store (use a DB in production) ──────────────────────────────
const keyStore = {}; // { "HEXON-XXXX-XXXX": { createdAt, expiresAt, used } }

// ── Helpers ───────────────────────────────────────────────────────────────────
function generateKey() {
    const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `HEXON-${part1}-${part2}`;
}

function isExpired(entry) {
    return Date.now() > entry.expiresAt;
}

// ── Routes ────────────────────────────────────────────────────────────────────

// GET /generate  — creates a key, stores it, returns a short URL to the key page
app.get('/generate', async (req, res) => {
    const key = generateKey();
    const now = Date.now();
    keyStore[key] = {
        createdAt: now,
        expiresAt: now + 12 * 60 * 60 * 1000, // 12 hours
        used: false
    };

    // The page the short URL will point to
    const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
    const keyPageUrl = `${BASE_URL}/key?k=${encodeURIComponent(key)}`;

    // Shorten with TinyURL (free, no API key needed)
    let shortUrl = keyPageUrl;
    try {
        const tinyRes = await fetch(
            `https://tinyurl.com/api-create.php?url=${encodeURIComponent(keyPageUrl)}`,
            { timeout: 5000 }
        );
        if (tinyRes.ok) {
            shortUrl = await tinyRes.text();
        }
    } catch (e) {
        console.error('TinyURL failed, using original URL:', e.message);
    }

    // Redirect user to the short URL
    res.redirect(shortUrl);
});

// GET /key?k=HEXON-XXXX-XXXX  — the page that shows the key (after redirect)
app.get('/key', (req, res) => {
    const key = req.query.k;
    if (!key || !keyStore[key]) {
        return res.send(renderPage('Invalid Key', 'This key does not exist.', false));
    }
    if (isExpired(keyStore[key])) {
        return res.send(renderPage('Key Expired', 'This key has expired. Please generate a new one.', false));
    }
    const entry = keyStore[key];
    const msLeft = entry.expiresAt - Date.now();
    const hrsLeft = Math.floor(msLeft / 3600000);
    const minLeft = Math.floor((msLeft % 3600000) / 60000);
    res.send(renderPage('Your Key', key, true, `Expires in ${hrsLeft}h ${minLeft}m`));
});

// POST /verify  — called from your lib to verify a key
// Body: { "key": "HEXON-XXXX-XXXX" }
app.post('/verify', (req, res) => {
    const { key } = req.body;
    if (!key || !keyStore[key]) {
        return res.json({ valid: false, reason: 'Key not found' });
    }
    const entry = keyStore[key];
    if (isExpired(entry)) {
        return res.json({ valid: false, reason: 'Key expired' });
    }
    res.json({ valid: true, expires_at: entry.expiresAt });
});

// GET /  — main landing page with Generate Key button
app.get('/', (req, res) => {
    res.send(renderHome());
});

// ── HTML Renderer ─────────────────────────────────────────────────────────────
function renderHome() {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HEXON CHEATS — Key System</title>
<link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&family=Inter:wght@400;500&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#0a0a0f;color:#fff;font-family:'Inter',sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
.bg{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 0%,#3d0066 0%,#0a0a0f 65%);z-index:0}
.particles{position:fixed;inset:0;z-index:0;pointer-events:none}
.wrap{position:relative;z-index:1;text-align:center;padding:2rem}
.logo-ring{width:120px;height:120px;border-radius:50%;border:2px solid #8b2be2;margin:0 auto 1.5rem;display:flex;align-items:center;justify-content:center;box-shadow:0 0 30px #8b2be260,inset 0 0 20px #8b2be220;animation:pulse 3s ease-in-out infinite}
.logo-ring span{font-family:'Rajdhani',sans-serif;font-size:2.5rem;font-weight:700;background:linear-gradient(135deg,#c060ff,#8b2be2);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
@keyframes pulse{0%,100%{box-shadow:0 0 30px #8b2be260,inset 0 0 20px #8b2be220}50%{box-shadow:0 0 60px #8b2be2aa,inset 0 0 40px #8b2be240}}
h1{font-family:'Rajdhani',sans-serif;font-size:clamp(2rem,6vw,3.5rem);font-weight:700;letter-spacing:0.05em;background:linear-gradient(135deg,#fff 30%,#c060ff);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:.3rem}
.sub{color:#9980b3;font-size:.9rem;letter-spacing:.15em;text-transform:uppercase;margin-bottom:2.5rem}
.btn{display:inline-block;padding:1rem 2.5rem;background:linear-gradient(135deg,#8b2be2,#c060ff);border-radius:8px;font-family:'Rajdhani',sans-serif;font-size:1.2rem;font-weight:700;letter-spacing:.1em;color:#fff;text-decoration:none;text-transform:uppercase;border:none;cursor:pointer;transition:transform .2s,box-shadow .2s;box-shadow:0 4px 20px #8b2be260}
.btn:hover{transform:translateY(-2px);box-shadow:0 8px 30px #8b2be2aa}
.btn:active{transform:translateY(0)}
.note{margin-top:1.5rem;color:#6b5480;font-size:.78rem}
.badge{display:inline-block;background:#1a0a2e;border:1px solid #3d1566;border-radius:4px;padding:.2rem .6rem;font-size:.7rem;color:#9b59d6;letter-spacing:.08em;margin-top:.8rem}
footer{position:fixed;bottom:1rem;color:#3d2960;font-size:.72rem;letter-spacing:.1em}
</style>
</head>
<body>
<div class="bg"></div>
<canvas class="particles" id="c"></canvas>
<div class="wrap">
  <div class="logo-ring"><span>H</span></div>
  <h1>HEXON CHEATS</h1>
  <p class="sub">Free Fire Max · Key System</p>
  <a class="btn" href="/generate">⚡ Generate Key</a>
  <p class="note">Key is valid for <strong style="color:#c060ff">12 hours</strong></p>
  <div class="badge">t.me/HexonOfc</div>
</div>
<footer>HEXON CHEATS © 2025</footer>
<script>
const c=document.getElementById('c');
const ctx=c.getContext('2d');
c.width=innerWidth;c.height=innerHeight;
const pts=Array.from({length:60},()=>({x:Math.random()*c.width,y:Math.random()*c.height,r:Math.random()*1.5+.5,vx:(Math.random()-.5)*.4,vy:(Math.random()-.5)*.4,a:Math.random()}));
function draw(){ctx.clearRect(0,0,c.width,c.height);pts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>c.width)p.vx*=-1;if(p.y<0||p.y>c.height)p.vy*=-1;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(160,80,255,${p.a*.6})`;ctx.fill()});requestAnimationFrame(draw)}
draw();
window.addEventListener('resize',()=>{c.width=innerWidth;c.height=innerHeight});
</script>
</body>
</html>`;
}

function renderPage(title, key, success, expiry = '') {
    const icon = success ? '✅' : '❌';
    const color = success ? '#00e87a' : '#ff4444';
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HEXON — ${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&family=Inter:wght@400;500&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#0a0a0f;color:#fff;font-family:'Inter',sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2rem}
.bg{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 0%,#3d0066 0%,#0a0a0f 65%);z-index:0}
.card{position:relative;z-index:1;background:#110d1e;border:1px solid #2d1a4d;border-radius:16px;padding:2.5rem 2rem;text-align:center;max-width:420px;width:100%;box-shadow:0 0 40px #8b2be220}
.icon{font-size:3rem;margin-bottom:1rem}
h2{font-family:'Rajdhani',sans-serif;font-size:1.6rem;color:${color};margin-bottom:1.5rem;letter-spacing:.05em}
.key-box{background:#0d0918;border:1px solid ${success ? '#8b2be2' : '#3d1111'};border-radius:10px;padding:1.2rem;margin-bottom:1rem;position:relative}
.key-label{font-size:.7rem;color:#6b5480;letter-spacing:.15em;text-transform:uppercase;margin-bottom:.5rem}
.key-val{font-family:'JetBrains Mono',monospace;font-size:1.3rem;color:${color};letter-spacing:.08em;word-break:break-all}
.copy-btn{margin-top:1rem;display:inline-block;padding:.6rem 1.5rem;background:transparent;border:1px solid #8b2be2;border-radius:6px;color:#c060ff;font-family:'Rajdhani',sans-serif;font-size:1rem;font-weight:600;cursor:pointer;transition:all .2s;letter-spacing:.05em}
.copy-btn:hover{background:#8b2be220}
.expiry{font-size:.8rem;color:#9980b3;margin-top:1rem}
.back{display:inline-block;margin-top:1.5rem;color:#6b5480;font-size:.82rem;text-decoration:none}
.back:hover{color:#c060ff}
.msg{color:#9980b3;font-size:.95rem;line-height:1.5}
</style>
</head>
<body>
<div class="bg"></div>
<div class="card">
  <div class="icon">${icon}</div>
  <h2>${title}</h2>
  ${success ? `
  <div class="key-box">
    <div class="key-label">Your Key</div>
    <div class="key-val" id="kv">${key}</div>
  </div>
  <button class="copy-btn" onclick="navigator.clipboard.writeText('${key}').then(()=>{this.textContent='Copied!';setTimeout(()=>this.textContent='Copy Key',1500)})">Copy Key</button>
  <p class="expiry">${expiry}</p>
  ` : `<p class="msg">${key}</p>`}
  <br>
  <a class="back" href="/">← Generate new key</a>
</div>
</body>
</html>`;
}

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Hexon Key Server running on port ${PORT}`));
