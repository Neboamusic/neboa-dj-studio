"use strict";
importScripts("session-coach-core.js");
let analyzer=null;
self.onmessage=({data})=>{
  try{
    if(data.type==="init"){analyzer=new SessionCoach.Analyzer(data.settings);self.postMessage({type:"ready"});}
    else if(data.type==="chunk"){if(!analyzer)throw Error("Not initialized");analyzer.push(data.left,data.right??data.left);self.postMessage({type:"ack"});}
    else if(data.type==="finish"){if(!analyzer)throw Error("Not initialized");self.postMessage({type:"result",report:analyzer.finish()});analyzer=null;}
  }catch(e){self.postMessage({type:"error",message:String(e.message||e)});}
};
