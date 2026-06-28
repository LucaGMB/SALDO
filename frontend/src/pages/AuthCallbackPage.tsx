import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { getMe } from '@/api/users'
import { setAccessToken } from '@/lib/axios'
import axios from 'axios'

export default function AuthCallbackPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const handledRef = useRef(false)

  useEffect(() => {
    if (handledRef.current) return
    handledRef.current = true

    async function processCallback() {
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')

      if (!code) {
        navigate('/login?error=callback_failed', { replace: true })
        return
      }

      try {
        const { data } = await axios.post<{ accessToken: string }>(
          '/api/v1/auth/callback-exchange',
          null,
          { params: { code } }
        )

        const token = data.accessToken
        setAccessToken(token)
        const user = await getMe()
        setAuth(token, user)
        navigate('/app/dashboard', { replace: true })
      } catch {
        navigate('/login?error=callback_failed', { replace: true })
      }
    }

    void processCallback()
  }, [navigate, setAuth])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">{t('auth.callbackProcessing')}</p>
      </div>
    </div>
  )
}
