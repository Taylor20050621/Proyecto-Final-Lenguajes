const MAX_PROTOTYPE_SIZE = 5 * 1024 * 1024 * 1024
const MAX_COVER_SIZE = 10 * 1024 * 1024
const PROTOTYPE_EXTENSIONS = new Set(['exe', 'zip', 'rar', '7z', 'apk', 'pdf'])
const COVER_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp'])

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}

function getExtension(file) {
  return file?.name?.split('.').pop()?.toLowerCase() || ''
}

export function validatePrototypeFile(file) {
  if (!file) return 'Selecciona el archivo del prototipo.'
  if (file.size === 0) return 'El archivo del prototipo debe tener un tamaño mayor que 0 bytes.'
  if (file.size > MAX_PROTOTYPE_SIZE) return 'El archivo del prototipo no puede superar los 5 GB.'
  if (!PROTOTYPE_EXTENSIONS.has(getExtension(file))) {
    return 'Formato no permitido. Solo se aceptan archivos .exe, .zip, .rar, .7z, .apk o .pdf.'
  }
  return ''
}

export function validateCoverFile(file) {
  if (!file) return ''
  if (file.size === 0) return 'La imagen de portada está vacía o dañada.'
  if (file.size > MAX_COVER_SIZE) return 'La portada no puede superar los 10 MB.'
  if (!COVER_EXTENSIONS.has(getExtension(file))) {
    return 'Formato de portada no válido. Solo se aceptan archivos .jpg, .jpeg, .png o .webp.'
  }
  return ''
}

export function isValidVersion(version) {
  return /^v?\d+(?:\.\d+){1,2}$/i.test(version.trim())
}

function normalizeVersion(version) {
  const parts = String(version || '').trim().replace(/^v/i, '').split('.').map((part) => Number(part))
  while (parts.length > 1 && parts[parts.length - 1] === 0) parts.pop()
  return parts.join('.')
}

export function validateVersionUpdate({
  file,
  coverImage,
  version,
  releaseNotes,
  originalVersion,
  originalReleaseNotes,
}) {
  if (!file && !coverImage
      && normalizeVersion(version) === normalizeVersion(originalVersion)
      && releaseNotes.trim() === String(originalReleaseNotes || '').trim()) {
    return 'Debes seleccionar un nuevo archivo, una nueva imagen de portada o modificar los datos de la versión.'
  }
  if (!version.trim() || !isValidVersion(version)) {
    return 'Ingresa una versión válida, por ejemplo 1.0 o v1.2.'
  }
  if (version.trim().length > 20 || releaseNotes.length > 1000) {
    return 'La versión no puede superar los 20 caracteres y las notas no pueden superar los 1000 caracteres.'
  }
  const fileError = file ? validatePrototypeFile(file) : ''
  if (fileError) return fileError
  return coverImage ? validateCoverFile(coverImage) : ''
}

export function validateOfficialUrl(value) {
  if (!value.trim()) return ''
  if (!/^https?:\/\//i.test(value.trim())) {
    return 'Ingresa un enlace válido que comience con http:// o https://.'
  }
  try {
    const url = new URL(value.trim())
    if (!url.hostname || !['http:', 'https:'].includes(url.protocol)) {
      return 'Ingresa un enlace válido que comience con http:// o https://.'
    }
  } catch {
    return 'Ingresa un enlace válido que comience con http:// o https://.'
  }
  if (value.trim().length > 500) return 'El enlace no puede superar los 500 caracteres.'
  return ''
}
