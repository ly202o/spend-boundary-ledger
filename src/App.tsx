import { createContext, useContext, useEffect, useRef, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, Check, Download, Home, LayoutGrid, Pencil, Plus, ReceiptText, RotateCcw, Sparkles, Trash2, Upload, WalletCards, X } from 'lucide-react'
import { diningKind, diningBudgetId, spendingLabels } from './dining'
import './interface.css'
import { Dusk } from './Dusk'
import { ChevronLeft, GripVertical, ListFilter, Pin, PinOff, Moon, Sun, Monitor, ChartColumn, ArrowDownLeft, Wallet, Banknote, CakeSlice, Croissant, Milk, Pizza, CupSoda, Apple, Soup, Cookie, Beef, IceCreamBowl, Wine, GlassWater, Sandwich, TrainFront, Coffee, GraduationCap, Gift, Gamepad2, HeartPulse, Smartphone, ChartPie, ChevronDown, ChevronRight, BookOpen, SlidersHorizontal, ShoppingBag, Heart, Layers, Landmark, ArrowLeftRight, SquareStack, Tags, CircleHelp, RefreshCcw, Utensils, Search, ArrowUpRight, Keyboard, Delete, Eye, EyeOff } from 'lucide-react'
import About from './About'
import BudgetPoolEditor from './BudgetPoolEditor'
import { budgetPool } from './pools'
import ChartPatterns, { type FoodPattern } from './ChartPatterns'
import { restSettings } from './rest'
import { expenseWorkMinutes, formatWorkMinutes, monthlyWorkMinutes, workCostSettings } from './work-cost'
import { shoppingSummary } from './shopping'
import AppUpdate, { UpdateNotice } from './AppUpdate'
import { RestCard, RestEditor, type RestPart } from './RestCard'
import { spendingBreakdown } from './breakdown'
import { filterTransactions } from './record-filter'
import { quickCategories, sameCategory, addCommonCategories } from './categories'
import type { CategoryChoice, Subscription } from './types'
import { readBackup } from './backup'
import { initialLedger, loadWorkspace, normalizeLedger, saveWorkspace } from './store'
import { budgetSummary, calc, withBudgets } from './budget'
import type { BudgetAllocation, CategoryGroup, ChartColors, ChartThresholds, DisplayPreferences, HomeCard, SpendingCategory, Income, OffLedgerExpense, Ledger, LedgerBook, LedgerWorkspace, MealTimes, Transaction, TrashEntry, TrashKind, Wish, ShoppingItem } from './types'
import { showBillingRemainder, crossesBillingPeriod, spendingPeriodDays, spendingPeriodSummary, type SpendingPeriod } from './period'
import { normalizeWorkbookRows, parseQianJiRows, transactionsToQianJiRows, type QianJiImportResult } from './qianji'
import { billingMonthForDate, billingRange } from './cycle'
import { automaticDiningSelection, childIcon, defaultCategoryGroups, categoryGroups, defaultMealTimes, groupForCategory, mealCategoryForTime, validMealTimes } from './categories'
import { chartStyles, defaultChartColors, defaultChartThresholds, spendingTone, validChartColors, validChartThresholds } from './chart-tone'

const defaultDisplay:DisplayPreferences={groupThousands:false,font:'system'}
const DisplayContext=createContext(defaultDisplay)
const CategoryContext=createContext<CategoryGroup[]>([])
const WorkCostContext=createContext<ReturnType<typeof workCostSettings> | null>(null)
function WorkCost({amount,date,className=''}:{amount:number;date:string;className?:string}) {
  const settings=useContext(WorkCostContext)
  if(!settings||!Number.isFinite(amount)||amount<0||(!className&&amount===0))return null
  const minutes=expenseWorkMinutes(amount,date,settings.salary,settings.schedule)
  return minutes===null?null:<small className={`work-cost ${className}`}>相当于工作 {formatWorkMinutes(minutes)}</small>
}
const yuan = (n: number, groupThousands=false) => `${n < 0 ? '−' : ''}¥${Math.abs(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping:groupThousands })}`
function Money({value,currency=true}:{value:number;currency?:boolean}) {
  const {groupThousands}=useContext(DisplayContext)
  const formatted=yuan(value,groupThousands)
  return currency?formatted:formatted.replace('¥','')
}
const now = new Date()
const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
const currentTime = () => new Date().toTimeString().slice(0,5)
const displayDateTime = (date:string,time?:string) => time ? `${date} ${time}` : `${date} · 未记录时分`
const monthDate=(month:string,startDay=17)=>month===billingMonthForDate(new Date(),startDay)?new Date():billingRange(month,startDay).end
const dateKey=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const uid = () => crypto.randomUUID()
const validAmount = (value: string) => Number.isFinite(+value) && +value > 0 && +value <= 100000000 && /^\d+(\.\d{1,2})?$/.test(value)
type MoreView = 'menu'|'books'|'income'|'wishes'|'shopping'|'budgets'|'book-mode'|'categories'|'trash'|'settings'|'home-cards'|'updates'|'subscriptions'

export default function App() {
  const [workspace,setWorkspace] = useState<LedgerWorkspace>(loadWorkspace)
  const activeBook=workspace.books.find(book=>book.id===workspace.activeBookId)||workspace.books[0]
  const ledger=activeBook.ledger
  const [selectedMonth,setSelectedMonth] = useState(()=>billingMonthForDate(new Date(),ledger.billingStartDay))
  const [tab, setTab] = useState<'home'|'records'|'analysis'|'more'>('home')
  const [recordDate,setRecordDate]=useState<string|null>(null)
  const [moreView,setMoreView] = useState<MoreView>('menu')
  const [modal, setModal] = useState<'transaction'|'wish'|'income'|null>(null)
  const [showCalculation,setShowCalculation] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [editingIncome,setEditingIncome] = useState<Income|null>(null)
  const [editingWish,setEditingWish] = useState<Wish|null>(null)
  const [subscriptionDraft, setSubscriptionDraft] = useState<Subscription | null>(null)
  const [resetBackup, setResetBackup] = useState<Ledger | null>(null)
  const persist=(next:LedgerWorkspace)=>{setWorkspace(next);saveWorkspace(next)}
  const update = (next: Ledger) => {
    if (next.billingStartDay !== ledger.billingStartDay) setSelectedMonth(billingMonthForDate(new Date(), next.billingStartDay))
    persist({...workspace,books:workspace.books.map(book=>book.id===activeBook.id?{...book,ledger:normalizeLedger({...next,updatedAt:new Date().toISOString()})}:book)})
  }
  const trashItem=(kind:TrashKind,label:string,data:unknown,nextLedger:Ledger)=>{
    const entry:TrashEntry={id:uid(),bookId:activeBook.id,kind,label,deletedAt:new Date().toISOString(),data}
    persist({...workspace,books:workspace.books.map(book=>book.id===activeBook.id?{...book,ledger:nextLedger}:book),trash:[entry,...workspace.trash]})
  }
  const subscriptions = ledger.subscriptions ?? []
  const pinned = ledger.pinnedCategories ?? []
  const entryCategories = {
    quick: quickCategories(ledger),
    pinned,
    onPin: (choice: CategoryChoice) => update({...ledger, pinnedCategories: pinned.some(item=>sameCategory(item,choice))
      ? pinned.filter(item=>!sameCategory(item,choice)) : [...pinned,choice]}),
    onAddCategory: ({group, category}: CategoryChoice) => update({...ledger, categoryGroups:
      categoryGroups(ledger).map(item=>item.name===group&&!item.children.includes(category)
        ? {...item,children:[...item.children,category]} : item)}),
  }
  const editSubscriptionFor = (item: Transaction) => setSubscriptionDraft(
    subscriptions.find(subscription=>subscription.transactionId===item.id)
    ?? {...newSubscription(),name:item.title,transactionId:item.id})
  const referenceDate=useMemo(()=>monthDate(selectedMonth,ledger.billingStartDay),[selectedMonth,ledger.billingStartDay])
  const selectedDate=dateKey(referenceDate)
  const stats = useMemo(() => calc(ledger,referenceDate,selectedMonth), [ledger,referenceDate,selectedMonth])
  const deleteTransaction = (id: string) => {
    const item=ledger.transactions.find(x=>x.id===id)
    if(item)trashItem('transaction',item.title,item,{...ledger,transactions:ledger.transactions.filter(x=>x.id!==id)})
  }
  const resetData = () => {
    setResetBackup(ledger)
    update(structuredClone(initialLedger))
  }
  const undoReset = () => {
    if (!resetBackup) return
    update(resetBackup)
    setResetBackup(null)
  }
  const buyWish = (id: string) => {
    const wish = ledger.wishes.find(x => x.id === id)
    if (!wish) return
    update({ ...ledger, wishes: ledger.wishes.filter(x => x.id !== id), transactions: [{ id: uid(), title: wish.title, amount: wish.amount, category: '愿望', date: selectedDate, time: currentTime(), source: 'wish', budgetImpact: wish.source === 'budget' }, ...ledger.transactions] })
  }
  const exportBackup=()=>{
    const blob=new Blob([JSON.stringify({name:activeBook.name,exportedAt:new Date().toISOString(),ledger},null,2)],{type:'application/json'})
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a');link.href=url;link.download=`消费边界_${activeBook.name.replace(/[\\/:*?"<>|]/g,'_')}_${today}.json`;document.body.append(link);link.click();link.remove()
    window.setTimeout(()=>URL.revokeObjectURL(url),60000)
  }
  const switchBook=(id:string)=>{const book=workspace.books.find(item=>item.id===id);if(!book)return;setResetBackup(null);persist({...workspace,activeBookId:id});setSelectedMonth(billingMonthForDate(new Date(),book.ledger.billingStartDay));setTab('home');setMoreView('menu')}
  const createBook=(name:string,copy:boolean,seed?:Ledger)=>{
    const book:LedgerBook={id:uid(),name,ledger:seed?normalizeLedger(seed):copy?structuredClone(ledger):normalizeLedger(structuredClone(initialLedger))}
    setResetBackup(null)
    persist({...workspace,books:[...workspace.books,book],activeBookId:book.id});setSelectedMonth(billingMonthForDate(new Date(),book.ledger.billingStartDay));setTab('home');setMoreView('menu')
  }
  const renameBook=(id:string,name:string)=>persist({...workspace,books:workspace.books.map(book=>book.id===id?{...book,name}:book)})
  const deleteBook=(id:string)=>{
    if(workspace.books.length<=1)return
    const book=workspace.books.find(item=>item.id===id);if(!book)return
    const books=workspace.books.filter(item=>item.id!==id)
    setResetBackup(null)
    const entry:TrashEntry={id:uid(),bookId:id,kind:'book',label:book.name,deletedAt:new Date().toISOString(),data:book}
    persist({...workspace,books,activeBookId:workspace.activeBookId===id?books[0].id:workspace.activeBookId,trash:[entry,...workspace.trash]})
    if(workspace.activeBookId===id)setSelectedMonth(billingMonthForDate(new Date(),books[0].ledger.billingStartDay))
  }
  const restoreTrash=(entry:TrashEntry)=>{
    if(entry.kind==='book'){
      const book=entry.data as LedgerBook
      persist({...workspace,books:workspace.books.some(item=>item.id===book.id)?workspace.books:[...workspace.books,book],trash:workspace.trash.filter(item=>item.id!==entry.id)})
      return
    }
    const book=workspace.books.find(item=>item.id===entry.bookId)
    if(!book)return
    const base=book.ledger
    let restored=base
    if(entry.kind==='transaction')restored={...base,transactions:[entry.data as Transaction,...base.transactions]}
    if(entry.kind==='subscription')restored={...base,subscriptions:[entry.data as Subscription,...(base.subscriptions??[])]}
    if(entry.kind==='income')restored={...base,incomes:[entry.data as Income,...(base.incomes||[])]}
    if(entry.kind==='offLedgerExpense')restored={...base,offLedgerExpenses:[entry.data as OffLedgerExpense,...(base.offLedgerExpenses||[])]}
    if(entry.kind==='shopping')restored={...base,shoppingItems:[entry.data as ShoppingItem,...(base.shoppingItems||[])]}
    if(entry.kind==='wish')restored={...base,wishes:[entry.data as Wish,...base.wishes]}
    if(entry.kind==='budget')restored=withBudgets(base,[...(base.budgets||[]),entry.data as BudgetAllocation])
    if(entry.kind==='categoryGroup')restored={...base,categoryGroups:[...(base.categoryGroups||[]),entry.data as CategoryGroup]}
    if(entry.kind==='categoryChild'){
      const child=entry.data as {groupName:string;childName:string}
      restored={...base,categoryGroups:categoryGroups(base).map(group=>group.name===child.groupName&&!group.children.includes(child.childName)?{...group,children:[...group.children,child.childName]}:group)}
    }
    if(entry.kind==='reset')restored=entry.data as Ledger
    persist({...workspace,books:workspace.books.map(item=>item.id===book.id?{...item,ledger:normalizeLedger(restored)}:item),trash:workspace.trash.filter(item=>item.id!==entry.id)})
  }
  const display=ledger.display||defaultDisplay
  useEffect(()=>{
    const system=window.matchMedia('(prefers-color-scheme: dark)')
    const apply=()=>{
      const dark=display.theme==='dark'||(display.theme!=='light'&&system.matches)
      document.documentElement.dataset.theme=dark?'dark':'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#141523':'#f5f6fc')
    }
    apply()
    system.addEventListener('change',apply)
    return ()=>system.removeEventListener('change',apply)
  },[display.theme])
  const [bookPicker,setBookPicker]=useState(false)
  const subpage=tab==='more'&&moreView!=='menu'
  const [privateMode,setPrivateMode]=useState(false)
  useEffect(()=>{window.scrollTo(0,0)},[tab,moreView,recordDate])
  const monthLabel=`${selectedMonth.slice(0,4)} 年 ${Number(selectedMonth.slice(5,7))} 月`
  const accountRange=billingRange(selectedMonth,ledger.billingStartDay)
  const monthTransactions=ledger.transactions.filter(item=>item.date>=accountRange.startKey&&item.date<=accountRange.endKey)
  return <CategoryContext.Provider value={categoryGroups(ledger)}><DisplayContext.Provider value={display}><WorkCostContext.Provider value={workCostSettings(ledger)}><main data-update-safe={!resetBackup && !modal && (tab==='home' || (tab==='more' && moreView==='menu'))} className={`app font-${display.font}`}>
    {!subpage&&tab!=='more'&&<header>
      <button className="book-trigger" onClick={()=>setBookPicker(true)} aria-label={'切换账本，当前'+activeBook.name}>
        <span className="book-symbol"><WalletCards size={21}/></span><span>{activeBook.name}</span><ChevronDown size={15}/>
      </button>
      <div className="header-actions">
        {tab==='home'&&<button className="mask-toggle" aria-label={privateMode?'显示首页金额':'隐藏首页金额'} aria-pressed={privateMode} onClick={()=>setPrivateMode(!privateMode)}>{privateMode?<EyeOff size={18}/>:<Eye size={18}/>}</button>}
        <MonthPicker selectedMonth={selectedMonth} label={monthLabel} startDay={ledger.billingStartDay||17} onChange={month=>{setSelectedMonth(month);setRecordDate(null)}}/>
      </div>
    </header>}
    {bookPicker&&<Modal title="切换账本" autoFocus={false} close={()=>setBookPicker(false)}>
      <div className="switch-books">{workspace.books.map(book=><button type="button" key={book.id} onClick={()=>{setBookPicker(false);if(book.id!==activeBook.id)switchBook(book.id)}}>
        <BookOpen size={20}/><span>{book.name}</span>{book.id===activeBook.id&&<Check size={19}/>}
      </button>)}</div>
      <button type="button" className="link-action" onClick={()=>{setBookPicker(false);setTab('more');setMoreView('books')}}>管理账本<ChevronRight size={17}/></button>
    </Modal>}
    {tab==='home'&&<UpdateNotice/>}
    <section className={subpage?'content subpage':privateMode&&tab==='home'?'content discreet':'content'}>
      {tab==='analysis'&&<Analysis key={activeBook.id+selectedMonth} items={monthTransactions} income={stats.income} start={accountRange.startKey} end={accountRange.endKey} onEdit={setEditingTransaction} onSubscription={editSubscriptionFor} onDelete={deleteTransaction}/>}
      {tab === 'home' && <HomePage stats={stats} ledger={ledger} referenceDate={referenceDate} selectedMonth={selectedMonth} onDisplayChange={changes=>update({...ledger,...changes})} onShowCalculation={()=>setShowCalculation(true)} onDateSelect={date=>{setRecordDate(date);setTab('records')}} />}
      {tab === 'records' && <Records key={activeBook.id+selectedMonth} selectedDate={recordDate} onClearDate={()=>setRecordDate(null)} items={ledger.transactions} monthItems={monthTransactions} onDelete={deleteTransaction} onEdit={setEditingTransaction} onSubscription={editSubscriptionFor} />}
      {tab === 'more' && (moreView==='menu'?<MoreMenu onSelect={setMoreView}/>:<>
        <button type="button" className="more-back" aria-label="返回更多" onClick={()=>setMoreView('menu')}><ChevronLeft size={22}/></button>
        {moreView==='subscriptions' && <SubscriptionsPage items={subscriptions} transactions={ledger.transactions} onEdit={setSubscriptionDraft} onDelete={item=>trashItem('subscription',item.name,item,{...ledger,subscriptions:subscriptions.filter(existing=>existing.id!==item.id)})}/>}
        {moreView==='updates'&&<Page title="关于"><About/></Page>}
        {moreView==='home-cards'&&<HomeCardSettings ledger={ledger} onDisplayChange={changes=>update({...ledger,...changes})}/>}
        {moreView==='books'&&<BooksPage workspace={workspace} onSwitch={switchBook} onCreate={createBook} onRename={renameBook} onDelete={deleteBook}/>}
        {moreView==='shopping'&&<ShoppingPage items={ledger.shoppingItems||[]} onSave={items=>update({...ledger,shoppingItems:items})} onDelete={item=>trashItem('shopping',item.title,item,{...ledger,shoppingItems:(ledger.shoppingItems||[]).filter(value=>value.id!==item.id)})}/>}
        {moreView==='wishes'&&<Wishes ledger={ledger} stats={stats} onAdd={() => setModal('wish')} onBuy={buyWish} onEdit={wish=>setEditingWish(wish)} onDelete={wish=>trashItem('wish',wish.title,wish,{...ledger,wishes:ledger.wishes.filter(item=>item.id!==wish.id)})}/>}
        {moreView==='income'&&<CashflowPage onMonth={setSelectedMonth} ledger={ledger} selectedMonth={selectedMonth} onAddIncome={()=>setModal('income')} onSaveOffLedgerExpense={item=>{const list=ledger.offLedgerExpenses||[];update({...ledger,offLedgerExpenses:list.some(value=>value.id===item.id)?list.map(value=>value.id===item.id?item:value):[item,...list]})}} onEditIncome={setEditingIncome} onDeleteIncome={income=>trashItem('income',income.title,income,{...ledger,incomes:(ledger.incomes||[]).filter(item=>item.id!==income.id)})} onDeleteOffLedgerExpense={item=>trashItem('offLedgerExpense',item.title,item,{...ledger,offLedgerExpenses:(ledger.offLedgerExpenses||[]).filter(value=>value.id!==item.id)})}/>}
        {moreView==='budgets'&&<BudgetSettings ledger={ledger} update={update} onDelete={budget=>trashItem('budget',budget.name,budget,withBudgets(ledger,(ledger.budgets||[]).filter(item=>item.id!==budget.id)))}/>}
        {moreView==='book-mode'&&<BookModeSettings ledger={ledger} update={update}/>}
        {moreView==='categories'&&<CategorySettings ledger={ledger} update={update} onTrash={(kind,label,data,next)=>trashItem(kind,label,data,next)}/>}
        {moreView==='trash'&&<TrashPage entries={workspace.trash} books={workspace.books} onRestore={restoreTrash} onDelete={id=>persist({...workspace,trash:workspace.trash.filter(item=>item.id!==id)})} onClear={()=>persist({...workspace,trash:[]})}/>}
        {moreView==='settings'&&<SettingsPage workspace={workspace} onRestoreWorkspace={next=>{persist(next);setRecordDate(null);setSelectedMonth(billingMonthForDate(new Date(),next.books.find(book=>book.id===next.activeBookId)!.ledger.billingStartDay))}} ledger={ledger} update={update} onReset={resetData} onExportBackup={exportBackup} onUndoReset={undoReset} canUndoReset={!!resetBackup}/>}
      </>)}
    </section>
    <nav aria-label="主导航">
      <div className="nav-tabs">
        {([['home', Home, '首页'], ['records', ReceiptText, '账目'], ['analysis', ChartPie, '统计'], ['more', LayoutGrid, '更多']] as const).map(([id, Icon, name]) => <button key={id} aria-current={tab===id?'page':undefined} className={tab === id ? 'active' : ''} onClick={() => {window.scrollTo(0,0);setTab(id);if(id==='records')setRecordDate(null);if(id==='more')setMoreView('menu')}}><Icon size={20}/><span>{name}</span></button>)}
      </div>
      <button className="nav-add" aria-label="记一笔" onClick={() => setModal('transaction')}><Plus size={33}/></button>
    </nav>
    {modal === 'transaction' && <TransactionForm {...entryCategories} groups={categoryGroups(ledger)} budgets={budgetSummary(ledger).allocations} mealTimes={ledger.mealTimes} close={() => setModal(null)} save={(x) => update({ ...ledger, transactions: [x, ...ledger.transactions] })}/>}
    {subscriptionDraft && <SubscriptionForm item={subscriptionDraft} linked={ledger.transactions.find(item=>item.id===subscriptionDraft.transactionId)} close={()=>setSubscriptionDraft(null)} save={item=>{
      update({...ledger, subscriptions:subscriptions.some(existing=>existing.id===item.id)
        ? subscriptions.map(existing=>existing.id===item.id?item:existing) : [...subscriptions,item]})
      setSubscriptionDraft(null)
    }}/>}
    {editingTransaction && <TransactionForm {...entryCategories}
      groups={categoryGroups(ledger)} budgets={budgetSummary(ledger).allocations} mealTimes={ledger.mealTimes} initial={editingTransaction}
      close={() => setEditingTransaction(null)}
      save={(x) => { update({ ...ledger, transactions: ledger.transactions.map(item => item.id === x.id ? x : item) }); setEditingTransaction(null) }}
    />}
    {modal === 'wish' && <WishForm close={() => setModal(null)} add={(x) => update({ ...ledger, wishes: [x, ...ledger.wishes] })}/>}
    {editingWish&&<WishForm initial={editingWish} close={()=>setEditingWish(null)} add={wish=>{update({...ledger,wishes:ledger.wishes.map(item=>item.id===wish.id?wish:item)});setEditingWish(null)}}/>}
    {modal === 'income' && <IncomeForm close={() => setModal(null)} save={(x) => update({...ledger,incomes:[...(ledger.incomes||[]),x]})}/>}
    {editingIncome&&<IncomeForm initial={editingIncome} close={()=>setEditingIncome(null)} save={income=>{update({...ledger,incomes:(ledger.incomes||[]).map(item=>item.id===income.id?income:item)});setEditingIncome(null)}}/>}
    {showCalculation && <Modal title="本月弹性余额 · 计算明细" close={()=>setShowCalculation(false)}><div className="calculation-lines">
      <div><span>饮食支出</span><b><Money value={stats.mealSpent}/></b></div>
      <div><span>饮食剩余</span><b><Money value={stats.mealRemaining}/></b></div>
      <div><span>月生活预算</span><b><Money value={ledger.monthlyBudget}/></b></div>
      {budgetSummary(ledger).allocations.map(item=><div key={item.id}><span>预留{item.name}</span><b>− <Money value={item.amount}/></b></div>)}
      <div><span>剩余预算</span><b><Money value={stats.flexibleBase}/></b></div>
      <div><span>从剩余预算扣除的支出</span><b>− <Money value={stats.otherSpent}/></b></div>
      <div className="calculation-total"><span>弹性余额</span><b><Money value={stats.available}/></b></div>
    </div><p className="calculation-help">月生活预算减去各项预留后得到剩余预算，再扣除本账期从剩余预算支付的支出。收入和未购买的愿望不参与这一数字。</p></Modal>}
  </main></WorkCostContext.Provider></DisplayContext.Provider></CategoryContext.Provider>
}

function MonthPicker({selectedMonth,label,startDay,onChange}:{selectedMonth:string;label:string;startDay:number;onChange:(month:string)=>void}) {
  const [open,setOpen]=useState(false)
  const picker=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!open)return
    const outside=(event:PointerEvent)=>{if(!picker.current?.contains(event.target as Node))setOpen(false)}
    document.addEventListener('pointerdown',outside)
    return ()=>document.removeEventListener('pointerdown',outside)
  },[open])
  const [year,setYear]=useState(+selectedMonth.slice(0,4))
  const range=billingRange(selectedMonth,startDay)
  return <div ref={picker} className="month-picker-wrap"><button type="button" className="month-picker" aria-expanded={open} onClick={()=>{setYear(+selectedMonth.slice(0,4));setOpen(!open)}}><CalendarDays size={16}/><span>{label.replaceAll(' ','')}</span></button>{open&&<div className="month-calendar"><div className="month-calendar-head"><button type="button" onClick={()=>setYear(year-1)}>‹</button><b>{year} 年</b><button type="button" onClick={()=>setYear(year+1)}>›</button></div><div className="month-grid">{Array.from({length:12},(_,index)=>{const month=`${year}-${String(index+1).padStart(2,'0')}`;return <button type="button" key={month} className={month===selectedMonth?'active':''} onClick={()=>{onChange(month);setOpen(false)}}>{index+1} 月</button>})}</div><small>当前账期 {range.startKey} 至 {range.endKey}</small></div>}</div>
}
function MoreMenu({onSelect}:{onSelect:(view:MoreView)=>void}) {
  const sections:[string,...[MoreView,string,typeof Home][]][]=[
    ['日常',['income','收支明细',ArrowLeftRight],['subscriptions','订阅管理',RefreshCcw],['shopping','购物清单',ShoppingBag],['wishes','愿望清单',Heart]],
    ['账本',['books','账本管理',BookOpen],['budgets','预算管理',Landmark],['categories','分类管理',Tags],['book-mode','账本规则',Layers]],
    ['应用',['home-cards','首页卡片',SquareStack],['settings','偏好与数据',SlidersHorizontal],['trash','回收站',Trash2],['updates','关于',CircleHelp]]
  ]
  return <>
    <div className="page-title"><h1>更多</h1><AppUpdate compact/></div>
    <div className="menu-sections">{sections.map(([name,...links])=><section key={name}>
      <h2>{name}</h2><div>{links.map(([id,title,Icon])=><button key={id} onClick={()=>onSelect(id)}>
        <Icon size={21}/><span>{title}</span><ChevronRight size={15}/>
      </button>)}</div></section>)}</div>
  </>
}
function BooksPage({workspace,onSwitch,onCreate,onRename,onDelete}:{workspace:LedgerWorkspace;onSwitch:(id:string)=>void;onCreate:(name:string,copy:boolean,seed?:Ledger)=>void;onRename:(id:string,name:string)=>void;onDelete:(id:string)=>void}) {
  const [name,setName]=useState('')
  const [copy,setCopy]=useState(false)
  const [editing,setEditing]=useState<string|null>(null)
  const [draft,setDraft]=useState('')
  const [creating,setCreating]=useState(false)
  const [sampleBusy,setSampleBusy]=useState(false)
  const [sampleNotice,setSampleNotice]=useState('')
  const createSample=async()=>{
    setSampleBusy(true);setSampleNotice('')
    try {
      const readXlsxFile=(await import('read-excel-file/browser')).default
      const response=await fetch(`${import.meta.env.BASE_URL}qianji-test-data.xlsx`)
      if(!response.ok)throw new Error('示例数据读取失败。')
      const raw=await readXlsxFile(await response.arrayBuffer())
      const parsed=parseQianJiRows(normalizeWorkbookRows(raw))
      const seed={...structuredClone(initialLedger),transactions:parsed.transactions.filter(item=>item.date>='2026-09-16')}
      const name=workspace.books.some(book=>book.name==='测试账本')?`测试账本 ${workspace.books.length+1}`:'测试账本'
      onCreate(name,false,seed)
    } catch(error) {setSampleNotice(error instanceof Error?error.message:'示例数据创建失败。')}
    finally {setSampleBusy(false)}
  }
  return <Page title="账本管理" action="新建账本" onAction={()=>setCreating(true)}>
    {creating&&<Modal title="创建账本" close={()=>setCreating(false)}>
      <div className="books-create"><label>账本名称<input value={name} maxLength={30} placeholder="例如：日常、旅行、测试" onChange={event=>setName(event.target.value)}/></label><label className="check"><input type="checkbox" checked={copy} onChange={event=>setCopy(event.target.checked)}/> 复制当前账本数据</label><div className="book-create-actions"><button type="button" className="primary" disabled={!name.trim()||workspace.books.some(book=>book.name===name.trim())} onClick={()=>{onCreate(name.trim(),copy);setName('')}}>创建并切换</button><button type="button" disabled={sampleBusy} onClick={()=>void createSample()}>{sampleBusy?'创建中…':'从示例数据创建测试账本'}</button></div>{sampleNotice&&<small role="alert">{sampleNotice}</small>}</div></Modal>}
    <div className="book-list">{workspace.books.map(book=><SwipeActions key={book.id} actionCount={2} actions={<><button className="swipe-edit" onClick={()=>{setEditing(book.id);setDraft(book.name)}}><Pencil size={17}/><span>重命名</span></button><button className="swipe-delete" disabled={workspace.books.length===1} onClick={()=>onDelete(book.id)}><Trash2 size={18}/><span>删除</span></button></>}><div className="panel book-row"><span className="book-symbol"><BookOpen size={19}/></span><div><b>{book.name}</b><small>{book.ledger.transactions.length} 笔支出 · {(book.ledger.incomes||[]).length} 笔收入</small></div><button type="button" aria-pressed={book.id===workspace.activeBookId} className={book.id===workspace.activeBookId?'book-active':''} onClick={()=>onSwitch(book.id)}>{book.id===workspace.activeBookId?'当前账本':'切换'}</button></div></SwipeActions>)}</div>{editing&&<Modal title="重命名账本" close={()=>setEditing(null)}><label>账本名称<input autoFocus value={draft} maxLength={30} onChange={event=>setDraft(event.target.value)}/></label><button type="button" className="submit" disabled={!draft.trim()||workspace.books.some(book=>book.name===draft.trim()&&book.id!==editing)} onClick={()=>{onRename(editing,draft.trim());setEditing(null)}}>保存名称</button></Modal>}</Page>
}
function TrashPage({entries,books,onRestore,onDelete,onClear}:{entries:TrashEntry[];books:LedgerBook[];onRestore:(entry:TrashEntry)=>void;onDelete:(id:string)=>void;onClear:()=>void}) {
  const kinds:Record<TrashKind,string>={transaction:'支出',subscription:'订阅',income:'收入',offLedgerExpense:'账外支出',wish:'愿望',shopping:'购物清单',budget:'预算',categoryGroup:'分类大类',categoryChild:'分类小类',book:'账本',reset:'重置备份'}
  return <Page title="回收站" action={entries.length?"一键清空":undefined} onAction={()=>{if(window.confirm("彻底清空回收站？清空后无法恢复。"))onClear()}}><p className="description">删除的项目在本设备保留 30 天，到期自动清理。恢复后回到原账本。</p><div className="records-panel">{entries.length?entries.map(entry=><SwipeActions key={entry.id} actionCount={2} actions={<><button className="swipe-pay" disabled={entry.kind!=='book'&&!books.some(book=>book.id===entry.bookId)} onClick={()=>onRestore(entry)}><RotateCcw size={17}/><span>恢复</span></button><button className="swipe-delete" onClick={()=>{if(window.confirm(`彻底删除“${entry.label}”？删除后无法恢复。`))onDelete(entry.id)}}><Trash2 size={17}/><span>彻底删除</span></button></>}><div className="panel line trash-row"><div><b>{entry.label}</b><small>{kinds[entry.kind]} · {books.find(book=>book.id===entry.bookId)?.name||'已删除账本'} · {entry.deletedAt.slice(0,10)}</small></div><span>30 天内可恢复</span></div></SwipeActions>):<div className="panel"><Empty text="垃圾桶是空的。"/></div>}</div></Page>
}
function CashflowPage({ledger,selectedMonth,onMonth,onAddIncome,onSaveOffLedgerExpense,onEditIncome,onDeleteIncome,onDeleteOffLedgerExpense}:{onMonth:(month:string)=>void;ledger:Ledger;selectedMonth:string;onAddIncome:()=>void;onSaveOffLedgerExpense:(expense:OffLedgerExpense)=>void;onEditIncome:(income:Income)=>void;onDeleteIncome:(income:Income)=>void;onDeleteOffLedgerExpense:(expense:OffLedgerExpense)=>void}) {
  const range=billingRange(selectedMonth,ledger.billingStartDay)
  const allIncomes=ledger.incomes||[]
  const allOffLedgerExpenses=ledger.offLedgerExpenses||[]
  const incomes=allIncomes.filter(item=>item.date>=range.startKey&&item.date<=range.endKey).sort((a,b)=>`${b.date} ${b.time||''}`.localeCompare(`${a.date} ${a.time||''}`))
  const offLedgerExpenses=allOffLedgerExpenses.filter(item=>item.date<=range.endKey&&(item.endDate||item.date)>=range.startKey).sort((a,b)=>b.date.localeCompare(a.date))
  const incomeTotal=allIncomes.reduce((total,item)=>total+item.amount,0)
  const regularExpenseTotal=ledger.transactions.reduce((total,item)=>total+item.amount,0)
  const offLedgerExpenseTotal=allOffLedgerExpenses.reduce((total,item)=>total+item.amount,0)
  const expenseTotal=regularExpenseTotal+offLedgerExpenseTotal
  const remaining=incomeTotal-expenseTotal
  const [expenseDraft,setExpenseDraft]=useState<OffLedgerExpense|null|false>(false)
  return <>
    <div className="page-title cashflow-title"><h1>收支明细</h1><MonthPicker selectedMonth={selectedMonth} startDay={ledger.billingStartDay||17} label={selectedMonth.replace('-', ' 年 ')+' 月'} onChange={onMonth}/></div>
    <section className="cash-summary">
      <small>累计结余</small><strong><Money value={remaining}/></strong>
      <div><span>总收入<b><Money value={incomeTotal}/></b></span><span>总支出<b><Money value={expenseTotal}/></b></span></div>
      <small>账本支出 <Money value={regularExpenseTotal}/> · 账外估算 <Money value={offLedgerExpenseTotal}/></small>
    </section>
    <div className="cashflow-actions"><button type="button" onClick={onAddIncome}><ArrowDownLeft size={18}/>记收入</button><button type="button" onClick={()=>setExpenseDraft(null)}><ArrowUpRight size={18}/>记账外支出</button></div>
    <div className="cashflow-counts"><span>本账期</span><span>{range.startKey} — {range.endKey}</span></div>
    <section className="cashflow-section"><div className="cashflow-section-title"><h2>收入记录</h2><small>{incomes.length} 笔</small></div><div className="records-panel cashflow-records">{incomes.length?incomes.map(item=><SwipeActions key={item.id} actionCount={2} actions={<><button className="swipe-edit" onClick={()=>onEditIncome(item)}><Pencil size={17}/><span>编辑</span></button><button className="swipe-delete" onClick={()=>onDeleteIncome(item)}><Trash2 size={18}/><span>删除</span></button></>}><div className="panel line income-row cashflow-row cashflow-income"><div><b>{item.title}</b><small><span className="cashflow-kind">收入</span>{item.category||'工资'} · {displayDateTime(item.date,item.time)}</small></div><strong>+<Money value={item.amount}/></strong></div></SwipeActions>):<div className="panel cashflow-empty"><Empty text="本账期还没有收入记录。"/></div>}</div></section>
    <section className="cashflow-section"><div className="cashflow-section-title"><div><h2>账外估算支出</h2><small>独立于日常账目，不计入预算与支出图表</small></div><small>{offLedgerExpenses.length} 笔</small></div><div className="records-panel cashflow-records">{offLedgerExpenses.length?offLedgerExpenses.map(item=><SwipeActions key={item.id} actionCount={2} actions={<><button className="swipe-edit" onClick={()=>setExpenseDraft(item)}><Pencil size={17}/><span>编辑</span></button><button className="swipe-delete" onClick={()=>onDeleteOffLedgerExpense(item)}><Trash2 size={18}/><span>删除</span></button></>}><div className="panel line income-row cashflow-row cashflow-expense"><div><b>{item.title}</b><small><span className="cashflow-kind">账外 · {item.category||'其他'}</span>{item.endDate&&item.endDate!==item.date?`${item.date} 至 ${item.endDate} · 估算期间`:item.date}{item.note?` · ${item.note}`:''}</small></div><div className="expense-value"><strong>−<Money value={item.amount}/></strong><WorkCost amount={item.amount} date={item.date}/></div></div></SwipeActions>):<div className="panel cashflow-empty"><Empty text="没有账外估算支出。"/></div>}</div></section>
    {expenseDraft!==false&&<OffLedgerExpenseForm initial={expenseDraft||undefined} categories={['其他',...categoryGroups(ledger).flatMap(group=>[group.name,...group.children])]} close={()=>setExpenseDraft(false)} save={item=>{onSaveOffLedgerExpense(item);setExpenseDraft(false)}}/>}
  </>
}
function BudgetSettings({ledger,update,onDelete}:{ledger:Ledger;update:(ledger:Ledger)=>void;onDelete:(budget:BudgetAllocation)=>void}) {
  const summary=budgetSummary(ledger)
  const [totalDraft,setTotalDraft]=useState<string|null>(null)
  const colors=['#7666e9','#41b8a2','#ef9967','#e94f86','#7092e4']
  const [poolEditing,setPoolEditing]=useState<BudgetAllocation|null>(null)
  const [editing,setEditing]=useState<BudgetAllocation|null>(null)
  const [adding,setAdding]=useState(false)
  const [name,setName]=useState('')
  const [amount,setAmount]=useState('')
  const open=(item?:BudgetAllocation)=>{setEditing(item||null);setAdding(true);setName(item?.name||'');setAmount(item?String(item.amount):'')}
  const saveBudget=()=>{
    if(!name.trim()||!/^\d+(\.\d{1,2})?$/.test(amount))return
    const item:BudgetAllocation=editing?{...editing,name:name.trim(),amount:+amount}:{id:uid(),name:name.trim(),amount:+amount,kind:'custom'}
    const next=editing?summary.allocations.map(current=>current.id===editing.id?item:current):[...summary.allocations,item]
    update(withBudgets(ledger,next));setAdding(false)
  }
  return <Page title="预算管理" action="添加预算" onAction={()=>open()}><section className="budget-summary">
      <button onClick={()=>setTotalDraft(String(ledger.monthlyBudget))}><span>月生活预算 <Pencil size={14}/></span><strong><Money value={ledger.monthlyBudget}/></strong></button>
      <div className="allocation-bar">{summary.allocations.map((item,i)=><span key={item.id} style={{width:item.amount/Math.max(1,ledger.monthlyBudget,summary.reserved)*100+'%',background:colors[i%colors.length]}}/>)}</div>
      <div className="budget-numbers"><span>已预留 <Money value={summary.reserved}/></span><span>剩余 <Money value={summary.remaining}/></span></div>
    </section>
    {totalDraft!==null&&<Modal title="月生活预算" close={()=>setTotalDraft(null)}>
      <label>每月金额<input value={totalDraft} inputMode="decimal" onChange={e=>setTotalDraft(e.target.value)}/></label>
      <button type="button" className="submit" disabled={!validAmount(totalDraft)&&!/^0(\.0{1,2})?$/.test(totalDraft)} onClick={()=>{update({...ledger,monthlyBudget:Number(totalDraft)});setTotalDraft(null)}}>保存</button>
    </Modal>}
    <div className="records-panel budget-list">{summary.allocations.map((item,i)=><SwipeActions key={item.id} actionCount={3} actions={<><button className="swipe-edit" onClick={()=>open(item)}><Pencil size={17}/><span>编辑</span></button><button className="swipe-pay" onClick={()=>setPoolEditing(item)}><Plus size={17}/><span>动态池</span></button><button className="swipe-delete" disabled={item.kind==='meal'} onClick={()=>onDelete(item)}><Trash2 size={18}/><span>删除</span></button></>}><div className="panel line budget-row"><button className="budget-open" onClick={()=>open(item)}><i style={{background:colors[i%colors.length]}}/><span><b>{item.name}</b><small>{ledger.monthlyBudget?'占月预算 '+(100*item.amount/ledger.monthlyBudget).toFixed(1)+'%':'已预留'}</small></span></button><div className="budget-pool-amount"><strong><Money value={item.amount}/></strong>{item.pool?.enabled&&<small>＋ <Money value={item.pool.amount}/> 动态池<br/>合计 <Money value={item.amount+item.pool.amount}/> · 剩余 <Money value={budgetPool(ledger,item)?.remaining??0}/></small>}</div></div></SwipeActions>)}</div>{summary.remaining<0&&<p className="budget-balance warning">预留已超过月生活预算，请调整金额。</p>}{poolEditing&&<Modal title={poolEditing.name+" · 动态池"} close={()=>setPoolEditing(null)}><BudgetPoolEditor budget={poolEditing} onSave={pool=>{update({...ledger,budgets:summary.allocations.map(item=>item.id===poolEditing.id?{...item,pool}:item)});setPoolEditing(null)}}/></Modal>}{adding&&<Modal title={editing?'编辑预算':'添加预算'} close={()=>setAdding(false)}><label>名称<input autoFocus value={name} maxLength={24} onChange={event=>setName(event.target.value)}/></label><label>每月金额<input type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={event=>setAmount(event.target.value)}/></label><button type="button" className="submit" disabled={!name.trim()||!/^\d+(\.\d{1,2})?$/.test(amount)||summary.allocations.some(item=>item.name===name.trim()&&item.id!==editing?.id)} onClick={saveBudget}>保存预算</button></Modal>}</Page>
}
function BookModeSettings({ledger,update}:{ledger:Ledger;update:(ledger:Ledger)=>void}) {
  const start=ledger.billingStartDay||17
  const currentCycle=billingRange(billingMonthForDate(new Date(),start),start)
  const automaticDaily=(ledger.mealBudget/currentCycle.days).toFixed(2)
  const [dailyDraft,setDailyDraft]=useState(String(ledger.fixedDailyAmount??automaticDaily))
  useEffect(()=>setDailyDraft(String(ledger.fixedDailyAmount??automaticDaily)),[ledger.fixedDailyAmount,automaticDaily])
  const saveDaily=()=>{
    const trimmed=dailyDraft.trim()
    if(!trimmed){setDailyDraft(automaticDaily);if(ledger.fixedDailyAmount!==undefined)update({...ledger,fixedDailyAmount:undefined});return}
    if(!/^\d+(\.\d{1,2})?$/.test(trimmed)||+trimmed>100000000){setDailyDraft(String(ledger.fixedDailyAmount??automaticDaily));return}
    if(ledger.fixedDailyAmount===undefined&&trimmed===automaticDaily)return
    if(+trimmed!==ledger.fixedDailyAmount)update({...ledger,fixedDailyAmount:+trimmed})
  }
  return <Page title="账本规则"><section className="panel settings"><div className="mode-card"><b>饮食日额模式</b><div className="mode-options segments"><button type="button" className={ledger.mode==='fixed'?'active':''} onClick={()=>update({...ledger,mode:'fixed'})}>固定日额</button><button type="button" className={ledger.mode==='dynamic'?'active':''} onClick={()=>update({...ledger,mode:'dynamic'})}>动态均摊</button></div>{ledger.mode==='fixed'&&<><label>固定日额（元）<input type="number" min="0" max="100000000" step="0.01" inputMode="decimal" value={dailyDraft} onChange={event=>setDailyDraft(event.target.value)} onBlur={saveDaily} onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur()}}/></label><small>留空并离开输入框可恢复按本账期饮食预算均分；自定义金额会沿用到之后的账期。</small></>}</div><MealTimeSettings times={ledger.mealTimes} onSave={mealTimes=>update({...ledger,mealTimes})}/><div className="mode-card"><b>月账期</b><p>选择起始日，结束日自动设为下月前一天。</p><div className="cycle-day-grid">{Array.from({length:28},(_,index)=><button key={index+1} type="button" className={start===index+1?'active':''} onClick={()=>update({...ledger,billingStartDay:index+1})}>{index+1}</button>)}</div><small>当前：每月 {start} 日至{start===1?'当月最后一天':`次月 ${start-1} 日`}</small></div></section></Page>
}
function MealTimeSettings({times,onSave}:{times?:MealTimes;onSave:(times:MealTimes)=>void}) {
  const draft={...defaultMealTimes,...times}
  const [editing,setEditing]=useState<keyof MealTimes|null>(null)
  const [hour,setHour]=useState('')
  const [minute,setMinute]=useState('')

  const fields=([['breakfast','早餐'],['lunch','午餐'],['dinner','晚餐'],['supper','夜宵']] as const)
  const openEditor=(key:keyof MealTimes)=>{const [nextHour,nextMinute]=draft[key].split(':');setHour(nextHour);setMinute(nextMinute);setEditing(key)}
  const validPart=(value:string,max:number)=>/^\d{1,2}$/.test(value)&&Number(value)<=max
  const next=editing?{...draft,[editing]:hour.padStart(2,'0')+':'+minute.padStart(2,'0')}:draft
  const validEntry=validPart(hour,23)&&validPart(minute,59)
  const valid=validMealTimes(next)
  return <div className="mode-card"><b>默认餐别时间</b><small>选择开始时间，已记账目保持不变。</small><div className="meal-time-grid">{fields.map(([key,label])=><button type="button" className="meal-time-button" key={key} onClick={()=>openEditor(key)}><span>{label}</span><strong>{draft[key]}</strong><ChevronRight size={15}/></button>)}</div><div className="meal-time-actions"><button type="button" onClick={()=>onSave({...defaultMealTimes})}>恢复默认</button></div>{editing&&<Modal title={`设置${fields.find(([key])=>key===editing)?.[1]}开始时间`} close={()=>setEditing(null)}><div className="meal-time-inputs"><label>小时（0–23）<input autoFocus type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} value={hour} onChange={event=>setHour(event.target.value)}/></label><span aria-hidden="true">:</span><label>分钟（0–59）<input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} value={minute} onChange={event=>setMinute(event.target.value)}/></label></div>{validEntry&&!valid&&<small className="meal-time-error" role="alert">请按早餐、午餐、晚餐、夜宵的顺序设置开始时间。</small>}<button type="button" className="submit" disabled={!validEntry||!valid} onClick={()=>{onSave(next);setEditing(null)}}>保存时间</button></Modal>}</div>
}
function HomePage({ stats, ledger, referenceDate, selectedMonth, onDisplayChange, onShowCalculation, onDateSelect }: { stats: ReturnType<typeof calc>; ledger: Ledger; referenceDate:Date; selectedMonth:string; onDisplayChange:(changes:Partial<Ledger>)=>void; onShowCalculation:()=>void; onDateSelect:(date:string)=>void }) {
  const cards=ledger.homeCards??(ledger.homeFirstCard==='chart'?[{id:'chart',type:'spending' as const},{id:'balance',type:'balance' as const}]:[{id:'balance',type:'balance' as const},{id:'chart',type:'spending' as const}])
  const save=(next:HomeCard[])=>onDisplayChange({homeCards:next})
  const change=(id:string,changes:Partial<HomeCard>)=>save(cards.map(card=>card.id===id?{...card,...changes}:card))
  const [editingRest,setEditingRest]=useState<{id:string;part:RestPart}|null>(null)
  const render=(card:HomeCard)=>{
    if(card.type==='rest')return <SwipeActions className="rest-swipe" key={card.id} actionCount={1} actions={<button className="swipe-edit" onClick={()=>setEditingRest({id:card.id,part:'all'})}><Pencil size={17}/><span>整体设置</span></button>}><RestCard settings={card.rest} onAutoPunch={(date,punch)=>change(card.id,{rest:{...restSettings(card.rest),punches:{...card.rest?.punches,[date]:punch}}})} onEdit={part=>setEditingRest({id:card.id,part})}/></SwipeActions>
    if(card.type==='spending')return <SpendingPeriodCard onDateSelect={onDateSelect} key={card.id} initialCategory={card.category||'food'} onCategoryChange={category=>change(card.id,{category})} categoryBudgets={budgetSummary(ledger).allocations} period={card.period||ledger.spendingPeriod||'week'} setPeriod={period=>change(card.id,{period})} transactions={ledger.transactions} allocatedBudgetIds={new Set(budgetSummary(ledger).allocations.filter(item=>item.kind!=='meal').map(item=>item.id))} foodPattern={ledger.foodPattern} splitFoodAmounts={ledger.splitFoodAmounts} poolStats={budgetPool(ledger,budgetSummary(ledger).allocations.find(item=>item.kind==='meal'),referenceDate,selectedMonth)} dailyLimit={stats.mealDaily} billingRemaining={stats.mealRemaining} nextDaily={ledger.mode==='dynamic'&&selectedMonth===billingMonthForDate(new Date(),ledger.billingStartDay)?stats.nextMealDaily:null} monthlyBudget={ledger.monthlyBudget} otherBudget={budgetSummary(ledger).remaining} thresholds={ledger.chartThresholds} colors={ledger.chartColors} squareOpacity={ledger.chartSquareOpacity} referenceDate={referenceDate} selectedMonth={selectedMonth} billingStartDay={ledger.billingStartDay||17}/>
    const minimal=(card.balanceMode||ledger.homeBalanceMode)==='minimal'
    return <SwipeActions key={card.id} className="hero-swipe" actionCount={2} actions={<><button className={minimal?'selected':''} onClick={()=>change(card.id,{balanceMode:'minimal'})}>极简</button><button className={!minimal?'selected':''} onClick={()=>change(card.id,{balanceMode:'detail'})}>详细</button></>}><article className={minimal?'balance compact':'balance'} role="button" tabIndex={0} onClick={onShowCalculation}
        onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onShowCalculation()}}}>
      <div className="balance-sky">
        <Dusk/>
        <div className="sky-copy">
          <span>{minimal?'饮食剩余':'本月弹性余额'} <ArrowUpRight size={15}/></span>
          <strong className="sensitive" style={{fontSize:'clamp(21px, '+Math.min(10,85/yuan(minimal?stats.mealRemaining:stats.available,true).length)+'vw, 44px)'}}><Money value={minimal?stats.mealRemaining:stats.available}/></strong>
          <small className="sensitive">{minimal?<>饮食支出 <Money value={stats.mealSpent}/></>:<>生活预算 <Money value={ledger.monthlyBudget}/>　已预留 <Money value={budgetSummary(ledger).reserved}/></>}</small>
        </div>
      </div>
      {!minimal&&<div className="balance-metrics">
        <span>饮食支出<b className="sensitive"><Money value={stats.mealSpent}/></b></span>
        <span>饮食剩余<b className="sensitive"><Money value={stats.mealRemaining}/></b></span>
        <span>饮食外支出<b className="sensitive"><Money value={stats.nonMealSpent}/></b></span>
      </div>}
    </article></SwipeActions>
  }
  return <><div className="overview custom-home">{cards.map(render)}</div>{editingRest&&<Modal title={editingRest.part==='all'?'休息卡片 · 整体设置':editingRest.part==='payday'?'日期倒计时':editingRest.part==='week'?'每周期待日':editingRest.part==='event'?'期待日期' :editingRest.part==='work'?'打卡与工时':'月薪设置'} close={()=>setEditingRest(null)}><RestEditor part={editingRest.part} settings={cards.find(card=>card.id===editingRest.id)?.rest} onSave={rest=>{change(editingRest.id,{rest});setEditingRest(null)}}/></Modal>}{!cards.length&&<Empty text="请在更多 → 首页卡片中添加卡片。"/>}</>
}
function HomeCardSettings({ledger,onDisplayChange}:{ledger:Ledger;onDisplayChange:(changes:Partial<Ledger>)=>void}) {
  const [adding,setAdding]=useState(false)
  const [type,setType]=useState<HomeCard['type']>('spending')
  const [category,setCategory]=useState<SpendingCategory>('food')
  const cards=ledger.homeCards??(ledger.homeFirstCard==='chart'?[{id:'chart',type:'spending' as const},{id:'balance',type:'balance' as const}]:[{id:'balance',type:'balance' as const},{id:'chart',type:'spending' as const}])
  const save=(next:HomeCard[])=>onDisplayChange({homeCards:next})
  const [position,setPosition]=useState<number|null>(null)
  const list=useRef<HTMLDivElement>(null)
  const drag=useRef<{id:number;start:number;y:number;from:number;to:number;row:HTMLElement;active:boolean}|null>(null)
  const move=(from:number,to:number)=>{
    if(from!==to){
      const next=[...cards]
      next.splice(to,0,...next.splice(from,1))
      save(next)
    }
    setPosition(null)
  }
  const startDrag=(event:React.PointerEvent<HTMLButtonElement>,from:number)=>{
    const row=event.currentTarget.closest<HTMLElement>('.swipe-shell')
    if(!row||!event.isPrimary||event.button!==0||row.classList.contains('open'))return
    event.currentTarget.setPointerCapture(event.pointerId)
    const start=event.clientY+window.scrollY
    drag.current={id:event.pointerId,start,y:event.clientY,from,to:from,row,active:false}
  }
  const dragMove=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const d=drag.current
    if(!d||d.id!==event.pointerId||!list.current)return
    if(!d.active&&Math.abs(event.clientY-d.y)<5)return
    d.active=true
    d.row.classList.add('sorting')
    if(event.clientY>window.innerHeight-96)window.scrollBy(0,12)
    else if(event.clientY<70)window.scrollBy(0,-12)
    const offset=event.clientY+window.scrollY-d.start
    d.row.style.transform=`translateY(${offset}px)`
    const rows=Array.from(list.current.children) as HTMLElement[]
    const origin=d.row.offsetTop+d.row.offsetHeight/2
    // Move once the dragged card is closer to the next slot than the current one.
    const center=origin+offset
    const distance=(row:HTMLElement)=>Math.abs(row.offsetTop+row.offsetHeight/2-center)
    d.to=rows.reduce((nearest,row,i)=>distance(row)<distance(rows[nearest])?i:nearest,d.from)
    const step=d.row.offsetHeight+parseFloat(getComputedStyle(list.current).rowGap)
    rows.forEach((row,i)=>{
      if(i!==d.from)row.style.transform=i>=d.to&&i<d.from?`translateY(${step}px)`:i<=d.to&&i>d.from?`translateY(-${step}px)`:''
    })
  }
  const finishDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const d=drag.current
    if(!d||d.id!==event.pointerId)return
    drag.current=null
    d.row.classList.remove('sorting')
    list.current?.querySelectorAll<HTMLElement>('.swipe-shell').forEach(row=>row.style.removeProperty('transform'))
    if(event.type!=='pointerup')return
    if(d.active)move(d.from,d.to)
    else setPosition(d.from)
  }
  return <Page title="首页卡片" action="添加卡片" onAction={()=>setAdding(true)}>
    {adding&&<Modal title="添加卡片" close={()=>setAdding(false)}>
      <div className="card-kinds">{([['balance','余额',Wallet],['spending','支出',ChartColumn],['rest','休息时间',Moon]] as const).map(([id,label,Icon])=><button type="button" key={id} aria-pressed={id===type} onClick={()=>setType(id)}><Icon size={23}/>{label}</button>)}</div>
      {type==='spending'&&<div className="pick-options">{Object.entries(spendingLabels).map(([id,label])=><button type="button" key={id} aria-pressed={category===id} onClick={()=>setCategory(id as SpendingCategory)}>{label}</button>)}</div>}
      <button type="button" className="submit" onClick={()=>{save([...cards,{id:uid(),type,category,period:ledger.spendingPeriod||'week'}]);setAdding(false)}}>添加到首页</button>
    </Modal>}
    {position!==null&&<Modal title="移动到" autoFocus={false} close={()=>setPosition(null)}>
      <div className="switch-books">{cards.map((card,index)=><button type="button" key={card.id} onClick={()=>move(position,index)}>第 {index+1} 位{index===position&&<Check size={18}/>}</button>)}</div>
    </Modal>}
    <div className="home-card-list" ref={list}>{cards.map((card:HomeCard,index)=>{
      const label=card.type==='rest'?(card.rest?.title||'休息时间'):card.type==='balance'?'本月弹性余额':spendingLabels[card.category||'food']
      return <SwipeActions key={card.id} actionCount={1} actions={<button className="swipe-delete" onClick={()=>save(cards.filter(item=>item.id!==card.id))}><Trash2 size={17}/><span>移除卡片</span></button>}>
        <div className="card-order">
          <div className={'miniature '+card.type}>{card.type==='balance'?<Dusk/>:card.type==='rest'?<Moon size={21}/>:<ChartColumn size={23}/>}</div>
          <span>{label}</span>
          {cards.length>1&&<button type="button" className="order-grip" aria-label={'移动'+label}
            onPointerDown={event=>startDrag(event,index)} onPointerMove={dragMove} onPointerUp={finishDrag}
            onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}
            onClick={event=>{if(!event.detail)setPosition(index)}}><GripVertical size={21}/></button>}
        </div>
      </SwipeActions>
    })}</div>
    {!cards.length&&<Empty text="添加一张卡片，开始布置首页。"/>}
  </Page>
}
type ItemActions = {
  onDelete:(id:string)=>void
  onEdit:(item:Transaction)=>void
  onSubscription:(item:Transaction)=>void
}
function Analysis({items,income,start,end,onEdit,onDelete,onSubscription}:ItemActions&{items:Transaction[];income:number;start:string;end:string}){
  const [groupBy,setGroupBy]=useState<'categoryGroup'|'category'>('categoryGroup')
  const [chosen,setChosen]=useState('')
  const {sum,ranking,label}=spendingBreakdown(items,groupBy)
  const rows=items.filter(item=>!chosen||label(item)===chosen).sort((a,b)=>b.amount-a.amount)
  const [limit,setLimit]=useState(10)
  useEffect(()=>{setLimit(10)},[chosen,groupBy])
  const colors=['#665adb','#26a79d','#f39b56','#e26e93','#628be4','#9583d5']
  let offset=0
  const slices=ranking.map(([,amount],index)=>{
    const from=offset
    offset+=sum?amount/sum*100:0
    return colors[index%colors.length]+' '+from+'% '+offset+'%'
  })
  return <Page title="收支统计">
    <section className="report-summary">
      <div><small>{start.slice(5)} 至 {end.slice(5)} · 账本支出</small><strong><Money value={sum/100}/></strong>
        <small>收入 <Money value={income}/></small><small className="stat-net">收支差额 <Money value={income-sum/100}/></small></div>
      <div className="donut" style={{background:sum?'conic-gradient('+slices.join(',')+')':'#e9eaf3'}}><span>{items.length} 笔</span></div>
    </section>
    <div className="rank-head"><h2>支出去向</h2><div>{(['categoryGroup','category'] as const).map(key=><button key={key} aria-pressed={key===groupBy} onClick={()=>{setGroupBy(key);setChosen('')}}>{key==='categoryGroup'?'大类':'小类'}</button>)}</div></div>
    <div className="ranking">{ranking.map(([name,value],index)=>{
      const percent=sum?value/sum*100:0
      return <button key={name} aria-pressed={chosen===name} onClick={()=>{setChosen(chosen===name?'':name);requestAnimationFrame(()=>document.getElementById('rank-detail')?.scrollIntoView({block:'start'}))}}>
        <span>{name}</span><small>{percent.toFixed(1)}%</small><b><Money value={value/100}/></b>
        <i><span style={{width:percent+'%',background:colors[index%colors.length]}}/></i>
      </button>
    })}</div>
    {!rows.length?<Empty text="本账期还没有支出。"/>:<>
      <div id="rank-detail" className="rank-head"><h2>{chosen||'全部'} · 支出排行</h2>{chosen&&<button onClick={()=>setChosen('')}>查看全部</button>}</div>
      <div className="records-panel rank-list">{rows.slice(0,limit).map((item,index)=><div key={item.id}><small><span>{String(index+1).padStart(2,'0')}</span>{item.date}</small>
        <SwipeRecord item={item} onDelete={()=>{if(rows.length===1)setChosen('');onDelete(item.id)}} onEdit={()=>{setChosen('');onEdit(item)}} onSubscription={()=>onSubscription(item)}/></div>)}</div>
      {rows.length>limit&&<button className="show-all" onClick={()=>setLimit(rows.length)}>查看全部 {rows.length} 笔</button>}
    </>}
  </Page>
}

function Records({items,monthItems,onDelete,onEdit,selectedDate,onClearDate,onSubscription}:{items:Transaction[];monthItems:Transaction[];onSubscription:(item:Transaction)=>void;onDelete:(id:string)=>void;onEdit:(item:Transaction)=>void;selectedDate:string|null;onClearDate:()=>void}) {
  type Filter={scope:'month'|'all'|'custom';from:string;to:string;group:string;category:string;date:string|null}
  const empty:Filter={scope:'month',from:'',to:'',group:'',category:'',date:null}
  const [applied,setApplied]=useState<Filter>(empty)
  const [draft,setDraft]=useState<Filter|null>(null)
  const [query,setQuery]=useState('')
  const current={...applied,date:selectedDate}
  const {scope,from,to,group,category,date}=draft||current
  const invalid=scope==='custom'&&!!from&&!!to&&from>to
  const groups=[...new Set(items.map(item=>item.categoryGroup||'未分类'))]
  const categories=[...new Set(items.filter(item=>!group||(item.categoryGroup||'未分类')===group).map(item=>item.category))]
  const matching=(f:Filter)=>filterTransactions(f.date||f.scope!=='month'?items:monthItems,{
    ...f,from:f.scope==='custom'?f.from:'',to:f.scope==='custom'?f.to:'',query
  })
  const filtered=matching(current)
  const dates=[...new Set(filtered.map(item=>item.date))].sort((a,b)=>b.localeCompare(a))
  const scopeName=selectedDate|| (applied.scope==='month'?'本账期':applied.scope==='all'?'全部日期':'自定义时间')
  const apply=(next:Filter)=>{
    if(!next.date)onClearDate()
    setApplied(next)
    setDraft(null)
  }
  return <Page title="账目明细">
    <div className="ledger-tools">
      <label className="search-field"><Search size={18}/><input type="search" aria-label="搜索账目" placeholder="搜索名称、备注或分类" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      <button type="button" onClick={()=>setDraft(current)}><ListFilter size={17}/>筛选</button>
    </div>
    {(applied.group||applied.category||selectedDate||applied.scope!=='month')&&<button className="active-query" onClick={()=>apply(empty)}>{[scopeName,applied.group,applied.category].filter(Boolean).join(' · ')} <X size={14}/></button>}
    {draft&&<Modal title="筛选账目" autoFocus={false} close={()=>setDraft(null)}>
      <div className="segments">{(['month','all','custom'] as const).map((key,i)=><button type="button" key={key} aria-pressed={!date&&scope===key} onClick={()=>setDraft({...draft,date:null,scope:key})}>{['本账期','全部日期','自定义'][i]}</button>)}</div>
      {date&&<span>所选日期　{date}</span>}
      {scope==='custom'&&<div className="date-time-fields"><label>开始时间<input type="datetime-local" value={from} onChange={event=>setDraft({...draft,from:event.target.value})}/></label><label>结束时间<input type="datetime-local" value={to} onChange={event=>setDraft({...draft,to:event.target.value})}/></label></div>}
      <div className="filter-pair">{([['大类',group,groups],['小类',category,categories]] as const).map(([label,value,choices],index)=><label key={label}>{label}<select aria-label={label} value={value} onChange={event=>setDraft(index===0?{...draft,group:event.target.value,category:''}:{...draft,category:event.target.value})}><option value="">全部{label}</option>{choices.map(name=><option key={name}>{name}</option>)}</select></label>)}</div>
      {invalid&&<small role="alert">开始时间不能晚于结束时间。</small>}
      <div className="filter-actions"><button type="button" className="link-action" onClick={()=>setDraft(empty)}>重置筛选</button><button type="button" className="submit" disabled={invalid} onClick={()=>apply(draft)}>查看 {matching(draft).length} 笔</button></div>
    </Modal>}
    <div className="ledger-count"><span>{filtered.length} 笔支出</span><strong><Money value={filtered.reduce((sum,item)=>sum+Math.round(item.amount*100),0)/100}/></strong></div>
    <div className="records-panel">{dates.length?dates.map(date=>{const rows=filtered.filter(item=>item.date===date).sort((a,b)=>(b.time||'').localeCompare(a.time||''));return <section className="record-date-group" key={date}><div className="record-date-heading"><b>{date===dateKey(new Date())?'今天':new Date(date+'T12:00:00').toLocaleDateString('zh-CN',{year:date.slice(0,4)===String(new Date().getFullYear())?undefined:'numeric',month:'long',day:'numeric',weekday:'short'})}</b><span>{rows.length} 笔 · <Money value={rows.reduce((sum,item)=>sum+item.amount,0)}/></span></div>{rows.map(item=><SwipeRecord key={item.id} item={item} onDelete={()=>onDelete(item.id)} onEdit={()=>onEdit(item)} onSubscription={()=>onSubscription(item)}/>)}</section>}):<div className="panel"><Empty text="没有符合筛选条件的账目。"/></div>}</div>
  </Page>
}
const symbolMap:Record<string,typeof Home>={
  '早餐':Croissant,'午餐':Utensils,'晚餐':Soup,'宵夜':Moon,'夜宵':Moon,'烧烤':Beef,'小吃':Sandwich,'外卖':Pizza,
  '甜品':CakeSlice,'奶茶':CupSoda,'零食':Cookie,'咖啡':Coffee,'水果':Apple,'饮料':CupSoda,'牛奶乳品':Milk,
  '酒水':Wine,'酒':Wine,'饮用水':GlassWater,'饮食':Utensils,'三餐':Utensils,'居住':Home,'交通':TrainFront,'出行':TrainFront,
  '娱乐':Gamepad2,'人情':Gift,'健康':HeartPulse,'学习':GraduationCap,'订阅':Smartphone,'订阅与通信':Smartphone,'日常':ShoppingBag
}
function CategoryMark({group,name,custom}:{group:string;name:string;custom?:string}){
  const Icon=symbolMap[name]||symbolMap[group]||Tags
  const tone=/饮食|三餐|夜宵/.test(group)?'apricot':/出行|交通|健康/.test(group)?'sea':/人情|娱乐/.test(group)?'rose':'iris'
  return <span className={'category-mark '+tone} aria-hidden="true">{custom||<Icon size={19}/>}</span>
}
function SwipeRecord({item,onDelete,onEdit,onSubscription}:{item:Transaction;onDelete:()=>void;onEdit:()=>void;onSubscription:()=>void}) {
  const custom=useContext(CategoryContext).find(group=>group.name===item.categoryGroup)?.childIcons?.[item.category]
  const actions = <><button className="swipe-edit" aria-label={`编辑 ${item.title}`} onClick={onEdit}><Pencil size={18}/><span>编辑</span></button><button className="swipe-pay" onClick={onSubscription}><CalendarDays size={18}/><span>订阅</span></button><button className="swipe-delete" aria-label={`删除 ${item.title}`} onClick={onDelete}><Trash2 size={19}/><span>删除</span></button></>
  return <SwipeActions actionCount={3} actions={actions}>
    <button className="line transaction-line" onClick={onEdit}>
      <span className="record-title">
        <CategoryMark group={item.categoryGroup||''} name={item.category} custom={custom}/>
        <span><b>{item.title}</b><small>{[item.category===item.title||item.category==='其他'?item.categoryGroup||item.category:item.category,item.time||'未记录时间',item.budgetImpact===false?'自由基金':''].filter(Boolean).join(' · ')}</small>{item.note&&<small className="record-note">{item.note}</small>}</span>
      </span>
      <span className="expense-value"><strong><Money value={-item.amount}/></strong><WorkCost amount={item.amount} date={item.date}/></span>
    </button>
  </SwipeActions>
}
function SpendingPeriodCard({foodPattern,splitFoodAmounts,poolStats,initialCategory,onCategoryChange,categoryBudgets,onDateSelect,period,setPeriod,transactions,allocatedBudgetIds,dailyLimit,billingRemaining,nextDaily,monthlyBudget,otherBudget,thresholds,colors,squareOpacity,referenceDate,selectedMonth,billingStartDay}:{foodPattern?:FoodPattern;splitFoodAmounts?:boolean;poolStats:ReturnType<typeof budgetPool>;period:SpendingPeriod;setPeriod:(period:SpendingPeriod)=>void;transactions:Transaction[];allocatedBudgetIds:Set<string>;dailyLimit:number;billingRemaining:number;nextDaily:number|null;monthlyBudget:number;otherBudget:number;thresholds?:ChartThresholds;colors?:ChartColors;squareOpacity?:number;referenceDate:Date;selectedMonth:string;billingStartDay:number;initialCategory:SpendingCategory;onCategoryChange:(category:SpendingCategory)=>void;categoryBudgets:BudgetAllocation[];onDateSelect:(date:string)=>void}) {
  const {groupThousands}=useContext(DisplayContext)
  const chartFontSize=(amount:number,split=false)=>{
    const length=yuan(amount,groupThousands).length-1
    return 'min('+(split?9:11)+'px, '+(split?127:150)/length+'cqw)'
  }
  const category=initialCategory
  const setCategory=onCategoryChange
  const [periodOpen,setPeriodOpen]=useState(false)
  const [weekOffset,setWeekOffset] = useState(0)
  useEffect(()=>{setWeekOffset(0)},[selectedMonth])
  const labels:Record<SpendingPeriod,string>={week:'本周',seven:'近7日',month:'本月'}
  const filtered=useMemo(()=>category==='all'?transactions:transactions.filter(item=>category==='food'?diningKind(item)!==null:category==='other'?diningKind(item)===null:diningKind(item)===category),[transactions,category,allocatedBudgetIds])
  const periodDate=useMemo(()=>{if(period!=='week')return referenceDate;const target=new Date(referenceDate.getFullYear(),referenceDate.getMonth(),referenceDate.getDate()-weekOffset*7,12);return weekOffset>0?new Date(target.getFullYear(),target.getMonth(),target.getDate()+((7-target.getDay())%7),12):target},[period,referenceDate,weekOffset])
  const summary=useMemo(()=>spendingPeriodSummary(filtered,period,periodDate,billingStartDay,selectedMonth),[filtered,period,periodDate,billingStartDay,selectedMonth])
  const days=useMemo(()=>spendingPeriodDays(filtered,period,periodDate,billingStartDay,selectedMonth),[filtered,period,periodDate,billingStartDay,selectedMonth])
  const maxAmount=Math.max(1,...days.map(day=>day.amount))
  const cycleDays=billingRange(selectedMonth,billingStartDay).days
  const colorDailyLimit=(category==='food'||category==='meal'||category==='night'||category==='snack')?dailyLimit:category==='other'?otherBudget/cycleDays:category==='all'?monthlyBudget/cycleDays:(categoryBudgets.find(item=>item.kind===category)?.amount||0)/cycleDays
  const tone=(amount:number)=>spendingTone(amount,colorDailyLimit,thresholds)
  const palette=colors&&validChartColors(colors)?colors:defaultChartColors
  const opacity=Number.isFinite(squareOpacity)?Math.max(0,Math.min(100,squareOpacity!)):35
  const paletteStyle={'--tone-within':palette.within,'--tone-near':palette.near,'--tone-moderate':palette.moderate||defaultChartColors.moderate,'--tone-over':palette.over,'--tone-severe':palette.severe,'--square-opacity':`${opacity}%`} as React.CSSProperties
  const spentHeight=(amount:number)=>amount>0?Math.max(8,amount/maxAmount*90):0
  const weekdays=['一','二','三','四','五','六','日']
  const actions=<>{(['week','seven','month'] as const).map(id=><button key={id} className={`period-choice ${period===id?'selected':''}`} aria-label={`切换到${labels[id]}`} onClick={()=>{setPeriod(id);setWeekOffset(0)}}><span>{labels[id]}</span></button>)}</>
  const weekLimit=dailyLimit*7
  const crossesBilling=crossesBillingPeriod(period,periodDate,billingStartDay,selectedMonth)
  const showBilling=showBillingRemainder(period,crossesBilling,weekLimit-summary.total,billingRemaining,weekOffset)
  const todaySpent=filtered.filter(item=>item.date===dateKey(periodDate)).reduce((sum,item)=>sum+item.amount,0)
  const hasForecast=nextDaily!==null&&weekOffset===0
  const categoryLabel=spendingLabels[category]
  const firstDay=new Date(periodDate.getFullYear(),periodDate.getMonth(),1,12)
  const weekNumber=Math.ceil((periodDate.getDate()+((firstDay.getDay()+6)%7))/7)
  const periodTitle=period==='week'&&weekOffset>0?`${periodDate.getMonth()+1}月第${weekNumber}周`:labels[period]
  const weekActions=[weekOffset+2,weekOffset+1,weekOffset].map((offset,index)=>{const target=new Date(referenceDate.getFullYear(),referenceDate.getMonth(),referenceDate.getDate()-offset*7,12);const first=new Date(target.getFullYear(),target.getMonth(),1,12);const number=Math.ceil((target.getDate()+((first.getDay()+6)%7))/7);const prefix=target.getMonth()===periodDate.getMonth()?'':`${target.getMonth()+1}月`;return <button key={offset} className={`week-choice ${index===2?'selected':''}`} onClick={()=>{setPeriod('week');setWeekOffset(offset)}}><span>{offset===0?'本周':`${prefix}第${['','一','二','三','四','五','六'][number]||number}周`}</span></button>})
  return <SwipeActions className="period-swipe" actionCount={3} actions={actions} leftActions={weekActions} leftActionCount={3}>
    <article className="period-card" data-food-pattern={foodPattern||'stripe'} style={paletteStyle}>
      <div className="period-heading"><button className="period-switch" onClick={()=>setPeriodOpen(true)}>{periodTitle}支出<ChevronDown size={16}/></button>
        {periodOpen&&<Modal title="选择周期" autoFocus={false} close={()=>setPeriodOpen(false)}>
          <div className="segments">{(['week','seven','month'] as const).map(key=><button key={key} type="button" aria-pressed={period===key&&!weekOffset} onClick={()=>{setPeriod(key);setWeekOffset(0);setPeriodOpen(false)}}>{labels[key]}</button>)}</div>
          <div className="week-jump"><button type="button" onClick={()=>{setWeekOffset(weekOffset+1);setPeriod('week');setPeriodOpen(false)}}><ChevronLeft size={16}/>上一周</button><span>{days[0].dateKey.slice(5)} – {days[days.length-1].dateKey.slice(5)}</span><button type="button" disabled={!weekOffset} onClick={()=>{setWeekOffset(weekOffset-1);setPeriodOpen(false)}}>下一周<ChevronRight size={16}/></button></div>
        </Modal>}<CategorySelector value={category} onChange={setCategory}/></div>
      <div className="period-total"><strong><Money value={summary.total}/></strong><span>日均 <b><Money value={summary.dailyAverage}/></b></span></div>
      {period==='month'?<div className="calendar-chart"><div className="calendar-weekdays">{weekdays.map(day=><span key={day}>{day}</span>)}</div><div className="calendar-grid" style={{'--start-column':String((days[0].date.getDay()+6)%7+1)} as React.CSSProperties}>{days.map(day=><span role="button" tabIndex={0} aria-label={`${day.dateKey} 支出 ${yuan(day.amount)}，查看当天账目`} onClick={()=>onDateSelect(day.dateKey)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onDateSelect(day.dateKey)}}} key={day.dateKey} className={`${day.future?'future':''} ${day.amount?'spent':''} ${tone(day.amount)}`} title={`${day.dateKey} ${yuan(day.amount)}`}><strong style={{fontSize:chartFontSize(day.amount)}}>{day.future?'':day.amount.toFixed(2)}</strong><small>{day.date.getMonth()+1}/{day.date.getDate()}</small></span>)}</div></div>:<div className="bar-chart" aria-label={`${periodTitle}${categoryLabel}支出柱状图`}>{days.map(day=>{const height=spentHeight(day.amount);return <div role="button" tabIndex={0} aria-current={day.dateKey===dateKey(new Date())?'date':undefined} aria-label={day.dateKey+' 支出 '+yuan(day.amount)} onKeyDown={event=>{if(event.key==='Enter')onDateSelect(day.dateKey)}} onClick={()=>onDateSelect(day.dateKey)} className={`bar-day ${day.future?'future':''} ${tone(day.amount)}`} key={day.dateKey}><div className="bar-track" title={`${day.dateKey}：支出 ${yuan(day.amount)}`}><i className="segmented-bar" style={{height:`${height}px`}}><span className="bar-meal" style={{height:`${day.amount>0?Math.max(0,Math.min(100,day.mealAmount/day.amount*100)):0}%`}}/><span className="bar-extra" style={{height:`${day.amount>0?Math.max(0,Math.min(100,day.extraAmount/day.amount*100)):0}%`}}/></i>{day.amount>0&&<div className={`bar-value ${splitFoodAmounts&&category==='food'?'bar-value-split':''}`} style={{bottom:`${height+4}px`,fontSize:chartFontSize(day.amount,splitFoodAmounts&&category==='food')}}>{splitFoodAmounts&&category==='food'?<><span className="amount-extra"><Money value={day.extraAmount} currency={false}/></span><span className="amount-meal"><Money value={day.mealAmount} currency={false}/></span></>:<Money value={day.amount} currency={false}/>}</div>}</div><span>周{weekdays[(day.date.getDay()+6)%7]}<small>{day.date.getMonth()+1}/{day.date.getDate()}</small></span></div>})}</div>}
      <div className="period-meta">{category==='food'?<div className={hasForecast||showBilling?"allowance-layout":"allowance-layout simple"}>{period==='week'&&<div className="allowance-week"><span>周额 <Money value={weekLimit}/></span><span>剩余 <Money value={weekLimit-summary.total}/></span>{showBilling&&<span className="allowance-billing">本账期剩余 <Money value={billingRemaining}/></span>}</div>}<div className={`allowance-matrix ${hasForecast?'has-forecast':''}`}>{hasForecast&&<span className="allowance-forecast">明日 <Money value={nextDaily!}/></span>}<span>日额 <Money value={dailyLimit}/></span><span>剩余 <Money value={dailyLimit-todaySpent}/></span>{poolStats&&weekOffset===0&&<>{hasForecast&&<span className="allowance-forecast">明日 {poolStats.nextDaily!==null?<Money value={poolStats.nextDaily}/>: '—'}</span>}<span>动态 <Money value={poolStats.daily}/></span><span>剩余 <Money value={poolStats.todayLeft}/></span></>}</div></div>:<span>颜色参考{category==='other'?'剩余预算':category==='all'?'生活预算':spendingLabels[category]}日额 <Money value={colorDailyLimit}/></span>}</div>
    </article>
  </SwipeActions>
}
function CategorySelector({value,onChange}:{value:SpendingCategory;onChange:(value:SpendingCategory)=>void}) {
  const [open,setOpen]=useState(false)
  return <div className="category-selector">
    <button type="button" className="category-trigger" aria-expanded={open} onClick={()=>setOpen(true)}>{spendingLabels[value]}<ChevronDown size={14}/></button>
    {open&&<Modal title="支出分类" autoFocus={false} close={()=>setOpen(false)}>
      <div className="pick-options">{(['food','meal','night','snack','other','all'] as const).map(id=><button key={id} type="button" aria-pressed={value===id} onClick={()=>{onChange(id);setOpen(false)}}>{spendingLabels[id]}{value===id&&<Check size={16}/>}</button>)}</div>
    </Modal>}
  </div>
}
function ShoppingPage({items,onSave,onDelete}:{items:ShoppingItem[];onSave:(items:ShoppingItem[])=>void;onDelete:(item:ShoppingItem)=>void}){
 const [editing,setEditing]=useState<ShoppingItem|null>(null)
 const [adding,setAdding]=useState(false)
 const summary=shoppingSummary(items)
 const toggle=(item:ShoppingItem)=>onSave(items.map(value=>value.id===item.id?{...value,purchased:!value.purchased}:value))
 const ordered=[...items].sort((a,b)=>Number(a.purchased)-Number(b.purchased))
 return <Page title="购物清单" action="添加物品" onAction={()=>setAdding(true)}><p className="description">勾选已购只更新清单，不会自动记账。</p><section className="panel shopping-summary"><span>待购 {summary.pending} 项 · 已购 {summary.completed} 项</span><b>待购预计 <Money value={summary.estimate}/></b>{summary.unpriced>0&&<small>{summary.unpriced} 项尚未填写价格，不计入预计金额。</small>}</section><div className="shopping-list">{ordered.map(item=><SwipeActions key={item.id} actionCount={3} actions={<><button className="swipe-pay" onClick={()=>toggle(item)}><Check size={17}/><span>{item.purchased?'恢复待购':'标记已购'}</span></button><button className="swipe-edit" onClick={()=>setEditing(item)}><Pencil size={17}/><span>编辑</span></button><button className="swipe-delete" onClick={()=>onDelete(item)}><Trash2 size={17}/><span>删除</span></button></>}><div className={`panel shopping-row ${item.purchased?'purchased':''}`}><input type="checkbox" aria-label={`标记${item.title}已购`} checked={item.purchased} onChange={()=>toggle(item)}/><div><b>{item.title}</b><small>数量 {item.quantity}{item.note?' · '+item.note:''}</small></div><strong>{item.unitPrice===undefined?'未定价':<Money value={item.unitPrice*item.quantity}/>}</strong></div></SwipeActions>)}</div>{!items.length&&<Empty text="还没有待购物品。"/>}{(adding||editing)&&<ShoppingForm initial={editing||undefined} close={()=>{setAdding(false);setEditing(null)}} save={item=>{onSave(editing?items.map(value=>value.id===item.id?item:value):[item,...items]);setAdding(false);setEditing(null)}}/>}</Page>
}
function ShoppingForm({initial,close,save}:{initial?:ShoppingItem;close:()=>void;save:(item:ShoppingItem)=>void}){
 const [title,setTitle]=useState(initial?.title||'')
 const [quantity,setQuantity]=useState(String(initial?.quantity||1))
 const [price,setPrice]=useState(initial?.unitPrice===undefined?'':String(initial.unitPrice))
 const [note,setNote]=useState(initial?.note||'')
 const valid=title.trim()&&Number.isInteger(+quantity)&&+quantity>=1&&+quantity<=9999&&(price===''||(/^\\d+(\\.\\d{1,2})?$/.test(price)&&+price>=0&&+price<=100000000))
 return <Modal title={initial?'编辑购物物品':'添加购物物品'} close={close}><label>物品名称<input maxLength={60} value={title} onChange={event=>setTitle(event.target.value)}/></label><label>数量<input type="number" min="1" max="9999" step="1" value={quantity} onChange={event=>setQuantity(event.target.value)}/></label><label>预计单价（可选）<input type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={event=>setPrice(event.target.value)}/></label><label>备注（可选）<textarea maxLength={200} value={note} onChange={event=>setNote(event.target.value)}/></label><button type="button" className="primary" disabled={!valid} onClick={()=>save({id:initial?.id||uid(),title:title.trim(),quantity:+quantity,unitPrice:price===''?undefined:+price,note:note.trim()||undefined,purchased:initial?.purchased||false})}>保存并关闭</button></Modal>
}
function Wishes({ledger,stats,onAdd,onBuy,onEdit,onDelete}:{ledger:Ledger;stats:ReturnType<typeof calc>;onAdd:()=>void;onBuy:(id:string)=>void;onEdit:(wish:Wish)=>void;onDelete:(wish:Wish)=>void}) {
  return <Page title="愿望清单" action="添加愿望" onAction={onAdd}><div className="wish-total"><Heart size={19}/>计划内愿望<b><Money value={stats.wishReserved}/></b></div><div className="cards">{ledger.wishes.length ? ledger.wishes.map(x => <SwipeActions key={x.id} className="wish-swipe" actionCount={3} actions={<><button className="swipe-pay" onClick={()=>onBuy(x.id)}><Check size={19}/><span>已购买</span></button><button className="swipe-edit" onClick={()=>onEdit(x)}><Pencil size={18}/><span>编辑</span></button><button className="swipe-delete" onClick={()=>onDelete(x)}><Trash2 size={19}/><span>删除</span></button></>}><article className="wish"><div><span className="pill">{x.intensity}/10 想要</span><h3>{x.title}</h3><small>{x.source === 'budget' ? '本月可支配额度' : x.source === 'freedom' ? '自由基金' : '暂未决定'}</small></div><b><Money value={x.amount}/></b></article></SwipeActions>) : <Empty text="还没有愿望。标记购买后才会记入支出。"/>}</div></Page>
}
function SwipeActions({children,actions,actionCount=1,className='',leftActions,leftActionCount=0}:{children:React.ReactNode;actions:React.ReactNode;actionCount?:number;className?:string;leftActions?:React.ReactNode;leftActionCount?:number}) {
  const shell = useRef<HTMLDivElement>(null)
  const [open,setOpen] = useState<'left'|'right'|null>(null)
  const [offset,setOffset] = useState<number|null>(null)
  const pointer = useRef<{id:number;x:number;y:number;dragging:boolean}|null>(null)
  const suppressClick = useRef(0)
  const rightWidth = actionCount * 72
  const leftWidth = (leftActionCount || actionCount) * 72
  const base = open==='left'?leftWidth:open==='right'?-rightWidth:0
  const setMenu = (side: typeof open) => {
    if (side) document.dispatchEvent(new CustomEvent('ledger-swipe-open',{detail:shell.current}))
    setOpen(side)
  }

  useEffect(()=>{
    if(!open)return
    const closeFromOutside=(event:PointerEvent)=>{
      if((event.target as HTMLElement).closest('.swipe-shell')!==shell.current)setOpen(null)
    }
    const closeFromAnother=(event:Event)=>{
      if((event as CustomEvent).detail!==shell.current)setOpen(null)
    }
    const closeFromKeyboard=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(null)}
    document.addEventListener('pointerdown',closeFromOutside,true)
    document.addEventListener('ledger-swipe-open',closeFromAnother)
    document.addEventListener('keydown',closeFromKeyboard)
    return ()=>{
      document.removeEventListener('pointerdown',closeFromOutside,true)
      document.removeEventListener('ledger-swipe-open',closeFromAnother)
      document.removeEventListener('keydown',closeFromKeyboard)
    }
  },[open])

  const start = (id:number,x:number,y:number,target:EventTarget|null) => {
    if(!(target instanceof Element)||target.closest('.swipe-shell')!==shell.current)return
    suppressClick.current=0
    if(target.closest('.swipe-actions,.order-grip,input,textarea,select'))return
    pointer.current={id,x,y,dragging:false}
  }
  const move = (id:number,x:number,y:number) => {
    const gesture=pointer.current
    if(gesture?.id!==id)return false
    const dx=x-gesture.x,dy=y-gesture.y
    if(!gesture.dragging){
      if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){pointer.current=null;return false}
      if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(dy))return false
      gesture.dragging=true
    }
    const min=open==='left'?0:-rightWidth
    const max=open==='right'?0:leftWidth
    setOffset(Math.max(min,Math.min(max,base+dx)))
    return true
  }
  const finish = (id:number,x:number,cancelled=false) => {
    const gesture=pointer.current
    if(gesture?.id!==id)return
    pointer.current=null
    setOffset(null)
    if(!gesture.dragging)return
    suppressClick.current=performance.now()+350
    if(cancelled)return
    const dx=x-gesture.x
    if(Math.abs(dx)<35)return
    const direction=dx>0?'left':'right'
    setMenu(open && open!==direction?null:direction)
  }

  // Cancel native scrolling only after a touch has committed to a horizontal drag.
  const touchHandlers=useRef({start,move,finish})
  touchHandlers.current={start,move,finish}
  useEffect(()=>{
    const node=shell.current
    if(!node)return
    const touchStart=(event:TouchEvent)=>{
      const touch=event.changedTouches[0]
      if(event.touches.length===1&&touch)touchHandlers.current.start(touch.identifier,touch.clientX,touch.clientY,event.target)
    }
    const touchMove=(event:TouchEvent)=>{
      if(event.touches.length!==1)return
      const touch=event.touches[0]
      if(touch&&touchHandlers.current.move(touch.identifier,touch.clientX,touch.clientY)&&event.cancelable)event.preventDefault()
    }
    const touchEnd=(event:TouchEvent)=>{
      for(const touch of Array.from(event.changedTouches)){
        touchHandlers.current.finish(touch.identifier,touch.clientX,event.type==='touchcancel')
      }
    }
    node.addEventListener('touchstart',touchStart,{passive:true})
    node.addEventListener('touchmove',touchMove,{passive:false})
    node.addEventListener('touchend',touchEnd)
    node.addEventListener('touchcancel',touchEnd)
    return ()=>{
      node.removeEventListener('touchstart',touchStart)
      node.removeEventListener('touchmove',touchMove)
      node.removeEventListener('touchend',touchEnd)
      node.removeEventListener('touchcancel',touchEnd)
    }
  },[])
  const shown = offset ?? base
  return <div ref={shell} className={`swipe-shell ${open?`open open-${open}`:''} ${offset!==null?`dragging drag-${shown>0?'left':'right'}`:''} ${className}`}
    style={{'--action-width':`${rightWidth}px`,'--swipe-width':`${rightWidth}px`,'--left-action-width':`${leftWidth}px`,
      '--drag-offset':`${shown}px`} as React.CSSProperties}
    onPointerDown={event=>{
      if(event.pointerType!=='touch'&&event.isPrimary&&event.button===0)start(event.pointerId,event.clientX,event.clientY,event.target)
    }}
    onPointerMove={event=>{
      if(event.pointerType!=='touch'&&move(event.pointerId,event.clientX,event.clientY)&&!event.currentTarget.hasPointerCapture(event.pointerId)){
        event.currentTarget.setPointerCapture(event.pointerId)
      }
    }}
    onPointerLeave={event=>{if(event.pointerType!=='touch'&&!pointer.current?.dragging)pointer.current=null}}
    onPointerUp={event=>{if(event.pointerType!=='touch')finish(event.pointerId,event.clientX)}}
    onPointerCancel={event=>{if(event.pointerType!=='touch')finish(event.pointerId,event.clientX,true)}}
    onLostPointerCapture={event=>{if(event.pointerType!=='touch')finish(event.pointerId,event.clientX,true)}}
    onClickCapture={event=>{
      if(performance.now()<suppressClick.current){event.preventDefault();event.stopPropagation();suppressClick.current=0;return}
      if(open && (event.target as Element).closest('.swipe-content')?.parentElement===shell.current){
        event.preventDefault()
        event.stopPropagation()
        setOpen(null)
      }
    }}>
    <div className="swipe-actions" inert={open!=='right'} onClick={()=>setOpen(null)}>{actions}</div>
    <div className="swipe-actions swipe-actions-left" inert={open!=='left'} onClick={()=>setOpen(null)}>{leftActions||actions}</div>
    <div className="swipe-content">{children}</div>
  </div>
}
function SettingsPage({workspace,onRestoreWorkspace,ledger,update,onReset,onExportBackup,onUndoReset,canUndoReset}:{ledger:Ledger;update:(l:Ledger)=>void;onReset:()=>void;onExportBackup:()=>void;onUndoReset:()=>void;canUndoReset:boolean;workspace:LedgerWorkspace;onRestoreWorkspace:(next:LedgerWorkspace)=>void}) {
  const [confirmingReset,setConfirmingReset] = useState(false)
  const display=ledger.display||defaultDisplay
  return <Page title="偏好与数据"><div className="panel settings">
    <section className="display-card appearance">
      <b>外观</b>
      <div className="theme-picker">{([['system','跟随系统',Monitor],['light','浅色',Sun],['dark','深色',Moon]] as const).map(([id,text,Icon])=>
        <button key={id} aria-pressed={(display.theme||'system')===id} onClick={()=>update({...ledger,display:{...display,theme:id}})}>
          <span className={'theme-sample '+id}><i/><i/><i/></span>
          <span><Icon size={14}/>{text}</span>
        </button>)}</div>
      <label className="switch-row"><span>金额千位分隔符<small>{display.groupThousands?'1,000.00':'1000.00'}</small></span><input type="checkbox" checked={display.groupThousands} onChange={e=>update({...ledger,display:{...display,groupThousands:e.target.checked}})}/></label>
      <label className="font-choice">界面字体<select value={display.font} onChange={e=>update({...ledger,display:{...display,font:e.target.value as DisplayPreferences['font']}})}><option value="system">系统默认</option><option value="rounded">圆润字体</option><option value="serif">宋体</option></select></label>
    </section>
    <details className="preference-section"><summary><Banknote size={18}/>工资与支出时间</summary><WorkCostSettings ledger={ledger} update={update}/></details>
    <details className="preference-section"><summary><ChartColumn size={18}/>支出图表与配色</summary><ChartPatterns pattern={ledger.foodPattern} split={ledger.splitFoodAmounts} onChange={(foodPattern,splitFoodAmounts)=>update({...ledger,foodPattern,splitFoodAmounts})}/>
    <ChartThresholdSettings thresholds={ledger.chartThresholds} colors={ledger.chartColors} squareOpacity={ledger.chartSquareOpacity} onSave={chartThresholds=>update({...ledger,chartThresholds})} onSaveColors={chartColors=>update({...ledger,chartColors})} onSaveOpacity={chartSquareOpacity=>update({...ledger,chartSquareOpacity})}/>
    </details>
    <details className="preference-section"><summary><ArrowLeftRight size={18}/>导入与导出</summary><ImportExportSettings ledger={ledger} update={update} workspace={workspace} onRestoreWorkspace={onRestoreWorkspace}/></details>
    <details className="preference-section"><summary><RotateCcw size={18}/>重置与撤回</summary><section className="reset-card"><div><b>重置当前账本</b><small>只重置当前账本，其他账本不受影响。请先决定是否导出完整备份。</small></div>{confirmingReset?<div className="reset-confirm"><span>重置前要导出数据吗？</span><button type="button" onClick={()=>setConfirmingReset(false)}>取消</button><button type="button" onClick={()=>{onExportBackup();onReset();setConfirmingReset(false)}}>导出并重置</button><button type="button" className="danger" onClick={()=>{onReset();setConfirmingReset(false)}}>不导出，直接重置</button></div>:<button type="button" className="reset-button" onClick={()=>setConfirmingReset(true)}>重置数据</button>}{canUndoReset&&<button type="button" className="undo-reset" onClick={onUndoReset}><RotateCcw size={16}/>撤回刚才的重置</button>}</section>
    </details>
    <p>数据仅保存在当前设备；需要跨设备使用时，请先导出再在另一设备导入。</p>
  </div></Page>
}
function WorkCostSettings({ledger,update}:{ledger:Ledger;update:(ledger:Ledger)=>void}) {
  const {salary,schedule}=workCostSettings(ledger)
  const [draft,setDraft]=useState(String(salary))
  const monthly=monthlyWorkMinutes(today,schedule)
  const valid=validAmount(draft)
  return <section className="display-card">
    <b>支出时间额度</b>
    <label>每月到手工资（元）<input type="number" inputMode="decimal" min="0.01" step="0.01" value={draft} onChange={event=>setDraft(event.target.value)}/></label>
    <small>按支出日期所在自然月的计划工作日及扣除午休后的工时折算。</small>
    {monthly>0&&<small>本月计划工时 {formatWorkMinutes(monthly)} · 时薪 <Money value={salary*60/monthly}/></small>}
    <button type="button" className="primary" disabled={!valid||Number(draft)===salary} onClick={()=>update({...ledger,display:{...(ledger.display??defaultDisplay),netSalary:Number(draft)}})}>保存工资</button>
  </section>
}
function ChartThresholdSettings({thresholds,colors,squareOpacity,onSave,onSaveColors,onSaveOpacity}:{thresholds?:ChartThresholds;colors?:ChartColors;squareOpacity?:number;onSave:(value:ChartThresholds)=>void;onSaveColors:(value:ChartColors)=>void;onSaveOpacity:(value:number)=>void}) {
  const saved=thresholds&&validChartThresholds(thresholds)?thresholds:defaultChartThresholds
  const savedColors=colors&&validChartColors(colors)?colors:defaultChartColors
  const savedOpacity=Number.isFinite(squareOpacity)?Math.max(0,Math.min(100,squareOpacity!)):35
  const [near,setNear]=useState(String(saved.nearPercent))
  const [moderate,setModerate]=useState(String(saved.moderatePercent??115))
  const [severe,setSevere]=useState(String(saved.severePercent))
  const [palette,setPalette]=useState<ChartColors>(savedColors)
  const [opacity,setOpacity]=useState(savedOpacity)
  useEffect(()=>{setNear(String(saved.nearPercent));setModerate(String(saved.moderatePercent??115));setSevere(String(saved.severePercent))},[saved.nearPercent,saved.moderatePercent,saved.severePercent])
  useEffect(()=>setPalette(savedColors),[savedColors.within,savedColors.near,savedColors.over,savedColors.severe])
  useEffect(()=>setOpacity(savedOpacity),[savedOpacity])
  const value={nearPercent:Number(near),moderatePercent:Number(moderate),severePercent:Number(severe)}
  const valid=near.trim()!==''&&severe.trim()!==''&&validChartThresholds(value)
  const changed=value.moderatePercent!==(saved.moderatePercent??115)||value.nearPercent!==saved.nearPercent||value.severePercent!==saved.severePercent
  const colorNames:[keyof ChartColors,string][]=[['within','未接近'],['near','接近超支'],['over','轻度超支'],['moderate','中度超支'],['severe','严重超支']]
  const colorsChanged=colorNames.some(([key])=>(palette[key]||defaultChartColors.moderate!).toLowerCase()!==(savedColors[key]||defaultChartColors.moderate!).toLowerCase())
  return <section className="display-card chart-threshold-settings"><b>支出柱与月历颜色</b><small>按每天对应预算的使用比例着色；五档颜色可分别修改，选择风格后立即保存。</small><div className="chart-style-grid">{chartStyles.map(style=><button type="button" key={style.name} className={Object.keys(style.colors).every(key=>style.colors[key as keyof ChartColors]===(savedColors[key as keyof ChartColors]||defaultChartColors.moderate))?"active":""} onClick={()=>{setPalette(style.colors);onSaveColors(style.colors)}}><b>{style.name}</b><span>{Object.values(style.colors).map((color,index)=><i key={index} style={{background:color}}/>)}</span></button>)}</div><div className="chart-color-editors">{colorNames.map(([key,label])=><label key={key}><span>{label}</span><input type="color" aria-label={`${label}颜色`} value={palette[key]||defaultChartColors.moderate} onChange={event=>setPalette({...palette,[key]:event.target.value})}/><code>{(palette[key]||defaultChartColors.moderate!).toUpperCase()}</code></label>)}</div><div className="chart-color-actions"><button type="button" disabled={!colorsChanged||!validChartColors(palette)} onClick={()=>onSaveColors(palette)}>保存颜色</button><button type="button" onClick={()=>{setPalette(defaultChartColors);onSaveColors(defaultChartColors)}}>恢复默认颜色</button></div><div className="calendar-opacity-setting"><label>月历方块颜色浓度 <b>{opacity}%</b><input type="range" min="0" max="100" step="5" value={opacity} onChange={event=>setOpacity(+event.target.value)}/></label><button type="button" disabled={opacity===savedOpacity} onClick={()=>onSaveOpacity(opacity)}>保存透明度</button></div><div className="chart-threshold-fields"><label>接近超支从日额的百分之几开始<input type="number" min="1" max="100" step="1" value={near} onChange={event=>setNear(event.target.value)}/></label><label>中度超支从日额的百分之几开始<input type="number" min="101" max="499" value={moderate} onChange={event=>setModerate(event.target.value)}/></label><label>严重超支从日额的百分之几开始<input type="number" min="100" max="500" step="1" value={severe} onChange={event=>setSevere(event.target.value)}/></label></div><small>绿色为正常，黄绿色为接近预算，浅黄色为轻度超支，橙色为中度超支，红色为严重超支。默认界线为 80%、115%、130%。</small>{!valid&&<small className="meal-time-error" role="alert">接近界线为 1–100%，中度界线大于 100% 且小于严重界线，严重界线不超过 500%。</small>}<button type="button" disabled={!valid||!changed} onClick={()=>onSave(value)}>保存比例界线</button></section>
}
function ImportExportSettings({ledger,update,workspace,onRestoreWorkspace}:{ledger:Ledger;update:(ledger:Ledger)=>void;workspace:LedgerWorkspace;onRestoreWorkspace:(next:LedgerWorkspace)=>void}) {
  const inputRef=useRef<HTMLInputElement>(null)
  const [scope,setScope]=useState('all')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [preview,setPreview]=useState<QianJiImportResult|null>(null)
  const [pending,setPending]=useState<{workspace?:LedgerWorkspace;ledger?:Ledger}|null>(null)
  const inspect=async(file?:File)=>{
    if(!file)return
    setBusy(true);setNotice('');setPending(null);setPreview(null)
    try{
      if(file.name.toLowerCase().endsWith('.json')){
        const parsed=JSON.parse(await file.text())
        setPending(readBackup(parsed))
      }else{
        const read=(await import('read-excel-file/browser')).default
        setPreview(parseQianJiRows(normalizeWorkbookRows(await read(file)),new Set(ledger.transactions.map(item=>item.id))))
      }
    }catch(error){setNotice(error instanceof Error?error.message:'导入失败。')}
    finally{setBusy(false);if(inputRef.current)inputRef.current.value=''}
  }
  const exportData=async()=>{
    setBusy(true);setNotice('')
    try{
      if(scope==='expenses'){
        const write=(await import('write-excel-file/browser')).default
        const rows=transactionsToQianJiRows(ledger.transactions).map(row=>row.map(value=>({value:value as string|number,type:typeof value==='number'?Number:String})))
        await write(rows,{sheet:'支出账目'}).toFile('消费边界_支出_'+today+'.xlsx')
      }else{
        const data=scope==='all'?{format:'spend-boundary-backup',version:1,exportedAt:new Date().toISOString(),workspace}:{version:1,exportedAt:new Date().toISOString(),ledger}
        const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
        const link=document.createElement('a');link.href=url;link.download='消费边界_'+(scope==='all'?'完整备份':'当前账本')+'_'+today+'.json';document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000)
      }
      setNotice('导出完成。')
    }catch{setNotice('导出失败，请重试。')}finally{setBusy(false)}
  }
  return <section className="transfer-card"><b>备份与导入导出</b><small>默认导出所有账本、预算、分类、收入、账本规则、餐别时间、首页卡片、配色、字体等设置与回收站。完整备份使用 JSON；也可选择只导出支出 Excel。</small><label>导出范围<select value={scope} onChange={event=>setScope(event.target.value)}><option value="all">完整备份（所有账本＋设置）</option><option value="book">当前账本（数据＋设置）</option><option value="expenses">当前账本（支出 Excel）</option></select></label><input className="file-input" ref={inputRef} type="file" accept=".json,.xlsx" onChange={event=>void inspect(event.target.files?.[0])}/><div className="transfer-actions"><button type="button" disabled={busy} onClick={()=>inputRef.current?.click()}><Upload size={17}/>导入</button><button type="button" disabled={busy} onClick={()=>void exportData()}><Download size={17}/>导出</button></div>{pending&&<div className="import-preview"><b>{pending.workspace?'完整备份：'+pending.workspace.books.length+' 个账本':'当前账本备份'}</b><small>{pending.workspace?'将恢复全部账本、设置和回收站，并替换本设备现有内容。':'将恢复当前账本的数据和设置，并替换其现有内容。'}建议先导出已有数据。</small><div><button type="button" onClick={()=>setPending(null)}>取消</button><button type="button" onClick={()=>{if(pending.workspace)onRestoreWorkspace(pending.workspace);else update(pending.ledger!);setPending(null);setNotice('备份恢复完成。')}}>确认恢复</button></div></div>}{preview&&<div className="import-preview"><b>Excel：可导入 {preview.transactions.length} 笔支出</b><small>重复 {preview.duplicates} 笔 · 收入 {preview.skippedIncome} 笔 · 无效 {preview.skippedInvalid} 笔。Excel 支出模式不会覆盖其他数据。</small><div><button type="button" onClick={()=>setPreview(null)}>取消</button><button type="button" disabled={!preview.transactions.length} onClick={()=>{update({...ledger,transactions:[...preview.transactions,...ledger.transactions]});setPreview(null);setNotice('支出导入完成。')}}>确认导入</button></div></div>}{notice&&<small role="status">{notice}</small>}</section>
}
function CategorySettings({ledger,update,onTrash}:{ledger:Ledger;update:(ledger:Ledger)=>void;onTrash:(kind:'categoryGroup'|'categoryChild',label:string,data:unknown,next:Ledger)=>void}) {
  const groups=categoryGroups(ledger)
  const [expanded,setExpanded]=useState('')
  const [groupName,setGroupName]=useState('')
  const [childNames,setChildNames]=useState<Record<string,string>>({})
  const [editing,setEditing]=useState<{group:string;child?:string;icon?:boolean}|null>(null)
  const [draft,setDraft]=useState('')
  const icons=['🥐','🍱','🍚','🍜','🥤','🍎','🍪','🍺','🧻','🛍️','🚇','⛽','🎬','🎓','🧧','🍽️','🏠','🛒','☕','🚕','💼','🎁','🎮','📚','💊','🐾','✨','💰','🧾','🧳','🏃']
  const saveGroups=(next:CategoryGroup[],transactions=ledger.transactions,pinnedCategories=ledger.pinnedCategories)=>update({...ledger,categoryGroups:next,transactions,pinnedCategories})
  const rename=()=>{
    if(!editing)return
    const name=draft.trim()
    if(!name)return
    if(!editing.child){
      if(groups.some(group=>group.name===name&&group.name!==editing.group))return
      saveGroups(groups.map(group=>group.name===editing.group?{...group,name}:group),ledger.transactions.map(item=>item.categoryGroup===editing.group?{...item,categoryGroup:name}:item),
        ledger.pinnedCategories?.map(item=>item.group===editing.group?{...item,group:name}:item))
    }else{
      const group=groups.find(item=>item.name===editing.group)
      if(!group||group.children.some(child=>child===name&&child!==editing.child))return
      saveGroups(groups.map(item=>item.name===editing.group?{...item,childIcons:{...item.childIcons,[name]:childIcon(item,editing.child!)},children:item.children.map(child=>child===editing.child?name:child)}:item),ledger.transactions.map(item=>item.category===editing.child&&(item.categoryGroup||groupForCategory(groups,item.category))===editing.group?{...item,category:name,categoryGroup:editing.group}:item),
        ledger.pinnedCategories?.map(item=>item.group===editing.group&&item.category===editing.child?{...item,category:name}:item))
    }
    setEditing(null)
  }
  return <Page title="分类管理" action="补充常用分类" onAction={()=>{const next=groups.map(group=>({...group,children:[...new Set([...group.children,...(defaultCategoryGroups.find(item=>item.name===group.name)?.children||[]),...(group.name==='零食饮品'?['咖啡','水果','零食','酒']:[])])]}));saveGroups(addCommonCategories([...next,...defaultCategoryGroups.filter(group=>!(ledger.foodVersion&&group.kind)&&!next.some(item=>item.name===group.name))]))}}><p className="description">点按展开小类，滑动可改名、换图标或删除。</p><div className="category-groups">{groups.map(group=><section className="panel category-group" key={group.name}><SwipeActions actionCount={3} actions={<><button className="swipe-edit" onClick={()=>{setDraft(group.name);setEditing({group:group.name})}}><Pencil size={17}/><span>改名</span></button><button className="swipe-pay" onClick={()=>setEditing({group:group.name,icon:true})}><span>{group.icon||'✨'}</span><span>图标</span></button><button className="swipe-delete" disabled={(group.name==='三餐'||group.name==='饮食')||groups.length===1} onClick={()=>onTrash('categoryGroup',group.name,group,{...ledger,categoryGroups:groups.filter(item=>item.name!==group.name)})}><Trash2 size={18}/><span>删除</span></button></>}><button className="category-group-head" aria-expanded={expanded===group.name} onClick={()=>setExpanded(expanded===group.name?'':group.name)}><span className="category-icon">{group.icon||'✨'}</span><h2>{group.name}</h2><small>{group.children.length} 个小类</small><ChevronDown size={16}/></button></SwipeActions>{expanded===group.name&&<><div className="category-rows">{group.children.map(child=><SwipeActions key={child} actionCount={3} actions={<><button className="swipe-edit" onClick={()=>{setDraft(child);setEditing({group:group.name,child})}}><Pencil size={17}/><span>改名</span></button><button className="swipe-pay" onClick={()=>setEditing({group:group.name,child,icon:true})}><span>{childIcon(group,child)}</span><span>图标</span></button><button className="swipe-delete" disabled={child==='其他'} onClick={()=>onTrash('categoryChild',child,{groupName:group.name,childName:child},{...ledger,categoryGroups:groups.map(item=>item.name===group.name?{...item,children:item.children.filter(name=>name!==child)}:item)})}><Trash2 size={18}/><span>删除</span></button></>}><div className="category-child-row"><CategoryMark group={group.name} name={child} custom={group.childIcons?.[child]}/><span>{child}</span></div></SwipeActions>)}</div><div className="category-add"><input value={childNames[group.name]||''} onChange={event=>setChildNames({...childNames,[group.name]:event.target.value})} maxLength={20} placeholder="添加小类"/><button type="button" disabled={!childNames[group.name]?.trim()||group.children.includes(childNames[group.name].trim())} onClick={()=>{saveGroups(groups.map(item=>item.name===group.name?{...item,children:[...item.children,childNames[group.name].trim()]}:item));setChildNames({...childNames,[group.name]:''})}}>添加</button></div></>}</section>)}</div><div className="category-add category-add-group"><input value={groupName} onChange={event=>setGroupName(event.target.value)} maxLength={20} placeholder="添加大类"/><button type="button" disabled={!groupName.trim()||groups.some(group=>group.name===groupName.trim())} onClick={()=>{saveGroups([...groups,{name:groupName.trim(),icon:'✨',children:['其他']}]);setGroupName('')}}>添加大类</button></div>{editing&&<Modal title={editing.icon?'选择图标':'编辑分类'} close={()=>setEditing(null)}>{editing.icon?<div className="category-icon-grid">{icons.map(icon=><button key={icon} type="button" onClick={()=>{saveGroups(groups.map(group=>group.name===editing.group?editing.child?{...group,childIcons:{...group.childIcons,[editing.child]:icon}}:{...group,icon}:group));setEditing(null)}}>{icon}</button>)}</div>:<><label>分类名称<input autoFocus value={draft} maxLength={20} onChange={event=>setDraft(event.target.value)}/></label><button type="button" className="submit" disabled={!draft.trim()} onClick={rename}>保存</button></>}</Modal>}</Page>
}
function Page({title,action,onAction,children}:{title:string;action?:string;onAction?:()=>void;children:React.ReactNode}) { return <><div className="page-title"><h1>{title}</h1>{action&&<button className="title-action" onClick={onAction}>{action.startsWith('添加')||action.startsWith('新建')?<Plus size={17}/>:action==='筛选'?<ListFilter size={16}/>:null}{action}</button>}</div>{children}</> }
function Empty({text}:{text:string}) { return <div className="empty"><Sparkles size={22}/><p>{text}</p></div> }
function Modal({title,children,close,autoFocus=true,className=''}:{title:string;children:React.ReactNode;close:()=>void;autoFocus?:boolean;className?:string}) {
  const ref = useRef<HTMLFormElement>(null)
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(()=>{
    const prior = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if(autoFocus&&!window.matchMedia('(pointer: coarse)').matches)ref.current?.querySelector<HTMLInputElement>('input')?.focus({preventScroll:true})
    const key = (e:KeyboardEvent)=>{
      if(e.key==='Escape') closeRef.current()
      if(e.key==='Tab'){
        const nodes = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea')||[])
        const first=nodes[0], last=nodes[nodes.length-1]
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
        if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
      }
    }
    document.addEventListener('keydown',key)
    return ()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',key);prior?.focus()}
  },[])
  return createPortal(<div className="shade" onClick={e=>{if(e.target===e.currentTarget)close()}}><form ref={ref} role="dialog" aria-modal="true" aria-label={title} className={`modal ${className}`} onSubmit={e=>e.preventDefault()}><button type="button" aria-label="关闭弹窗" className="close" onClick={close}><X/></button><h2>{title}</h2>{children}</form></div>,document.body)
}
function TransactionForm({close,save,initial,groups,budgets,mealTimes,quick,pinned,onPin,onAddCategory}:{
  close:()=>void;save:(x:Transaction)=>void;initial?:Transaction;groups:CategoryGroup[];budgets:BudgetAllocation[];mealTimes?:MealTimes
  quick:CategoryChoice[];pinned:CategoryChoice[];onPin:(choice:CategoryChoice)=>void;onAddCategory:(choice:CategoryChoice)=>void
}) {
  const startingTime=initial?.time||currentTime()
  const chooseAutomatic=(time:string)=>automaticDiningSelection(time,groups,mealTimes)
  const automatic=chooseAutomatic(startingTime)
  const originalGroup=initial?(initial.categoryGroup||groupForCategory(groups,initial.category)):automatic.group
  const [group,setGroup]=useState(originalGroup)
  const [category,setCategory]=useState(initial?.category||automatic.category)
  const [title,setTitle]=useState(initial?.title||'')
  const [amount,setAmount]=useState(initial?String(initial.amount):'')
  const fields=useRef<HTMLDivElement>(null)
  const [entryPane,setEntryPane]=useState<'quick'|'categories'|'details'>(quick.length?'quick':'categories')
  useEffect(()=>{fields.current?.scrollTo(0,0)},[entryPane])
  const [manual,setManual]=useState(false)
  const [date,setDate]=useState(initial?.date||dateKey(new Date()))
  const [time,setTime]=useState(startingTime)
  const [note,setNote]=useState(initial?.note||'')
  const [budgetId,setBudgetId]=useState(initial?.budgetId||'')
  const [touched,setTouched]=useState(!!initial)
  const [addingCategory,setAddingCategory]=useState(false)
  const [categoryName,setCategoryName]=useState('')
  const activeGroup:CategoryGroup=groups.find(item=>item.name===group)??{name:group,children:[],kind:undefined}
  const unchanged=!!initial&&category===initial.category&&group===originalGroup
  const isPinned=pinned.some(item=>sameCategory(item,{group,category}))
  const chooseCategory=(choice:CategoryChoice)=>{
    if(choice.group!==group)setBudgetId('')
    setGroup(choice.group);setCategory(choice.category);setTouched(true)
  }
  const finishAddingCategory=()=>{
    const name=categoryName.trim()
    if(!name)return
    if(!activeGroup.children.includes(name)) onAddCategory({group:activeGroup.name,category:name})
    chooseCategory({group:activeGroup.name,category:name})
    setCategoryName('');setAddingCategory(false)
  }
  const foodKind=unchanged?diningKind(initial):(group==='饮食'||activeGroup.kind==='meal')?diningKind({id:'',title:'',amount:0,date:'',category,categoryGroup:'饮食'}):activeGroup.kind||(group==='三餐'?'meal':group==='夜宵'?'night':group==='零食饮品'?'snack':null)
  const chooseGroup=(name:string)=>{const item=groups.find(item=>item.name===name)!;setGroup(name);setCategory((name==='三餐'||name==='饮食')?mealCategoryForTime(time,item.children,mealTimes):item.children[0]);setTouched(true);setBudgetId('')}
  const chooseTime=(value:string)=>{setTime(value);if(!touched&&value){const next=chooseAutomatic(value);setGroup(next.group);setCategory(next.category)}}
  const key=(value:string)=>{
    if(value==='⌫'){setAmount(amount.slice(0,-1));return}
    if(value==='清空'){setAmount('');return}
    if(value==='.'&&amount.includes('.'))return
    const next=value==='.'&&!amount?'0.':amount==='0'&&value!=='.'?value:amount+value
    if(/^\d{0,9}(\.\d{0,2})?$/.test(next))setAmount(next)
  }
  const submit=(again=false)=>{
    if(!validAmount(amount)||!date||!time)return
    save({...initial,id:initial?.id||uid(),title:title.trim()||category,amount:+amount,category,
      categoryGroup:unchanged?initial.categoryGroup:group,
      diningKind:unchanged?initial.diningKind:foodKind||undefined,
      date,time,note:note.trim()||undefined,
      source:unchanged?initial.source:foodKind==='meal'?'meal':initial?.source==='wish'||initial?.source==='fixed'?initial.source:'general',
      budgetId:foodKind?(unchanged?initial.budgetId:diningBudgetId(foodKind,budgets)):(budgetId||undefined)})
    if(again){setAmount('');setTitle('');setNote('')}else if(!initial)close()
  }
  return <Modal className="transaction-modal" autoFocus={false} title={initial?'编辑账目':'记一笔'} close={close}>
    <div className="transaction-amount">
      <div className="quick-entry"><small><CategoryMark group={group} name={category} custom={activeGroup.childIcons?.[category]}/>{category}</small><div><span>¥</span>{manual?<input autoFocus inputMode="decimal" value={amount} onChange={event=>setAmount(event.target.value)} placeholder="0.00"/>:<output style={{fontSize:amount.length>8?'clamp(18px,5.4vw,26px)':undefined}} aria-label="支出金额">{amount||'0.00'}</output>}</div><button type="button" className="keyboard-mode" aria-label={manual?'数字键盘':'输入法'} onClick={()=>setManual(!manual)}><Keyboard size={21}/></button><WorkCost className="entry-work-cost" amount={Number(amount)} date={date}/></div>
      {!manual&&<div className="entry-keypad" aria-label="记账数字键盘">{['1','2','3','4','5','6','7','8','9','.','0','⌫'].map(value=><button type="button" aria-label={value==='⌫'?'退格':value} key={value} onClick={()=>key(value)}>{value==='⌫'?<Delete size={22}/>:value}</button>)}</div>}
    </div>
    <div ref={fields} className="transaction-fields" role="region" aria-label="分类与账目详情" tabIndex={0}>
      <div className="entry-tabs segments">
        {quick.length>0&&<button aria-pressed={entryPane==='quick'} onClick={()=>setEntryPane('quick')} type="button">常用</button>}
        <button aria-pressed={entryPane==='categories'} onClick={()=>setEntryPane('categories')} type="button">全部分类</button>
        <button aria-pressed={entryPane==='details'} onClick={()=>setEntryPane('details')} type="button">时间与备注</button>
      </div>
      {(entryPane==='categories'||(!quick.length&&entryPane==='quick'))&&<div className="entry-categories"><div className="entry-groups">{groups.map(item=><button type="button" key={item.name} className={group===item.name?'active':''} onClick={()=>chooseGroup(item.name)}>{item.name}</button>)}</div><div className="entry-children">{activeGroup.children.map(child=><button type="button" key={child} className={category===child?'active':''} onClick={()=>{setCategory(child);setTouched(true)}}><CategoryMark name={child} group={group} custom={activeGroup.childIcons?.[child]}/>{child}</button>)}</div></div>}
      {entryPane==='quick'&&quick.length>0&&<div className="entry-quick-categories"><div className="entry-children">{quick.map(choice=><button type="button" key={JSON.stringify(choice)} className={sameCategory(choice,{group,category})?'active':''} onClick={()=>chooseCategory(choice)}><CategoryMark name={choice.category} group={choice.group} custom={groups.find(g=>g.name===choice.group)?.childIcons?.[choice.category]}/>{choice.category}<small>{choice.group}</small></button>)}</div></div>}
      {entryPane==='quick'&&quick.length>0&&<button type="button" className="entry-shortcut" onClick={()=>setEntryPane('details')}><CalendarDays size={16}/>{date}　{time}<ChevronRight size={15}/></button>}
      {entryPane!=='details'&&<><div className="entry-category-tools">
        <button type="button" aria-pressed={isPinned} disabled={!activeGroup.children.includes(category)} onClick={()=>onPin({group,category})}>{isPinned?<PinOff size={15}/>:<Pin size={15}/>}{isPinned?'取消置顶':'置顶分类'}</button>
        <button type="button" disabled={!groups.some(item=>item.name===group)} onClick={()=>setAddingCategory(!addingCategory)}>{addingCategory?<X size={16}/>:<Plus size={16}/>}{addingCategory?'取消新增':'新增小类'}</button>
      </div>
      {addingCategory&&<div className="category-add"><input aria-label="小类名称" placeholder={activeGroup.name+'的小类名称'} maxLength={20} value={categoryName} onChange={event=>setCategoryName(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();finishAddingCategory()}}}/><button type="button" disabled={!categoryName.trim()} onClick={finishAddingCategory}>添加</button></div>}
      <small className="entry-budget-note">{foodKind?'计入'+(budgets.find(item=>item.kind===foodKind)?.name||group)+'预算':'计入剩余预算或指定预算'}</small></>}
      {entryPane==='details'&&<div className="entry-details"><div><label>名称（可选）<input value={title} onChange={event=>setTitle(event.target.value)} placeholder={'默认：'+category}/></label><div className="date-time-fields"><label>日期<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><label>时间<input type="time" value={time} onChange={event=>chooseTime(event.target.value)}/></label></div><label>备注<textarea value={note} onChange={event=>setNote(event.target.value)} maxLength={120}/></label>{!foodKind&&<label>支付预算<select value={budgetId} onChange={event=>setBudgetId(event.target.value)}><option value="">剩余预算</option>{budgets.filter(item=>item.kind!=='meal').map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>}</div></div>}
    </div>
    <div className="entry-actions">{!initial&&<button type="button" disabled={!validAmount(amount)} onClick={()=>submit(true)}>再记一笔</button>}<button type="button" className="submit" disabled={!validAmount(amount)||!date||!time} onClick={()=>submit()}>{initial?'保存修改':'保存'}</button></div>
  </Modal>
}
const subscriptionCycles:Record<Subscription['cycle'],string>={monthly:'月付',quarterly:'季付',yearly:'年付',custom:'自定义 / 待确认'}
const renewalLabels:Record<Subscription['autoRenew'],string>={unknown:'待确认',on:'已开启',off:'已关闭'}
const newSubscription=():Subscription=>({id:uid(),name:'',plan:'',cycle:'custom',endDate:'',autoRenew:'unknown'})

function SubscriptionsPage({items,transactions,onEdit,onDelete}:{
  items:Subscription[];transactions:Transaction[];onEdit:(item:Subscription)=>void;onDelete:(item:Subscription)=>void
}) {
  const sorted=[...items].sort((a,b)=>(a.endDate||'9999').localeCompare(b.endDate||'9999'))
  return <Page title="订阅管理" action="添加订阅" onAction={()=>onEdit(newSubscription())}>
    <div className="records-panel">{sorted.length?sorted.map(item=>{
      const linked=transactions.find(transaction=>transaction.id===item.transactionId)
      return <SwipeActions key={item.id} actionCount={2} actions={<>
        <button className="swipe-edit" onClick={()=>onEdit(item)}><Pencil size={18}/>编辑</button>
        <button className="swipe-delete" onClick={()=>onDelete(item)}><Trash2 size={18}/>删除</button>
      </>}>
        <button type="button" className="line subscription-row" onClick={()=>onEdit(item)}>
          <span><b>{item.name}</b><small>{[item.plan,subscriptionCycles[item.cycle]].filter(Boolean).join(' · ')}</small><small>{item.endDate?item.endDate+' 到期':'到期日待补'} · 自动续费{renewalLabels[item.autoRenew]}</small></span>
          {linked&&<strong><Money value={linked.amount}/></strong>}
        </button>
      </SwipeActions>
    }):<div className="panel"><Empty text="还没有订阅。也可以从已有账目的滑动菜单添加。"/></div>}</div>
  </Page>
}

function SubscriptionForm({item,linked,close,save}:{item:Subscription;linked?:Transaction;close:()=>void;save:(item:Subscription)=>void}) {
  const [draft,setDraft]=useState(item)
  return <Modal title="订阅资料" close={close} autoFocus={false}>
    <label>服务名<input value={draft.name} maxLength={60} onChange={event=>setDraft({...draft,name:event.target.value})}/></label>
    <label>套餐<input value={draft.plan} maxLength={60} onChange={event=>setDraft({...draft,plan:event.target.value})}/></label>
    <label>付款周期<select value={draft.cycle} onChange={event=>setDraft({...draft,cycle:event.target.value as Subscription['cycle']})}>{Object.entries(subscriptionCycles).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label>到期日期<input type="date" value={draft.endDate} onChange={event=>setDraft({...draft,endDate:event.target.value})}/></label>
    <label>自动续费<select value={draft.autoRenew} onChange={event=>setDraft({...draft,autoRenew:event.target.value as Subscription['autoRenew']})}>{Object.entries(renewalLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    {linked&&<p className="description">关联账目 · {linked.date} · {linked.title} · <Money value={linked.amount}/></p>}
    <button type="button" className="submit" disabled={!draft.name.trim()} onClick={()=>{if(draft.name.trim())save({...draft,name:draft.name.trim(),plan:draft.plan.trim()})}}>保存订阅</button>
  </Modal>
}

function IncomeForm({close,save,initial}:{close:()=>void;save:(income:Income)=>void;initial?:Income}) {
  const [category,setCategory]=useState(initial?.category||'工资')
  const [title,setTitle]=useState(initial?.title||'')
  const [amount,setAmount]=useState(initial?String(initial.amount):'')
  const [date,setDate]=useState(initial?.date||dateKey(new Date()))
  const [time,setTime]=useState(initial?.time||currentTime())
  return <Modal title={initial?'编辑收入':'记收入'} close={close}><div className="quick-entry"><small>收入金额</small><div><span>¥</span><input autoFocus type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={event=>setAmount(event.target.value)} placeholder="0.00"/></div></div><div className="entry-categories"><b>收入分类</b><div className="entry-children">{['工资','奖金','兼职','退款','其他'].map(name=><button type="button" key={name} className={category===name?'active':''} onClick={()=>setCategory(name)}>{name}</button>)}</div></div><label>名称（可选）<input value={title} onChange={event=>setTitle(event.target.value)} placeholder={`默认：${category}`}/></label><div className="date-time-fields"><label>到账日期<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><label>到账时间<input type="time" value={time} onChange={event=>setTime(event.target.value)}/></label></div><button type="button" className="submit" disabled={!validAmount(amount)||!date||!time} onClick={()=>{save({id:initial?.id||uid(),title:title.trim()||category,category,amount:+amount,date,time});close()}}>保存收入</button></Modal>
}
function OffLedgerExpenseForm({close,save,initial,categories}:{close:()=>void;save:(expense:OffLedgerExpense)=>void;initial?:OffLedgerExpense;categories:string[]}) {
  const [title,setTitle]=useState(initial?.title||'')
  const [amount,setAmount]=useState(initial?String(initial.amount):'')
  const [category,setCategory]=useState(initial?.category||'其他')
  const [date,setDate]=useState(initial?.date||dateKey(new Date()))
  const [endDate,setEndDate]=useState(initial?.endDate||initial?.date||dateKey(new Date()))
  const [note,setNote]=useState(initial?.note||'')
  const valid=validAmount(amount)&&!!date&&!!endDate&&endDate>=date
  return <Modal autoFocus={false} title={initial?'编辑账外估算支出':'记账外支出'} close={close}><div className="quick-entry"><small>这笔期间的合计金额</small><div><span>¥</span><input type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={event=>setAmount(event.target.value)} placeholder="0.00"/></div><WorkCost amount={Number(amount)} date={date}/></div><p className="off-ledger-help">用于补记大额支出，或几天合计的估算金额。会单独统计，不会生成日常账目，也不影响预算和支出图表。</p><label>分类<select value={category} onChange={event=>setCategory(event.target.value)}>{[...new Set(categories)].map(name=><option key={name} value={name}>{name}</option>)}</select></label><label>名称（可选）<input value={title} onChange={event=>setTitle(event.target.value)} placeholder="默认：其他支出"/></label><div className="date-time-fields"><label>大致开始日期<input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><label>大致结束日期<input type="date" min={date} value={endDate} onChange={event=>setEndDate(event.target.value)}/></label></div><label>备注（可选）<textarea value={note} maxLength={160} onChange={event=>setNote(event.target.value)} placeholder="例如：国庆期间的额外开销"/></label>{endDate<date&&<small role="alert" className="meal-time-error">结束日期不能早于开始日期。</small>}<button type="button" className="submit" disabled={!valid} onClick={()=>{save({id:initial?.id||uid(),title:title.trim()||'其他支出',amount:+amount,category,date,...(endDate!==date?{endDate}:{}),note:note.trim()||undefined});close()}}>{initial?'保存修改':'保存账外支出'}</button></Modal>
}
function WishForm({close,add,initial}:{close:()=>void;add:(x:Wish)=>void;initial?:Wish}) { const [title,setTitle]=useState(initial?.title||'');const [amount,setAmount]=useState(initial?String(initial.amount):'');const [intensity,setIntensity]=useState(initial?.intensity||5);const [source,setSource]=useState<Wish['source']>(initial?.source||'budget');return <Modal title={initial?'编辑愿望':'添加愿望'} close={close}><label>想买什么<input autoFocus value={title} onChange={e=>setTitle(e.target.value)} /></label><label>预计价格<input type="number" value={amount} onChange={e=>setAmount(e.target.value)} /></label><label>愿望强度：<b>{intensity}/10</b><input type="range" min="1" max="10" value={intensity} onChange={e=>setIntensity(+e.target.value)}/></label><label>资金来源<select value={source} onChange={e=>setSource(e.target.value as Wish['source'])}><option value="budget">本月可支配额度</option><option value="freedom">自由基金</option><option value="undecided">暂未决定</option></select></label><button type="button" className="submit" disabled={!title.trim() || !validAmount(amount)} onClick={()=>{if(title.trim()&&validAmount(amount)){add({id:initial?.id||uid(),title,amount:+amount,intensity,source});close()}}}>{initial?'保存愿望':'加入愿望清单'}</button></Modal>}
