/* 独立版:在手机里实现原来 Python 后端的全部接口(千问/Azure 直连 + 本地书架) */
(function(){
const _fetch=window.fetch.bind(window),LS=window.localStorage,VERSION='独立版 1.0';
const QDEF='longanlingxin_v3.1',QMODEL='qwen-audio-3.1-tts-flash';
const QV=[['longanlingxin_v3.1','龙安灵心','女','知心温暖·旗舰',0],['xunanchuan_v3.1','许南川','男','磁性·旗舰',0],['longanhuan_v3.1','龙安欢','女','活泼',0],['longanfengyue_v3.1','龙安风悦','女','自然亲切',0],['longyue_v3.1','龙悦','女','温暖磁性·有声书',1],['longyuan_v3.1','龙媛','女','温暖治愈·有声书',1],['longmiao_v3.1','龙妙','女','抑扬顿挫·有声书',1],['longsanshu_v3.1','龙三叔','男','沉稳质感·有声书',1],['longnan_v3.1','龙楠','男','睿智·有声书',1],['xieshurou_v3.1','谢舒柔','女','柔和知性',1],['yeqinghe_v3.1','叶清禾','女','亲切温柔',1],['anxiaolan_v3.1','安小岚','女','清甜纯净',1],['anmingyuan_v3.1','安明远','男','清亮自然',1],['huozhuoshi_v3.1','霍拙石','男','清亮',1],['yuxiaoyun_v3.1','于小云','女','元气亲切',1],['wenhuaiqing_v3.1','温怀清','女','清亮柔和',1],['wenhuaizhi_v3.1','闻怀之','女','稳重成熟',1],['xuyuyuan_v3.1','许玉远','女','知性成熟',1],['guyunshu_v3.1','顾云舒','女','成熟稳重',1],['anruorou_v3.1','安若柔','女','气声知性',1],['baianran_v3.1','白安然','女','低沉浑厚',1],['xuyanchu_v3.1','许言初','女','沉稳磁性',1],['longshu_v3.1','龙书','男','沉稳磁性',1],['longjin_v3.1','龙津','男','优雅温润·诗词',1],['longze_v3.1','龙泽','男','温暖自然',1],['longanyang_v3.1','龙安洋','男','阳光',1],['longcheng_v3.1','龙橙','男','智慧磁性',1],['longjing_v3.1','龙婧','女','质感沉稳',1],['longlaotie_v3.1','龙老铁','男','东北',1]];
const QSTYLES=['sad','amazed','angry','excited','sarcastic','curious','bored','tired','scornful','shouting','panicked','whispers','empathetic','serious','crying','trembling','asmr'];
const DEF={engine:'qwen',azure_key:'',azure_region:'eastasia',qwen_key:'',qwen_workspace:'',qwen_region:'cn-beijing'};
const getC=()=>{try{return{...DEF,...JSON.parse(LS.getItem('zr_conf')||'{}')}}catch(e){return{...DEF}}};
const setC=c=>LS.setItem('zr_conf',JSON.stringify(c));
const eng=c=>c.engine==='azure'&&c.azure_key?'azure':'qwen';
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json'}});
const hint=k=>k?'…'+k.slice(-4):'';

/* ---------- 网络(手机里走原生 HTTP,绕开跨域限制) ---------- */
function b64blob(b64,type){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type})}
async function http({url,method='GET',headers={},body,as='json'}){
  const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.CapacitorHttp;
  if(P){
    const r=await P.request({url,method,headers,data:body,responseType:as,connectTimeout:30000,readTimeout:90000});
    return{status:r.status,data:as==='blob'?b64blob(r.data||'','audio/mpeg'):r.data};
  }
  const r=await _fetch(url,{method,headers,body:body==null?undefined:(typeof body==='string'?body:JSON.stringify(body))});
  return{status:r.status,data:as==='blob'?await r.blob():as==='text'?await r.text():await r.json().catch(()=>null)};
}

/* ---------- 合成 ---------- */
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
async function qwenSynth(text,voice,rate,pitch,style,c){
  const clamp=v=>Math.min(2,Math.max(.5,+(1+v/100).toFixed(2)));
  if(style)text=`[${style}]${text}`;
  const url=`https://${c.qwen_workspace}.${c.qwen_region}.maas.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer`;
  const r=await http({url,method:'POST',headers:{Authorization:'Bearer '+c.qwen_key,'Content-Type':'application/json'},
    body:{model:QMODEL,input:{text,voice,format:'mp3',sample_rate:24000,rate:clamp(parseInt(rate)),pitch:clamp(parseInt(pitch))}}});
  if(r.status!==200)throw new Error('千问返回 HTTP '+r.status+' '+((r.data&&(r.data.message||r.data.code))||''));
  const link=r.data&&r.data.output&&r.data.output.audio&&r.data.output.audio.url;
  if(!link)throw new Error('千问没有返回音频地址');
  const a=await http({url:link.replace(/^http:/,'https:'),as:'blob'});
  if(a.status!==200)throw new Error('下载音频失败 HTTP '+a.status);
  return a.data;
}
async function azureSynth(text,voice,rate,pitch,volume,style,c){
  const lang=voice.split('-').slice(0,2).join('-');
  let inner=`<prosody rate='${rate}' pitch='${pitch}' volume='${volume}'>${esc(text)}</prosody>`;
  if(style)inner=`<mstts:express-as style='${style}'>${inner}</mstts:express-as>`;
  const ssml=`<speak version='1.0' xml:lang='${lang}' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts'><voice name='${voice}'>${inner}</voice></speak>`;
  const r=await http({url:`https://${c.azure_region}.tts.speech.microsoft.com/cognitiveservices/v1`,method:'POST',as:'blob',body:ssml,
    headers:{'Ocp-Apim-Subscription-Key':c.azure_key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-96kbitrate-mono-mp3'}});
  if(r.status!==200)throw new Error('Azure 返回 HTTP '+r.status);
  return r.data;
}
async function synth(text,p,c){
  const e=eng(c);
  if(e==='qwen'&&(!c.qwen_key||!c.qwen_workspace))throw new Error('请先在「设置 → 语音引擎」填写千问 Key 和业务空间 ID');
  const fb=e==='qwen'?QDEF:'zh-CN-XiaoxiaoNeural';let last;
  for(const [v,s] of [[p.voice,p.style],[p.voice,p.style],[p.voice,''],[fb,'']]){
    try{const blob=e==='qwen'?await qwenSynth(text,v,p.rate,p.pitch,s,c):await azureSynth(text,v,p.rate,p.pitch,p.volume,s,c);return{blob,used:v}}catch(x){last=x}
  }
  throw last;
}
const P_OF=d=>({voice:d.voice||(eng(getC())==='qwen'?QDEF:'zh-CN-XiaochenNeural'),rate:d.rate||'+0%',pitch:d.pitch||'+0Hz',volume:d.volume||'+0%',style:d.style||''});

/* ---------- 语音列表 / 配置 ---------- */
let azCache=null;
async function azureVoices(c){
  if(azCache&&azCache.k===c.azure_key+c.azure_region)return azCache.v;
  const r=await http({url:`https://${c.azure_region}.tts.speech.microsoft.com/cognitiveservices/voices/list`,headers:{'Ocp-Apim-Subscription-Key':c.azure_key}});
  if(r.status!==200||!Array.isArray(r.data))throw new Error('HTTP '+r.status);
  const v=r.data.filter(x=>(x.Locale||'').startsWith('zh-')).map(x=>({id:x.ShortName,name:`${x.LocalName||x.ShortName} · ${x.Gender==='Male'?'男':'女'}${x.Locale==='zh-CN'?'':' · '+x.Locale}`,styles:x.StyleList||[],o:[x.Locale!=='zh-CN',!/Xiaochen/.test(x.ShortName),x.ShortName]}))
    .sort((a,b)=>a.o[0]-b.o[0]||a.o[1]-b.o[1]||(a.o[2]<b.o[2]?-1:1)).map(({o,...r})=>r);
  azCache={k:c.azure_key+c.azure_region,v};return v;
}
function qwenList(c){const sg=c.qwen_region!=='cn-beijing';return QV.filter(x=>!(sg&&x[4])).map(x=>({id:x[0],name:`${x[1]} · ${x[2]} · ${x[3]}`,styles:QSTYLES}))}
function cleanSecret(v){v=(v||'').trim().replace(/^['"`]+|['"`]+$/g,'').replace(/^Bearer\s+/i,'').replace(/^[A-Za-z_]{3,40}\s*=\s*/,'');return v.trim().replace(/^['"`]+|['"`]+$/g,'')}
function cleanWs(v){v=(v||'').trim().replace(/^['"`]+|['"`]+$/g,'');const m=v.match(/^(?:https?:\/\/)?([A-Za-z0-9_\-]+)\.[A-Za-z0-9\-]+\.maas\.aliyuncs\.com/);return m?m[1]:v}
function secretProblem(v,w){if(!v)return w+'是空的';if(/\s/.test(v))return w+'中间有空格或换行,请重新复制';if(/[^\x21-\x7e]/.test(v))return w+'里有中文或全角字符,请重新复制';if(v.length<8||v.length>512)return w+'长度异常';return''}
async function configPost(d){
  const c=getC(),e=d.engine;
  if(e==='edge')return J({error:'手机独立版不支持免费 Edge 语音,请使用千问或 Azure'},400);
  if(e==='azure'){
    const key=cleanSecret(d.key)||c.azure_key,region=(d.region||c.azure_region).trim(),p=secretProblem(key,'Azure Key');
    if(p)return J({error:p},400);
    const n={...c,azure_key:key,azure_region:region,engine:'azure'};azCache=null;
    try{await azureVoices(n)}catch(x){return J({error:'验证失败:Key 与区域不匹配或已失效('+x.message+')'},400)}
    setC(n);return J({ok:true});
  }
  if(e==='qwen'){
    const key=cleanSecret(d.key)||c.qwen_key,ws=cleanWs(d.workspace)||c.qwen_workspace,region=(d.region||c.qwen_region).trim();
    if(!key)return J({error:'请填写 API Key'},400);
    const p=secretProblem(key,'API Key');if(p)return J({error:p},400);
    if(!ws)return J({error:'请填写业务空间 ID(百炼控制台「业务空间」页复制)'},400);
    if(!/^[A-Za-z0-9_\-]{3,64}$/.test(ws))return J({error:'业务空间 ID 里有不支持的字符'},400);
    const n={...c,qwen_key:key,qwen_workspace:ws,qwen_region:region,engine:'qwen'};
    try{await qwenSynth('你好',QDEF,'+0%','+0Hz','',n)}catch(x){return J({error:'验证失败:'+x.message+'(请核对 Key、业务空间 ID 和地域是否同属一个地域)'},400)}
    setC(n);return J({ok:true});
  }
  return J({error:'未知引擎'},400);
}

/* ---------- 书架:IndexedDB ---------- */
const dbp=new Promise((res,rej)=>{const q=indexedDB.open('zr',1);q.onupgradeneeded=()=>q.result.createObjectStore('books',{keyPath:'id'});q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
async function store(mode,fn){const db=await dbp;return new Promise((res,rej)=>{const t=db.transaction('books',mode),r=fn(t.objectStore('books'));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error)})}
async function hash(buf){try{const h=await crypto.subtle.digest('SHA-1',buf);return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,12)}catch(e){return(Date.now().toString(16)+Math.random().toString(16).slice(2)).slice(0,12)}}

/* ---------- 解析:TXT / EPUB ---------- */
const CH=/^\s*(第\s*[0-9零〇一二三四五六七八九十百千两]+\s*[章回节卷集部篇].{0,40}|(?:Chapter|CHAPTER)\s+\d+.{0,40}|序章.{0,20}|楔子.{0,20}|尾声.{0,20}|番外.{0,30})\s*$/;
function decode(buf){try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){try{return new TextDecoder('gb18030').decode(buf)}catch(e2){return new TextDecoder('utf-8').decode(buf)}}}
function parseTxt(text,name){
  const title=name.replace(/\.[^.]+$/,'')||'未命名';let chapters=[],ct=null,cur=[];
  const flush=()=>{const b=cur.filter(l=>l.trim()).join('\n').trim();if(ct===null&&b.length>50)chapters.push({title:'前言',text:b});else if(ct!==null&&b)chapters.push({title:ct,text:b})};
  const lines=text.split(/\r?\n/);
  for(const l of lines){const s=l.trim();if(s&&s.length<=45&&CH.test(s)){flush();ct=s;cur=[]}else cur.push(s)}
  flush();
  if(chapters.length<2){chapters=[];let buf=[],n=0;for(const l0 of lines){const l=l0.trim();if(!l)continue;buf.push(l);n+=l.length;if(n>=3000){chapters.push({title:`第 ${chapters.length+1} 段`,text:buf.join('\n')});buf=[];n=0}}if(buf.length)chapters.push({title:`第 ${chapters.length+1} 段`,text:buf.join('\n')})}
  return{title,chapters};
}
const clean=s=>s.replace(/[ \t\u3000\u00a0]+/g,' ').split('\n').map(l=>l.trim()).filter(Boolean).join('\n');
const dirOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
const resolve=(file,href)=>decodeURIComponent(new URL(href.split('#')[0],'http://x/'+file).pathname.slice(1));
async function parseEpub(buf){
  const z=await JSZip.loadAsync(buf),P=new DOMParser();
  const read=async p=>{const f=z.file(p)||z.file(decodeURIComponent(p));return f?await f.async('string'):null};
  const cont=await read('META-INF/container.xml');if(!cont)throw new Error('这不是有效的 EPUB 文件');
  const opfPath=P.parseFromString(cont,'application/xml').getElementsByTagName('rootfile')[0].getAttribute('full-path');
  const opf=P.parseFromString(await read(opfPath),'application/xml');
  const man={};[...opf.getElementsByTagName('item')].forEach(e=>man[e.getAttribute('id')]={href:e.getAttribute('href'),mt:e.getAttribute('media-type')||'',pr:e.getAttribute('properties')||''});
  const spine=[...opf.getElementsByTagName('itemref')].map(e=>e.getAttribute('idref'));
  const te=opf.getElementsByTagName('dc:title')[0]||opf.getElementsByTagName('title')[0];
  const title=te?te.textContent.trim():'';
  const toc={};
  try{
    const nav=Object.values(man).find(m=>m.pr.split(' ').includes('nav'));
    if(nav){const np=resolve(opfPath,nav.href),h=await read(np);if(h)P.parseFromString(h,'text/html').querySelectorAll('a[href]').forEach(a=>{const p=resolve(np,a.getAttribute('href')),t=a.textContent.replace(/\s+/g,' ').trim();if(t&&!(p in toc))toc[p]=t})}
    const ncx=Object.values(man).find(m=>m.mt==='application/x-dtbncx+xml');
    if(ncx&&!Object.keys(toc).length){const np=resolve(opfPath,ncx.href),h=await read(np);if(h)[...P.parseFromString(h,'application/xml').getElementsByTagName('navPoint')].forEach(n=>{const t=(n.getElementsByTagName('text')[0]||{}).textContent,c=n.getElementsByTagName('content')[0];if(t&&c){const p=resolve(np,c.getAttribute('src'));if(!(p in toc))toc[p]=t.replace(/\s+/g,' ').trim()}})}
  }catch(e){}
  const chapters=[];
  for(const ref of spine){
    const it=man[ref];if(!it||!(/html|xml/.test(it.mt)))continue;
    const path=resolve(opfPath,it.href),html=await read(path);if(html==null)continue;
    const d=P.parseFromString(html,'text/html');
    d.querySelectorAll('script,style,head,rt,rp,svg').forEach(e=>e.remove());
    const h=d.querySelector('h1,h2,h3'),heading=h?h.textContent.trim():'';
    d.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));
    d.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,blockquote').forEach(e=>{e.prepend('\n');e.append('\n')});
    const text=clean(d.body?d.body.textContent:'');
    let ct=toc[path]||heading||'',lines=text.split('\n');
    if(lines.length&&ct&&(lines[0]===ct||lines[0]===heading))lines=lines.slice(1);else if(lines.length&&!ct)ct=lines[0].slice(0,30);
    const body=lines.join('\n');
    if(body.length<2||(body.length<30&&!(path in toc)&&!heading))continue;
    chapters.push({title:ct||`第${chapters.length+1}节`,text:body});
  }
  return{title,chapters};
}
async function addBook(name,body){
  if(/\.pdf$/i.test(name))return J({error:'手机独立版暂不支持 PDF,请先用电脑版或转成 EPUB/TXT'},400);
  const buf=typeof body==='string'?new TextEncoder().encode(body).buffer:(body instanceof ArrayBuffer?body:await new Response(body).arrayBuffer());
  if(!buf.byteLength)return J({error:'文件为空'},400);
  let r;
  try{r=/\.epub$/i.test(name)?await parseEpub(buf):parseTxt(decode(buf),name)}catch(e){return J({error:'解析失败:'+e.message},400)}
  if(!r.chapters.length)return J({error:'没有读到正文。可能是 DRM 加密的 EPUB,或内容全是图片'},400);
  const id=await hash(buf),book={id,title:r.title||name.replace(/\.[^.]+$/,''),chapters:r.chapters,added:Date.now()};
  await store('readwrite',s=>s.put(book));
  return J({id,title:book.title,n:book.chapters.length});
}

/* ---------- 路由 ---------- */
async function route(url,method,body){
  const u=new URL(url,'http://x'),p=u.pathname,c=getC(),e=eng(c);
  if(p==='/api/voices'){
    if(e==='qwen')return J({engine:e,default:QDEF,voices:qwenList(c)});
    let v;try{v=await azureVoices(c)}catch(x){return J({engine:'qwen',default:QDEF,voices:qwenList(c)})}
    return J({engine:e,default:v.some(x=>x.id==='zh-CN-XiaochenNeural')?'zh-CN-XiaochenNeural':v[0].id,voices:v});
  }
  if(p==='/api/config'){
    if(method==='GET')return J({engine:e,version:VERSION,azure:{ok:!!c.azure_key,hint:hint(c.azure_key),region:c.azure_region},qwen:{ok:!!(c.qwen_key&&c.qwen_workspace),hint:hint(c.qwen_key),workspace:c.qwen_workspace,region:c.qwen_region}});
    if(method==='POST')return configPost(JSON.parse(body||'{}'));
    if(method==='DELETE'){const w=u.searchParams.get('engine');if(w==='qwen'){c.qwen_key='';c.qwen_workspace=''}else c.azure_key='';c.engine='qwen';setC(c);azCache=null;return J({ok:true})}
  }
  if(p==='/api/tts'){
    const d=JSON.parse(body||'{}'),t=(d.text||'').trim();
    if(!t||t.length>3000)return J({error:'文本为空或过长'},400);
    try{const r=await synth(t,P_OF(d),c);return new Response(r.blob,{status:200,headers:{'Content-Type':'audio/mpeg','X-Voice-Used':r.used}})}catch(x){return J({error:'合成失败:'+x.message},502)}
  }
  if(p==='/api/export')return J({error:'手机独立版暂不支持导出 MP3'},400);
  if(p==='/api/books'){
    if(method==='POST')return addBook(u.searchParams.get('name')||'未命名.txt',body);
    const all=await store('readonly',s=>s.getAll());
    return J({books:all.map(b=>({id:b.id,title:b.title,n:b.chapters.length,added:b.added})).sort((a,b)=>b.added-a.added)});
  }
  const m=p.match(/^\/api\/books\/([0-9a-z]+)$/);
  if(m){
    if(method==='DELETE'){await store('readwrite',s=>s.delete(m[1]));return J({ok:true})}
    const b=await store('readonly',s=>s.get(m[1]));return b?J(b):J({error:'没有这本书'},404);
  }
  return J({error:'未知接口'},404);
}
window.fetch=async function(input,init){
  init=init||{};const url=typeof input==='string'?input:input.url;
  if(!url.startsWith('/api/'))return _fetch(input,init);
  try{return await route(url,(init.method||'GET').toUpperCase(),init.body)}catch(e){return J({error:String(e&&e.message||e)},500)}
};
window.__zr={parseTxt,parseEpub,route};
window.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{const c=getC();if(!c.qwen_key&&!c.azure_key){const b=document.getElementById('setBtn');if(b)b.click()}},900));
})();
