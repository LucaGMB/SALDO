export type DebtStatus =
  | 'BORRADOR'
  | 'FUTURA'
  | 'ACTIVA'
  | 'PARCIALMENTE_PAGADA'
  | 'PAGADA'
  | 'VENCIDA'
  | 'ARCHIVADA'

export type InvitationStatus =
  | 'PENDIENTE'
  | 'ACEPTADA'
  | 'RECHAZADA'
  | 'CANCELADA'
  | 'EXPIRADA'

export type InterestType = 'SIMPLE' | 'COMPOUND'
export type AccrualFrequency = 'DAILY' | 'MONTHLY' | 'YEARLY'
export type RecurringFrequency = 'WEEKLY' | 'MONTHLY' | 'YEARLY'

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

export interface UserDto {
  id: string
  email: string
  displayName: string
  avatarUrl: string | null
  preferredCurrency: string
  numberFormat: string | null
  installmentsExpandedDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface InterestConfigDto {
  interestEnabled: boolean
  rate: number | null
  interestType: InterestType | null
  accrualFrequency: AccrualFrequency | null
  startDate: string | null
}

export interface RecurringConfigDto {
  recurringEnabled: boolean
  frequency: RecurringFrequency | null
  intervalValue: number | null
  startDate: string | null
  endDate: string | null
}

export interface InstallmentSummaryDto {
  id: string
  number: number
  amount: number
  currency: string
  closingDate: string | null
  dueDate: string | null
  status: DebtStatus
  amountPaid: number
}

export interface CardDto {
  id: number
  name: string
  lastFourDigits?: string | null
  limitAmount?: number | null
  currency?: string
  closingDay?: number | null
  dueDay?: number | null
  color?: string | null
  currentClosingDate: string | null
  currentDueDate: string | null
  createdAt: string
  updatedAt: string
}

export interface DebtSummaryDto {
  id: string
  creatorId: string
  creditorUserId: string | null
  creditorContactId: string | null
  debtorUserId: string | null
  debtorContactId: string | null
  description: string
  originalAmount: number
  originalCurrency: string
  settlementCurrency: string
  closingDate: string | null
  dueDate: string | null
  status: DebtStatus
  installmentNumber: number | null
  parentDebtId: string | null
  installmentCount: number | null
  archived: boolean
  recurringEnabled: boolean
  createdAt: string
  updatedAt: string
  creditorName: string | null
  debtorName: string | null
  cardId: number | null
  cardName: string | null
  accountId?: string | null
  accountName?: string | null
}

export interface DebtDto extends DebtSummaryDto {
  estimatedExchangeRate: number | null
  manualExchangeRate: number | null
  interestConfig: InterestConfigDto
  recurringConfig: RecurringConfigDto
  installments: InstallmentSummaryDto[] | null
  balance: number
  accruedInterest: number
}

export interface DebtStatsDto {
  activeOwedToMe: Record<string, number>
  activeIOwe: Record<string, number>
  futureOwedToMe: Record<string, number>
  futureIOwe: Record<string, number>
  nextMonthOwedToMe: Record<string, number>
  nextMonthIOwe: Record<string, number>
  activeCount: number
  overdueCount: number
  futureCount: number
}

export interface ContactDto {
  id: string
  firstName: string
  lastName: string
  nickname: string | null
  email: string | null
  phone: string | null
  notes: string | null
  linkedUserId: string | null
  autoAcceptDebts: boolean
  createdAt: string
  updatedAt: string
}

export interface ContactBalanceDto {
  contactId: string
  contactName: string
  currency: string
  activeOwedToMe: number
  activeIOwe: number
  futureOwedToMe: number
  futureIOwe: number
}

export interface ContactDebtItemDto {
  id: string
  description: string
  originalAmount: number
  originalCurrency: string
  settlementCurrency: string | null
  estimatedExchangeRate: number | null
  manualExchangeRate: number | null
  status: DebtStatus
  dueDate: string | null
  closingDate: string | null
  creditorUserId: string | null
  creditorContactId: string | null
  debtorUserId: string | null
  debtorContactId: string | null
  remainingBalance: number
  installmentCount: number | null
  archived: boolean
  createdAt: string
  updatedAt: string
  creditorName: string | null
  debtorName: string | null
  cardId: number | null
  cardName: string | null
}

export interface PaymentDto {
  id: string
  debtId: string
  amount: number
  currency: string
  exchangeRate: number | null
  paidAt: string
  description: string | null
  recordedById: string
  createdAt: string
  hasAttachment: boolean
  accountId?: string | null
  accountName?: string | null
}

export interface InvitationDto {
  id: string
  type: 'CONTACT' | 'DEBT'
  debtId: string | null
  contactId: string | null
  invitedById: string
  invitedByName: string
  invitedByEmail: string
  invitedUserId: string | null
  invitedEmail: string | null
  acceptedById: string | null
  token: string
  status: InvitationStatus
  expiresAt: string
  createdAt: string
  respondedAt: string | null
  contactName: string | null
  debtDescription: string | null
  debtAmount: number | null
  debtCurrency: string | null
  debtRole: 'CREDITOR' | 'DEBTOR' | null
}

export interface AuditLogDto {
  id: string
  actorId: string | null
  actorName: string | null
  entityType: string
  entityId: string
  fieldName: string | null
  oldValue: string | null
  newValue: string | null
  action: string
  createdAt: string
}

export interface AttachmentDto {
  id: string
  debtId: string
  fileName: string
  contentType: string
  size: number
  uploadedById: string
  createdAt: string
}

export interface AuthResponse {
  accessToken: string
  user?: UserDto
}

export interface AuthStatusResponse {
  hasUsers: boolean
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  email: string
  password: string
  displayName: string
  preferredCurrency?: string
}

export type AccountType =
  | 'CASH'
  | 'BANK'
  | 'DIGITAL_WALLET'
  | 'BROKER'
  | 'CRYPTO'
  | 'OTHER'

export interface AccountDto {
  id: string
  name: string
  type: AccountType
  currency: string
  initialBalance: number
  currentBalance: number
  color?: string | null
  icon?: string | null
  includeInNetWorth: boolean
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateAccountPayload {
  name: string
  type: AccountType
  currency: string
  initialBalance?: number
  color?: string
  icon?: string
  includeInNetWorth?: boolean
}

export interface UpdateAccountPayload {
  name?: string
  type?: AccountType
  currency?: string
  initialBalance?: number
  color?: string
  icon?: string
  includeInNetWorth?: boolean
  archived?: boolean
}

export interface AccountReconciliationDto {
  accountId: string
  accountName: string
  currency: string
  storedBalance: number
  computedBalance: number
  difference: number
  inSync: boolean
}

export type CategoryType = 'EXPENSE' | 'INCOME'

export interface CategoryDto {
  id: string
  name: string
  type: CategoryType
  icon?: string | null
  color?: string | null
  isSystemDefault: boolean
}

export interface CreateCategoryPayload {
  name: string
  type: CategoryType
  icon?: string
  color?: string
}

export type MovementType = 'EXPENSE' | 'INCOME' | 'TRANSFER'

export interface MovementDto {
  id: string
  type: MovementType
  amount: number
  currency: string
  accountId?: string | null
  accountName?: string | null
  destinationAccountId?: string | null
  destinationAccountName?: string | null
  categoryId?: string | null
  categoryName?: string | null
  categoryIcon?: string | null
  categoryColor?: string | null
  cardId?: number | null
  cardName?: string | null
  date: string
  description: string
  notes?: string | null
  installmentCount?: number | null
  installmentNumber?: number | null
  exchangeRate?: number | null
  debtId?: string | null
  createdAt: string
}

export interface CreateMovementPayload {
  type: MovementType
  amount: number
  currency: string
  accountId?: string | null
  destinationAccountId?: string | null
  categoryId?: string | null
  cardId?: number | null
  date: string
  description: string
  notes?: string | null
  installmentCount?: number | null
  installmentNumber?: number | null
  exchangeRate?: number | null
  debtId?: string | null
}

export interface UpdateMovementPayload {
  type?: MovementType
  amount?: number
  currency?: string
  accountId?: string | null
  destinationAccountId?: string | null
  categoryId?: string | null
  cardId?: number | null
  date?: string
  description?: string
  notes?: string | null
  exchangeRate?: number | null
}

export interface MovementStatsDto {
  totalIncomeByCurrency: Record<string, number>
  totalExpenseByCurrency: Record<string, number>
  netCashFlowByCurrency: Record<string, number>
  expensesByCategory: Record<string, number>
}

// Split Expenses
export interface SplitParticipantRequest {
  contactId?: string | null
  isCurrentUser: boolean
  amount: number
  owesCurrentUser?: boolean
}

export interface SplitExpenseRequest {
  title: string
  totalAmount: number
  currency: string
  date?: string
  paidByContactId?: string | null
  accountId?: string | null
  cardId?: number | null
  categoryId?: string | null
  installments?: number | null
  firstDueDate?: string | null
  participants: SplitParticipantRequest[]
}

export interface SplitExpenseResultDto {
  movementId: string | null
  createdDebtIds: string[]
  summary: string
}

export interface DebtCompensationRequest {
  debtId1: string
  debtId2: string
  amount: number
}

export interface DebtCompensationResultDto {
  payment1Id: string
  payment2Id: string
  amountCompensated: number
  message: string
}

// Migration
export interface ExportContactDto {
  id: string
  firstName: string
  lastName?: string | null
  nickname?: string | null
  email?: string | null
  phone?: string | null
  notes?: string | null
}

export interface ExportCardDto {
  id: number
  name: string
  lastFourDigits?: string | null
  limitAmount?: number | null
  currency?: string
  closingDay?: number | null
  dueDay?: number | null
  color?: string | null
}

export interface ExportAccountDto {
  id: string
  name: string
  type: string
  currency: string
  initialBalance: number
  currentBalance: number
  color?: string | null
  icon?: string | null
  includeInNetWorth: boolean
}

export interface ExportDebtDto {
  id: string
  description?: string | null
  originalAmount: number
  originalCurrency: string
  settlementCurrency?: string | null
  closingDate?: string | null
  dueDate?: string | null
  status: string
  installmentCount?: number | null
  installmentNumber?: number | null
  parentDebtId?: string | null
  cardId?: number | null
  creditorContactId?: string | null
  debtorContactId?: string | null
  isUserCreditor: boolean
  isUserDebtor: boolean
}

export interface ExportPaymentDto {
  id: string
  debtId: string
  amount: number
  currency: string
  exchangeRate?: number | null
  paidAt: string
  description?: string | null
  accountId?: string | null
}

export interface MigrationExportDto {
  version: string
  exportedAt: string
  userEmail: string
  contacts: ExportContactDto[]
  cards: ExportCardDto[]
  accounts: ExportAccountDto[]
  debts: ExportDebtDto[]
  payments: ExportPaymentDto[]
}

export interface MigrationSummaryDto {
  contactsImported: number
  cardsImported: number
  accountsImported: number
  debtsImported: number
  paymentsImported: number
  message: string
}

export interface MigrationRemoteRequest {
  remoteUrl: string
  token?: string
  email?: string
  password?: string
}

// Market Quotes
export interface MarketQuoteDto {
  symbol: string
  name: string
  source: string
  price: number
  bidPrice?: number | null
  askPrice?: number | null
  currency: string
  variation24h?: number | null
  updatedAt: string
}

// Investments & Sectors
export interface InvestmentSectorDto {
  id: string
  name: string
  description?: string | null
  targetAllocationPct: number
  actualAllocationPct: number
  totalValueUsd: number
  totalValueArs: number
  color: string
  holdingsCount: number
}

export interface CreateInvestmentSectorPayload {
  name: string
  description?: string
  targetAllocationPct: number
  color?: string
}

export interface UpdateInvestmentSectorPayload {
  name: string
  description?: string
  targetAllocationPct: number
  color?: string
}

export interface InvestmentThesisDto {
  id: string
  sectorId?: string | null
  sectorName?: string | null
  title: string
  assetType: string
  currency: string
  expectedReturnRate?: number | null
  returnRateType?: string | null
  riskLevel: string
  liquidityHorizon: string
  currencyHedge?: string | null
  thesisSummary: string
  pros?: string | null
  risksAndCons?: string | null
  status: string
  recommendedMinHorizonMonths?: number | null
  createdAt: string
  updatedAt: string
}

export interface CreateInvestmentThesisPayload {
  sectorId?: string | null
  title: string
  assetType: string
  currency: string
  expectedReturnRate?: number | null
  returnRateType?: string
  riskLevel: string
  liquidityHorizon: string
  currencyHedge?: string | null
  thesisSummary: string
  pros?: string | null
  risksAndCons?: string | null
  status?: string
  recommendedMinHorizonMonths?: number | null
}

export interface UpdateInvestmentThesisPayload {
  sectorId?: string | null
  title: string
  assetType: string
  currency: string
  expectedReturnRate?: number | null
  returnRateType?: string
  riskLevel: string
  liquidityHorizon: string
  currencyHedge?: string | null
  thesisSummary: string
  pros?: string | null
  risksAndCons?: string | null
  status?: string
  recommendedMinHorizonMonths?: number | null
}

export interface PortfolioHoldingDto {
  id: string
  sectorId?: string | null
  sectorName?: string | null
  thesisId?: string | null
  thesisTitle?: string | null
  accountId?: string | null
  accountName?: string | null
  ticker: string
  name: string
  assetType: string
  currency: string
  quantity: number
  averageBuyPrice: number
  currentPrice: number
  totalCost: number
  currentValue: number
  unrealizedPnlAmount: number
  unrealizedPnlPct: number
  notes?: string | null
  lastPriceUpdatedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface CreatePortfolioHoldingPayload {
  sectorId?: string | null
  thesisId?: string | null
  accountId?: string | null
  ticker: string
  name: string
  assetType: string
  currency: string
  quantity: number
  averageBuyPrice: number
  currentPrice: number
  notes?: string
  deductFromAccountBalance?: boolean
}

export interface UpdatePortfolioHoldingPayload {
  sectorId?: string | null
  thesisId?: string | null
  accountId?: string | null
  ticker: string
  name: string
  assetType: string
  currency: string
  quantity: number
  averageBuyPrice: number
  currentPrice: number
  notes?: string
}

export interface PortfolioSummaryDto {
  totalValueUsd: number
  totalValueArs: number
  totalCostUsd: number
  totalCostArs: number
  unrealizedPnlUsd: number
  unrealizedPnlArs: number
  unrealizedPnlPct: number
  sectors: InvestmentSectorDto[]
  holdings: PortfolioHoldingDto[]
}
