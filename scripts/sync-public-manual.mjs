import fs from 'node:fs';
const check=process.argv.includes('--check');
for(const [lang,sourcePath,dir] of [['ja','content/manual.html','manual'],['en','content/manual-en.html','manual/en']]){
 const source=fs.readFileSync(sourcePath,'utf8');
 const path=dir+'/index.html';
 const page=fs.readFileSync(path,'utf8');
 if(!/<article>[\s\S]*?<\/article>/.test(page))throw Error('Missing article: '+path);
 const next=page.replace(/<article>[\s\S]*?<\/article>/,()=>'<article>'+source+'</article>');
 const md='# TABULA SORTIUM — '+(lang==='ja'?'公式説明書':'Official User Manual')+' v1.0\n\n'+source.replace(/<h3>(.*?)<\/h3>/g,'## $1\n').replace(/<li>(.*?)<\/li>/g,'- $1\n').replace(/<\/?ul>/g,'').replace(/<p>/g,'').replace(/<\/p>/g,'\n').trim()+'\n';
 for(const [file,value] of [[path,next],[dir+'/reference.md',md]]){if(check){if(fs.readFileSync(file,'utf8')!==value)throw Error('Outdated manual: '+file);}else fs.writeFileSync(file,value);}
}
