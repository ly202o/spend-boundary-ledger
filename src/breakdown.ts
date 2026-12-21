import type { Transaction } from './types'

export type Breakdown = 'categoryGroup'|'category'
export function spendingBreakdown(items:Transaction[],field:Breakdown){
  const totals=new Map<string,number>()
  const parents=new Map<string,Set<string>>()
  if(field==='category'){
    for(const item of items){
      const names=parents.get(item.category)??new Set<string>()
      names.add(item.categoryGroup||'未分类')
      parents.set(item.category,names)
    }
  }
  const label=(item:Transaction)=>{
    const group=item.categoryGroup||'未分类'
    if(field==='categoryGroup')return group
    return (parents.get(item.category)?.size||0)>1?group+' / '+item.category:item.category||'未分类'
  }
  let sum=0
  for(const item of items){
    const name=label(item)
    const cents=Math.round(item.amount*100)
    totals.set(name,(totals.get(name)||0)+cents)
    sum+=cents
  }
  return {sum,ranking:[...totals].sort((a,b)=>b[1]-a[1]),label}
}
