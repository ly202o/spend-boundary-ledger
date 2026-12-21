export type FundingSource = 'budget' | 'freedom' | 'undecided'
export type Transaction = { id: string; title: string; amount: number; category: string; categoryGroup?: string; diningKind?: 'meal'|'night'|'snack'; date: string; time?: string; note?: string; source?: 'meal' | 'general' | 'wish' | 'fixed'; budgetId?: string; budgetImpact?: boolean; fixedExpenseId?: string }
export type Reservation = { id: string; title: string; amount: number; type: 'fixed' | 'wish'; active: boolean; paid: boolean }
export type Wish = { id: string; title: string; amount: number; intensity: number; source: FundingSource; note?: string }
export type ShoppingItem={id:string;title:string;quantity:number;unitPrice?:number;note?:string;purchased:boolean}
export type Expense = {
  id: string
  title: string
  amount: number
  active: boolean
  /** Kept for data created before monthly payment tracking was introduced. */
  paid: boolean
  /** The YYYY-MM in which this recurring expense was last paid. */
  paidMonth?: string
  category: string
}
export type Income = { id: string; title: string; amount: number; date: string; time?: string; category?: string }
export type OffLedgerExpense = { id: string; title: string; amount: number; category: string; date: string; endDate?: string; note?: string }
export type CategoryGroup = { name: string; children: string[]; icon?: string; childIcons?: Record<string,string>; kind?: 'meal'|'night'|'snack' }
export type CategoryChoice = { group: string; category: string }
export type Subscription = {
  id: string
  name: string
  plan: string
  cycle: 'monthly' | 'quarterly' | 'yearly' | 'custom'
  endDate: string
  autoRenew: 'unknown' | 'on' | 'off'
  transactionId?: string
}
export type BudgetAllocation = { pool?:{enabled:boolean;amount:number}; id: string; name: string; amount: number; kind: 'meal' | 'night' | 'snack' | 'rent' | 'custom' }
export type SpendingCategory = 'food'|'meal'|'night'|'snack'|'other'|'all'
export type WorkPunch={start?:string;end?:string;endEstimated?:boolean;endNextDay?:boolean;startDefault?:boolean}
export type RestSettings={eventMode?:'festival'|'custom';workDays?:number[];breakMinutes?:number;breakStart?:string;monthlySalary?:number;weekday?:number;title:string;payday:number;eventName:string;eventDate:string;dailyWage:number;workStart:string;workEnd:string;countdownMode?:'payday'|'event';punches?:Record<string,WorkPunch>;todayWork?:{date:string;start:string;end:string}}
export type HomeCard = {id:string;type:'balance'|'spending'|'rest';rest?:RestSettings;category?:SpendingCategory;period?:'week'|'seven'|'month';balanceMode?:'minimal'|'detail'}
export type TrashKind = 'transaction' | 'income' | 'offLedgerExpense' | 'wish' | 'shopping' | 'budget' | 'categoryGroup' | 'categoryChild' | 'book' | 'reset' | 'subscription'
export type TrashEntry = { id: string; bookId: string; kind: TrashKind; label: string; deletedAt: string; data: unknown }
export type LedgerBook = { id: string; name: string; ledger: Ledger }
export type LedgerWorkspace = { version: 1; activeBookId: string; books: LedgerBook[]; trash: TrashEntry[] }
export type MealTimes = { breakfast: string; lunch: string; dinner: string; supper: string }
export type ChartThresholds = { nearPercent: number; moderatePercent?: number; severePercent: number }
export type ChartColors = { within: string; near: string; over: string; moderate?: string; severe: string }
export type DisplayPreferences = { groupThousands: boolean; font: 'system' | 'rounded' | 'serif'; netSalary?: number; theme?: 'system' | 'light' | 'dark' }
export type Ledger = { categoryPresetVersion?: number; pinnedCategories?: CategoryChoice[]; subscriptions?: Subscription[]; foodPattern?:'stripe'|'dots'|'lines'|'outline'|'fade'|'none'; splitFoodAmounts?:boolean; monthlyBudget: number; mealBudget: number; rentBudget?: number; otherBudget?: number; budgets?: BudgetAllocation[]; budgetVersion?: number; mode: 'dynamic' | 'fixed'; fixedDailyAmount?: number; mealTimes?: MealTimes; spendingPeriod?: 'week' | 'seven' | 'month'; homeCards?: HomeCard[]; diningVersion?: number; foodVersion?: number; homeBalanceMode?: 'minimal' | 'detail'; homeFirstCard?: 'balance' | 'chart'; chartThresholds?: ChartThresholds; chartColors?: ChartColors; chartSquareOpacity?: number; billingStartDay?: number; categories?: string[]; categoryGroups?: CategoryGroup[]; transactions: Transaction[]; incomes?: Income[]; offLedgerExpenses?: OffLedgerExpense[]; wishes: Wish[]; shoppingItems?: ShoppingItem[]; expenses: Expense[]; display?: DisplayPreferences; updatedAt?: string }
