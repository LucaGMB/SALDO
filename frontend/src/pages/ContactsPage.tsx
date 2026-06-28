import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Users, Pencil, UserCheck, Link, TrendingUp, TrendingDown, Eye } from 'lucide-react'
import { listContacts, createContact, updateContact, deleteContact, inviteContact, getContactBalances } from '@/api/contacts'
import type { ContactBalanceDto, ContactDto } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { toast } from '@/hooks/useToast'

const contactSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  nickname: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  notes: z.string().optional(),
  autoAcceptDebts: z.boolean().optional(),
})

type ContactFormValues = z.infer<typeof contactSchema>

function ContactFormDialog({
  open,
  onOpenChange,
  contact,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  contact?: ContactDto
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: contact
      ? {
          firstName: contact.firstName,
          lastName: contact.lastName ?? '',
          nickname: contact.nickname ?? '',
          email: contact.email ?? '',
          phone: contact.phone ?? '',
          notes: contact.notes ?? '',
          autoAcceptDebts: contact.autoAcceptDebts,
        }
      : {
          firstName: '',
          lastName: '',
          nickname: '',
          email: '',
          phone: '',
          notes: '',
          autoAcceptDebts: false,
        },
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (values: ContactFormValues) => {
      const payload = {
        firstName: values.firstName,
        lastName: values.lastName || null,
        nickname: values.nickname || null,
        email: values.email || null,
        phone: values.phone || null,
        notes: values.notes || null,
        autoAcceptDebts: values.autoAcceptDebts ?? false,
      }
      return contact
        ? updateContact(contact.id, payload)
        : createContact(payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      form.reset()
      onOpenChange(false)
    },
  })

  const isLinked = contact?.linkedUserId != null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {contact ? t('contacts.editContact') : t('contacts.newContact')}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutate(v))} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('contacts.firstName')}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('contacts.lastName')} ({t('common.optional')})
                    </FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="nickname"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('contacts.nickname')} ({t('common.optional')})
                  </FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('contacts.email')} ({t('common.optional')})
                  </FormLabel>
                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('contacts.phone')} ({t('common.optional')})
                  </FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('contacts.notes')} ({t('common.optional')})
                  </FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isLinked && (
              <FormField
                control={form.control}
                name="autoAcceptDebts"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <FormLabel className="text-sm font-medium">
                        {t('contacts.autoAcceptDebts')}
                      </FormLabel>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t('contacts.autoAcceptDebtsDescription')}
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value ?? false}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? t('common.saving') : t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export default function ContactsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editContact, setEditContact] = useState<ContactDto | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ContactDto | null>(null)
  const [linkingId, setLinkingId] = useState<string | null>(null)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => listContacts({ size: 100 }),
    refetchInterval: 1000 * 30,
  })

  const { data: balances } = useQuery({
    queryKey: ['contacts', 'balances'],
    queryFn: () => getContactBalances(),
    refetchInterval: 1000 * 30,
  })

  const balanceByContact = (balances ?? []).reduce<Record<string, ContactBalanceDto[]>>((acc, b) => {
    if (!acc[b.contactId]) acc[b.contactId] = []
    acc[b.contactId].push(b)
    return acc
  }, {})

  const { mutate: doDelete, isPending: deleting } = useMutation({
    mutationFn: (id: string) => deleteContact(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      setDeleteTarget(null)
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        t('contacts.deleteError')
      toast({ title: msg, variant: 'destructive' })
    },
  })

  const { mutate: doLink, isPending: linking } = useMutation({
    mutationFn: (id: string) => inviteContact(id),
    onSuccess: (result) => {
      setLinkingId(null)
      const messageKey = `contacts.linkResult.${result.type}` as const
      toast({ title: t(messageKey as Parameters<typeof t>[0]) })
      if (result.type === 'already_linked') {
        void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      }
    },
    onError: () => {
      setLinkingId(null)
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  const contacts = data?.content ?? []
  const filtered = search
    ? contacts.filter(
        (c) =>
          `${c.firstName} ${c.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
          (c.email?.toLowerCase().includes(search.toLowerCase()) ?? false)
      )
    : contacts

  function getInitials(contact: ContactDto) {
    return `${contact.firstName[0] ?? ''}${contact.lastName?.[0] ?? ''}`.toUpperCase()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">{t('contacts.title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('contacts.newContact')}
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder={t('contacts.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : isError ? (
        <EmptyState
          icon={Users}
          title={t('errors.loadError')}
          action={{ label: t('errors.retry'), onClick: () => window.location.reload() }}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('contacts.noContacts')}
          action={{ label: t('contacts.newContact'), onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((contact) => (
            <Card key={contact.id} className="hover:bg-muted/50 transition-colors">
              <CardContent className="flex items-start gap-3 pt-4">
                <Avatar className="h-10 w-10 shrink-0">
                  <AvatarFallback className="text-sm">{getInitials(contact)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-foreground truncate">
                      {contact.firstName} {contact.lastName}
                    </p>
                    {contact.linkedUserId && (
                      <Badge className="bg-green-500 text-white border-transparent text-xs shrink-0">
                        <UserCheck className="h-3 w-3 mr-1" />
                        {t('contacts.linked')}
                      </Badge>
                    )}
                  </div>
                  {contact.nickname && (
                    <p className="text-xs text-muted-foreground">"{contact.nickname}"</p>
                  )}
                  {contact.email && (
                    <p className="text-sm text-muted-foreground truncate">{contact.email}</p>
                  )}
                  {contact.phone && (
                    <p className="text-sm text-muted-foreground">{contact.phone}</p>
                  )}
                  {balanceByContact[contact.id]?.map((b) => (
                    <div key={b.currency} className="mt-2 space-y-0.5">
                      {b.activeOwedToMe > 0 && (
                        <div className="flex items-center gap-1 text-xs text-green-600">
                          <TrendingDown className="h-3 w-3" />
                          <span>{t('contacts.activeOwed')}: <CurrencyAmount amount={b.activeOwedToMe} currency={b.currency} /></span>
                        </div>
                      )}
                      {b.activeIOwe > 0 && (
                        <div className="flex items-center gap-1 text-xs text-red-600">
                          <TrendingUp className="h-3 w-3" />
                          <span>{t('contacts.activeIOwe')}: <CurrencyAmount amount={b.activeIOwe} currency={b.currency} /></span>
                        </div>
                      )}
                      {b.futureOwedToMe > 0 && (
                        <div className="flex items-center gap-1 text-xs text-purple-600">
                          <TrendingDown className="h-3 w-3 opacity-60" />
                          <span>{t('contacts.futureOwed')}: <CurrencyAmount amount={b.futureOwedToMe} currency={b.currency} /></span>
                        </div>
                      )}
                      {b.futureIOwe > 0 && (
                        <div className="flex items-center gap-1 text-xs text-purple-600">
                          <TrendingUp className="h-3 w-3 opacity-60" />
                          <span>{t('contacts.futureIOwe')}: <CurrencyAmount amount={b.futureIOwe} currency={b.currency} /></span>
                        </div>
                      )}
                    </div>
                  ))}
                  {!contact.linkedUserId && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 h-7 text-xs"
                      disabled={linking && linkingId === contact.id}
                      onClick={() => {
                        setLinkingId(contact.id)
                        doLink(contact.id)
                      }}
                    >
                      <Link className="h-3 w-3 mr-1" />
                      {linking && linkingId === contact.id
                        ? t('common.loading')
                        : t('contacts.linkAccount')}
                    </Button>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => navigate(`/app/contacts/${contact.id}`)}
                        aria-label={t('contacts.viewContact')}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{t('contacts.viewContact')}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setEditContact(contact)}
                        aria-label={t('contacts.editContact')}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{t('contacts.editContact')}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(contact)}
                        aria-label={t('contacts.deleteContact')}
                      >
                        <span className="text-xs">✕</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{t('contacts.deleteContact')}</TooltipContent>
                  </Tooltip>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ContactFormDialog open={createOpen} onOpenChange={setCreateOpen} />

      {editContact && (
        <ContactFormDialog
          open={!!editContact}
          onOpenChange={(o) => { if (!o) setEditContact(null) }}
          contact={editContact}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}
        title={t('contacts.confirmDelete')}
        description={t('contacts.confirmDeleteMessage')}
        confirmLabel={t('common.delete')}
        onConfirm={() => deleteTarget && doDelete(deleteTarget.id)}
        destructive
        loading={deleting}
      />
    </div>
  )
}
