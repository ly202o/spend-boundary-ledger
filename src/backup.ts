import type { Ledger, LedgerWorkspace } from './types'
import { normalizeLedger, pruneTrash } from './store.ts'
import { validShoppingItems } from './shopping.ts'

const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const records=(value:unknown,date=false)=>Array.isArray(value)&&value.every(item=>object(item)&&typeof item.id==='string'&&typeof item.title==='string'&&typeof item.amount==='number'&&Number.isFinite(item.amount)&&item.amount>=0&&(!date||typeof item.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)))
const validOffLedgerExpenses=(value:unknown)=>value===undefined||(records(value,true)&&(value as Record<string,unknown>[]).every(item=>typeof item.category==='string'&&(item.endDate===undefined||typeof item.endDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.endDate)&&item.endDate>=String(item.date))))
const validPools=(value:Record<string,unknown>)=>value.budgets===undefined||(Array.isArray(value.budgets)&&value.budgets.every(item=>object(item)&&(item.pool===undefined||(object(item.pool)&&typeof item.pool.enabled==='boolean'&&typeof item.pool.amount==='number'&&Number.isFinite(item.pool.amount)&&item.pool.amount>=0&&item.pool.amount<=100000000))))
const optionalList=(value:unknown,valid:(item:Record<string,unknown>)=>boolean)=>
  value===undefined||(Array.isArray(value)&&value.every(item=>object(item)&&valid(item)))
const validSubscriptions=(value:unknown)=>optionalList(value,item=>
  typeof item.id==='string'&&typeof item.name==='string'&&!!item.name.trim()&&typeof item.plan==='string'
  && ['monthly','quarterly','yearly','custom'].includes(String(item.cycle))
  && typeof item.endDate==='string'&&(!item.endDate||/^\d{4}-\d{2}-\d{2}$/.test(item.endDate))
  && ['unknown','on','off'].includes(String(item.autoRenew))
  && (item.transactionId===undefined||typeof item.transactionId==='string'))
function validLedger(value:unknown):value is Ledger {
  if(object(value)&&object(value.display)&&value.display.netSalary!==undefined&&
    (typeof value.display.netSalary!=='number'||!Number.isFinite(value.display.netSalary)||value.display.netSalary<=0))return false
  if(!object(value)||!validSubscriptions(value.subscriptions)
    ||!optionalList(value.pinnedCategories,item=>typeof item.group==='string'&&typeof item.category==='string'))return false
  return object(value)&&validPools(value)&&typeof value.monthlyBudget==='number'&&Number.isFinite(value.monthlyBudget)&&typeof value.mealBudget==='number'&&Number.isFinite(value.mealBudget)&&records(value.transactions,true)&&records(value.wishes)&&(value.shoppingItems===undefined||validShoppingItems(value.shoppingItems))&&records(value.expenses)&&(value.incomes===undefined||records(value.incomes,true))&&validOffLedgerExpenses(value.offLedgerExpenses)
}
export function readBackup(parsed:unknown):{workspace?:LedgerWorkspace;ledger?:Ledger} {
  if(!object(parsed))throw new Error('备份格式无效。')
  if(parsed.workspace){
    const next=parsed.workspace
    if(!object(next)||next.version!==1||!Array.isArray(next.books)||!next.books.length||!next.books.every(book=>object(book)&&typeof book.id==='string'&&typeof book.name==='string'&&validLedger(book.ledger))||new Set(next.books.map(book=>book.id)).size!==next.books.length||!Array.isArray(next.trash)||!next.trash.every(item=>object(item)&&typeof item.id==='string'&&typeof item.bookId==='string'&&typeof item.label==='string'&&typeof item.deletedAt==='string'&&['transaction','subscription','income','offLedgerExpense','wish','shopping','budget','categoryGroup','categoryChild','book','reset'].includes(String(item.kind))))throw new Error('完整备份格式无效。')
    const workspace=next as LedgerWorkspace
    const books=workspace.books.map(book=>({...book,ledger:normalizeLedger(book.ledger)}))
    return {workspace:{...workspace,books,trash:pruneTrash(workspace.trash),activeBookId:books.some(book=>book.id===workspace.activeBookId)?workspace.activeBookId:books[0].id}}
  }
  if(!validLedger(parsed.ledger))throw new Error('不是有效的账本备份。')
  return {ledger:normalizeLedger(parsed.ledger)}
}
