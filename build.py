import base64,sys
R=lambda p:open(p,encoding='utf8').read()
b=lambda p:base64.b64encode(open(p,'rb').read()).decode()
F='node_modules/@fontsource/'
fonts=[('David Libre',700,'david-libre'),('Assistant',500,'assistant'),('Assistant',700,'assistant')]
HE='U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'
LA='U+0000-00FF,U+2013-2026,U+20AC'
css=''
for fam,w,s in fonts:
  for sub,ur in(('latin',LA),('hebrew',HE)):
    css+=f"@font-face{{font-family:'{fam}';font-weight:{w if w!=500 else '400 500'};font-display:swap;src:url(data:font/woff2;base64,{b(f'{F}{s}/files/{s}-{sub}-{w}-normal.woff2')}) format('woff2');unicode-range:{ur}}}\n"
h=R('src/index.html')
url=sys.argv[1] if len(sys.argv)>1 else 'https://itaigree.github.io/TamarIs40/'
og=f'<meta property="og:image" content="{url}og.png"><meta property="og:url" content="{url}">' if url else ''
for k,v in{'<!--OG-->':og,'/*FONTS*/':css,'/*CSS*/':R('src/style.css'),'/*QR*/':R('node_modules/qrcode-generator/qrcode.js'),'/*MQTT*/':R('node_modules/mqtt/dist/mqtt.min.js'),'/*PALM*/':R('src/palm.js'),'/*JS*/':R('src/game.js')}.items():
  assert h.count(k)==1,k; h=h.replace(k,v)
open('index.html','w',encoding='utf8').write(h); print(len(h)//1024,'KB')
