const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
async function fixture(){
  const directory=mkdtempSync(path.join(tmpdir(),'linggua-browser-'));
  const server=spawn(path.resolve('.venv/Scripts/python.exe'),['-c',"import os,uvicorn; from linggua.app import create_app; uvicorn.run(create_app(os.environ['LINGGUA_DATA_DIR'],start_worker=False),host='127.0.0.1',port=8767,access_log=False)"],{env:{...process.env,LINGGUA_DATA_DIR:directory},stdio:'ignore',windowsHide:true});
  const close=async()=>{if(server.exitCode===null){const exited=new Promise(resolve=>server.once('exit',resolve));server.kill();await exited;}if(path.resolve(directory).startsWith(path.resolve(tmpdir())+path.sep)&&path.basename(directory).startsWith('linggua-browser-'))rmSync(directory,{recursive:true,force:true});};
  try{for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('Fixture server exited');try{const r=await fetch('http://127.0.0.1:8767/api/health');if(r.ok)return {url:'http://127.0.0.1:8767',directory,close};}catch{}await new Promise(resolve=>setTimeout(resolve,100));}throw Error('Fixture server timeout');}catch(e){await close();throw e;}
}
module.exports={fixture};
