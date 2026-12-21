import { checkUpdate } from './updates'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { appVersion } from './release'
import changelog from '../CHANGELOG.md?raw'
import { versionNotes } from './release-history'

declare const __BUILD_VERSION__: string

export default function AppUpdate({compact=false}:{compact?:boolean}) {
  const [checking,setChecking]=useState(false)
  const [notice,setNotice]=useState('')
  const check=async()=>{
    setChecking(true);setNotice('')
    try{setNotice(await checkUpdate())}
    catch{setNotice('暂时无法检查更新，请确认网络连接后重试。')}
    finally{setChecking(false)}
  }
  if(compact)return <div className="quick-update"><button type="button" aria-label="检查更新" disabled={checking} onClick={()=>void check()}><RefreshCw size={15}/><span>{checking?'检查中…':'更新'}</span></button>{notice&&<small role="status">{notice}</small>}</div>
  return <section className="display-card app-update"><div className="update-row"><button type="button" disabled={checking} onClick={()=>void check()}>{checking?'检查中…':'检查更新'}</button><small>当前版本 v{appVersion}</small></div>{notice&&<small role="status">{notice}</small>}</section>
}

export function BuildInfo(){
  return <section className="display-card release-notes"><b>消费边界 v{appVersion}</b><small>构建时间：{new Date(__BUILD_VERSION__).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}</small><h2>本版更新</h2>{versionNotes(changelog,appVersion).map((item,index)=><p key={index}>{item}</p>)}<h2>休息时间卡片</h2><p>包含发薪、周五、期待日倒计时及今天已赚估算。添加入口：更多 → 首页卡片 → 休息时间；滑动卡片 → 编辑卡片，可修改日期、收入和当天工作时段。</p><p>启动、返回前台或恢复联网时自动检查更新。首次联网完成缓存后可离线记账。更新保留本地账目和设置，请定期导出完整备份。</p></section>
}

const seenKey='spend-boundary-ledger:release-seen'
export function UpdateNotice(){
  const [visible,setVisible]=useState(()=>{
    try{return localStorage.getItem(seenKey)!==appVersion}catch{return false}
  })
  if(!visible)return null
  return <aside className="update-notice">
    <div><details><summary>v{appVersion} · 查看本次更新</summary>
      {versionNotes(changelog,appVersion).map(item=><p key={item}>{item}</p>)}
    </details><button type="button" onClick={()=>{
      setVisible(false)
      try{localStorage.setItem(seenKey,appVersion)}catch{ /* Storage unavailable */ }
    }}>知道了</button></div>
  </aside>
}
