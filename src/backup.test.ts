import test from 'node:test'
import assert from 'node:assert/strict'
import { readBackup } from './backup.ts'
import { initialLedger } from './store.ts'

test('完整备份保存多账本、分类图标、收入和显示偏好',()=>{
  const ledger={...initialLedger,categoryGroups:[{name:'三餐',children:['早餐'],childIcons:{早餐:'🥐'}}],incomes:[{id:'income',title:'工资',amount:5000,date:'2026-10-02',time:'08:30'}],chartSquareOpacity:55}
  const workspace={version:1,activeBookId:'b',books:[{id:'a',name:'日常',ledger:initialLedger},{id:'b',name:'测试',ledger}],trash:[]}
  const restored=readBackup(JSON.parse(JSON.stringify({workspace}))).workspace!
  assert.equal(restored.activeBookId,'b')
  assert.deepEqual(restored.books[1].ledger.incomes,ledger.incomes)
  assert.deepEqual(restored.books[1].ledger.categoryGroups?.[0].childIcons,ledger.categoryGroups[0].childIcons)
  assert.ok(restored.books[1].ledger.categoryGroups?.[0].children.includes('早餐'))
  assert.equal(restored.books[1].ledger.chartSquareOpacity,55)
})
test('兼容旧版单账本备份',()=>assert.equal(readBackup({ledger:initialLedger}).ledger?.monthlyBudget,4000))

test('订阅与置顶分类随备份恢复，拒绝损坏的订阅数据',()=>{
  const subscription={id:'sub',name:'服务',plan:'',cycle:'custom',endDate:'',autoRenew:'unknown',transactionId:'expense'}
  const ledger={...initialLedger,subscriptions:[subscription],pinnedCategories:[{group:'订阅与通信',category:'AI 工具'}]}
  const restored=readBackup({ledger}).ledger
  assert.deepEqual(restored?.subscriptions,ledger.subscriptions)
  assert.deepEqual(restored?.pinnedCategories,ledger.pinnedCategories)
  assert.throws(()=>readBackup({ledger:{...ledger,subscriptions:[{...subscription,autoRenew:true}]}}))
})

test('购物清单和回收站随完整备份恢复，旧愿望不被合并或覆盖',()=>{
 const item={id:'shop',title:'纸巾',quantity:2,unitPrice:12.5,purchased:false}
 const wish={id:'wish',title:'相机',amount:3000,intensity:8,source:'budget' as const}
 const ledger={...initialLedger,shoppingItems:[item],wishes:[wish]}
 const entry={id:'trash-shop',bookId:'main',kind:'shopping',label:'纸巾',deletedAt:new Date().toISOString(),data:item}
 const restored=readBackup(JSON.parse(JSON.stringify({workspace:{version:1,activeBookId:'main',books:[{id:'main',name:'日常',ledger}],trash:[entry]}}))).workspace!
 assert.deepEqual(restored.books[0].ledger.shoppingItems,[item])
 assert.deepEqual(restored.books[0].ledger.wishes,[wish])
 assert.deepEqual(restored.trash[0],entry)
 assert.throws(()=>readBackup({ledger:{...ledger,shoppingItems:[{...item,quantity:-1}]}}))
})

test('完整备份保存休息卡片打卡历史和合并倒计时模式',()=>{
 const rest={title:'休息时间',payday:16,eventName:'假期',eventDate:'2026-10-20',dailyWage:380,workStart:'09:30',workEnd:'19:00',countdownMode:'event' as const,punches:{'2026-10-12':{start:'09:45',end:'18:45'}}}
 const ledger={...initialLedger,homeCards:[{id:'rest',type:'rest' as const,rest}]}
 assert.deepEqual(readBackup(JSON.parse(JSON.stringify({ledger}))).ledger!.homeCards?.[0].rest,rest)
})

test('完整和单账本备份均还原所有显示及账本设置',()=>{
 const ledger={...initialLedger,mode:'fixed' as const,fixedDailyAmount:66,billingStartDay:12,mealTimes:{breakfast:'06:00',lunch:'12:00',dinner:'18:00',supper:'23:00'},display:{groupThousands:true,font:'serif' as const},homeCards:[{id:'c',type:'spending' as const,category:'night' as const,period:'month' as const}],chartColors:{within:'#112233',near:'#223344',over:'#334455',moderate:'#445566',severe:'#556677'},chartThresholds:{nearPercent:75,moderatePercent:120,severePercent:150},chartSquareOpacity:42}
 const workspace={version:1,activeBookId:'a',books:[{id:'a',name:'日常',ledger}],trash:[]}
 for(const restored of [readBackup(JSON.parse(JSON.stringify({ledger}))).ledger!,readBackup(JSON.parse(JSON.stringify({workspace}))).workspace!.books[0].ledger]){
  for(const key of ['mode','fixedDailyAmount','billingStartDay','mealTimes','display','homeCards','chartColors','chartThresholds','chartSquareOpacity'] as const)assert.deepEqual(restored[key],ledger[key])
 }
})
test('无效备份与重复账本标识被拒绝',()=>{
  assert.throws(()=>readBackup({ledger:{...initialLedger,transactions:[{id:'bad',amount:'123'}]}}))
  assert.throws(()=>readBackup({workspace:{version:1,books:[{id:'a',name:'一',ledger:initialLedger},{id:'a',name:'二',ledger:initialLedger}],trash:[]}}))
})

test('外观随完整账本恢复，旧版无外观的账本仍可读取',()=>{
  const display={font:'system',groupThousands:false,theme:'dark'}
  assert.equal(readBackup({ledger:{...initialLedger,display}}).ledger?.display?.theme,'dark')
  assert.equal(readBackup({ledger:initialLedger}).ledger?.display?.theme,undefined)
})
