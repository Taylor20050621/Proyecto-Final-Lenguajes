import { useEffect } from 'react'

export default function ConfirmDeleteGameModal({
  game,
  error,
  submitting,
  onConfirm,
  onClose,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, submitting])

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && !submitting && onClose()}
    >
      <section
        className="modal-card confirm-status-modal delete-game-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-game-title"
        aria-describedby="delete-game-warning"
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar" disabled={submitting}>×</button>
        <span className="eyebrow">ELIMINAR PROTOTIPO</span>
        <h2 id="delete-game-title">Confirmar eliminación</h2>
        <p id="delete-game-warning" className="confirmation-warning">
          ¿Eliminar '{game.title}'? Esta acción eliminará el prototipo, sus formularios y respuestas de forma permanente.
        </p>
        {error && <p className="error-message">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose} disabled={submitting}>Cancelar</button>
          <button type="button" className="button delete-game-confirm" onClick={onConfirm} disabled={submitting}>
            {submitting ? 'Eliminando...' : 'Eliminar juego'}
          </button>
        </div>
      </section>
    </div>
  )
}
