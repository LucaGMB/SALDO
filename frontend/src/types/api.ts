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


