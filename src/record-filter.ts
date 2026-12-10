import type { Transaction } from './types'
export function filterTransactions(items:Transaction[],filters:{date?:string|null;from?:string;to?:string;group?:string;category?:string;query?:string}) {
  const terms = filters.query?.trim().toLowerCase().split(/\s+/).filter(Boolean) ?? []
  return items.filter(item => {
    const text = [item.title, item.note, item.categoryGroup, item.category].join(' ').toLowerCase()
    return (!filters.date || item.date === filters.date)
      && (!filters.from || (filters.from.length === 10 ? item.date : item.date+'T'+(item.time||'00:00')) >= filters.from)
      && (!filters.to || (filters.to.length === 10 ? item.date : item.date+'T'+(item.time||'23:59')) <= filters.to)
      && (!filters.group || (item.categoryGroup||'未分类') === filters.group)
      && (!filters.category || item.category === filters.category)
      && terms.every(term => text.includes(term))
  })
}
