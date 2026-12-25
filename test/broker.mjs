import aedes from 'aedes'; import {createServer} from 'http'; import {WebSocketServer,createWebSocketStream} from 'ws'; import {readFileSync} from 'fs';
for (const port of [9001,9002]) { const a=new aedes(); const s=createServer(); new WebSocketServer({server:s}).on('connection',w=>{const st=createWebSocketStream(w);st.on('error',()=>{});a.handle(st)}); s.listen(port); }
createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');r.end(readFileSync(new URL('../index.html',import.meta.url)))}).listen(9000);
