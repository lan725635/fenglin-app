const $=i=>document.getElementById(i),DATA='fl-data',BASE=new URL('./',location.href).href;
const show=i=>{for(const s of['add','get','man'])$(s).hidden=s!=i;document.body.className=i=='man'?'':'film';const t=document.querySelector('meta[name=theme-color]');if(t)t.content=i=='man'?'#fff1bd':'#7db7e8'};
const mb=n=>Math.round(n/1e6);
let meta=null;
// 離線功能沒啟動就不要讓人一直等
let reg=null;const swReady=()=>Promise.race([Promise.all([reg,navigator.serviceWorker.ready]),new Promise((_,no)=>setTimeout(()=>no(Error('sw')),20000))]).catch(()=>{throw Error('sw')});
const readJ=async u=>{const r=await(await caches.open(DATA)).match(BASE+u);return r?r.json():null};
const installed=()=>readJ('app/.installed');
async function getMeta(){const r=await fetch('version.json',{cache:'no-store'});if(!r.ok)throw Error('net');return meta=await r.json()}
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
async function keyOf(pw,m){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.replace(/[^A-Za-z0-9]/g,'')),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unhex(m.salt),iterations:m.iter},k,{name:'AES-GCM',length:256},false,['decrypt'])}
async function pull(p,on){const r=await fetch(p.f,{cache:'no-store'});if(!r.ok)throw Error('net');
 const b=new Uint8Array(p.size),rd=r.body.getReader();let n=0;
 for(;;){const{done,value}=await rd.read();if(done)break;if(n+value.length>p.size)throw Error('net');b.set(value,n);n+=value.length;on(n)}
 if(n!=p.size)throw Error('net');return b}
async function unpack(buf,key,p,c){let d;try{d=await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(p.iv)},key,buf)}catch{throw Error('pw')}
 const n=new DataView(d).getUint32(0),h=JSON.parse(new TextDecoder().decode(new Uint8Array(d,4,n)));let o=4+n;
 for(const[path,type,len]of h){await c.put(BASE+'app/'+path,new Response(new Blob([new Uint8Array(d,o,len)],{type}),{headers:{'Content-Type':type,'Content-Length':String(len)}}));o+=len}}
async function install(pw){
 const m=await getMeta(),key=await keyOf(pw,m),c=await caches.open(DATA),total=m.packs.reduce((a,p)=>a+p.size,0);let done=0;
 try{await navigator.storage?.persist?.()}catch{}
 let lock=null;try{lock=await navigator.wakeLock?.request('screen')}catch{}
 const tick=n=>{$('bar').value=(done+n)/total;$('pct').textContent=`已下載 ${mb(done+n)} / ${mb(total)} MB`};
 try{for(const[i,p]of m.packs.entries()){const mark=BASE+'app/.pack-'+p.id;
  // 第一包每次都重抓，用來確認密碼
  if(i&&await c.match(mark)){done+=p.size;tick(0);continue}
  const b=await pull(p,tick);await unpack(b,key,p,c);await c.put(mark,new Response('1'));done+=p.size;tick(0)}
 // 全部到齊後，清掉舊版留下的檔案，再記下完成
 const keep=new Set([...m.files.map(f=>BASE+'app/'+f),...m.packs.map(p=>BASE+'app/.pack-'+p.id)]);
 for(const f of m.files)if(!await c.match(BASE+'app/'+f))throw Error('part');
 for(const r of await c.keys())if(!keep.has(r.url)&&!r.url.endsWith('/app/.installed'))await c.delete(r);
 await c.put(BASE+'app/.installed',new Response(JSON.stringify({v:m.v,date:m.date,size:total,n:m.files.length})));
 }finally{lock?.release?.()}
}
const open=()=>location.replace('app/index.html');
async function askGet(up){show('get');$('lead').textContent='輸入密碼，把圖面存到手機，之後沒有網路也能看。';
 try{const m=await getMeta(),c=await caches.open(DATA);let n=0;for(const p of m.packs)if(!await c.match(BASE+'app/.pack-'+p.id))n+=p.size;const t=Math.max(1,mb(n));$('lead').textContent=up?`輸入密碼，下載新版圖面（約 ${t} MB）。`:`輸入密碼，把圖面存到手機，之後沒有網路也能看。${n<9e7?'還要下載':''}約 ${t} MB${t>20?'，建議用 Wi-Fi':''}。`}catch{$('err').textContent='現在沒有網路。第一次下載需要連上網路。'}}
// 剛換版時可能還是舊的頁面，沒有「顯示」按鈕
function mask(on){if(!$('eye'))return;$('pw').type=on?'password':'text';$('eye').textContent=on?'顯示':'隱藏';$('eye').setAttribute('aria-label',on?'顯示密碼':'隱藏密碼')}
if($('eye'))$('eye').onclick=()=>mask($('pw').type=='text');
$('f').onsubmit=async e=>{e.preventDefault();mask(true);const pw=$('pw').value;if(!pw.trim()){$('err').textContent='請先輸入密碼。';return}
 $('err').textContent='';$('run').hidden=false;$('dl').disabled=true;$('pct').textContent='正在確認密碼';$('pw').blur();
 try{await swReady();await install(pw);open()}
 catch(x){$('run').hidden=x.message=='pw'||x.message=='sw';$('err').textContent=x.message=='sw'?'離線功能沒有啟動。請關掉這一頁，用 Safari 重新打開再試。':x.message=='pw'?'密碼不對，請再輸入一次。':x.name=='QuotaExceededError'?'手機空間不夠，請清出一些空間後再試。':'下載中斷了。請確認網路，再按一次「下載圖面」，會從停下的地方繼續。';$('dl').textContent='下載圖面'}
 $('dl').disabled=false};
$('skip').onclick=()=>askGet();
$('back').onclick=open;
$('chk').onclick=async()=>{$('msg').textContent='檢查中';try{const m=await getMeta(),i=await installed();if(m.v==i.v)$('msg').textContent='已經是最新版。';else askGet(true)}catch{$('msg').textContent='現在沒有網路，連上網路後再檢查。'}};
let sure=0;$('del').onclick=async()=>{if(!sure){sure=1;$('del').textContent='再按一次就刪除';$('msg').textContent='刪除後要連網重新下載，才能再看圖面。';return}await caches.delete(DATA);location.replace('./')};
(async()=>{
 if(!('serviceWorker'in navigator)||!window.caches||!crypto.subtle){show('get');$('f').hidden=true;$('err').textContent='這個瀏覽器不能存離線資料。請用 Safari 開啟，並關掉私密瀏覽。';return}
 reg=navigator.serviceWorker.register('sw.js');reg.catch(()=>{});
 const i=await installed(),manage=location.hash=='#manage',update=location.hash=='#update';
 if(i&&!manage&&!update){try{await navigator.serviceWorker.ready}catch{}return open()}
 if(i&&update)return askGet(true);
 if(i){show('man');$('info').textContent=`目前是 ${i.date} 版，共 ${mb(i.size)} MB，已全部存在這支手機裡。`;return}
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),alone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
 if(ios&&!alone)show('add');else askGet();
})();
