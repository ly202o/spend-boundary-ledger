import test from 'node:test'
import assert from 'node:assert/strict'
import { spendingBreakdown } from './breakdown.ts'
const items=[
  {id:'a',title:'A',amount:0.1,categoryGroup:'居住',category:'其他',date:'2026-12-21'},
  {id:'b',title:'B',amount:0.2,categoryGroup:'居住',category:'其他',date:'2026-12-21'},
  {id:'c',title:'C',amount:2,categoryGroup:'出行',category:'其他',date:'2026-12-21'},
  {id:'d',title:'D',amount:1,category:'手账',date:'2026-12-21'},
]
test('账期统计以分汇总并保留旧账目',()=>{
  const {sum,ranking}=spendingBreakdown(items,'categoryGroup')
  assert.equal(sum,330)
  assert.deepEqual(ranking,[['出行',200],['未分类',100],['居住',30]])
  assert.equal(spendingBreakdown([],'category').sum,0)
})
test('同名小类按所属大类区分，点按筛选与合计一致',()=>{
  const {label,ranking}=spendingBreakdown(items,'category')
  assert.deepEqual(ranking,[['出行 / 其他',200],['手账',100],['居住 / 其他',30]])
  assert.deepEqual(items.filter(x=>label(x)===ranking[0][0]),[items[2]])
})
