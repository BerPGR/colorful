import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'

const PORT = Number(process.env.PORT || 3000)
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 500)
const MAX_CONNECTIONS = Number(process.env.MAX_CONNECTIONS || 200)
const MAX_MESSAGES_PER_WINDOW = 40
const MESSAGE_WINDOW_MS = 10_000
const rooms = new Map()
const sockets = new Map()
const socketRooms = new Map()
const distDir = resolve(fileURLToPath(new URL('./dist/', import.meta.url)))
const contentTypes = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function securityHeaders(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'")
  if (req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
}

async function sendFile(req, res, filePath) {
  try {
    const file = await readFile(filePath)
    res.statusCode = 200
    res.setHeader('Content-Type', contentTypes[extname(filePath)] || 'application/octet-stream')
    res.setHeader('Content-Length', file.length)
    res.setHeader('Cache-Control', filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable')
    res.end(req.method === 'HEAD' ? undefined : file)
  } catch {
    res.statusCode = 404
    res.end('Not found')
  }
}

const server = createServer(async (req, res) => {
  securityHeaders(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed')
    return
  }
  const pathname = new URL(req.url, 'http://localhost').pathname
  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ status: 'ok' }))
    return
  }
  if (pathname === '/ws') {
    res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8', Upgrade: 'websocket' }).end('WebSocket upgrade required')
    return
  }

  let decodedPath
  try { decodedPath = decodeURIComponent(pathname) } catch {
    res.writeHead(400).end('Bad request')
    return
  }
  const requestedFile = resolve(distDir, `.${decodedPath}`)
  if (requestedFile !== distDir && !requestedFile.startsWith(`${distDir}${sep}`)) {
    res.writeHead(404).end('Not found')
    return
  }
  try {
    const fileInfo = await stat(requestedFile)
    if (fileInfo.isFile()) return sendFile(req, res, requestedFile)
    if (fileInfo.isDirectory()) return sendFile(req, res, resolve(requestedFile, 'index.html'))
  } catch { /* Fall through to the Vue app route below. */ }
  if (extname(decodedPath)) {
    res.writeHead(404).end('Not found')
    return
  }
  return sendFile(req, res, resolve(distDir, 'index.html'))
})
function originIsAllowed(req) {
  const origin = req.headers.origin
  if (typeof origin !== 'string') return false
  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean)
  if (configuredOrigins.length) return configuredOrigins.includes(origin)
  const forwardedHost = req.headers['x-forwarded-host']?.split(',')[0]?.trim()
  const requestHost = forwardedHost || req.headers.host
  try { return new URL(origin).host.toLowerCase() === String(requestHost || '').toLowerCase() } catch { return false }
}

const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 4096,
  perMessageDeflate: false,
  verifyClient: ({ req }) => originIsAllowed(req) && wss.clients.size < MAX_CONNECTIONS,
})

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from(randomBytes(8), (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('')
const send = (ws, type, payload = {}) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, ...payload }))
}
const playerFor = (room, id) => room?.players.find((p) => p.id === id)
const safeRoom = (room, viewerId) => ({
  code: room.code,
  hostId: room.hostId,
  phase: room.phase,
  rounds: room.rounds,
  round: room.round,
  stage: room.stage,
  deadline: room.deadline,
  players: room.players.map(({ id, name, ready, score }) => ({ id, name, ready, score })),
  currentChooserId: room.currentChooserId || null,
  chooserColor: room.phase === 'preview' || room.phase === 'reveal' ? room.currentColor : null,
  chooserBonus: room.phase === 'reveal' ? room.lastBonus || 0 : null,
  ownGuess: room.guesses?.[viewerId] || null,
  guesses: room.phase === 'reveal' ? room.players.map((p) => ({ id: p.id, name: p.name, color: room.guesses?.[p.id] ?? null, points: room.lastPoints?.[p.id] ?? null })) : [],
})

function publish(room) {
  room.players.forEach((player) => {
    const socket = sockets.get(player.id)
    if (socket) send(socket, 'state', { room: safeRoom(room, player.id), you: player.id })
  })
}
function closeRoom(room, message = 'A sala foi encerrada.') {
  room.players.forEach((player) => {
    socketRooms.delete(player.id)
    const socket = sockets.get(player.id)
    if (socket) send(socket, 'closed', { message })
  })
  clearTimeout(room.timer)
  rooms.delete(room.code)
}
function schedule(room, ms, action) {
  clearTimeout(room.timer)
  room.deadline = Date.now() + ms
  room.timer = setTimeout(() => action(room), ms)
  publish(room)
}
function startGuessing(room) {
  room.phase = 'guess'
  room.guesses = {}
  schedule(room, 45_000, () => reveal(room))
}

function previewColor(room) {
  room.phase = 'preview'
  room.guesses = {}
  schedule(room, 4_000, () => startGuessing(room))
}

function removePlayer(room, id) {
  const index = room.players.findIndex((player) => player.id === id)
  if (index === -1) return
  const player = room.players[index]
  const wasHost = player.id === room.hostId
  const wasChooser = player.id === room.currentChooserId
  const orderIndex = room.stageOrder.indexOf(id)
  room.players.splice(index, 1)
  socketRooms.delete(id)

  if (room.players.length === 0 || wasHost) {
    closeRoom(room, wasHost ? 'O organizador desconectou e a sala foi encerrada.' : undefined)
    return
  }

  if (orderIndex !== -1) {
    room.stageOrder.splice(orderIndex, 1)
    if (orderIndex < room.stageIndex || wasChooser) room.stageIndex -= 1
  }

  if (room.phase === 'choose' && wasChooser) {
    room.currentColor = '#808080'
    previewColor(room)
    return
  }
  if (room.phase === 'preview' && wasChooser) {
    startGuessing(room)
    return
  }
  if (room.phase === 'guess' && wasChooser) {
    reveal(room)
    return
  }
  if (room.phase === 'guess') {
    const eligible = room.players.filter((remaining) => remaining.id !== room.currentChooserId)
    if (eligible.every((remaining) => room.guesses[remaining.id])) {
      reveal(room)
      return
    }
  }
  publish(room)
}

function hexToLab(hex) {
  const raw = hex.replace('#', '')
  const channels = [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16) / 255)
  const linear = channels.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const [r, g, b] = linear
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function reveal(room) {
  if (!rooms.has(room.code) || room.phase !== 'guess') return
  room.phase = 'reveal'
  const target = hexToLab(room.currentColor)
  room.lastPoints = {}
  let chooserBonus = 0
  room.players.forEach((player) => {
    if (player.id === room.currentChooserId) return
    const guess = room.guesses[player.id]
    if (!guess) return
    const lab = hexToLab(guess)
    const distance = Math.hypot(target[0] - lab[0], target[1] - lab[1], target[2] - lab[2])
    const points = Math.round(Math.max(0, 100 * (1 - distance / 0.4)))
    player.score += points
    room.lastPoints[player.id] = points
    if (points < 40) chooserBonus += Math.ceil((40 - points) / 20)
  })
  room.lastBonus = Math.min(6, chooserBonus)
  const chooser = playerFor(room, room.currentChooserId)
  if (chooser) chooser.score += room.lastBonus
  room.history.push({ round: room.round, chooserId: room.currentChooserId, color: room.currentColor, chooserBonus: room.lastBonus, guesses: room.players.map((p) => ({ id: p.id, color: room.guesses[p.id] ?? null, points: room.lastPoints[p.id] ?? null })) })
  room.deadline = Date.now() + 7000
  publish(room)
  clearTimeout(room.timer)
  room.timer = setTimeout(() => nextStage(room), 7000)
}
function nextStage(room) {
  if (!rooms.has(room.code)) return
  room.stageIndex += 1
  if (room.stageIndex >= room.stageOrder.length) {
    room.round += 1
    if (room.round > room.rounds) {
      room.phase = 'finished'
      room.deadline = null
      publish(room)
      return
    }
    room.stageOrder = [...room.players].sort(() => Math.random() - 0.5).map((p) => p.id)
    room.stageIndex = 0
  }
  room.stage = room.stageIndex + 1
  room.currentChooserId = room.stageOrder[room.stageIndex]
  room.phase = 'choose'
  room.currentColor = null
  room.guesses = {}
  room.lastPoints = {}
  room.lastBonus = 0
  schedule(room, 30_000, () => {
    if (room.phase !== 'choose') return
    room.currentColor = '#808080'
    startGuessing(room)
  })
}

wss.on('connection', (ws) => {
  const id = randomBytes(12).toString('hex')
  sockets.set(id, ws)
  ws.messageWindowStart = Date.now()
  ws.messageCount = 0
  send(ws, 'connected', { id })
  ws.on('message', (raw) => {
    const timestamp = Date.now()
    if (timestamp - ws.messageWindowStart >= MESSAGE_WINDOW_MS) {
      ws.messageWindowStart = timestamp
      ws.messageCount = 0
    }
    ws.messageCount += 1
    if (ws.messageCount > MAX_MESSAGES_PER_WINDOW) {
      ws.close(1008, 'Limite de mensagens excedido')
      return
    }
    let msg
    try { msg = JSON.parse(raw.toString()) } catch { return send(ws, 'error', { message: 'Mensagem inválida.' }) }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return send(ws, 'error', { message: 'Mensagem inválida.' })
    if (msg.type === 'heartbeat') {
      send(ws, 'heartbeat')
      return
    }
    const room = msg.code ? rooms.get(String(msg.code).toUpperCase()) : null
    if (msg.type === 'create') {
      if (socketRooms.has(id)) return send(ws, 'error', { message: 'Você já está em uma sala.' })
      const name = String(msg.name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18)
      if (!name) return send(ws, 'error', { message: 'Digite seu nome para criar uma sala.' })
      if (rooms.size >= MAX_ROOMS) return send(ws, 'error', { message: 'As salas estão cheias no momento. Tente novamente mais tarde.' })
      let roomCode = code()
      while (rooms.has(roomCode)) roomCode = code()
      const newRoom = { code: roomCode, hostId: id, players: [{ id, name, ready: true, score: 0 }], rounds: 1, round: 0, stage: 0, phase: 'lobby', stageOrder: [], stageIndex: 0, currentColor: null, guesses: {}, lastBonus: 0, history: [], deadline: null, timer: null }
      rooms.set(roomCode, newRoom)
      socketRooms.set(id, roomCode)
      publish(newRoom)
      return
    }
    if (msg.type === 'join') {
      if (socketRooms.has(id)) return send(ws, 'error', { message: 'Você já está em uma sala.' })
      const name = String(msg.name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 18)
      if (!room) return send(ws, 'error', { message: 'Essa sala não existe mais. Confira o código.' })
      if (room.phase !== 'lobby') return send(ws, 'error', { message: 'A partida já começou.' })
      if (!name) return send(ws, 'error', { message: 'Digite seu nome para entrar.' })
      if (room.players.length >= 6) return send(ws, 'error', { message: 'A sala já está cheia (máximo de 6 jogadores).' })
      room.players.push({ id, name, ready: false, score: 0 })
      socketRooms.set(id, room.code)
      publish(room)
      return
    }
    const player = playerFor(room, id)
    if (!room || !player) return send(ws, 'error', { message: 'Você não está conectado a uma sala.' })
    if (msg.type === 'ready' && room.phase === 'lobby') {
      if (player.id !== room.hostId) player.ready = !player.ready
      publish(room)
    }
    if (msg.type === 'rounds' && player.id === room.hostId && room.phase === 'lobby') {
      room.rounds = Math.min(3, Math.max(1, Number(msg.rounds) || 1))
      publish(room)
    }
    if (msg.type === 'start' && player.id === room.hostId && room.phase === 'lobby') {
      if (room.players.length < 2) return send(ws, 'error', { message: 'São necessárias pelo menos 2 pessoas para começar.' })
      const missing = room.players.find((p) => !p.ready)
      if (missing) return send(ws, 'error', { message: 'Todos precisam estar prontos antes de iniciar.' })
      room.players.forEach((p) => { p.score = 0 })
      room.lastBonus = 0
      room.round = 1
      room.stageOrder = [...room.players].sort(() => Math.random() - 0.5).map((p) => p.id)
      room.stageIndex = 0
      room.stage = 1
      room.currentChooserId = room.stageOrder[0]
      room.phase = 'choose'
      schedule(room, 30_000, () => {
        if (room.phase === 'choose') { room.currentColor = '#808080'; previewColor(room) }
      })
    }
    if (msg.type === 'returnLobby' && player.id === room.hostId && room.phase === 'finished') {
      clearTimeout(room.timer)
      room.phase = 'lobby'
      room.deadline = null
      room.round = 0
      room.stage = 0
      room.stageOrder = []
      room.stageIndex = 0
      room.currentChooserId = null
      room.currentColor = null
      room.guesses = {}
      room.lastPoints = {}
      room.lastBonus = 0
      room.players.forEach((p) => { p.ready = p.id === room.hostId })
      publish(room)
    }
    if (msg.type === 'choose' && room.phase === 'choose' && player.id === room.currentChooserId) {
      const color = /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color.toUpperCase() : null
      if (!color) return send(ws, 'error', { message: 'Escolha uma cor válida.' })
      room.currentColor = color
      previewColor(room)
    }
    if (msg.type === 'guess' && room.phase === 'guess' && player.id !== room.currentChooserId) {
      const color = /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color.toUpperCase() : null
      if (!color) return send(ws, 'error', { message: 'Escolha uma cor válida.' })
      room.guesses[player.id] = color
      publish(room)
      const eligible = room.players.filter((p) => p.id !== room.currentChooserId)
      if (eligible.every((p) => room.guesses[p.id])) reveal(room)
    }
    if (msg.type === 'leave') {
      removePlayer(room, id)
    }
  })
  ws.on('close', () => {
    sockets.delete(id)
    const roomCode = socketRooms.get(id)
    socketRooms.delete(id)
    const room = roomCode ? rooms.get(roomCode) : null
    if (room) removePlayer(room, id)
  })
})

const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (socket.readyState === WebSocket.OPEN) socket.ping()
  }
}, 30_000)
heartbeat.unref()

server.listen(PORT, '0.0.0.0', () => console.log(`Colorful server listening on port ${PORT}`))

process.on('SIGTERM', () => {
  clearInterval(heartbeat)
  for (const room of rooms.values()) clearTimeout(room.timer)
  rooms.clear()
  for (const socket of wss.clients) {
    send(socket, 'closed', { message: 'A sala temporária foi encerrada para atualizar o servidor.' })
    socket.close(1012, 'Server restarting')
  }
  server.close(() => process.exit(0))
  const shutdownTimeout = setTimeout(() => process.exit(1), 25_000)
  shutdownTimeout.unref()
})
