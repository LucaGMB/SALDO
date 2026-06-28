import axios from 'axios'

let accessToken: string | null = null
let isRefreshing = false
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

async function doRefresh(): Promise<string> {
  if (isRefreshing && refreshPromise) return refreshPromise

  isRefreshing = true
  refreshPromise = axios
    .post<{ accessToken: string }>('/api/v1/auth/refresh', null, { withCredentials: true })
    .then(({ data }) => {
      const newToken = data.accessToken
      setAccessToken(newToken)
      api.defaults.headers.common.Authorization = `Bearer ${newToken}`
      return newToken
    })
    .catch((err) => {
      setAccessToken(null)
      window.location.href = '/login'
      return Promise.reject(err)
    })
    .finally(() => {
      isRefreshing = false
      refreshPromise = null
    })

  return refreshPromise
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

    if (error.response?.status !== 401 || originalRequest._retry) {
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
