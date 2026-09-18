import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { login, register, getAuthStatus } from '@/api/auth'
import { getMe } from '@/api/users'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { toast } from '@/hooks/useToast'
import { Loader2 } from 'lucide-react'

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

export default function LoginPage() {
  const { t, i18n } = useTranslation()
  const { isAuthenticated, setAuth } = useAuthStore()
  const navigate = useNavigate()

  const [isRegister, setIsRegister] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [preferredCurrency, setPreferredCurrency] = useState('ARS')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const { data: authStatus, isLoading: loadingStatus } = useQuery({
    queryKey: ['auth', 'status'],
    queryFn: getAuthStatus,
    staleTime: 1000 * 60,
  })

  useEffect(() => {
    if (authStatus && !authStatus.hasUsers) {
      setIsRegister(true)
    }
  }, [authStatus])

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/app/dashboard', { replace: true })
    }
  }, [isAuthenticated, navigate])

  function toggleLanguage() {
    void i18n.changeLanguage(i18n.language.startsWith('es') ? 'en' : 'es')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMessage(null)

    if (!email || !password) {
      setErrorMessage(t('validation.required'))
      return
    }

    if (isRegister && (!displayName || password.length < 6)) {
      setErrorMessage(password.length < 6 ? t('validation.minLength', { min: 6 }) : t('validation.required'))
      return
    }

    setIsSubmitting(true)

    try {
      if (isRegister) {
        const response = await register({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
          preferredCurrency,
        })
        const user = response.user ?? (await getMe())
        setAuth(response.accessToken, user)
        toast({ title: t('auth.registerSuccess') })
      } else {
        const response = await login({
          email: email.trim(),
          password,
        })
        const user = response.user ?? (await getMe())
        setAuth(response.accessToken, user)
      }

      navigate('/app/dashboard', { replace: true })
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } }
      const msg = error.response?.data?.message || t('auth.invalidCredentials')
      setErrorMessage(msg)
      toast({ title: msg, variant: 'destructive' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const isInitialSetup = authStatus && !authStatus.hasUsers

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{t('common.appName')}</h1>
          <p className="text-sm text-muted-foreground mt-1">Personal Finance & Wealth Hub</p>
        </div>

        <Card>
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-2xl">
              {isInitialSetup
                ? t('auth.setupTitle')
                : isRegister
                  ? t('auth.registerTitle')
                  : t('auth.loginTitle')}
            </CardTitle>
            <CardDescription>
              {isInitialSetup
                ? t('auth.setupSubtitle')
                : isRegister
                  ? t('auth.registerSubtitle')
                  : t('auth.loginSubtitle')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {errorMessage && (
              <div className="mb-4 rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive text-center">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="text"
                  autoComplete="username"
                  placeholder="usuario@redlocal.lan"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              {isRegister && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="displayName">{t('auth.displayName')}</Label>
                    <Input
                      id="displayName"
                      type="text"
                      placeholder="Mi Nombre"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      disabled={isSubmitting}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="currency">{t('auth.preferredCurrency')}</Label>
                    <Select
                      value={preferredCurrency}
                      onValueChange={setPreferredCurrency}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger id="currency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting || loadingStatus}>
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : isRegister ? (
                  t('auth.register')
                ) : (
                  t('auth.login')
                )}
              </Button>

              {!isInitialSetup && (
                <div className="text-center pt-2">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setIsRegister(!isRegister)
                      setErrorMessage(null)
                    }}
                  >
                    {isRegister ? t('auth.haveAccount') : t('auth.noAccount')}
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={toggleLanguage} className="font-mono text-xs">
            {i18n.language.startsWith('es') ? t('common.switchToEnglish') : t('common.switchToSpanish')}
          </Button>
        </div>
      </div>
    </div>
  )
}
