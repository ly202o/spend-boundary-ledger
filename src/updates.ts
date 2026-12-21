declare const __BUILD_VERSION__: string

const base = new URL(import.meta.env.BASE_URL,location.origin)
const supported = import.meta.env.PROD && 'serviceWorker' in navigator
let registration: Promise<ServiceWorkerRegistration> | undefined
let pending = ''
let timer = 0
let lastCheck = 0
let manual = false

function scheduleReload(){
  clearTimeout(timer)
  if(!pending || document.hidden) return
  timer = window.setTimeout(()=>{
    const safe = document.querySelector('[data-update-safe="true"]')
    if(document.hidden || !pending) return
    if((!manual && !safe) || document.querySelector('.shade,[role="dialog"],input:focus,textarea:focus,select:focus,[contenteditable=true]:focus')){
      scheduleReload()
      return
    }
    const target = new URL(location.href)
    target.searchParams.set('v',pending)
    location.replace(target.href)
  },manual ? 600 : 1800)
}

function controllerBuild(worker:ServiceWorker){
  return new Promise<string>((resolve,reject)=>{
    const channel = new MessageChannel()
    const timeout = window.setTimeout(()=>{channel.port1.close();reject(new Error('timeout'))},4000)
    channel.port1.onmessage = event=>{
      clearTimeout(timeout)
      channel.port1.close()
      resolve(event.data)
    }
    worker.postMessage('build',[channel.port2])
  })
}

async function detectUpdate(){
  const worker = navigator.serviceWorker.controller
  if(!worker) return
  const version = await controllerBuild(worker)
  if(worker!==navigator.serviceWorker.controller) return
  pending = Date.parse(version)>Date.parse(__BUILD_VERSION__) ? version : ''
  scheduleReload()
}

function register(){
  if(!registration) registration = navigator.serviceWorker.register(new URL('sw.js',base),{
    scope:base.href,updateViaCache:'none'
  }).catch(error=>{registration=undefined;throw error})
  return registration
}

async function automaticCheck(){
  if(document.hidden) return
  if(pending) scheduleReload()
  if(Date.now()-lastCheck<60000) return
  lastCheck=Date.now()
  try{
    const existing = registration
    const reg = await register()
    await detectUpdate()
    if(existing) await reg.update()
  } catch { /* Offline or incomplete release: keep using the installed build. */ }
}

export function startUpdates(){
  if(!supported) return
  navigator.serviceWorker.addEventListener('controllerchange',()=>void detectUpdate().catch(()=>{}))
  document.addEventListener('visibilitychange',automaticCheck)
  window.addEventListener('pageshow',automaticCheck)
  window.addEventListener('online',()=>{lastCheck=0;void automaticCheck()})
  document.addEventListener('pointerdown',()=>{if(pending){manual=false;scheduleReload()}},true)
  void automaticCheck()
}

export async function checkUpdate(){
  const url = new URL('version.json',base)
  url.searchParams.set('check',String(Date.now()))
  const response = await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)})
  if(!response.ok) throw new Error('unavailable')
  const {version} = await response.json()
  if(typeof version!=='string'||!Number.isFinite(Date.parse(version))) throw new Error('invalid')
  if(supported){
    const reg = await register()
    await reg.update()
    await detectUpdate()
    if(!pending && Date.parse(version)>Date.parse(__BUILD_VERSION__)){
      const installing = reg.installing || reg.waiting || reg.active
      if(installing && installing.state!=='activated'){
        await new Promise<void>((resolve,reject)=>{
          const timer=window.setTimeout(()=>reject(new Error('timeout')),20000)
          installing.addEventListener('statechange',()=>{
            if(['activated','redundant'].includes(installing.state)){
              clearTimeout(timer)
              resolve()
            }
          })
        })
        await detectUpdate()
      }
      if(!pending) return '新版尚未完整下载，已保留当前版本，稍后重试。'
    }
  } else if(Date.parse(version)>Date.parse(__BUILD_VERSION__)) pending=version
  if(!pending) return '已是最新版本。'
  manual=true
  scheduleReload()
  return '新版已就绪，正在更新…'
}
