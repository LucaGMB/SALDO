import axios from 'axios'

let accessToken: string | null = null
let refreshPromise: Promise<string> | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

function getTokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

function isTokenExpiringSoon(token: string): boolean {
  const expiry = getTokenExpiry(token)
  if (expiry === null) return false
  return Date.now() >= expiry - 60_000
}

/** The refresh token works once, so everyone who needs a new session at the same time shares this request. */
export function refreshSession(): Promise<string> {
  refreshPromise ??= axios
    .post<{ accessToken: string }>('/api/v1/auth/refresh', null, { withCredentials: true })
    .then(({ data }) => {
      setAccessToken(data.accessToken)
      return data.accessToken
    })
    .finally(() => {
      refreshPromise = null
    })
  return refreshPromise
}

async function doRefresh(): Promise<string> {
  try {
    return await refreshSession()
  } catch (err) {
    setAccessToken(null)
    window.location.href = '/login'
    throw err
  }
}

const api = axios.create({
  baseURL: '/',
  withCredentials: true,
})

api.interceptors.request.use(async (config) => {
  let token = accessToken
  if (token && isTokenExpiringSoon(token)) {
    token = await doRefresh()
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(error)

    const originalRequest = error.config as typeof error.config & { _retry?: boolean }

    // Without a session there is nothing to renew: it is a wrong password.
    if (error.response?.status !== 401 || originalRequest._retry || !originalRequest.headers?.Authorization) {
      return Promise.reject(error)
    }

    originalRequest._retry = true

    try {
      const newToken = await doRefresh()
      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`
      }
      return api(originalRequest)
    } catch {
      return Promise.reject(error)
    }
  }
)

export default api
