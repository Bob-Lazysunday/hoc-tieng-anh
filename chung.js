// Phần dùng chung: gọi nơi lưu bài, phát tiếng, thu giọng và nhận giọng nói.
// File này công khai trên GitHub: không ghi tên người học, khóa hay kết quả vào đây.
const API="https://script.google.com/macros/s/AKfycbxyQnBGmOROepEJwPpg4EaHIx7sXexqnXCl4w77YB_Q820TYpVZIlSJmXZNwHXxGhPSaA/exec";
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nhoMay=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{return null}};

// Khóa nằm sau dấu # trong link nên không được gửi lên GitHub.
const KHOA=(()=>{
  const ten="en-khoa-"+(document.body?.dataset.trang||"hoc"),k=new URLSearchParams(location.hash.slice(1)).get("k");
  if(k)nhoMay(ten,k);
  return k||nhoMay(ten)||"";
})();
const goi=async(ham,...ts)=>{
  const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);
  try{
    const r=await fetch(API,{method:"POST",body:JSON.stringify({k:KHOA,ham,ts}),signal:c.signal});
    const j=await r.json();
    if(j.loi)throw new Error(j.loi);
    return j.r;
  }finally{clearTimeout(t)}
};

// ---------- Tiếng ----------
const player=new Audio();
// iPhone: sau khi dung micro, tieng co the phat rat nho. Bao ro luc nao phat, luc nao thu.
const phien=t=>{try{if(navigator.audioSession)navigator.audioSession.type=t}catch{}};
// Safari phat file tam on dinh hon chuoi data:.
const TAM=new Map();
const tepAm=src=>{
  if(!src.startsWith("data:"))return src;
  if(!TAM.has(src)){try{const [d,b]=src.split(","),s=atob(b),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);TAM.set(src,URL.createObjectURL(new Blob([a],{type:d.slice(5).split(";")[0]})))}catch{return src}}
  return TAM.get(src);
};
const phat=async src=>{
  if(!src)return true;
  phien("playback");
  for(const u of [tepAm(src),src]){
    player.src=u;
    try{await player.play();return true}catch(e){if(e.name==="AbortError")return true}
  }
  return false;
};

const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const COGHI=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
// Trình duyệt bên trong Zalo, Messenger... thường chặn micro.
const TRONGAPP=/Zalo|FBAN|FBAV|FB_IAB|Instagram|Messenger|MicroMessenger/i.test(navigator.userAgent);

// Nghe một câu rồi trả { ds: [các cách nghe] } hoặc { loi: quyen | mang | khong | im }.
let dungNghe=null;
const nhanGiong=()=>new Promise(ok=>{
  if(!SR)return ok({loi:"khong"});
  const r=new SR();
  r.lang="en-US";r.interimResults=true;r.maxAlternatives=5;r.continuous=false;
  let ds=[],loi="",xong=false;
  const het=()=>{if(xong)return;xong=true;clearTimeout(hen);dungNghe=null;ok(ds.length?{ds}:{loi:loi||"im"})};
  r.onresult=e=>{
    const kq=[...e.results];ds=[];
    for(let i=0;i<5;i++){const s=kq.map(x=>x[Math.min(i,x.length-1)].transcript).join(" ").trim();if(s&&!ds.includes(s))ds.push(s)}
    if(kq.length&&kq[kq.length-1].isFinal)try{r.stop()}catch{}
  };
  r.onerror=e=>{loi={"not-allowed":"quyen","service-not-allowed":"quyen","audio-capture":"quyen",network:"mang","language-not-supported":"khong"}[e.error]||"im"};
  r.onend=het;
  dungNghe=()=>{try{r.stop()}catch{}};
  const hen=setTimeout(()=>{dungNghe&&dungNghe();setTimeout(()=>{try{r.abort()}catch{}het()},1500)},9000);
  try{player.pause();phien("play-and-record");r.start()}catch{het()}
});

// Thu giọng để nghe lại. Bản thu chỉ nằm trong bộ nhớ của trang, đóng trang là mất.
let may=null;
const batThu=async(xong,toi=12000)=>{
  player.pause();phien("play-and-record");
  const luong=await navigator.mediaDevices.getUserMedia({audio:true}),m=new MediaRecorder(luong),manh=[];
  m.ondataavailable=e=>{if(e.data.size)manh.push(e.data)};
  const hen=setTimeout(()=>dungThu(),toi);
  m.onstop=()=>{clearTimeout(hen);luong.getTracks().forEach(t=>t.stop());may=null;xong(manh.length?URL.createObjectURL(new Blob(manh,{type:m.mimeType})):null)};
  may=m;m.start();
};
const dungThu=()=>{if(may&&may.state!=="inactive")may.stop()};

// ---------- So lời nói với câu mẫu ----------
const SO1="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const SO10=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
const docSo=n=>n<20?SO1[n]:n<100?SO10[n/10|0]+(n%10?" "+SO1[n%10]:""):n<1000&&n%100===0?SO1[n/100]+" hundred":String(n);
const RUT=[[/\bcan't\b/g,"cannot"],[/\bcan not\b/g,"cannot"],[/\bwon't\b/g,"will not"],[/n't\b/g," not"],[/\bi'm\b/g,"i am"],[/'re\b/g," are"],[/'ll\b/g," will"],[/\b(he|she|it|that|there|what|where|who)'s\b/g,"$1 is"]];
const thuong=s=>String(s??"").normalize("NFC").toLowerCase().replace(/[\u2018\u2019\u02bc`]/g,"'");
const day=s=>RUT.reduce((x,[a,b])=>x.replace(a,b),s);
const tach=s=>day(thuong(s).replace(/(\d+):00/g,"$1 o'clock").replace(/(\d+):(\d+)/g,"$1 $2")).replace(/\d+/g,m=>" "+docSo(+m)+" ").replace(/[^a-z' ]/g," ").replace(/o'clock(\s+o'clock)+/g,"o'clock").split(/\s+/).filter(Boolean);
// Các từ nghe giống nhau: máy viết từ nào cũng coi là đúng.
const GIONG=["aunt ant","buy by bye","ate eight","two to too","for four","there their they're","see sea","hour our","week weak","no know","write right","read red reed","meet meat","one won","son sun","where wear","here hear","i eye","need knead","be bee","favourite favorite","mum mom"].reduce((o,s)=>{const w=s.split(" ");w.forEach(a=>o[a]=w);return o},{});
// Tên riêng tiếng Việt: máy tiếng Anh không nhận được nên không xét.
const TENRIENG=new Set(["y","linh","nam","hue","hoa","lan","mai","da","nang","hanoi"]);
const gan=(a,b)=>{ // lệch đúng một chữ cái
  if(Math.abs(a.length-b.length)>1)return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i);
};
const khop=(a,b)=>a===b||(GIONG[a]||[]).includes(b)||(a.length>=6&&gan(a,b));
const soSanh=(mau,ds)=>{
  const goc=mau.split(/\s+/).filter(w=>/[a-z0-9]/i.test(w)),manh=goc.map(tach),dich=manh.flat();
  let tot=null;
  for(const nghe of ds.map(tach)){
    const n=dich.length,m=nghe.length,T=Array.from({length:n+1},()=>Array(m+1).fill(0));
    const buoc=(i,j)=>TENRIENG.has(dich[i])?0:khop(dich[i],nghe[j]||"")?1:j+1<m&&dich[i]===nghe[j]+nghe[j+1]?2:0;
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){const b=buoc(i,j);T[i][j]=Math.max(T[i+1][j],T[i][j+1],b?1+T[i+1][Math.min(m,j+b)]:0)}
    const co=Array(n).fill(false);
    for(let i=0,j=0;i<n&&j<m;){const b=buoc(i,j);if(b&&T[i][j]===1+T[i+1][Math.min(m,j+b)]){co[i]=true;i++;j+=b}else if(T[i][j]===T[i+1][j])i++;else j++}
    if(!tot||T[0][0]>tot.d)tot={d:T[0][0],co};
  }
  let v=0;
  const tu=goc.map((w,i)=>{const p=manh[i],ok=p.every((x,k)=>TENRIENG.has(x)||tot.co[v+k]);v+=p.length;return{w,ok}});
  const tinh=tu.filter((_,i)=>!manh[i].every(x=>TENRIENG.has(x)));
  return{tu,d:tinh.filter(x=>x.ok).length,t:tinh.length};
};
const LOINGHE={
  quyen:"Trang chưa được dùng micro. Em bấm biểu tượng cạnh địa chỉ web, cho phép micro. Trên iPhone, em bật thêm Siri trong Cài đặt.",
  mang:"Mạng yếu nên máy chưa nghe được. Em thử lại nhé.",
  khong:"Trình duyệt này không nghe được giọng nói. Em nói to theo mẫu là được.",
  im:"Máy chưa nghe rõ, em thử lại nhé."
};
// Gắn vào một nút: bấm để nói, bấm lần nữa để dừng. Trả {tu,d,t} hoặc null khi không nghe được.
const noiThu=async(nut,ra,mau)=>{
  if(dungNghe){dungNghe();return undefined}
  const chu=nut.dataset.chu||(nut.dataset.chu=nut.textContent);
  nut.textContent="Đang nghe, em nói đi";nut.classList.add("thu");ra.textContent="";
  const r=await nhanGiong();
  nut.textContent=chu;nut.classList.remove("thu");
  if(r.loi){ra.innerHTML=`<span class="note">${LOINGHE[r.loi]}</span>`;return{loi:r.loi}}
  const k=soSanh(mau,r.ds);
  ra.innerHTML=k.tu.map(x=>`<b lang="en" class="${x.ok?"r":"k"}">${esc(x.w)}</b>`).join(" ")+`<br><span class="note">${k.d===k.t?"Máy nghe ra hết. Tốt lắm!":`Máy nghe ra ${k.d}/${k.t} từ. Từ gạch chân là máy chưa nghe rõ, em nghe mẫu rồi thử lại nhé.`}</span>`;
  return k;
};
