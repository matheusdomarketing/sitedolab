import fs from 'node:fs';
import matter from 'gray-matter';
import {marked} from 'marked';
const SITE='https://matheusdomarketing.com.br';
const SKIP=['node_modules','dist','content','build.mjs','package.json','package-lock.json','.git','.gitignore','.pages.yml','wrangler.jsonc'];
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist');
for(const f of fs.readdirSync('.'))if(!SKIP.includes(f))fs.cpSync(f,'dist/'+f,{recursive:true});

// imagens enviadas soltas: img__capas__foto.jpg vira img/capas/foto.jpg
for(const f of fs.readdirSync('.'))if(f.startsWith('img__')){fs.cpSync(f,'dist/'+f.replaceAll('__','/'));fs.rmSync('dist/'+f);}

const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const slug=s=>s.split(/[\/]/).pop().replace(/\.md$/,'').replace(/^\d{4}-\d\d-\d\d-/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const src=p=>p?'/'+String(p).replace(/^\//,''):'';
const load=dir=>!fs.existsSync('content/'+dir)?[]:fs.readdirSync('content/'+dir,{recursive:true}).filter(f=>f.endsWith('.md')).map(f=>{
  const {data,content}=matter(fs.readFileSync(`content/${dir}/${f}`,'utf8'));
  return {...data,body:content,url:`/${dir}/${slug(f)}`,time:+new Date(data.date||0)};
}).sort((a,b)=>b.time-a.time);
const capa=(p,i)=>`<div class="capa c${i%3}${p.cover?' foto':''}"><small>${esc(p.category)}</small><b>${esc(p.title)}</b>${p.cover?`<img src="${esc(src(p.cover))}" alt="" style="object-position:${esc(p.focus||'center')}">`:''}</div>`;
const card=(p,i)=>`<a class="card" href="${p.url}">${capa(p,i)}<div class="t"><h3>${esc(p.summary)}</h3></div></a>`;

const shell=fs.readFileSync('blog-de-marketing.html','utf8');
const extra=p=>!p.url.startsWith('/blog/')?['','']:[
 `<p class="autor">Por ${esc(p.author||'Matheus Ferreira')}${p.time?' · '+new Date(p.time).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):''}</p>`,
 `<div class="share"><strong>Compartilhe</strong><div><a data-s="https://wa.me/?text=">WhatsApp</a><a data-s="https://www.linkedin.com/sharing/share-offsite/?url=">LinkedIn</a><a data-s="https://www.facebook.com/sharer/sharer.php?u=">Facebook</a><button type="button">Copiar link</button></div></div><script>document.querySelectorAll('.share').forEach(d=>{const u=location.href.split('#')[0];d.querySelectorAll('a').forEach(a=>{a.href=a.dataset.s+encodeURIComponent(u);a.target='_blank';a.rel='noopener'});const c=d.querySelector('button');c.onclick=()=>navigator.clipboard.writeText(u).then(()=>c.textContent='Link copiado!',()=>prompt('Copie o link:',u))})</script>`];
function page(p){
  const [autor,share]=extra(p);
  const fotos=(p.photos||[]).map(f=>`<img src="${esc(src(f))}" alt="${esc(p.title)}">`).join('');
  const top=p.cover?`<img class="topo" style="object-position:${esc(p.focus||'center')}" src="${esc(src(p.cover))}" alt="${esc(p.title)}">`:'';
  let h=shell.replace(/<main>[\s\S]*<\/main>/,()=>`<main><section><div class="w artigo"><p>${esc(p.category)}</p><h1>${esc(p.title)}</h1>${autor}<p>${esc(p.summary)}</p>${top}${p.url.startsWith('/cases/')&&fotos?`<div class="fotos-caso">${fotos}</div>${marked.parse(p.body)}`:marked.parse(p.body)+fotos}${share}</div></section></main>`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'')
    .replace(/<title>.*?<\/title>/,()=>`<title>${esc(p.seo_title||p.title+' | LAB')}</title>`)
    .replace(/(name="description" content=")[^"]*/,(_,a)=>a+esc(p.summary))
    .replace(/(property="og:title" content=")[^"]*/,(_,a)=>a+esc(p.title))
    .replace(/(property="og:description" content=")[^"]*/,(_,a)=>a+esc(p.summary))
    .replace(/(rel="canonical" href="|property="og:url" content=")[^"]*/g,(_,a)=>a+SITE+p.url)
    .replace(/(href|src)="(?!https?:|mailto:|tel:|data:|#|\/)/g,'$1="/');
  fs.mkdirSync('dist'+p.url.slice(0,p.url.lastIndexOf('/')),{recursive:true});
  fs.writeFileSync('dist'+p.url+'.html',h);
}
const posts=load('blog'),cases=load('cases');
[...posts,...cases].forEach(page);

const edit=(f,fn)=>fs.writeFileSync('dist/'+f,fn(fs.readFileSync('dist/'+f,'utf8')));
if(posts.length)edit('blog-de-marketing.html',h=>{
  const [d,...rest]=posts;
  return h.replace(/<article class="destaque">[\s\S]*?<\/article>/,()=>`<a class="destaque" href="${d.url}">${capa(d,0)}<div><h2>${esc(d.title)}</h2><p>${esc(d.summary)}</p></div></a>`)
    .replace(/<div class="posts">[\s\S]*?(?=\r?\n<\/div><\/div><\/section>)/,()=>`<div class="posts">${rest.map((p,i)=>card(p,i+1)).join('')}</div>`);
});
if(cases.length)edit('cases-de-marketing-e-branding.html',h=>h.replace('<div class="cards">',()=>'<div class="cards">'+cases.map(card).join('')));

// Cloudflare Pages serve os endereços sem .html
const clean=h=>h.replace(/(https:\/\/matheusdomarketing\.com\.br\/[\w\/-]+)\.html/g,'$1');
for(const f of fs.readdirSync('dist',{recursive:true}))if(f.endsWith('.html'))edit(f,clean);
edit('sitemap.xml',x=>clean(x).replace('</urlset>',[...posts,...cases].map(p=>`<url><loc>${SITE}${p.url}</loc></url>`).join('')+'</urlset>'));
console.log(`${posts.length} textos, ${cases.length} cases`);
