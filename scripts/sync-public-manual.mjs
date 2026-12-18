import fs from 'node:fs';
const ids=["about","getting-started","cards","shuffle","spreads","dice","lots","table-controls","handbook","custom-instruments","altar","celestial-time","readings","backups"];
const check=process.argv.includes('--check');
for(const [lang,sourcePath,dir] of [['ja','content/manual.html','manual'],['en','content/manual-en.html','manual/en']]){
 const source=fs.readFileSync(sourcePath,'utf8');
 const path=dir+'/index.html';
 const page=fs.readFileSync(path,'utf8');
 if(!/<article>[\s\S]*?<\/article>/.test(page))throw Error('Missing article: '+path);
 let i=0;const links=[];
 const article=source.replace(/<h3>(.*?)<\/h3>/g,(_,heading)=>{const id=ids[i++];links.push('<li><a href="#'+id+'">'+heading+'</a></li>');return '<h3 id="'+id+'">'+heading+'</h3>';});
 if(i!==ids.length)throw Error('Unexpected chapter count: '+sourcePath);
 const label=lang==='ja'?'目次':'Contents';
 const toc='<nav class="contents" aria-label="'+label+'"><h2>'+label+'</h2><ol>'+links.join('')+'</ol></nav>';
 const next=page.replace(/<article>[\s\S]*?<\/article>/,()=>'<article>'+article+'</article>').replace(/<nav class="contents"[\s\S]*?<\/nav>/,()=>toc);
 const md='# TABULA SORTIUM — '+(lang==='ja'?'公式説明書':'Official User Manual')+' v1.0\n\n'+source.replace(/<h3>(.*?)<\/h3>/g,'## $1\n').replace(/<h4>(.*?)<\/h4>/g,'### $1\n').replace(/<li>(.*?)<\/li>/g,'- $1\n').replace(/<\/?ul>/g,'').replace(/<p>/g,'').replace(/<\/p>/g,'\n').trim()+'\n';
 for(const [file,value] of [[path,next],[dir+'/reference.md',md]]){if(check){if(fs.readFileSync(file,'utf8')!==value)throw Error('Outdated manual: '+file);}else fs.writeFileSync(file,value);}
}
