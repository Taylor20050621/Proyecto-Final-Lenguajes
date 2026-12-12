import { useState } from 'react'
import { updateGameFile } from '../services/GameService'
import { validateVersionUpdate } from '../services/validation'

export default function UpdateGameVersionModal({ game, onClose, onUpdated }) {
  const [version, setVersion] = useState(game.version || '1.0')
  const [releaseNotes, setReleaseNotes] = useState(game.releaseNotes || '')
  const [file, setFile] = useState(null)
  const [coverImage, setCoverImage] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    const validationError = validateVersionUpdate({
      file,
      coverImage,
      version,
      releaseNotes,
      originalVersion: game.version,
      originalReleaseNotes: game.releaseNotes,
    })
    if (validationError) {
      setError(validationError)
      return
    }
    setSaving(true)
    setUploadProgress(0)
    try {
      const updatedGame = await updateGameFile(
        game.id, version, file, releaseNotes, coverImage, setUploadProgress)
      onUpdated(updatedGame)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
      setUploadProgress(null)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="update-game-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
        <span className="eyebrow">NUEVA VERSIÓN</span>
        <h2 id="update-game-title">Actualizar {game.title}</h2>
        <p className="muted">El historial de formularios y feedback se conservará.</p>
        <form noValidate onSubmit={handleSubmit}>
          <label htmlFor="version">Versión</label>
          <input id="version" value={version} onChange={(event) => setVersion(event.target.value)} maxLength="20" pattern="v?\d+(\.\d+){1,2}" placeholder="Ej. 1.0 o v1.2" required />
          <label htmlFor="release-notes">Notas de la versión (Changelog)</label>
          <textarea id="release-notes" value={releaseNotes} onChange={(event) => setReleaseNotes(event.target.value)} rows="3" maxLength="1000" />
          <label htmlFor="updated-file">Nuevo archivo (ZIP, RAR, 7Z, EXE, APK o PDF · máximo 5 GB)</label>
          <input
            id="updated-file"
            type="file"
            accept=".exe,.zip,.rar,.7z,.apk,.pdf"
            onChange={(event) => setFile(event.target.files[0] || null)}
          />
          <label htmlFor="updated-cover-image">Actualizar imagen de portada (JPG, PNG, WebP · máximo 10 MB)</label>
          <input
            id="updated-cover-image"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(event) => setCoverImage(event.target.files[0] || null)}
          />
          {error && <p className="error-message">{error}</p>}
          {saving && uploadProgress !== null && (
            <div className="upload-progress-status" role="status" aria-live="polite">
              <span>
                {uploadProgress === 100
                  ? 'Procesando en servidor...'
                  : `${file ? 'Subiendo prototipo' : 'Subiendo cambios'}... ${uploadProgress}%`}
              </span>
              <progress value={uploadProgress} max="100" aria-label="Progreso de subida de la versión" />
            </div>
          )}
          <div className="modal-actions">
            <button type="button" className="button secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="button primary" disabled={saving}>
              {saving ? (uploadProgress === 100 ? 'Procesando...' : 'Subiendo...') : 'Actualizar versión'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
