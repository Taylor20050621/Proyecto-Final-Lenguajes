import { useEffect, useState } from 'react'
import { getCurrentUser } from '../services/AuthService'
import { getLeaderboard } from '../services/UserService'
import '../styles/Leaderboard.css'

const medals = { 1: 'Oro', 2: 'Plata', 3: 'Bronce' }

function getNextLevel(points) {
  if (points >= 300) return null
  if (points >= 200) return { name: 'Leyenda Indie', remaining: 300 - points }
  if (points >= 100) return { name: 'Oro', remaining: 200 - points }
  return { name: 'Plata', remaining: 100 - points }
}

export default function LeaderboardPage() {
  const [ranking, setRanking] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const currentUser = getCurrentUser()

  useEffect(() => {
    getLeaderboard()
      .then(setRanking)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [])

  const testers = ranking?.testers || []
  const podium = [0, 1, 2].map((index) => testers[index] || null)
  const remaining = testers.slice(3)
  const currentTester = testers.find((tester) => tester.username === currentUser?.username)
  const currentPoints = currentTester?.points ?? currentUser?.points ?? 0
  const nextLevel = getNextLevel(currentPoints)

  return (
    <main className="content-shell leaderboard-page">
      <section className="page-heading">
        <span className="eyebrow">COMUNIDAD PLAYTESTING</span>
        <h1>Ranking Testers</h1>
        <p>Reconocemos a quienes ayudan a que los próximos juegos indie sean mejores.</p>
      </section>
      {error && <p className="error-message">{error}</p>}
      {loading && <p className="status-message">Cargando clasificación...</p>}
      {!loading && !error && ranking && (
        <>
          <section className="leaderboard-community" aria-label="Resumen de la comunidad">
            <article className="leaderboard-community-card">
              <span>Testers activos</span><strong>{ranking.activeTesters}</strong>
              <p>Personas participando en la comunidad</p>
            </article>
            <article className="leaderboard-community-card">
              <span>Evaluaciones realizadas</span><strong>{ranking.totalEvaluations}</strong>
              <p>Opiniones que ayudan a mejorar juegos</p>
            </article>
            <article className="leaderboard-community-card">
              <span>Puntos de la comunidad</span><strong>{ranking.communityPoints}</strong>
              <p>Puntos acumulados por los testers</p>
            </article>
          </section>

          <section className="leaderboard-podium" aria-label="Podio de los tres mejores testers">
            {podium.map((tester, index) => {
              const place = index + 1
              return tester ? (
                <article
                  className={`podium-card podium-place-${place}${tester.username === currentUser?.username ? ' current-tester' : ''}`}
                  key={tester.id}
                >
                  <span className={`podium-medal medal-${place}`} aria-label={`Medalla de ${medals[place]}`}>{place}</span>
                  <span className="podium-place">{medals[place]}</span>
                  <h2>{tester.username}</h2>
                  <strong className="podium-points">{tester.points} pts</strong>
                  <span className="podium-rank">{tester.rank}</span>
                  <span className="podium-evaluations">{tester.evaluationsCount} evaluaciones</span>
                </article>
              ) : (
                <article className={`podium-card podium-place-${place} podium-card-available`} key={`available-${place}`}>
                  <span className={`podium-medal medal-${place}`} aria-label={`Puesto ${place} disponible`}>{place}</span>
                  <span className="podium-place">{medals[place]}</span>
                  <h2>Puesto disponible</h2>
                  <p>¡Participa evaluando juegos!</p>
                </article>
              )
            })}
          </section>

          {currentUser?.role === 'TESTER' && (
            <section className="leaderboard-current-position" aria-label="Tu posición actual">
              <div>
                <span className="eyebrow">TU PROGRESO</span>
                <h2>Tu posición actual</h2>
                <p>{ranking.currentTesterPosition
                  ? `Puesto #${ranking.currentTesterPosition} entre los testers activos`
                  : 'Aún no tienes una posición en la clasificación.'}</p>
              </div>
              <div className="leaderboard-current-stats">
                <strong>{currentPoints} pts</strong>
                <span>{nextLevel
                  ? `Te faltan ${nextLevel.remaining} puntos para ${nextLevel.name}`
                  : '¡Has alcanzado el nivel máximo!'}</span>
              </div>
            </section>
          )}

          {remaining.length > 0 && (
            <section className="leaderboard-table-section">
              <h2>Clasificación general</h2>
              <div className="leaderboard-table-wrap">
                <table className="leaderboard-table">
                  <thead>
                    <tr><th scope="col">Puesto</th><th scope="col">Tester</th><th scope="col">Rango</th><th scope="col">Evaluaciones</th><th scope="col">Puntos</th></tr>
                  </thead>
                  <tbody>
                    {remaining.map((tester, index) => (
                      <tr className={tester.username === currentUser?.username ? 'current-tester' : ''} key={tester.id}>
                        <td>{index + 4}</td><td>{tester.username}</td><td>{tester.rank}</td><td>{tester.evaluationsCount}</td><td>{tester.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="leaderboard-levels" aria-labelledby="leaderboard-levels-title">
            <div className="leaderboard-levels-heading">
              <span className="eyebrow">CRECE CON CADA EVALUACIÓN</span>
              <h2 id="leaderboard-levels-title">Guía de Niveles y Puntos</h2>
              <p>Cada evaluación completada suma 50 puntos a tu perfil.</p>
            </div>
            <div className="leaderboard-level-grid">
              <article><span className="level-mark level-bronze">01</span><h3>Bronce</h3><p>0–99 puntos</p></article>
              <article><span className="level-mark level-silver">02</span><h3>Plata</h3><p>100–199 puntos</p></article>
              <article><span className="level-mark level-gold">03</span><h3>Oro</h3><p>200–299 puntos</p></article>
              <article><span className="level-mark level-legend">★</span><h3>Leyenda Indie</h3><p>300 puntos o más</p></article>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
