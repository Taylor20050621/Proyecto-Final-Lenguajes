import { getToken } from './AuthService'
import { API_URL, fetchApi, NETWORK_ERROR_MESSAGE, requestJson, uploadMultipart } from './apiClient'

const PROTOTYPE_EXTENSIONS = new Set(['exe', 'zip', 'rar', '7z', 'apk', 'pdf'])

function getPrototypeExtension(game) {
  const candidates = [
    game.fileFormat,
    game.fileExtension,
    game.originalFileName,
    game.filePathOrUrl,
  ]
  for (const candidate of candidates) {
    const match = String(candidate || '').match(/(?:^|\.)(exe|zip|rar|7z|apk|pdf)(?:$|[?#])/i)
    if (match && PROTOTYPE_EXTENSIONS.has(match[1].toLowerCase())) {
      return `.${match[1].toLowerCase()}`
    }
  }
  return ''
}

function getDispositionFilename(disposition) {
  const encodedMatch = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i)
  if (encodedMatch) {
    const encodedFilename = encodedMatch[1].trim().replace(/^"|"$/g, '')
    try {
      return decodeURIComponent(encodedFilename)
    } catch {
      return encodedFilename
    }
  }
  const filenameMatch = disposition.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i)
  return (filenameMatch?.[1] || filenameMatch?.[2] || '').trim()
}

export function getGameCoverUrl(gameId, cacheBuster) {
  return `${API_URL}/api/games/${gameId}/cover${cacheBuster ? `?t=${cacheBuster}` : ''}`
}

function authHeaders() {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function getGames({ search = '', platform = '', status = '' } = {}) {
  const query = new URLSearchParams()
  if (search.trim()) query.set('search', search.trim())
  if (platform) query.set('platform', platform)
  if (status) query.set('status', status)
  const queryString = query.toString()
  return requestJson(`${API_URL}/api/games${queryString ? `?${queryString}` : ''}`, {
    headers: authHeaders(),
  }, 'No se pudo cargar el catálogo.')
}

export function getGameById(id) {
  return requestJson(`${API_URL}/api/games/${id}`, {}, 'No se pudo cargar el juego.')
}

export function updateGameFile(id, version, file, releaseNotes = null, coverImage = null, onUploadProgress) {
  const formData = new FormData()
  formData.append('version', version)
  if (file) formData.append('file', file)
  if (releaseNotes !== null) formData.append('releaseNotes', releaseNotes)
  if (coverImage) formData.append('coverImage', coverImage)
  return uploadMultipart(`${API_URL}/api/games/${id}/update-file`, {
    method: 'PUT',
    headers: authHeaders(),
    body: formData,
  }, onUploadProgress, 'No se pudo actualizar la versión.')
}

export function deleteGame(id) {
  return fetchApi(`${API_URL}/api/games/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
}

export async function downloadGame(id, game = {}) {
  const response = await fetchApi(`${API_URL}/api/games/${id}/download`, {
    headers: authHeaders(),
  })

  let blob
  try {
    blob = await response.blob()
  } catch (error) {
    if (error instanceof TypeError || /network|fetch/i.test(error?.message || '')) {
      throw new Error(NETWORK_ERROR_MESSAGE)
    }
    throw error
  }
  const disposition = response.headers.get('Content-Disposition') || ''
  const filenameFromHeader = getDispositionFilename(disposition)
  const extension = getPrototypeExtension(game)
  const filename = filenameFromHeader || game.title || `prototipo-${id}`
  const hasAllowedExtension = /\.(exe|zip|rar|7z|apk|pdf)$/i.test(filename)
  return {
    blob,
    filename: hasAllowedExtension || !extension ? filename : `${filename}${extension}`,
  }
}

export function createGame({ title, description, genre, platform, file, coverImage, releaseNotes, onUploadProgress }) {
  const formData = new FormData()
  formData.append(
    'game',
    new Blob([JSON.stringify({ title, description, genre, platform, releaseNotes })], {
      type: 'application/json',
    }),
  )
  formData.append('file', file)
  if (coverImage) formData.append('coverImage', coverImage)

  return uploadMultipart(`${API_URL}/api/games`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  }, onUploadProgress, 'No se pudo publicar el juego.')
}

export function updateGameStatus(id, status, officialUrl) {
  return requestJson(`${API_URL}/api/games/${id}/status`, {
    method: 'PATCH',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status, officialUrl }),
  }, 'No se pudo actualizar el estado del juego.')
}
