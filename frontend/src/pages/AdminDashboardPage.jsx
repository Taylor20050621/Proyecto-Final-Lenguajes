import { useCallback, useEffect, useMemo, useState } from 'react'
import { useToast } from '../contexts/ToastContext'
import { useNavigate } from 'react-router-dom'
import ConfirmDeleteGameModal from '../components/ConfirmDeleteGameModal'
import {
  deleteAdminForm,
  deleteAdminGame,
  deleteAdminResponse,
  getAdminDashboard,
  getAdminForms,
  getAdminGames,
  getAdminResponses,
  getAdminUsers,
  reviewAdminGame,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '../services/AdminService'
import { getCurrentUser } from '../services/AuthService'
import {
  buildPlaytestingReport,
  downloadPlaytestingExcel,
  downloadPlaytestingPdf,
} from '../services/AdminReportService'
import '../styles/AdminDashboard.css'

const TABS = [
  { id: 'overview', label: 'Resumen Global' },
  { id: 'users', label: 'Usuarios' },
  { id: 'games', label: 'Juegos y Prototipos' },
  { id: 'content', label: 'Formularios y Evaluaciones' },
]
const GAME_STATUSES = [
  { value: 'EN_REVISION', label: 'En Revisión' },
  { value: 'EN_PLAYTESTING', label: 'En Playtesting' },
  { value: 'PAUSADO', label: 'Pausado' },
  { value: 'FINALIZADO', label: 'Finalizado' },
  { value: 'RECHAZADO', label: 'Rechazado' },
]

function formatDate(value) {
  return value ? new Date(value).toLocaleString('es') : '—'
}

function statusLabel(status) {
  return GAME_STATUSES.find((item) => item.value === status)?.label || status
}

export default function AdminDashboardPage() {
  const notify = useToast()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('overview')
  const [dashboard, setDashboard] = useState(null)
  const [users, setUsers] = useState([])
  const [games, setGames] = useState([])
  const [forms, setForms] = useState([])
  const [responses, setResponses] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [reportGameId, setReportGameId] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedGame, setSelectedGame] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deletingGame, setDeletingGame] = useState(false)
  const [reviewTargetGame, setReviewTargetGame] = useState(null)
  const [approvalTargetGame, setApprovalTargetGame] = useState(null)
  const [reviewNotes, setReviewNotes] = useState('')
  const [reviewingGameId, setReviewingGameId] = useState(null)
  const adminUser = getCurrentUser()

  const refresh = useCallback(async () => {
    setError('')
    try {
      const [nextDashboard, nextUsers, nextGames, nextForms, nextResponses] = await Promise.all([
        getAdminDashboard(),
        getAdminUsers(),
        getAdminGames(),
        getAdminForms(),
        getAdminResponses(),
      ])
      setDashboard(nextDashboard)
      setUsers(nextUsers)
      setGames(nextGames)
      setForms(nextForms)
      setResponses(nextResponses)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filteredUsers = useMemo(() => users.filter((user) => {
    const matchesSearch = `${user.username} ${user.email}`.toLowerCase().includes(search.trim().toLowerCase())
    return matchesSearch && (roleFilter === 'ALL' || user.role === roleFilter)
  }), [users, search, roleFilter])

  const filteredGames = useMemo(() => games.filter((game) => {
    const matchesSearch = `${game.title} ${game.creatorUsername}`.toLowerCase().includes(search.trim().toLowerCase())
    return matchesSearch && (statusFilter === 'ALL' || game.status === statusFilter)
  }), [games, search, statusFilter])

  const report = useMemo(
    () => buildPlaytestingReport(games, forms, responses, users, reportGameId),
    [games, forms, responses, users, reportGameId],
  )

  async function changeRole(user, role) {
    if (role === user.role) return
    if (!window.confirm(`¿Cambiar el rol de ${user.username} a ${role}?`)) return
    try {
      const updated = await updateAdminUserRole(user.id, role)
      setUsers((current) => current.map((item) => item.id === user.id ? updated : item))
      notify('Rol actualizado correctamente.')
      refresh()
    } catch (requestError) {
      notify(requestError.message)
    }
  }

  async function changeUserStatus(user, isActive) {
    if (isActive === user.isActive) return
    const action = isActive ? 'reactivar' : 'suspender'
    if (!window.confirm(`¿Confirmas ${action} la cuenta de ${user.username}?`)) return
    try {
      const updated = await updateAdminUserStatus(user.id, isActive)
      setUsers((current) => current.map((item) => item.id === user.id ? updated : item))
      notify(isActive ? 'Cuenta reactivada correctamente.' : 'Cuenta suspendida correctamente.')
    } catch (requestError) {
      notify(requestError.message)
    }
  }

  async function reviewGame(game, approved) {
    const notes = reviewNotes.trim()
    if (!approved && !notes) {
      notify('Escribe un motivo breve para rechazar el prototipo.')
      return
    }
    setReviewingGameId(game.id)
    try {
      const updated = await reviewAdminGame(game.id, approved, notes)
      setGames((current) => current.map((item) => item.id === game.id ? updated : item))
      setReviewTargetGame(null)
      setApprovalTargetGame(null)
      setReviewNotes('')
      notify(approved ? 'Prototipo aprobado y abierto al playtesting.' : 'Prototipo rechazado y motivo registrado.')
      refresh()
    } catch (requestError) {
      notify(requestError.message)
    } finally {
      setReviewingGameId(null)
    }
  }

  async function confirmDeleteGame() {
    setDeletingGame(true)
    setDeleteError('')
    try {
      await deleteAdminGame(selectedGame.id)
      setSelectedGame(null)
      notify('Juego y contenido relacionado eliminados correctamente.')
      refresh()
    } catch (requestError) {
      setDeleteError(requestError.message)
    } finally {
      setDeletingGame(false)
    }
  }

  async function removeRecord(type, id, label) {
    if (!window.confirm(`¿Eliminar ${label}? Esta acción no se puede deshacer.`)) return
    try {
      if (type === 'form') {
        await deleteAdminForm(id)
        setForms((current) => current.filter((item) => item.id !== id))
        notify('Formulario y respuestas relacionadas eliminados correctamente.')
      } else {
        await deleteAdminResponse(id)
        setResponses((current) => current.filter((item) => item.id !== id))
        notify('Evaluación eliminada correctamente.')
      }
      refresh()
    } catch (requestError) {
      notify(requestError.message)
    }
  }

  async function downloadReport(format) {
    try {
      if (format === 'excel') {
        await downloadPlaytestingExcel(report)
      } else {
        await downloadPlaytestingPdf(report)
      }
    } catch (exportError) {
      notify(exportError.message || 'No se pudo generar el reporte solicitado.')
    }
  }

  return (
    <main className="admin-shell">
      <header className="admin-heading">
        <div>
          <span className="eyebrow">ADMINISTRACIÓN DE PLATAFORMA</span>
          <h1>Panel Admin</h1>
          <p>Supervisa cuentas, juegos y contenido de playtesting.</p>
        </div>
        <span className="admin-role-badge">ADMIN</span>
      </header>

      <nav className="admin-tabs" aria-label="Secciones de administración">
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab.id}
            className={activeTab === tab.id ? 'active' : ''}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => { setActiveTab(tab.id); setSearch('') }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {error && <p className="error-message" role="alert">{error}</p>}
      {loading ? <p className="status-message">Cargando datos de administración...</p> : (
        <>
          {activeTab === 'overview' && dashboard && (
            <section className="admin-section" aria-label="Resumen global">
              <div className="admin-kpis">
                <Kpi label="Usuarios" value={dashboard.totalUsers} />
                <Kpi label="Creadores" value={dashboard.creators} />
                <Kpi label="Testers" value={dashboard.testers} />
                <Kpi label="Administradores" value={dashboard.admins} />
                <Kpi label="Juegos" value={dashboard.totalGames} />
                <Kpi label="En revisión" value={dashboard.gamesInReview} />
                <Kpi label="En Playtesting" value={dashboard.gamesInPlaytesting} />
                <Kpi label="Pausados" value={dashboard.pausedGames} />
                <Kpi label="Finalizados" value={dashboard.finishedGames} />
                <Kpi label="Rechazados" value={dashboard.rejectedGames} />
                <Kpi label="Formularios" value={dashboard.totalForms} />
                <Kpi label="Evaluaciones" value={dashboard.totalResponses} />
              </div>
              <div className="admin-activity-grid">
                <section className="admin-panel">
                  <h2>Juegos recientes</h2>
                  {dashboard.latestGames.length ? dashboard.latestGames.map((game) => (
                    <article className="admin-activity-row" key={game.id}>
                      <div><strong>{game.title}</strong><span>{game.creatorUsername} · {game.platform} · v{game.version}</span></div>
                      <span className="admin-status-badge" data-status={game.status}>{statusLabel(game.status)}</span>
                    </article>
                  )) : <p className="admin-empty">Aún no hay juegos registrados.</p>}
                </section>
                <section className="admin-panel">
                  <h2>Evaluaciones recientes</h2>
                  {dashboard.latestResponses.length ? dashboard.latestResponses.map((response) => (
                    <article className="admin-activity-row" key={response.id}>
                      <div><strong>{response.gameTitle}</strong><span>{response.testerUsername} · {response.formTitle} · {formatDate(response.submittedAt)}</span></div>
                      <span className="admin-count-badge">{response.answerCount} respuestas</span>
                    </article>
                  )) : <p className="admin-empty">Aún no hay evaluaciones registradas.</p>}
                </section>
              </div>
            </section>
          )}

          {activeTab === 'users' && (
            <section className="admin-section">
              <div className="admin-toolbar">
                <label className="admin-search"><span>Buscar</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Usuario o correo" /></label>
                <label className="admin-filter"><span>Rol</span><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                  <option value="ALL">Todos</option><option value="CREATOR">CREATOR</option><option value="TESTER">TESTER</option><option value="ADMIN">ADMIN</option>
                </select></label>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Usuario</th><th>Correo</th><th>Rol</th><th>Puntos</th><th>Estado</th><th>Registro</th></tr></thead>
                  <tbody>{filteredUsers.map((user) => {
                    const isSelf = user.username?.toLowerCase() === adminUser?.username?.toLowerCase()
                    return <tr key={user.id}>
                      <td data-label="Usuario">{user.username}{isSelf && <small className="admin-self-label"> (tú)</small>}</td>
                      <td data-label="Correo">{user.email}</td>
                      <td data-label="Rol"><select aria-label={`Rol de ${user.username}`} value={user.role} onChange={(event) => changeRole(user, event.target.value)}>
                        <option value="CREATOR">CREATOR</option><option value="TESTER">TESTER</option><option value="ADMIN">ADMIN</option>
                      </select></td>
                      <td data-label="Puntos">{user.points}</td>
                      <td data-label="Estado"><label className="admin-switch"><input type="checkbox" checked={user.isActive} disabled={isSelf} onChange={(event) => changeUserStatus(user, event.target.checked)} /><span>{user.isActive ? 'Activo' : 'Suspendido'}</span></label></td>
                      <td data-label="Registro">{formatDate(user.createdAt)}</td>
                    </tr>
                  })}</tbody>
                </table>
                {!filteredUsers.length && <p className="admin-empty">No se encontraron usuarios.</p>}
              </div>
            </section>
          )}

          {activeTab === 'games' && (
            <section className="admin-section">
              <div className="admin-toolbar">
                <label className="admin-search"><span>Buscar</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Juego o creador" /></label>
                <label className="admin-filter"><span>Estado</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Todos</option>{GAME_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </select></label>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Juego</th><th>Creador</th><th>Plataforma</th><th>Versión</th><th>Estado</th><th>Registro</th><th>Acciones</th></tr></thead>
                  <tbody>{filteredGames.map((game) => <tr key={game.id}>
                    <td data-label="Juego">{game.title}</td><td data-label="Creador">{game.creatorUsername}<small className="admin-secondary">{game.creatorEmail}</small></td>
                    <td data-label="Plataforma">{game.platform}</td><td data-label="Versión">{game.version}</td>
                    <td data-label="Estado"><span className="admin-status-badge" data-status={game.status}>{statusLabel(game.status)}</span></td>
                    <td data-label="Registro">{formatDate(game.createdAt)}</td>
                    <td data-label="Acciones"><div className="admin-game-actions">
                      {game.status === 'EN_REVISION' && <>
                        <button type="button" className="admin-review-approve" onClick={() => navigate(`/catalog?gameId=${game.id}`)}>Ver / Probar</button>
                        <button type="button" className="admin-review-approve" disabled={reviewingGameId === game.id} onClick={() => setApprovalTargetGame(game)}>Aceptar</button>
                        <button type="button" className="admin-delete-button" disabled={reviewingGameId === game.id} onClick={() => { setReviewTargetGame(game); setReviewNotes('') }}>Rechazar</button>
                      </>}
                      <button type="button" className="admin-delete-button" onClick={() => { setSelectedGame(game); setDeleteError('') }}>Eliminar</button>
                    </div></td>
                  </tr>)}</tbody>
                </table>
                {!filteredGames.length && <p className="admin-empty">No se encontraron juegos.</p>}
              </div>
            </section>
          )}

          {activeTab === 'content' && (
            <section className="admin-section">
              <div className="admin-report-toolbar" aria-label="Exportar reportes">
                <label className="admin-filter">
                  <span>Alcance del reporte</span>
                  <select value={reportGameId} onChange={(event) => setReportGameId(event.target.value)}>
                    <option value="ALL">Todos los juegos — Reporte Global</option>
                    {games.map((game) => <option value={game.id} key={game.id}>{game.title}</option>)}
                  </select>
                </label>
                <div className="admin-report-actions">
                  <button type="button" className="admin-report-button" onClick={() => downloadReport('excel')}>
                    Descargar Excel (.xlsx)
                  </button>
                  <button type="button" className="admin-report-button admin-report-button-pdf" onClick={() => downloadReport('pdf')}>
                    Descargar PDF (.pdf)
                  </button>
                </div>
              </div>
              <div className="admin-content-grid">
              <div className="admin-panel">
                <h2>Formularios <span className="admin-report-count">Mostrando {Math.min(5, report.forms.length)} de {report.forms.length}</span></h2>
                {report.forms.slice(0, 5).map((form) => <article className="admin-content-row" key={form.id}>
                  <div><strong>{form.title}</strong><span>{form.gameTitle} · {form.creatorUsername} · {form.questionCount} preguntas</span><small>{form.active ? 'Activo' : 'Inactivo'} · {formatDate(form.createdAt)}</small></div>
                  <button type="button" className="admin-delete-button" onClick={() => removeRecord('form', form.id, `el formulario “${form.title}”`)}>Eliminar</button>
                </article>)}
                {!report.forms.length && <p className="admin-empty">No hay formularios registrados para este alcance.</p>}
              </div>
              <div className="admin-panel">
                <h2>Evaluaciones <span className="admin-report-count">Mostrando {Math.min(5, report.responses.length)} de {report.responses.length}</span></h2>
                {report.responses.slice(0, 5).map((response) => <article className="admin-content-row" key={response.id}>
                  <div><strong>{response.gameTitle}</strong><span>{response.testerUsername} · {response.formTitle} · v{response.evaluatedVersion || 'N/D'}</span><small>{response.answerCount} respuestas · {formatDate(response.submittedAt)}</small></div>
                  <button type="button" className="admin-delete-button" onClick={() => removeRecord('response', response.id, `la evaluación de ${response.testerUsername}`)}>Eliminar</button>
                </article>)}
                {!report.responses.length && <p className="admin-empty">No hay evaluaciones registradas para este alcance.</p>}
              </div>
              </div>
            </section>
          )}
        </>
      )}
      {selectedGame && <ConfirmDeleteGameModal
        game={selectedGame}
        error={deleteError}
        submitting={deletingGame}
        onConfirm={confirmDeleteGame}
        onClose={() => !deletingGame && setSelectedGame(null)}
      />}
      {reviewTargetGame && (
        <div className="admin-review-backdrop" role="presentation">
          <section className="admin-review-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-review-title">
            <h2 id="admin-review-title">Rechazar prototipo</h2>
            <p>Indica al creador qué debe corregir en “{reviewTargetGame.title}”.</p>
            <label htmlFor="admin-review-notes">Motivo del rechazo</label>
            <textarea
              id="admin-review-notes"
              maxLength={500}
              rows={4}
              value={reviewNotes}
              onChange={(event) => setReviewNotes(event.target.value)}
              placeholder="Escribe un motivo breve y claro."
            />
            <span className="admin-review-count">{reviewNotes.length}/500</span>
            <div className="admin-review-actions">
              <button type="button" className="admin-review-cancel" disabled={reviewingGameId === reviewTargetGame.id} onClick={() => setReviewTargetGame(null)}>Cancelar</button>
              <button type="button" className="admin-delete-button" disabled={reviewingGameId === reviewTargetGame.id || !reviewNotes.trim()} onClick={() => reviewGame(reviewTargetGame, false)}>
                {reviewingGameId === reviewTargetGame.id ? 'Guardando...' : 'Confirmar rechazo'}
              </button>
            </div>
          </section>
        </div>
      )}
      {approvalTargetGame && (
        <div className="admin-review-backdrop" role="presentation">
          <section className="admin-review-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-approval-title">
            <h2 id="admin-approval-title">Confirmar aprobación</h2>
            <p>¿Deseas aceptar el prototipo «{approvalTargetGame.title}» y abrirlo al playtesting público?</p>
            <div className="admin-review-actions">
              <button type="button" className="admin-review-cancel" disabled={reviewingGameId === approvalTargetGame.id} onClick={() => setApprovalTargetGame(null)}>Cancelar</button>
              <button type="button" className="admin-review-approve" disabled={reviewingGameId === approvalTargetGame.id} onClick={() => reviewGame(approvalTargetGame, true)}>
                {reviewingGameId === approvalTargetGame.id ? 'Procesando...' : 'Aceptar'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

function Kpi({ label, value }) {
  return <article className="admin-kpi"><span>{label}</span><strong>{value}</strong></article>
}
