/* TontinePro — identité visuelle 2026 (marine, émeraude, or) */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

:root{
  --background: 200 25% 98%;
  --foreground: 200 46% 10%;
  --card: 0 0% 100%;
  --card-foreground: 200 46% 10%;
  --popover: 0 0% 100%;
  --popover-foreground: 200 46% 10%;
  --primary: 160 84% 34%;
  --primary-foreground: 0 0% 100%;
  --secondary: 160 30% 96%;
  --secondary-foreground: 160 70% 22%;
  --muted: 200 22% 96%;
  --muted-foreground: 200 12% 42%;
  --accent: 40 78% 60%;
  --accent-foreground: 200 46% 12%;
  --destructive: 0 72% 51%;
  --destructive-foreground: 0 0% 100%;
  --border: 200 18% 90%;
  --input: 200 18% 90%;
  --ring: 160 84% 34%;
  --radius: .9rem;
  --font-heading: Inter, ui-sans-serif, system-ui, sans-serif;
  --font-body: Inter, ui-sans-serif, system-ui, sans-serif;
  --tp-navy:#0B1F2A;
  --tp-navy-2:#12303D;
  --tp-emerald:#0E9F6E;
  --tp-gold:#E8B44A;
}

body{font-family:Inter,ui-sans-serif,system-ui,sans-serif;background:hsl(var(--background));color:#0B1F2A;letter-spacing:-.01em}
h1,h2,h3,h4{letter-spacing:-.025em}

.gradient-primary{background:linear-gradient(135deg,#0E9F6E 0%,#12B981 100%)}
.gradient-accent{background:linear-gradient(135deg,#E8B44A 0%,#F3CB74 100%)}
.gradient-hero{background:linear-gradient(160deg,#F7FAF9 0%,#FBF7EC 100%)}
.dark .gradient-hero{background:linear-gradient(160deg,#0B1F2A,#12303D)}
header{border-bottom-color:rgba(11,31,42,.08)!important}
header a[href="/"] span{color:#0B1F2A}
.bg-card{border-radius:1rem}
button,.rounded-md,.rounded-lg{border-radius:.7rem}

/* ---- Héros ---- */
.tp-hero{position:relative;overflow:hidden;background:radial-gradient(120% 120% at 15% 0%,#12303D 0%,#0B1F2A 55%,#08161E 100%);color:#fff}
.tp-hero:before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:22px 22px;opacity:.5;pointer-events:none}
.tp-hero-inner{position:relative;max-width:1180px;margin:0 auto;padding:72px 20px 84px;display:grid;grid-template-columns:1fr;gap:48px;align-items:center}
@media(min-width:900px){.tp-hero-inner{grid-template-columns:1.05fr .95fr;padding:96px 24px 104px}}
.tp-pill{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(232,180,74,.14);border:1px solid rgba(232,180,74,.35);color:#F3CB74;font-size:13px;font-weight:600}
.tp-pill i{width:7px;height:7px;border-radius:50%;background:#0E9F6E;box-shadow:0 0 0 4px rgba(14,159,110,.18)}
.tp-hero h1{margin:22px 0 0;font-size:40px;line-height:1.05;font-weight:800;color:#fff}
.tp-hero h1 em{font-style:normal;color:#E8B44A}
@media(min-width:768px){.tp-hero h1{font-size:58px}}
.tp-hero p{margin:18px 0 0;font-size:17px;line-height:1.6;color:rgba(255,255,255,.72);max-width:52ch}
.tp-hero-cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.tp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:15px 26px;border-radius:12px;font-weight:700;font-size:15px;text-decoration:none;transition:transform .15s ease,box-shadow .15s ease}
.tp-btn:hover{transform:translateY(-1px)}
.tp-btn-gold{background:linear-gradient(135deg,#E8B44A,#F3CB74);color:#22180A;box-shadow:0 10px 26px rgba(232,180,74,.28)}
.tp-btn-ghost{background:rgba(255,255,255,.06);color:#fff;border:1px solid rgba(255,255,255,.22)}
.tp-hero-points{display:flex;flex-wrap:wrap;gap:18px;margin:26px 0 0;padding:0;list-style:none;font-size:13px;color:rgba(255,255,255,.66)}
.tp-hero-points li:before{content:"✓";color:#0E9F6E;font-weight:800;margin-right:7px}
.tp-hero-visual{position:relative;display:flex;justify-content:center}
.tp-phone{position:relative;width:290px;max-width:86vw;border-radius:34px;padding:18px;background:linear-gradient(180deg,#FBFDFC,#EFF5F2);color:#0B1F2A;box-shadow:0 40px 80px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.5)}
.tp-phone-top{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:18px;background:linear-gradient(135deg,#0B1F2A,#12303D);color:#fff}
.tp-phone-top span{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:rgba(255,255,255,.6)}
.tp-phone-top strong{font-size:26px;font-weight:800;color:#fff}
.tp-phone-card{margin-top:12px;padding:14px;border-radius:18px;background:#fff;box-shadow:0 8px 20px rgba(11,31,42,.08)}
.tp-line{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid #EDF3F1;font-size:13px}
.tp-line:last-child{border-bottom:0}
.tp-line span{color:#5B6B73}
.tp-line b{font-weight:700}
.tp-line b.ok{color:#0E9F6E;background:rgba(14,159,110,.1);padding:3px 9px;border-radius:999px;font-size:12px}
.tp-phone-foot{margin-top:12px;text-align:center;font-size:11px;color:#7A8A92}
.tp-orb{position:absolute;border-radius:50%;filter:blur(38px);opacity:.55}
.tp-orb-a{width:220px;height:220px;background:#0E9F6E;top:-30px;right:-40px}
.tp-orb-b{width:180px;height:180px;background:#E8B44A;bottom:-40px;left:-30px;opacity:.35}

/* ---- Sections ---- */
.tp-section{padding:64px 20px}
.tp-section.alt{background:#F4F8F6}
.tp-wrap{max-width:1120px;margin:0 auto}
.tp-eyebrow{font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#0E9F6E}
.tp-title{font-size:30px;font-weight:800;margin:10px 0 0;color:#0B1F2A}
@media(min-width:768px){.tp-title{font-size:38px}}
.tp-sub{margin:10px 0 0;color:#5B6B73;font-size:16px}
.tp-grid{display:grid;gap:16px;margin-top:28px;grid-template-columns:1fr}
@media(min-width:700px){.tp-grid.g3{grid-template-columns:repeat(3,1fr)}.tp-grid.g2{grid-template-columns:repeat(2,1fr)}}
.tp-card{background:#fff;border:1px solid #E6EFEB;border-radius:18px;padding:22px;box-shadow:0 1px 2px rgba(11,31,42,.04);transition:box-shadow .2s ease,transform .2s ease}
.tp-card:hover{box-shadow:0 16px 32px rgba(11,31,42,.08);transform:translateY(-2px)}
.tp-num{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:11px;background:rgba(14,159,110,.1);color:#0E9F6E;font-weight:800;font-size:14px;margin-bottom:14px}
.tp-card h3{font-size:17px;font-weight:700;margin:0 0 6px}
.tp-card p{margin:0;color:#5B6B73;font-size:14px;line-height:1.6}
.tp-alert{margin-top:18px;padding:14px 16px;border-radius:14px;background:#FEF7E6;border:1px solid #F2DFB0;color:#6B4E12;font-size:14px}

/* ---- Pages applicatives : thème marine professionnel ---- */
body.tp-app{
  --background:201 44% 8%;--foreground:200 25% 96%;
  --card:201 36% 12%;--card-foreground:200 25% 96%;
  --popover:201 36% 12%;--popover-foreground:200 25% 96%;
  --primary:160 84% 38%;--primary-foreground:201 45% 8%;
  --secondary:201 32% 16%;--secondary-foreground:160 60% 80%;
  --muted:201 32% 16%;--muted-foreground:200 14% 68%;
  --accent:40 78% 60%;--accent-foreground:201 45% 10%;
  --border:200 22% 20%;--input:200 22% 20%;--ring:160 84% 38%;
  background:#0B1F2A;color:#EAF2F6;
}
body.tp-app header{background:rgba(11,31,42,.85)!important;border-bottom:1px solid rgba(232,180,74,.16)!important;backdrop-filter:blur(14px)}
body.tp-app header a,body.tp-app header span{color:#EAF2F6}
body.tp-app header button:hover,body.tp-app header a:hover{background:rgba(255,255,255,.06)!important}
body.tp-app footer{background:#081821!important;border-top:1px solid rgba(255,255,255,.06)!important}
body.tp-app footer h3{color:#EAF2F6}
body.tp-app .text-muted-foreground{color:#9FB4C1!important}
body.tp-app .bg-card{border-color:rgba(255,255,255,.08)!important;box-shadow:0 18px 40px rgba(0,0,0,.28)}
body.tp-app aside .rounded-2xl{background:linear-gradient(180deg,#12303D,#0E2531)!important;border:1px solid rgba(232,180,74,.18)!important}
body.tp-app aside button,body.tp-app aside a{color:#C9DAE3!important}
body.tp-app aside button:hover,body.tp-app aside a:hover{background:rgba(14,159,110,.14)!important;color:#fff!important}
body.tp-app select,body.tp-app input,body.tp-app textarea{background:#0E2531!important;border-color:rgba(255,255,255,.14)!important;color:#EAF2F6!important}
body.tp-app table th{color:#9FB4C1;border-color:rgba(255,255,255,.08)}
body.tp-app table td{border-color:rgba(255,255,255,.06)}
body.tp-app .border-border{border-color:rgba(255,255,255,.09)!important}
body.tp-app .bg-muted{background:#0E2531!important}
body.tp-app .bg-background{background:#0B1F2A!important}
body.tp-app h1,body.tp-app h2,body.tp-app h3{color:#F2F7FA}
body.tp-app .gradient-primary{color:#04231A!important}

body.tp-app .gradient-hero{background:linear-gradient(155deg,#0E2531 0%,#12303D 55%,#17465A 100%)!important;border:1px solid rgba(232,180,74,.18);border-radius:18px}
body.tp-app .gradient-hero h1,body.tp-app .gradient-hero h2,body.tp-app .gradient-hero p,body.tp-app .gradient-hero span{color:#F2F7FA!important}
body.tp-app #mobile-menu{background:#0E2531!important;border-top:1px solid rgba(255,255,255,.08)!important}
body.tp-app #mobile-menu a{color:#C9DAE3!important}

/* ---- Thème clair / sombre ---- */
html[data-theme="dark"]{--background:201 44% 8%;--foreground:200 25% 96%;--card:201 36% 12%;--card-foreground:200 25% 96%;--popover:201 36% 12%;--popover-foreground:200 25% 96%;--muted:201 32% 16%;--muted-foreground:200 14% 68%;--border:200 22% 20%;--input:200 22% 20%}
html[data-theme="light"]{--background:200 25% 98%;--foreground:200 46% 10%;--card:0 0% 100%;--card-foreground:200 46% 10%;--popover:0 0% 100%;--popover-foreground:200 46% 10%;--muted:200 22% 96%;--muted-foreground:200 12% 42%;--border:200 18% 90%;--input:200 18% 90%}
html[data-theme="dark"] body{background:#08161E;color:#EAF2F6}
html[data-theme="light"] body{background:#F7FAFA;color:#0B1F2A}

html[data-theme="light"] body.tp-app{--background:200 25% 98%;--foreground:200 46% 10%;--card:0 0% 100%;--card-foreground:200 46% 10%;--muted:200 22% 96%;--muted-foreground:200 12% 42%;--border:200 18% 90%;--input:200 18% 90%;background:#F7FAFA;color:#0B1F2A}
html[data-theme="light"] body.tp-app header{background:rgba(255,255,255,.92)!important;border-bottom:1px solid rgba(11,31,42,.08)!important}
html[data-theme="light"] body.tp-app header a,html[data-theme="light"] body.tp-app header span{color:#0B1F2A}
html[data-theme="light"] body.tp-app footer{background:#EEF4F5!important;border-top:1px solid rgba(11,31,42,.08)!important}
html[data-theme="light"] body.tp-app footer h3{color:#0B1F2A}
html[data-theme="light"] body.tp-app .text-muted-foreground{color:#42555F!important}
html[data-theme="light"] body.tp-app .bg-card{background:#fff!important;border-color:rgba(11,31,42,.10)!important;box-shadow:0 8px 22px rgba(11,31,42,.06)}
html[data-theme="light"] body.tp-app aside .rounded-2xl{background:#fff!important;border:1px solid rgba(11,31,42,.10)!important}
html[data-theme="light"] body.tp-app aside a,html[data-theme="light"] body.tp-app aside button{color:#33454F!important}
html[data-theme="light"] body.tp-app aside a:hover,html[data-theme="light"] body.tp-app aside button:hover{background:#E8F5EF!important;color:#0B6E4F!important}
html[data-theme="light"] body.tp-app select,html[data-theme="light"] body.tp-app input,html[data-theme="light"] body.tp-app textarea{background:#fff!important;border-color:rgba(11,31,42,.16)!important;color:#0B1F2A!important}
html[data-theme="light"] body.tp-app table th{color:#42555F;border-color:rgba(11,31,42,.10)}
html[data-theme="light"] body.tp-app table td{border-color:rgba(11,31,42,.07)}
html[data-theme="light"] body.tp-app .border-border{border-color:rgba(11,31,42,.10)!important}
html[data-theme="light"] body.tp-app .bg-muted{background:#EEF4F5!important}
html[data-theme="light"] body.tp-app .bg-background{background:#F7FAFA!important}
html[data-theme="light"] body.tp-app h1,html[data-theme="light"] body.tp-app h2,html[data-theme="light"] body.tp-app h3{color:#0B1F2A}
html[data-theme="light"] body.tp-app .gradient-primary{color:#fff!important}
html[data-theme="light"] body.tp-app .gradient-hero{background:linear-gradient(160deg,#F7FAF9 0%,#FBF7EC 100%)!important;border:1px solid rgba(11,31,42,.08);border-radius:18px}
html[data-theme="light"] body.tp-app .gradient-hero h1,html[data-theme="light"] body.tp-app .gradient-hero h2,html[data-theme="light"] body.tp-app .gradient-hero p,html[data-theme="light"] body.tp-app .gradient-hero span{color:#0B1F2A!important}
html[data-theme="light"] body.tp-app .gradient-hero .text-muted-foreground{color:#42555F!important}
html[data-theme="light"] body.tp-app #mobile-menu{background:#fff!important;border-top:1px solid rgba(11,31,42,.10)!important}
html[data-theme="light"] body.tp-app #mobile-menu a{color:#33454F!important}

/* ---- Menu latéral mobile ---- */
@media (max-width:1023px){
  body.tp-app #drawer{position:fixed;top:0;left:0;bottom:0;width:min(86vw,320px);z-index:80;overflow-y:auto;padding:16px;background:#fff;transform:translateX(-104%);transition:transform .25s ease;box-shadow:0 24px 60px rgba(0,0,0,.35);border-radius:0 18px 18px 0}
  html[data-theme="dark"] body.tp-app #drawer{background:#0E2531}
  body.tp-app #drawer.ouvert{transform:none}
  body.tp-app #drawer .rounded-2xl{border:none;background:transparent!important;padding:0}
}

/* ---- Espace connecté : on masque le menu public ---- */
body.tp-app header nav,
body.tp-app header div.hidden,
body.tp-app #mobile-menu{display:none!important}
