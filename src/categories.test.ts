import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryGroups, defaultMealTimes, groupForCategory, mealCategoryForTime, validMealTimes, quickCategories } from './categories.ts'
import { normalizeLedger } from './store.ts'
import type { Ledger } from './types'

const ledger: Ledger = { monthlyBudget:4000, mealBudget:1500, mode:'fixed', transactions:[], incomes:[], wishes:[], expenses:[] }

test('补充分类保留旧记录，置顶优先且近期分类不重复',()=>{
  const saved = normalizeLedger({...ledger,transactions:[
    {id:'old',title:'会员',amount:5,category:'订阅',categoryGroup:'日常',date:'2026-12-01'},
    {id:'new',title:'会员',amount:9,category:'订阅',categoryGroup:'日常',date:'2026-12-02'},
  ], pinnedCategories:[{group:'订阅与通信',category:'AI 工具'}]})
  assert.deepEqual(quickCategories(saved),[{group:'订阅与通信',category:'AI 工具'},{group:'日常',category:'订阅'}])
  assert.equal(saved.transactions[0].category,'订阅')
  assert.deepEqual(normalizeLedger(saved).categoryGroups,saved.categoryGroups)
})

test('旧账本房租迁移为独立预算，不再新增固定支出', () => {
  const migrated = normalizeLedger(ledger)
  assert.equal(migrated.rentBudget,1500)
  assert.equal(migrated.expenses.length,0)
  assert.equal(normalizeLedger(migrated).rentBudget,1500)
  assert.equal(normalizeLedger({...ledger,expenses:[{id:'custom',title:'房租',amount:1800,active:true,paid:false,category:'居住'}]}).rentBudget,1800)
})

test('导入的自定义大类和小类在记账选择中可见', () => {
  const groups=categoryGroups({...ledger,transactions:[{id:'1',title:'地铁',amount:3,category:'地铁',categoryGroup:'出行',date:'2026-09-20'}]})
  assert.ok(groups.find(group=>group.name==='出行')?.children.includes('地铁'))
  assert.equal(groupForCategory(groups,'地铁'),'出行')
})

test('新记账按时间选择三餐小类，手动分类可继续覆盖', () => {
  const choices=[...categoryGroups(ledger)[0].children,'夜宵']
  assert.equal(mealCategoryForTime('10:59',choices),'早餐')
  assert.equal(mealCategoryForTime('11:00',choices),'午餐')
  assert.equal(mealCategoryForTime('15:59',choices),'午餐')
  assert.equal(mealCategoryForTime('16:59',choices),'午餐')
  assert.equal(mealCategoryForTime('17:00',choices),'晚餐')
  assert.equal(mealCategoryForTime('21:59',choices),'晚餐')
  assert.equal(mealCategoryForTime('22:00',choices),'夜宵')
  assert.equal(mealCategoryForTime('23:30',['宵夜','其他']),'宵夜')
})

test('餐别开始时间可修改，凌晨仍归入前一晚的夜宵', () => {
  const choices=[...categoryGroups(ledger)[0].children,'夜宵']
  const times={breakfast:'06:30',lunch:'11:30',dinner:'18:00',supper:'23:00'}
  assert.equal(validMealTimes(times),true)
  assert.equal(mealCategoryForTime('05:59',choices,times),'夜宵')
  assert.equal(mealCategoryForTime('06:30',choices,times),'早餐')
  assert.equal(mealCategoryForTime('11:29',choices,times),'早餐')
  assert.equal(mealCategoryForTime('11:30',choices,times),'午餐')
  assert.equal(mealCategoryForTime('18:00',choices,times),'晚餐')
  assert.equal(mealCategoryForTime('23:00',choices,times),'夜宵')
  assert.equal(validMealTimes({...times,lunch:'05:00'}),false)
  assert.equal(mealCategoryForTime('11:00',choices,{...times,lunch:'05:00'}),mealCategoryForTime('11:00',choices,defaultMealTimes))
})
