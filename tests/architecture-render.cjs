const fs=require('fs');
(async()=>{const {build}=await import('vite');await build({build:{ssr:'src/App.vue',outDir:'.qa-architecture',emptyOutDir:false,rollupOptions:{output:{format:'cjs',entryFileNames:'app.cjs'}}},logLevel:'error'});
global.location={hash:'#stats'};global.window={scrollTo(){},setTimeout,clearTimeout};global.document={hidden:false};global.sessionStorage={getItem(){return null}};
global.fetch=async url=>({ok:true,json:async()=>url.includes('library')?{videos:[],articles:[],words:[],folders:[],favorites:[],grammar:[],today:'2026-12-06'}:url.includes('stats')?{days:[],recent:[],reviews:0}:[]});
const {createSSRApp}=require('vue'),{renderToString}=require('@vue/server-renderer'),entry=require('../.qa-architecture/app.cjs'),App=entry.default || entry;
for(const route of ['stats','videos','articles','words','grammar','sounds','translation','settings','review']){location.hash='#'+route;let html=await renderToString(createSSRApp(App));if(!html.includes('<main'))throw Error('Missing main '+route+': '+html.slice(0,400));console.log('Rendered',route,html.length);}
})().catch(e=>{console.error(e);process.exitCode=1});
