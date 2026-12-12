import { API_URL, fetchApi, requestJson } from './apiClient'
import { getToken } from './AuthService'

function requestOptions(method = 'GET', body) {
  const options = {
    method,
    headers: { Authorization: `Bearer ${getToken()}` },
  }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }
  return options
}

function adminRequest(path, fallback, method = 'GET', body) {
  return requestJson(`${API_URL}/api/admin${path}`, requestOptions(method, body), fallback)
}

function adminDelete(path) {
  return fetchApi(`${API_URL}/api/admin${path}`, requestOptions('DELETE'), {
    statusMessages: { 404: 'No se encontró el registro que deseas eliminar.' },
  }).then(() => undefined)
}

export function getAdminDashboard() {
  return adminRequest('/dashboard', 'No se pudo cargar el resumen de administración.')
}

export function getAdminUsers() {
  return adminRequest('/users', 'No se pudieron cargar los usuarios.')
}

export function updateAdminUserRole(id, role) {
  return adminRequest(`/users/${id}/role`, 'No se pudo actualizar el rol.', 'PATCH', { role })
}

export function updateAdminUserStatus(id, isActive) {
  return adminRequest(`/users/${id}/status`, 'No se pudo actualizar el estado de la cuenta.', 'PATCH', { isActive })
}

export function getAdminGames() {
  return adminRequest('/games', 'No se pudieron cargar los juegos.')
}

export function updateAdminGameStatus(id, status) {
  return adminRequest(`/games/${id}/status`, 'No se pudo actualizar el estado del juego.', 'PATCH', { status })
}

export function reviewAdminGame(id, approved, reviewNotes = '') {
  return adminRequest(`/games/${id}/review`, 'No se pudo registrar la revisión del prototipo.', 'PATCH', {
    approved,
    reviewNotes,
  })
}

export function deleteAdminGame(id) {
  return adminDelete(`/games/${id}`)
}

export function getAdminForms() {
  return adminRequest('/forms', 'No se pudieron cargar los formularios.')
}

export function deleteAdminForm(id) {
  return adminDelete(`/forms/${id}`)
}

export function getAdminResponses() {
  return adminRequest('/responses', 'No se pudieron cargar las evaluaciones.')
}

export function deleteAdminResponse(id) {
  return adminDelete(`/responses/${id}`)
}
