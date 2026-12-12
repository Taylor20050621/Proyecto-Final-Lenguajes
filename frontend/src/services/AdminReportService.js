const REPORT_TITLE = 'Reporte Ejecutivo de Playtesting y Evaluaciones'
const COLORS = {
  piano: '343837',
  turquoise: '00C2B5',
  white: 'FFFFFF',
  border: 'D9E1E0',
  alternate: 'F2F6F5',
}

const statusLabels = {
  EN_REVISION: 'En Revisión',
  EN_PLAYTESTING: 'En Playtesting',
  PAUSADO: 'Pausado',
  FINALIZADO: 'Finalizado',
  RECHAZADO: 'Rechazado',
}

export function buildPlaytestingReport(games, forms, responses, users, selectedGameId = 'ALL') {
  const isGlobalScope = selectedGameId === 'ALL'
  const selectedGame = isGlobalScope
    ? null
    : games.find((game) => String(game.id) === String(selectedGameId))
  const scopedGames = isGlobalScope ? games : (selectedGame ? [selectedGame] : [])
  const scopedGameIds = new Set(scopedGames.map((game) => String(game.id)))
  const scopedForms = forms.filter((form) => scopedGameIds.has(String(form.gameId)))
  const scopedResponses = responses.filter((response) => scopedGameIds.has(String(response.gameId)))
  const formsByGameId = new Map()
  const responsesByGameId = new Map()

  scopedForms.forEach((form) => {
    const key = String(form.gameId)
    if (!formsByGameId.has(key)) formsByGameId.set(key, [])
    formsByGameId.get(key).push(form)
  })
  scopedResponses.forEach((response) => {
    const key = String(response.gameId)
    if (!responsesByGameId.has(key)) responsesByGameId.set(key, [])
    responsesByGameId.get(key).push(response)
  })

  const allTesters = users.filter((user) => user.role === 'TESTER')
  const activeTesters = allTesters.filter((user) => user.isActive)
  const activeTesterIds = new Set(activeTesters.map((tester) => String(tester.id)))
  const participatingTesterIds = new Set(scopedResponses.map((response) => String(response.testerId)))
  const activeParticipants = new Set(
    scopedResponses
      .filter((response) => activeTesterIds.has(String(response.testerId)))
      .map((response) => String(response.testerId)),
  )
  const totalAnswers = scopedResponses.reduce(
    (total, response) => total + (response.answerCount ?? response.answers?.length ?? 0),
    0,
  )
  const gamesById = new Map(scopedGames.map((game) => [String(game.id), game]))
  const formsById = new Map(scopedForms.map((form) => [String(form.id), form]))

  const gameRows = scopedGames.map((game) => {
    const gameForms = formsByGameId.get(String(game.id)) || []
    const gameResponses = responsesByGameId.get(String(game.id)) || []
    const uniqueTesterIds = new Set(gameResponses.map((response) => String(response.testerId)))
    const latestResponse = gameResponses.reduce((latest, response) => (
      !latest || new Date(response.submittedAt) > new Date(latest.submittedAt) ? response : latest
    ), null)
    return {
      gameTitle: game.title || 'Juego no disponible',
      platform: game.platform || 'N/D',
      category: game.genre || 'N/D',
      creator: game.creatorUsername || 'N/D',
      status: statusLabels[game.status] || 'No disponible',
      version: game.version || 'N/D',
      formTitle: gameForms.map((form) => form.title).filter(Boolean).join(' / ') || 'Sin formulario',
      questionCount: gameForms.reduce((count, form) => count + (form.questionCount || 0), 0),
      uniqueTesters: uniqueTesterIds.size,
      evaluationCount: gameResponses.length,
      latestActivity: latestResponse ? formatDate(latestResponse.submittedAt) : 'Sin evaluaciones',
      latestActivityAt: latestResponse?.submittedAt || null,
    }
  })

  const evaluationRows = scopedResponses.map((response) => {
    const game = gamesById.get(String(response.gameId))
    const form = formsById.get(String(response.formId))
    return {
      id: response.id,
      testerId: response.testerId,
      tester: response.testerUsername || 'N/D',
      email: response.testerEmail || 'N/D',
      gameTitle: response.gameTitle || game?.title || 'Juego no disponible',
      platform: response.platform || game?.platform || 'N/D',
      category: response.category || game?.genre || 'N/D',
      creator: response.creatorUsername || game?.creatorUsername || 'N/D',
      version: response.evaluatedVersion || 'N/D',
      formTitle: response.formTitle || form?.title || 'Formulario no disponible',
      answerCount: response.answerCount ?? response.answers?.length ?? 0,
      submittedAt: formatDate(response.submittedAt),
    }
  })

  const answerRows = scopedResponses.flatMap((response) => {
    const game = gamesById.get(String(response.gameId))
    const form = formsById.get(String(response.formId))
    return (response.answers || []).map((answer) => ({
      gameTitle: response.gameTitle || game?.title || 'Juego no disponible',
      formTitle: response.formTitle || form?.title || 'Formulario no disponible',
      tester: response.testerUsername || 'N/D',
      version: response.evaluatedVersion || 'N/D',
      question: answer.questionText || 'Pregunta no disponible',
      answer: answer.answer ?? '',
      submittedAt: formatDate(response.submittedAt),
    }))
  })

  const evaluationsByTesterId = new Map()
  scopedResponses.forEach((response) => {
    const key = String(response.testerId)
    if (!evaluationsByTesterId.has(key)) {
      evaluationsByTesterId.set(key, { evaluations: 0, games: new Set() })
    }
    const activity = evaluationsByTesterId.get(key)
    activity.evaluations += 1
    activity.games.add(String(response.gameId))
  })
  const testerRows = activeTesters.map((tester) => {
    const activity = evaluationsByTesterId.get(String(tester.id))
    return {
      tester: tester.username,
      level: rankForPoints(tester.points),
      points: tester.points || 0,
      gamesEvaluated: activity?.games.size || 0,
      evaluations: activity?.evaluations || 0,
    }
  }).sort((left, right) => right.points - left.points
    || right.evaluations - left.evaluations
    || left.tester.localeCompare(right.tester, 'es'))
    .map((tester, index) => ({ position: index + 1, ...tester }))

  const gameStatusCounts = Object.fromEntries(
    Object.keys(statusLabels).map((status) => [
      status,
      scopedGames.filter((game) => game.status === status).length,
    ]),
  )
  const summary = {
    totalUsers: users.length,
    totalGames: scopedGames.length,
    gameStatusCounts,
    activeCreators: users.filter((user) => user.role === 'CREATOR' && user.isActive).length,
    registeredTesters: allTesters.length,
    activeTesters: activeTesters.length,
    participatingTesters: participatingTesterIds.size,
    activeParticipatingTesters: activeParticipants.size,
    participationRate: activeTesters.length
      ? (activeParticipants.size / activeTesters.length) * 100
      : 0,
    totalForms: scopedForms.length,
    totalEvaluations: scopedResponses.length,
    averageAnswersPerEvaluation: scopedResponses.length
      ? totalAnswers / scopedResponses.length
      : 0,
  }

  return {
    generatedAt: new Date(),
    scope: selectedGame?.title || (isGlobalScope ? 'Global' : 'Juego no disponible'),
    summary,
    games: scopedGames,
    forms: scopedForms,
    responses: scopedResponses,
    gameRows,
    evaluationRows,
    answerRows,
    testerRows,
  }
}

export async function downloadPlaytestingExcel(report) {
  const xlsxModule = await import('xlsx-js-style')
  const XLSX = xlsxModule?.utils ? xlsxModule : (xlsxModule?.default || xlsxModule)
  const requiredMethods = [
    ['utils.aoa_to_sheet', XLSX?.utils?.aoa_to_sheet],
    ['utils.book_new', XLSX?.utils?.book_new],
    ['utils.book_append_sheet', XLSX?.utils?.book_append_sheet],
    ['writeFile', XLSX?.writeFile],
  ]
  const missingMethod = requiredMethods.find(([, method]) => typeof method !== 'function')
  if (missingMethod) {
    throw new Error(`No se pudo preparar la exportación de Excel: falta ${missingMethod[0]}.`)
  }

  const workbook = XLSX.utils.book_new()
  const kpis = buildKpiRows(report)
  const gameHeaders = [
    'Juego', 'Plataforma', 'Categoría', 'Creador', 'Estado', 'Versión',
    'Formulario', 'Preguntas', 'Testers Únicos', 'Evaluaciones', 'Última Actividad',
  ]
  const gameData = report.gameRows.map((row) => [
    row.gameTitle, row.platform, row.category, row.creator, row.status, row.version,
    row.formTitle, row.questionCount, row.uniqueTesters, row.evaluationCount, row.latestActivity,
  ])
  const summaryRows = [
    [REPORT_TITLE],
    ['Generado', formatDate(report.generatedAt), 'Alcance', report.scope],
    [],
    ['Indicadores Clave', 'Valor'],
    ...kpis,
    [],
    ['Tabla Consolidada por Juego'],
    gameHeaders,
    ...gameData,
  ]
  const summary = XLSX.utils.aoa_to_sheet(summaryRows)
  const consolidatedTitleRow = 5 + kpis.length
  const consolidatedHeaderRow = consolidatedTitleRow + 1
  summary['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: gameHeaders.length - 1 } },
    { s: { r: consolidatedTitleRow, c: 0 }, e: { r: consolidatedTitleRow, c: gameHeaders.length - 1 } },
  ]
  summary['!cols'] = autoFitColumns(summaryRows)
  styleRow(XLSX, summary, 0, gameHeaders.length, {
    fill: { fgColor: { rgb: COLORS.piano } },
    font: { color: { rgb: COLORS.white }, bold: true, sz: 16 },
    alignment: { vertical: 'center' },
  })
  styleRow(XLSX, summary, 3, 2, {
    fill: { fgColor: { rgb: COLORS.turquoise } },
    font: { color: { rgb: COLORS.white }, bold: true },
  })
  for (let row = 4; row < 4 + kpis.length; row += 1) {
    styleRow(XLSX, summary, row, 2, {
      fill: { fgColor: { rgb: row % 2 === 0 ? COLORS.white : COLORS.alternate } },
      font: { color: { rgb: COLORS.piano } },
    })
    styleCell(summary, XLSX.utils.encode_cell({ r: row, c: 0 }), {
      font: { color: { rgb: COLORS.piano }, bold: true },
    })
  }
  styleRow(XLSX, summary, consolidatedTitleRow, gameHeaders.length, {
    fill: { fgColor: { rgb: COLORS.turquoise } },
    font: { color: { rgb: COLORS.white }, bold: true, sz: 12 },
  })
  applyTableStyle(XLSX, summary, consolidatedHeaderRow, gameData.length, gameHeaders.length)
  XLSX.utils.book_append_sheet(workbook, summary, 'Resumen y Consolidado')

  const evaluationHeaders = ['ID', 'Tester', 'Correo', 'Juego', 'Versión', 'Formulario', 'Respuestas', 'Fecha']
  const detailHeaders = [
    'Juego', 'Formulario', 'Tester', 'Versión', 'Pregunta', 'Respuesta del Tester', 'Fecha',
  ]
  const evaluationData = report.evaluationRows.map((row) => [
    row.id, row.tester, row.email, row.gameTitle, row.version, row.formTitle, row.answerCount, row.submittedAt,
  ])
  const answerData = report.answerRows.map((row) => [
    row.gameTitle, row.formTitle, row.tester, row.version, row.question, row.answer, row.submittedAt,
  ])
  const evaluationHeaderRow = 3
  const detailsTitleRow = 5 + evaluationData.length
  const detailsHeaderRow = detailsTitleRow + 1
  const evaluationRows = [
    ['Evaluaciones y Respuestas'],
    [],
    ['Evaluaciones Completadas'],
    evaluationHeaders,
    ...evaluationData,
    [],
    ['Desglose Detallado de Feedback (Pregunta por Pregunta)'],
    detailHeaders,
    ...answerData,
  ]
  const evaluationsSheet = XLSX.utils.aoa_to_sheet(evaluationRows)
  evaluationsSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: evaluationHeaders.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: evaluationHeaders.length - 1 } },
    { s: { r: detailsTitleRow, c: 0 }, e: { r: detailsTitleRow, c: detailHeaders.length - 1 } },
  ]
  evaluationsSheet['!cols'] = autoFitColumns(evaluationRows)
  styleRow(XLSX, evaluationsSheet, 0, evaluationHeaders.length, {
    fill: { fgColor: { rgb: COLORS.piano } },
    font: { color: { rgb: COLORS.white }, bold: true, sz: 16 },
  })
  styleRow(XLSX, evaluationsSheet, 2, evaluationHeaders.length, sectionStyle())
  styleRow(XLSX, evaluationsSheet, detailsTitleRow, detailHeaders.length, sectionStyle())
  applyTableStyle(XLSX, evaluationsSheet, evaluationHeaderRow, evaluationData.length, evaluationHeaders.length)
  applyTableStyle(XLSX, evaluationsSheet, detailsHeaderRow, answerData.length, detailHeaders.length, false)
  XLSX.utils.book_append_sheet(workbook, evaluationsSheet, 'Evaluaciones y Respuestas')

  const testerHeaders = [
    'Puesto', 'Tester', 'Nivel', 'Puntos', 'Juegos Evaluados', 'Evaluaciones Completadas',
  ]
  const testerData = report.testerRows.map((row) => [
    row.position, row.tester, row.level, row.points, row.gamesEvaluated, row.evaluations,
  ])
  const testerRows = [
    ['Participación de Testers'],
    [],
    testerHeaders,
    ...testerData,
  ]
  const testersSheet = XLSX.utils.aoa_to_sheet(testerRows)
  testersSheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: testerHeaders.length - 1 } }]
  testersSheet['!cols'] = autoFitColumns(testerRows)
  styleRow(XLSX, testersSheet, 0, testerHeaders.length, {
    fill: { fgColor: { rgb: COLORS.piano } },
    font: { color: { rgb: COLORS.white }, bold: true, sz: 16 },
  })
  applyTableStyle(XLSX, testersSheet, 2, testerData.length, testerHeaders.length)
  XLSX.utils.book_append_sheet(workbook, testersSheet, 'Participación de Testers')

  XLSX.writeFile(workbook, `${getFileBase(report.scope)}.xlsx`, { compression: true })
}

export async function downloadPlaytestingPdf(report) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const document = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = document.internal.pageSize.getWidth()
  document.setFillColor(52, 56, 55)
  document.rect(0, 0, pageWidth, 32, 'F')
  document.setTextColor(255, 255, 255)
  document.setFont('helvetica', 'bold')
  document.setFontSize(15)
  document.text(REPORT_TITLE, 14, 14)
  document.setTextColor(0, 194, 181)
  document.setFont('helvetica', 'normal')
  document.setFontSize(9)
  document.text(
    `Generado: ${formatDate(report.generatedAt)}   ·   Alcance: ${report.scope}`,
    14,
    25,
    { maxWidth: pageWidth - 28 },
  )
  document.setProperties({ title: REPORT_TITLE, subject: `Alcance: ${report.scope}` })

  const kpis = buildKpiRows(report)
  const pairedKpis = []
  for (let index = 0; index < kpis.length; index += 2) {
    const first = kpis[index]
    const second = kpis[index + 1] || ['', '']
    pairedKpis.push([first[0], String(first[1]), second[0], String(second[1])])
  }
  document.setTextColor(52, 56, 55)
  document.setFont('helvetica', 'bold')
  document.setFontSize(11)
  document.text('Indicadores clave', 14, 40)
  autoTable(document, {
    startY: 43,
    head: [['Indicador', 'Valor', 'Indicador', 'Valor']],
    body: pairedKpis,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2, textColor: [52, 56, 55], lineColor: [217, 225, 224] },
    headStyles: { fillColor: [0, 194, 181], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [242, 246, 245] },
    columnStyles: { 0: { cellWidth: 75 }, 1: { cellWidth: 28 }, 2: { cellWidth: 75 }, 3: { cellWidth: 28 } },
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: 0,
    margin: { left: 14, right: 14 },
  })

  let nextTableY = addPdfSectionTitle(document, 'Consolidado por juego', document.lastAutoTable.finalY + 8)
  autoTable(document, {
    startY: nextTableY,
    head: [[
      'Juego', 'Plataforma', 'Categoría', 'Creador', 'Estado', 'Versión',
      'Formulario', 'Preguntas', 'Testers únicos', 'Evaluaciones', 'Última actividad',
    ]],
    body: report.gameRows.map((row) => [
      row.gameTitle, row.platform, row.category, row.creator, row.status, row.version,
      row.formTitle, String(row.questionCount), String(row.uniqueTesters),
      String(row.evaluationCount), row.latestActivity,
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 5.8, cellPadding: 1.5, overflow: 'linebreak', textColor: [52, 56, 55], lineColor: [217, 225, 224] },
    headStyles: { fillColor: [52, 56, 55], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [242, 246, 245] },
    columnStyles: {
      0: { cellWidth: 31 }, 1: { cellWidth: 18 }, 2: { cellWidth: 21 }, 3: { cellWidth: 19 },
      4: { cellWidth: 18 }, 5: { cellWidth: 13 }, 6: { cellWidth: 25 }, 7: { cellWidth: 13 },
      8: { cellWidth: 15 }, 9: { cellWidth: 14 }, 10: { cellWidth: 25 },
    },
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: 0,
    margin: { left: 14, right: 14 },
  })

  nextTableY = addPdfSectionTitle(document, 'Evaluaciones completadas', document.lastAutoTable.finalY + 8)
  autoTable(document, {
    startY: nextTableY,
    head: [['ID', 'Tester', 'Correo', 'Juego', 'Versión', 'Formulario', 'Respuestas', 'Fecha']],
    body: report.evaluationRows.map((row) => [
      String(row.id), row.tester, row.email, row.gameTitle, row.version, row.formTitle,
      String(row.answerCount), row.submittedAt,
    ]),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 6.5, cellPadding: 1.7, overflow: 'linebreak', textColor: [52, 56, 55], lineColor: [217, 225, 224] },
    headStyles: { fillColor: [52, 56, 55], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [242, 246, 245] },
    columnStyles: {
      0: { cellWidth: 17 }, 1: { cellWidth: 25 }, 2: { cellWidth: 39 }, 3: { cellWidth: 35 },
      4: { cellWidth: 19 }, 5: { cellWidth: 37 }, 6: { cellWidth: 23 }, 7: { cellWidth: 42 },
    },
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: 0,
    margin: { left: 14, right: 14 },
  })

  const pageCount = document.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    document.setPage(page)
    document.setDrawColor(217, 225, 224)
    document.line(14, document.internal.pageSize.getHeight() - 10, pageWidth - 14, document.internal.pageSize.getHeight() - 10)
    document.setTextColor(52, 56, 55)
    document.setFont('helvetica', 'normal')
    document.setFontSize(7)
    document.text(`Página ${page} de ${pageCount}`, pageWidth - 14, document.internal.pageSize.getHeight() - 5, { align: 'right' })
  }
  document.save(`${getFileBase(report.scope)}.pdf`)
}

function buildKpiRows(report) {
  const summary = report.summary
  return [
    ['Usuarios totales', summary.totalUsers],
    ['Juegos totales', summary.totalGames],
    ['Juegos en Playtesting', summary.gameStatusCounts.EN_PLAYTESTING],
    ['Juegos en Revisión', summary.gameStatusCounts.EN_REVISION],
    ['Juegos pausados', summary.gameStatusCounts.PAUSADO],
    ['Juegos finalizados', summary.gameStatusCounts.FINALIZADO],
    ['Juegos rechazados', summary.gameStatusCounts.RECHAZADO],
    ['Creadores activos', summary.activeCreators],
    ['Testers registrados', summary.registeredTesters],
    ['Testers activos', summary.activeTesters],
    ['Testers participantes', summary.participatingTesters],
    ['Tasa de participación sobre testers activos', `${summary.participationRate.toFixed(1)}%`],
    ['Formularios totales', summary.totalForms],
    ['Evaluaciones totales', summary.totalEvaluations],
    ['Promedio de respuestas por evaluación', summary.averageAnswersPerEvaluation.toFixed(2)],
  ]
}

function applyTableStyle(XLSX, sheet, headerRow, dataRowCount, columnCount, filter = true) {
  const border = {
    top: { style: 'thin', color: { rgb: COLORS.border } },
    bottom: { style: 'thin', color: { rgb: COLORS.border } },
    left: { style: 'thin', color: { rgb: COLORS.border } },
    right: { style: 'thin', color: { rgb: COLORS.border } },
  }
  styleRow(XLSX, sheet, headerRow, columnCount, {
    fill: { fgColor: { rgb: COLORS.piano } },
    font: { color: { rgb: COLORS.white }, bold: true },
    alignment: { vertical: 'center', wrapText: true },
    border,
  })
  for (let row = headerRow + 1; row <= headerRow + dataRowCount; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      const address = XLSX.utils.encode_cell({ r: row, c: column })
      styleCell(sheet, address, {
        fill: { fgColor: { rgb: (row - headerRow) % 2 === 0 ? COLORS.white : COLORS.alternate } },
        font: { color: { rgb: COLORS.piano } },
        alignment: { vertical: 'top', wrapText: true },
        border,
      })
    }
  }
  if (filter) {
    sheet['!autofilter'] = { ref: XLSX.utils.encode_range({
      s: { r: headerRow, c: 0 },
      e: { r: headerRow + Math.max(dataRowCount, 0), c: columnCount - 1 },
    }) }
  }
}

function styleRow(XLSX, sheet, row, columnCount, style) {
  for (let column = 0; column < columnCount; column += 1) {
    const address = XLSX.utils.encode_cell({ r: row, c: column })
    styleCell(sheet, address, style)
  }
}

function sectionStyle() {
  return {
    fill: { fgColor: { rgb: COLORS.turquoise } },
    font: { color: { rgb: COLORS.white }, bold: true },
  }
}

function autoFitColumns(rows, maximumWidth = 52) {
  const columnCount = Math.max(0, ...rows.map((row) => row.length))
  return Array.from({ length: columnCount }, (_, column) => {
    const maximumContent = Math.max(
      10,
      ...rows.map((row) => String(row[column] ?? '').split(/\r?\n/).reduce(
        (longest, line) => Math.max(longest, line.length),
        0,
      )),
    )
    return { wch: Math.min(maximumWidth, maximumContent + 2) }
  })
}

function addPdfSectionTitle(document, title, y) {
  if (y > document.internal.pageSize.getHeight() - 20) {
    document.addPage()
    y = 18
  }
  document.setTextColor(52, 56, 55)
  document.setFont('helvetica', 'bold')
  document.setFontSize(10)
  document.text(title, 14, y)
  return y + 4
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString('es') : 'N/D'
}

function rankForPoints(points) {
  const score = Number(points) || 0
  if (score >= 300) return 'Leyenda Indie'
  if (score >= 200) return 'Oro'
  if (score >= 100) return 'Plata'
  return 'Bronce'
}

function styleCell(sheet, address, style) {
  if (!sheet[address]) sheet[address] = { t: 's', v: '' }
  sheet[address].s = style
}

function getFileBase(scope) {
  const normalizedScope = scope
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'global'
  const date = new Date().toISOString().slice(0, 10)
  return `reporte-playtesting-${normalizedScope}-${date}`
}
