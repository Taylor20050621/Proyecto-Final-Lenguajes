import { API_URL, requestJson } from './apiClient'

const TOKEN_KEY = 'playtesting_jwt'
const USER_KEY = 'playtesting_user'
const READ_NOTIFICATIONS_PREFIX = 'playtesting_read_notifications:'

export function login(identifier, password) {
  return requestJson(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  }, 'No se pudo iniciar sesión. Inténtalo nuevamente.', {
    network: 'No se pudo conectar con el servidor. Verifica que el backend esté activo e inténtalo de nuevo.',
    statusMessages: { 401: 'Usuario, correo o contraseña incorrectos.' },
  }).then((data) => {
    saveSession(data)
    return data
  })
}

export function register(username, email, password, role) {
  return requestJson(`${API_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password, role }),
  }, 'No se pudo crear la cuenta. Inténtalo nuevamente.').then((data) => {
    saveSession(data)
    return data
  })
}

function saveSession(data) {
  saveToken(data.jwtToken)
  const user = {
    username: data.username,
    role: data.role,
    points: data.points ?? 0,
  }
  if (data.email) user.email = data.email
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function saveToken(token) {
  sessionStorage.removeItem(TOKEN_KEY)
  localStorage.setItem(TOKEN_KEY, token)
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
}

export function isAuthenticated() {
  return Boolean(getToken())
}

export function getCurrentUser() {
  const storedUser = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY)
  if (storedUser) {
    try {
      return JSON.parse(storedUser)
    } catch {
      localStorage.removeItem(USER_KEY)
    }
  }

  const token = getToken()
  if (!token) {
    return null
  }

  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return { username: payload.sub, role: payload.role }
  } catch {
    return null
  }
}

function getReadNotificationsKey(username = getCurrentUser()?.username) {
  return username ? `${READ_NOTIFICATIONS_PREFIX}${username}` : null
}

function getNotificationKey(notification) {
  return `${notification.gameId}:${notification.version}:${notification.updatedAt || ''}`
}

export function getReadNotificationKeys() {
  const key = getReadNotificationsKey()
  if (!key) return []

  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    localStorage.removeItem(key)
    return []
  }
}

export function getUnreadNotifications(notifications) {
  const readKeys = new Set(getReadNotificationKeys())
  return notifications.filter((notification) => !readKeys.has(getNotificationKey(notification)))
}

export function markNotificationsAsRead(notifications) {
  const key = getReadNotificationsKey()
  if (!key || !notifications.length) return

  const readKeys = new Set(getReadNotificationKeys())
  notifications.forEach((notification) => readKeys.add(getNotificationKey(notification)))
  localStorage.setItem(key, JSON.stringify([...readKeys]))
}

export function logout() {
  clearStoredSession()
  window.location.replace('/')
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(USER_KEY)
}

export async function restoreSession() {
  const token = getToken()
  if (!token || !isTokenCurrent(token)) {
    clearStoredSession()
    return null
  }
  try {
    return await getMyProfile()
  } catch {
    clearStoredSession()
    return null
  }
}

function isTokenCurrent(token) {
  try {
    const encodedPayload = token.split('.')[1]
    if (!encodedPayload) return false
    const normalizedPayload = encodedPayload.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(normalizedPayload))
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now()
  } catch {
    return false
  }
}

export async function getMyProfile() {
  const payload = await requestJson(`${API_URL}/api/users/me`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  }, 'No se pudo cargar el perfil.')
  const currentUser = getCurrentUser()
  localStorage.setItem(USER_KEY, JSON.stringify({
    username: payload.username,
    role: payload.role,
    points: payload.points,
    email: payload.email || currentUser?.email,
  }))
  return payload
}

export async function updateMyAccount(username, email) {
  const data = await requestJson(`${API_URL}/api/users/me`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${getToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, email }),
  }, 'No se pudieron actualizar los datos de la cuenta.')
  saveSession({ ...data, email: email.trim() })
  window.dispatchEvent(new Event('user-profile-updated'))
  return data
}

export function updateMyPassword(currentPassword, newPassword, confirmPassword) {
  return requestJson(`${API_URL}/api/users/me/password`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${getToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  }, 'No se pudo actualizar la contraseña.')
}

export function getMyNotifications() {
  return requestJson(`${API_URL}/api/users/me/notifications`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  }, 'No se pudieron cargar las notificaciones.')
}
