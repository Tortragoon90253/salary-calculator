/* สร้าง index.html (ตัวที่ผู้ใช้โหลด) จาก src/index.html (ตัวที่ใช้แก้ มีคำอธิบายครบ)
     node src/build.mjs           สร้างใหม่
     node src/build.mjs --check   ตรวจว่า index.html ตรงกับต้นฉบับหรือไม่ (ไม่ตรง = จบด้วยรหัส 1)
   ตัดเฉพาะคำอธิบายและช่องว่างต้นบรรทัด ไม่ย่อชื่อตัวแปร ไม่แตะข้อความหรือเทมเพลต ไม่ต้องติดตั้งอะไรเพิ่ม */
import fs from'node:fs';
import vm from'node:vm';

const SRC=new URL('./index.html',import.meta.url),OUT=new URL('../index.html',import.meta.url);
const NOTE='<!-- สร้างจาก src/index.html โดยตัดคำอธิบายออกให้โหลดเร็ว · อย่าแก้ไฟล์นี้ตรงๆ แก้ที่ src/index.html แล้วรัน node src/build.mjs -->\n';

/* อ่านทีละตัวอักษร: ข้อความ '…' "…" เทมเพลต `…${…}…` และ regex คัดลอกตามเดิม ที่เหลือคือโค้ด */
function code(t,js){
  let out='',i=0,gap='';const n=t.length,stack=[];   /* stack = วงเล็บปีกกาของ ${ } ที่ซ้อนอยู่ในเทมเพลต */
  const put=s=>{
    if(gap){out+=gap.includes('\n')?'\n':' ';gap='';}
    out+=s;
  };
  const quoted=q=>{let j=i+1;while(j<n&&t[j]!==q){if(t[j]==='\\')j++;j++;}put(t.slice(i,j+1));i=j+1;};
  const tpl=()=>{                                     /* i อยู่ที่ตัวแรกหลัง ` หรือหลัง } ที่ปิด ${ */
    let j=i;
    while(j<n){
      if(t[j]==='\\'){j+=2;continue;}
      if(t[j]==='`'){out+=t.slice(i,j+1);i=j+1;return;}
      if(t[j]==='$'&&t[j+1]==='{'){out+=t.slice(i,j+2);i=j+2;stack.push(0);return;}
      j++;
    }
    throw new Error('เทมเพลตไม่ปิด');
  };
  /* / เป็น regex เมื่ออยู่ตรงที่ "ค่า" ขึ้นต้นได้ · หลังชื่อ ตัวเลข ) ] } คือการหาร */
  const isRe=()=>{
    const p=out.trimEnd(),c=p.slice(-1);
    if(!c||'(,=:[!&|?{;+-*%~^<>'.includes(c))return true;
    return /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do)$/.test(p.slice(-12));
  };
  while(i<n){
    const c=t[i],d=t[i+1];
    if(c==='/'&&d==='*'){const e=t.indexOf('*/',i+2);if(e<0)throw new Error('คำอธิบายไม่ปิด');gap+=t.slice(i,e).includes('\n')?'\n':' ';i=e+2;continue;}
    if(js&&c==='/'&&d==='/'){const e=t.indexOf('\n',i);i=e<0?n:e;continue;}
    if(/\s/.test(c)){gap+=c;i++;continue;}
    if(c==='"'||c==="'"){quoted(c);continue;}
    if(js&&c==='`'){put('`');i++;tpl();continue;}
    if(js&&c==='/'&&isRe()){
      let j=i+1,cls=false;
      while(j<n&&(cls||t[j]!=='/')){if(t[j]==='\\')j++;else if(t[j]==='[')cls=true;else if(t[j]===']')cls=false;if(t[j]==='\n')throw new Error('regex ข้ามบรรทัด: '+t.slice(i,i+60));j++;}
      put(t.slice(i,j+1));i=j+1;continue;
    }
    if(js&&stack.length){
      if(c==='{')stack[stack.length-1]++;
      else if(c==='}'){if(stack[stack.length-1]===0){stack.pop();put('}');i++;tpl();continue;}stack[stack.length-1]--;}
    }
    put(c);i++;
  }
  return out.trim();
}

const src=fs.readFileSync(SRC,'utf8');
const html=src.split(/(<script>[\s\S]*?<\/script>|<style>[\s\S]*?<\/style>)/).map(p=>{
  if(p.startsWith('<script>')){const js=code(p.slice(8,-9),true);new vm.Script(js);return'<script>\n'+js+'\n</script>';}
  if(p.startsWith('<style>'))return'<style>\n'+code(p.slice(7,-8),false)+'\n</style>';
  return p.replace(/<!--[\s\S]*?-->\n?/g,'').replace(/\n[ \t]*(?=\n)/g,'');
}).join('').replace('<!DOCTYPE html>\n','<!DOCTYPE html>\n'+NOTE);

if(process.argv.includes('--check')){
  const ok=fs.existsSync(OUT)&&fs.readFileSync(OUT,'utf8')===html;
  console.log(ok?'index.html ตรงกับ src/index.html':'index.html ไม่ตรงกับ src/index.html — รัน node src/build.mjs');process.exit(ok?0:1);
}
fs.writeFileSync(OUT,html);
console.log(`index.html ${(Buffer.byteLength(html)/1024).toFixed(0)} KB จาก ${(Buffer.byteLength(src)/1024).toFixed(0)} KB`);
