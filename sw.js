/* เปิดแอปได้แม้ไม่มีเน็ต
   · หน้าแอป: เอาของใหม่จากเน็ตก่อนเสมอ (ถามแค่ว่าเปลี่ยนไหม ไม่เปลี่ยนไม่โหลดซ้ำ) เน็ตหลุดหรือช้ากว่า 3 วินาทีจึงใช้ตัวที่เก็บไว้
   · ไลบรารี Firebase และไอคอน: ใช้ตัวที่เก็บไว้ได้เลย (ลิงก์ของไลบรารีระบุเวอร์ชันตายตัว)
   · ไม่เก็บข้อมูลเงินเดือน — ข้อมูลอยู่ใน localStorage และ Firestore ไม่ผ่านไฟล์นี้
   เปลี่ยนวิธีเก็บเมื่อไรให้เปลี่ยนเลขใน BOX ของเก่าจะถูกลบเอง */
'use strict';
const BOX='sol-app-1',PAGE=self.registration.scope,WAIT=3000;
const LIB=/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/[\w-]+\.js$/;
const put=async(k,r)=>{try{await(await caches.open(BOX)).put(k,r);}catch(e){}};   /* พื้นที่เต็ม = ไม่เก็บ แอปยังใช้ได้ */
const got=async k=>{try{return await(await caches.open(BOX)).match(k);}catch(e){return undefined;}};
/* เก็บเฉพาะหน้าแอปที่สมบูรณ์ — กันหน้าล็อกอิน Wi-Fi หรือหน้า error มาแทนแอป */
const isApp=r=>r.ok&&!r.redirected&&/text\/html/.test(r.headers.get('content-type')||'');
const freshPage=async()=>{const r=await fetch(PAGE,{cache:'no-cache',credentials:'same-origin'});if(isApp(r))await put(PAGE,r.clone());return r;};
async function lib(u){
  const c=await got(u);if(c)return c;
  let r;try{r=await fetch(u,{mode:'cors',credentials:'omit'});}catch(e){return fetch(u,{mode:'no-cors'});}
  if(r.ok)await put(u,r.clone());return r;
}
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(freshPage().catch(()=>{}));});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('sol-app-')&&k!==BOX)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{const l=e.data&&e.data.keep;if(Array.isArray(l))e.waitUntil(Promise.all(l.filter(u=>LIB.test(u)).map(u=>lib(u).catch(()=>{}))));});
self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET')return;
  const u=q.url.split(/[?#]/)[0];
  if(q.mode==='navigate'){
    if(u!==PAGE&&u!==PAGE+'index.html')return;
    const net=freshPage();e.waitUntil(net.catch(()=>{}));
    e.respondWith((async()=>{
      const old=await got(PAGE);if(!old)return net;
      return Promise.race([net.then(r=>isApp(r)?r:old,()=>old),new Promise(z=>setTimeout(()=>z(old),WAIT))]);
    })());
  }else if(LIB.test(q.url))e.respondWith(lib(q.url));
  else if(u===PAGE+'favicon.svg')e.respondWith(got(u).then(c=>c||fetch(q).then(async r=>{if(r.ok)await put(u,r.clone());return r;})));
});
