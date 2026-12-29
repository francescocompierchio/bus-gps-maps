(()=>{'use strict';
const mapURL='https://github.com/francescocompierchio/bus-gps-maps/releases/download/italy-20261226/BusGPS-Italy-20261226.tbv';
let ready=false,worker=null,watch=null,busy=false,routeTimer=null,routeId=null,storageFacts={},partialBytes=0,paused=false,phase="",fallback=false;
function refreshStorage(){navigator.storage?.estimate?.().then(s=>{storageFacts={freeBytes:Math.max(0,s.quota-s.usage),requiredBytes:(phase==="manual"?1900000000:1918943488+Math.max(0,817820677-partialBytes)),spaceSufficient:ready||s.quota-s.usage>=(phase==="manual"?1900000000:1918943488+Math.max(0,817820677-partialBytes))};}).catch(()=>{});}
refreshStorage();
function finishRoute(){if(routeTimer!==null)clearTimeout(routeTimer);routeTimer=null;routeId=null;}
function failRoute(message){if(!routeId)return;const id=routeId;finishRoute();window.tbNativeRoute?.(JSON.stringify({web_preliminary:true,navigation_enabled:false,results:[],error:message}),id);}
function resetWorker(){worker?.terminate();worker=null;}

let progressNotice=null,installWatchdog=null,lastInstallProgress=0,dismissInstallNotice=null;
function progressPanel(){
 if(progressNotice)return progressNotice;
 const panel=document.createElement('section');panel.id='webMapInstallNotice';panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');
 panel.style.cssText='position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:10000;pointer-events:none;width:min(92vw,480px);padding:12px 14px;border:1px solid #b8cce1;border-radius:14px;background:#fff;color:#152b44;box-shadow:0 6px 26px #152b4440;font:600 14px/1.35 system-ui,sans-serif;';
 const label=document.createElement('div');label.style.cssText='padding-right:28px;overflow-wrap:anywhere;';
 const bar=document.createElement('progress');bar.style.cssText='width:100%;height:13px;margin-top:8px;accent-color:#1769c2;';bar.max=100;
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Chiudi avviso');close.style.cssText='position:absolute;right:5px;top:3px;background:none;border:0;color:#152b44;font-size:25px;line-height:1;cursor:pointer;padding:5px;pointer-events:auto;';close.onclick=()=>{if(dismissInstallNotice!==null)clearTimeout(dismissInstallNotice);dismissInstallNotice=null;panel.hidden=true;};
 const recover=document.createElement('a');recover.href=mapURL;recover.target='_blank';recover.rel='noopener';recover.textContent='Scarica il file ufficiale (importazione manuale)';recover.style.cssText='display:block;margin-top:8px;color:#1769c2;pointer-events:auto;font-weight:650';recover.hidden=true;
 panel.append(label,bar,recover,close);document.body.append(panel);return progressNotice={panel,label,bar,close,recover};
}
function stopInstallWatchdog(){if(installWatchdog!==null)clearInterval(installWatchdog);installWatchdog=null;}
function status(message,done=0,total=0,running=false){
 window.tbNativeDownloadStatus?.(message,done,total,running);
 const n=progressPanel();if(dismissInstallNotice!==null)clearTimeout(dismissInstallNotice);dismissInstallNotice=null;n.panel.hidden=false;n.close.hidden=!!running;n.recover.hidden=!(fallback&&!running);n.recover.style.display=n.recover.hidden?'none':'block';
 const known=Number.isFinite(done)&&Number.isFinite(total)&&total>0;
 const percentage=known?Math.floor(Math.max(0,Math.min(1,done/total))*100):0;
 n.label.textContent=String(message||'')+(running&&known?' · '+percentage+'% · non chiudere la pagina':'');
 n.bar.hidden=!running;if(running){if(known)n.bar.value=percentage;else n.bar.removeAttribute('value');lastInstallProgress=Date.now();
  if(installWatchdog===null)installWatchdog=setInterval(()=>{if(!busy){stopInstallWatchdog();return;}const elapsed=Date.now()-lastInstallProgress;if(elapsed>180000){resetWorker();busy=false;paused=partialBytes>0;fallback=true;status('Operazione interrotta: nessun avanzamento da 3 minuti. Riapri Mappe e riprova; i dati scaricati restano.');}else if(elapsed>25000)n.label.textContent='Operazione ancora in corso. Tieni aperta questa pagina.';},5000);
 }else{stopInstallWatchdog();if(ready&&known&&done>=total){dismissInstallNotice=setTimeout(()=>{n.panel.hidden=true;dismissInstallNotice=null;},6000);}}
}

function getWorker(){if(worker)return worker;const w=new Worker('bus-web-worker.js?v=16');worker=w;w.onmessage=e=>{if(worker!==w)return;const m=e.data;
 if(Number.isFinite(m.partialBytes)){partialBytes=Math.max(0,m.partialBytes);refreshStorage();}
 if(m.kind==='map'){ready=!!m.installed;window.tbNativeMapStatus?.(ready);if(ready){const wasBusy=busy;busy=false;paused=false;fallback=false;phase='';if(wasBusy)status('Mappa installata e verificata.',1,1,false);else window.tbNativeDownloadStatus?.('Cartografia disponibile su questo dispositivo.',0,0,false);}else{paused=partialBytes>0;if(!busy)window.tbNativeDownloadStatus?.(paused?'Download in pausa: dati parziali conservati.':'Mappa Italia da scaricare.',partialBytes,MAP_BYTES,false);}refreshStorage();}
 if(m.kind==='progress'){if(m.route){if(routeId)document.getElementById('nativeResult').textContent=m.message;}else{busy=!m.finished;paused=!!m.paused;phase=m.phase||phase;if(m.finished)phase='';status(m.message,m.done,m.total,busy);}}
 if(m.kind==='error'){busy=false;paused=partialBytes>0;phase='';fallback=!!m.fallback;const message=String(m.message||'Errore di installazione');status(/No space available|QuotaExceededError|Spazio browser insufficiente/i.test(message)?'Spazio browser insufficiente. Controlla la memoria disponibile; per l’installazione manuale servono circa 1,9 GB liberi.':message,partialBytes,MAP_BYTES,false);}
 if(m.kind==='route'&&m.id===routeId){finishRoute();window.tbNativeRoute?.(JSON.stringify(m.data),m.id);}
};w.onerror=()=>{if(worker!==w)return;busy=false;paused=partialBytes>0;failRoute('Il motore web ha interrotto il calcolo. Riprova da una fermata precisa.');status('Il motore web non è disponibile su questo dispositivo. Riprova.');resetWorker();};return w}
// Italy legacy snapshot: only the exact official archive can be installed.
const MAP_BYTES=817820677,PART_BYTES=52428800,PART_COUNT=Math.ceil(MAP_BYTES/PART_BYTES);
function composeItalyArchive(files){
 const list=Array.from(files||[]);
 if(!list.length)throw Error('Nessun file selezionato.');
 if(list.length===1&&list[0].size===MAP_BYTES&&/\.(tbv|zip)$/i.test(list[0].name))return {file:list[0],size:list[0].size};
 const parts=new Map(),baseNames=new Set();
 for(const f of list){const m=/^(.+\.tbv)\.part(\d{2})-of-(\d{2})$/i.exec(f.name||'');if(!m){throw Error('Seleziona il file .tbv completo oppure tutte le 16 parti con i nomi originali.');}const i=Number(m[2]),n=Number(m[3]);if(n!==PART_COUNT||i<1||i>PART_COUNT||parts.has(i))throw Error('Parti duplicate o incompatibili: servono 16 parti distinte.');const expected=i===PART_COUNT?MAP_BYTES-PART_BYTES*(PART_COUNT-1):PART_BYTES;if(f.size!==expected)throw Error('Dimensione errata della parte '+i+'.');baseNames.add(m[1].toLowerCase());parts.set(i,f);}
 if(baseNames.size!==1)throw Error('Parti di archivi diversi.');
 if(parts.size!==PART_COUNT)throw Error('Hai selezionato '+parts.size+' di '+PART_COUNT+' parti. Selezionale tutte insieme.');
 const ordered=Array.from({length:PART_COUNT},(_,i)=>parts.get(i+1));const size=ordered.reduce((total,file)=>total+file.size,0);if(size!==MAP_BYTES)throw Error('Dimensione dell’archivio ricomposto non valida.');return {parts:ordered,size};
}
function importMap(){if(busy)return;let input=document.getElementById('webMapFile');if(!input){input=document.createElement('input');input.id='webMapFile';input.type='file';input.multiple=true;input.hidden=true;document.body.append(input);input.onchange=()=>{try{const f=composeItalyArchive(input.files);if(routeId){failRoute('Calcolo annullato per installare la mappa.');resetWorker();}busy=true;phase='manual';fallback=false;paused=false;status('Verifica e installazione mappa Italia…',0,f.size,true);getWorker().postMessage({kind:'install',file:f.file,parts:f.parts});}catch(error){busy=false;status(error.message);}finally{input.value='';}};}input.click();}
async function downloadMap(){if(busy)return;if(ready){window.tbNativeMapStatus?.(true);return;}if(routeId){failRoute('Calcolo annullato per scaricare la mappa.');resetWorker();}busy=true;paused=false;phase='download';fallback=false;status('Avvio download diretto della mappa Italia…',partialBytes,MAP_BYTES,true);try{const p=navigator.storage?.persist?.();p?.catch(()=>{});}catch{}getWorker().postMessage({kind:'download'});}
function pauseMap(){if(busy)worker?.postMessage({kind:'pause'});}
function cancelMap(){if(busy||partialBytes>0){fallback=false;getWorker().postMessage({kind:'cancel'});}}
function gps(){if(!navigator.geolocation){window.tbGpsStatus?.('GPS non disponibile in questo browser.');return;}if(watch!==null)navigator.geolocation.clearWatch(watch);watch=navigator.geolocation.watchPosition(p=>{const c=p.coords;window.tbGpsFix?.({provider:'browser',lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,time:p.timestamp,mock:false,speedMps:Number.isFinite(c.speed)?c.speed:null,bearingDegrees:Number.isFinite(c.heading)?c.heading:null});},err=>window.tbGpsStatus?.(err.code===1?'Permesso posizione non concesso.':'GPS non disponibile: attendi o scegli un punto.'),{enableHighAccuracy:true,maximumAge:0,timeout:20000});}
window.TracciaBusAndroid={webMode:true,listMapPacks:()=>JSON.stringify([]),archiveBytes:()=>0,nativeMapInstalled:()=>ready,requestLiveTraffic:()=>{fetch("https://raw.githubusercontent.com/francescocompierchio/bus-gps-maps/main/traffic-live.json?slot="+Math.floor(Date.now()/120000),{cache:"no-store",credentials:"omit"}).then(r=>r.ok?r.text():"{}").then(t=>window.tbLiveTraffic?.(t)).catch(()=>window.tbLiveTraffic?.("{}"));},nativeMapInfo:()=>JSON.stringify({date:'2026-12-26',warnings:{simple_turn_masks_over_limit:3,ferry_reclassification_warning:true}}),nativeMapDownloadAvailable:()=>true,downloadNativeMap:downloadMap,importNativeMap:importMap,pauseNativeDownload:pauseMap,cancelNativeDownload:cancelMap,nativeDownloadInfo:()=>JSON.stringify({regionId:'italy',dataDate:'2026-12-26',archiveBytes:MAP_BYTES,unpackedBytes:1818943488,partialKnown:true,partialBytes,paused,busy,canPause:busy,canCancel:true,...storageFacts}),nativePlan:r=>{const request=JSON.parse(r);if(busy){window.tbNativeRoute?.(JSON.stringify({web_preliminary:true,navigation_enabled:false,results:[],error:'Scaricamento o installazione in corso. Attendi prima di calcolare.'}),request.requestId);return;}if(routeId){finishRoute();resetWorker();}routeId=request.requestId;routeTimer=setTimeout(()=>{failRoute('Calcolo web non concluso entro 120 secondi. Nessun itinerario automobilistico verrà proposto. Riduci la tratta o scegli una fermata precisa.');resetWorker();},120000);getWorker().postMessage({kind:'route',request});},refreshNativeDownload:()=>{if(!window.isSecureContext||!navigator.storage?.getDirectory){status('Questo browser non supporta l’installazione della mappa offline. Aggiorna iOS/Safari.');return;}getWorker().postMessage({kind:'check'});},nativeNavigationApproved:()=>false,nativeVoiceEnabled:()=>false,setNativeVoiceEnabled:()=>{},stopNativeVoice:()=>{},setGuidanceScreenActive:()=>{},requestGps:gps,stopGps:()=>{if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;window.tbGpsStatus?.('GPS disattivato.');},checkNativeMapUpdate:()=>window.tbMapUpdateStatus?.('Mappa web verificata per lo snapshot 26/12/2026. Non sono disponibili aggiornamenti automatici.')};
window.addEventListener('pagehide',()=>{if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;});
if('serviceWorker' in navigator&&window.isSecureContext)window.addEventListener('load',()=>navigator.serviceWorker.register('./bus-web-sw.js?v=16',{scope:'./'}).catch(()=>{}));
})();
