import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, UserPlus, PlusCircle, DollarSign, Repeat, CreditCard, LayoutDashboard, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface StepCardProps {
  number: number
  icon: React.ElementType
  title: string
  children: React.ReactNode
}

function StepCard({ number, icon: Icon, title, children }: StepCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-start gap-3">
        <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">
          {number}
        </div>
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pl-14 text-sm text-muted-foreground space-y-2">
        {children}
      </CardContent>
    </Card>
  )
}

export default function DocsPage() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen">
      <div className="container mx-auto max-w-3xl px-4 py-12 space-y-8">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t('docs.title')}</h1>
            <p className="text-muted-foreground mt-1">{t('docs.subtitle')}</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* 1. Registration */}
          <StepCard number={1} icon={UserPlus} title={t('docs.step1.title')}>
            <ol className="list-decimal pl-4 space-y-1">
              <li>{t('docs.step1.item1')}</li>
              <li>{t('docs.step1.item2')}</li>
              <li>{t('docs.step1.item3')}</li>
            </ol>
            <p className="text-xs italic pt-1">{t('docs.step1.note')}</p>
          </StepCard>

          {/* 2. Creating a debt */}
          <StepCard number={2} icon={PlusCircle} title={t('docs.step2.title')}>
            <ol className="list-decimal pl-4 space-y-1">
              <li>{t('docs.step2.item1')}</li>
              <li>{t('docs.step2.item2')}</li>
              <li>{t('docs.step2.item3')}</li>
              <li>{t('docs.step2.item4')}</li>
            </ol>
            <p className="text-xs italic pt-1">{t('docs.step2.note')}</p>
          </StepCard>

          {/* 3. Interest configuration */}
          <StepCard number={3} icon={DollarSign} title={t('docs.step3.title')}>
            <p>{t('docs.step3.description')}</p>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>{t('docs.step3.simple')}</strong> {t('docs.step3.simpleDesc')}</li>
              <li><strong>{t('docs.step3.compound')}</strong> {t('docs.step3.compoundDesc')}</li>
            </ul>
            <p>{t('docs.step3.accrual')}</p>
            <p className="text-xs italic pt-1">{t('docs.step3.note')}</p>
          </StepCard>

          {/* 4. Recurring payments */}
          <StepCard number={4} icon={Repeat} title={t('docs.step4.title')}>
            <p>{t('docs.step4.description')}</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>{t('docs.step4.daily')}</li>
              <li>{t('docs.step4.weekly')}</li>
              <li>{t('docs.step4.monthly')}</li>
              <li>{t('docs.step4.yearly')}</li>
            </ul>
            <p>{t('docs.step4.endDate')}</p>
          </StepCard>

          {/* 5. Recording payments */}
          <StepCard number={5} icon={CreditCard} title={t('docs.step5.title')}>
            <ol className="list-decimal pl-4 space-y-1">
              <li>{t('docs.step5.item1')}</li>
              <li>{t('docs.step5.item2')}</li>
            </ol>
            <p>{t('docs.step5.sameCurrency')}</p>
            <p>{t('docs.step5.diffCurrency')}</p>
            <p className="text-xs italic pt-1">{t('docs.step5.note')}</p>
          </StepCard>

          {/* 6. Debt statuses */}
          <StepCard number={6} icon={AlertTriangle} title={t('docs.step6.title')}>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>{t('debts.statusLabels.CREADA')}</strong> {t('docs.step6.creada')}</li>
              <li><strong>{t('debts.statusLabels.ACTIVA')}</strong> {t('docs.step6.activa')}</li>
              <li><strong>{t('debts.statusLabels.PARCIALMENTE_PAGADA')}</strong> {t('docs.step6.parcial')}</li>
              <li><strong>{t('debts.statusLabels.PAGADA')}</strong> {t('docs.step6.pagada')}</li>
              <li><strong>{t('debts.statusLabels.VENCIDA')}</strong> {t('docs.step6.vencida')}</li>
            </ul>
          </StepCard>

          {/* 7. Dashboard */}
          <StepCard number={7} icon={LayoutDashboard} title={t('docs.step7.title')}>
            <p>{t('docs.step7.description')}</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>{t('docs.step7.total')}</li>
              <li>{t('docs.step7.pending')}</li>
              <li>{t('docs.step7.overdue')}</li>
              <li>{t('docs.step7.recent')}</li>
            </ul>
          </StepCard>
        </div>

        <div className="text-center pt-8 border-t">
          <p className="text-muted-foreground mb-4">{t('docs.ready')}</p>
          <Button size="lg" asChild>
            <Link to="/login">{t('docs.getStarted')}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
