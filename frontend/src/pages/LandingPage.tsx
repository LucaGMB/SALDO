import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  TrendingUp,
  Globe,
  Users,
  Bell,
  ArrowRight,
  CheckCircle,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { useState } from 'react'

const FEATURES = [
  { key: 'track', icon: TrendingUp },
  { key: 'multiCurrency', icon: Globe },
  { key: 'invitations', icon: Users },
  { key: 'reminders', icon: Bell },
] as const

const FAQ_KEYS = ['q1', 'q2', 'q3', 'q4'] as const

const FAQ_QA: Record<string, { q: string; a: string }> = {
  q1: {
    q: '¿Necesito una cuenta para usar Saldo?',
    a: 'Sí, podés registrarte fácilmente con tu cuenta de Google en segundos.',
  },
  q2: {
    q: '¿Puedo agregar deudas en distintas monedas?',
    a: 'Sí, Saldo soporta ARS, USD, EUR, BRL, UYU y USDT con conversión automática.',
  },
  q3: {
    q: '¿Mis contactos necesitan tener una cuenta?',
    a: 'No necesariamente. Podés invitar a tus contactos por email y ellos decidirán si se unen.',
  },
  q4: {
    q: '¿Los datos son seguros?',
    a: 'Tus datos están protegidos con autenticación segura y almacenamiento cifrado.',
  },
}

export default function LandingPage() {
  const { t } = useTranslation()
  const [openFaq, setOpenFaq] = useState<string | null>(null)

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative py-20 lg:py-32 px-4">
        <div className="container mx-auto text-center max-w-4xl">
          <h1 className="text-4xl lg:text-6xl font-bold tracking-tight text-foreground mb-6">
            {t('landing.hero.title')}
          </h1>
          <p className="text-lg lg:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
            {t('landing.hero.subtitle')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild>
              <Link to="/login">
                {t('landing.hero.cta')}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#features">{t('landing.hero.ctaSecondary')}</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4 bg-muted/30">
        <div className="container mx-auto max-w-6xl">
          <h2 className="text-3xl font-bold text-center text-foreground mb-12">
            {t('landing.features.title')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map(({ key, icon: Icon }) => (
              <Card key={key} className="border-border hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <CardTitle className="text-base">
                    {t(`landing.features.${key}.title`)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>
                    {t(`landing.features.${key}.description`)}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-4xl">
          <h2 className="text-3xl font-bold text-center text-foreground mb-12">
            {t('landing.hero.ctaSecondary')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex flex-col items-center text-center">
                <div className="h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-lg font-bold mb-4">
                  {step}
                </div>
                <CheckCircle className="h-5 w-5 text-primary mb-2" />
                <p className="text-sm text-muted-foreground">
                  {step === 1 && t('debts.newDebt')}
                  {step === 2 && t('invitations.newInvitation')}
                  {step === 3 && t('dashboard.title')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="container mx-auto max-w-2xl">
          <h2 className="text-3xl font-bold text-center text-foreground mb-12">FAQ</h2>
          <div className="space-y-3">
            {FAQ_KEYS.map((key) => (
              <div key={key} className="border rounded-lg bg-card overflow-hidden">
                <button
                  className="w-full flex items-center justify-between p-4 text-left text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
                  onClick={() => setOpenFaq(openFaq === key ? null : key)}
                >
                  {FAQ_QA[key].q}
                  <ChevronDown
                    className={`h-4 w-4 text-muted-foreground transition-transform shrink-0 ml-4 ${
                      openFaq === key ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === key && (
                  <div className="px-4 pb-4 text-sm text-muted-foreground">
                    {FAQ_QA[key].a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border">
        <div className="container mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-sm font-bold text-foreground">{t('common.appName')}</span>
          <span className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} {t('common.appName')}. {t('landing.footer.rights')}.
          </span>
        </div>
      </footer>
    </div>
  )
}
