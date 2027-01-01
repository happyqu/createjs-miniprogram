const esbuild = require('esbuild');
const terser = require('terser');
const fs = require('node:fs');
const {gzipSync} = require('node:zlib');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');

const entries = [
 ['src/easeljs/package.js','index'],
 ['src/easeljs/lite.js','lite'],
 ['src/easeljs/addons/lite-animation.js','lite-animation'],
 ['src/easeljs/addons/lite-filters.js','lite-filters'],
 ['src/tweenjs/package.js','tweenjs']
];
const sharedLite = {name:'shared-createjs-lite',setup(build){
 build.onResolve({filter: /(?:^|\/)createjs(?:\.js)?$/},()=>({path:'@happyqu/createjs-miniprogram/lite',external:true}));
}};
const common={bundle:true, platform:'neutral',target:'es2017',legalComments:'none',write:false,logLevel:'silent',metafile:true};
async function compile(entry,name,format,minify){
 return esbuild.build({...common,entryPoints:[entry],minify,format,
   ...(name.startsWith('lite-')?{plugins:[sharedLite]}:{}),
   ...(name==='tweenjs'?{external:['@happyqu/createjs-miniprogram']}:{}),
   ...(format==='cjs'?{footer:{js:'module.exports=module.exports.default'}}:{})
 });
}
async function optimize(code,format){
 const result=await terser.minify(code,{module:format==='esm',toplevel:true,
   compress:{passes:3,unsafe:false,keep_fargs:true},mangle:{toplevel:true},
   format:{comments:false,quote_style:2,ascii_only:false}});
 if(!result.code) throw new Error('empty output');
 return result.code+'\n';
}
function sizes(code){return [Buffer.byteLength(code),gzipSync(code).length]}
async function main(){
 const variants={baseline:{},post:{},direct:{}};
 for(const [entry,name] of entries){
   for(const format of ['esm','cjs']){
     const file=name+(format==='esm'?'.mjs':'.js');
     const baseline=await compile(entry,name,format,true);
     const raw=await compile(entry,name,format,false);
     variants.baseline[file]=baseline.outputFiles[0].text;
     variants.post[file]=await optimize(variants.baseline[file],format);
     variants.direct[file]=await optimize(raw.outputFiles[0].text,format);
     assert.equal(variants.baseline[file],fs.readFileSync('dist/'+file,'utf8'),'baseline mismatch '+file);
     console.log('SIZE',file,JSON.stringify(Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,sizes(v[file])]))));
     if(format==='cjs'&&(name==='index'||name==='lite')){
       const modules=Object.entries(Object.values(baseline.metafile.outputs)[0].inputs).map(([path,x])=>[path,x.bytesInOutput]).sort((a,b)=>b[1]-a[1]);
       console.log('MODULES',name,JSON.stringify(modules));
     }
   }
 }
 const tests=['check-browser-globals','smoke-test','lite-smoke-test','filter-regression-test','render-regression-test','render-pixel-test','lifecycle-regression-test','types-regression-test'];
 const summary={};
 for(const key of ['post','direct']){
   for(const [name,source] of Object.entries(variants[key]))fs.writeFileSync('dist/'+name,source);
   try{
     execFileSync(process.execPath,['scripts/sync-example.cjs'],{stdio:'inherit'});
     for(const t of tests)execFileSync(process.execPath,['scripts/'+t+'.cjs'],{stdio:'inherit'});
     execFileSync('npm',['run','check:size'],{stdio:'inherit'});
     execFileSync('npm',['pack','--dry-run'],{stdio:'inherit'});
     summary[key]='PASS';
   }catch(e){summary[key]='FAIL';console.log('VARIANT FAILED',key,e.message);}
 }
 console.log('VARIANT RESULTS',JSON.stringify(summary));
 for(const [name,source] of Object.entries(variants.baseline))fs.writeFileSync('dist/'+name,source);
 execFileSync(process.execPath,['scripts/sync-example.cjs'],{stdio:'inherit'});
 if(!Object.values(summary).includes('PASS'))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
