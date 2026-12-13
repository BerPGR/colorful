<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import GameResults from './components/GameResults.vue'
import RoomLobby from './components/RoomLobby.vue'
import RoundView from './components/RoundView.vue'

const socket = ref(null)
const connection = ref('Conectando')
const playerId = ref('')
const room = ref(null)
const name = ref('')
const joinCode = ref('')
const chosenColor = ref('#E86F52')
const guessColor = ref('#6D8CE8')
const error = ref('')
const now = ref(Date.now())
let ticker
let heartbeatTimer
let reconnectTimer
let closing = false
let reconnectDelay = 1000

const isHost = computed(() => room.value?.hostId === playerId.value)
const self = computed(() => room.value?.players.find((p) => p.id === playerId.value))
const chooser = computed(() => room.value?.players.find((p) => p.id === room.value?.currentChooserId))
const isChooser = computed(() => room.value?.currentChooserId === playerId.value)
const countdown = computed(() => room.value?.deadline ? Math.max(0, Math.ceil((room.value.deadline - now.value) / 1000)) : 0)
const progress = computed(() => {
  const duration = room.value?.phase === 'choose' ? 30_000 : room.value?.phase === 'guess' ? 45_000 : 7000
  return room.value?.deadline ? Math.min(100, Math.max(0, ((room.value.deadline - now.value) / duration) * 100)) : 0
})
const sortedPlayers = computed(() => [...(room.value?.players || [])].sort((a, b) => b.score - a.score))

function connect() {
  if (closing) return
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  socket.value = new WebSocket(`${protocol}//${location.host}/ws`)
  socket.value.addEventListener('open', () => { connection.value = 'Conectado'; reconnectDelay = 1000 })
  socket.value.addEventListener('close', () => {
    connection.value = 'Reconectando'
    if (room.value) {
      room.value = null
      error.value = 'A conexão caiu e a sala temporária foi encerrada. Crie outra sala para continuar.'
    }
    if (!closing) {
      reconnectTimer = setTimeout(connect, reconnectDelay)
      reconnectDelay = Math.min(reconnectDelay * 2, 30_000)
    }
  })
  socket.value.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.type === 'connected') playerId.value = message.id
    if (message.type === 'state') { room.value = message.room; error.value = '' }
    if (message.type === 'error') error.value = message.message
    if (message.type === 'closed') { room.value = null; error.value = message.message }
  })
}
function send(type, extra = {}) {
  if (socket.value?.readyState === WebSocket.OPEN) {
    socket.value.send(JSON.stringify({ type, ...(room.value ? { code: room.value.code } : {}), ...extra }))
  }
}
function createRoom() { error.value = ''; send('create', { name: name.value }) }
function joinRoom() { error.value = ''; send('join', { name: name.value, code: joinCode.value.trim().toUpperCase() }) }
function start() { send('start') }
function submitColor() {
  send(room.value.phase === 'choose' ? 'choose' : 'guess', {
    color: room.value.phase === 'choose' ? chosenColor.value : guessColor.value,
  })
}
function leave() { send('leave'); room.value = null }
function copyCode() {
  navigator.clipboard?.writeText(room.value.code).then(() => { error.value = 'Código copiado!' }).catch(() => {})
}

onMounted(() => {
  connect()
  ticker = setInterval(() => { now.value = Date.now() }, 250)
  heartbeatTimer = setInterval(() => send('heartbeat'), 25_000)
})
onBeforeUnmount(() => { closing = true; clearInterval(ticker); clearInterval(heartbeatTimer); clearTimeout(reconnectTimer); socket.value?.close() })
</script>

<template>
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" @click.prevent="room && leave()"><span class="brand-mark"><i></i><i></i><i></i><i></i></span> colorful<span class="brand-period">.</span></a>
      <div class="connection"><span :class="['connection-dot', connection === 'Conectado' ? 'online' : '']"></span>{{ connection }}</div>
    </header>

    <section v-if="!room" class="landing">
      <div class="intro">
        <p class="eyebrow"><span class="eyebrow-line"></span> UM JOGO DE INTUIÇÃO E COR</p>
        <h1>Quão perto<br />você consegue <span class="headline-accent">chegar?</span></h1>
        <p class="lead">Alguém escolhe uma cor. Você tenta encontrá-la.<br />Simples assim — até a pontuação aparecer.</p>
        <div class="color-ribbon" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <div class="feature-row"><span><b>01</b> Escolha uma cor</span><span><b>02</b> Chegue o mais perto</span><span><b>03</b> Some pontos</span></div>
      </div>
      <div class="entry-card">
        <div class="card-heading"><span class="card-kicker">COMECE A JOGAR</span><span class="card-spark">✳</span></div>
        <label class="field-label" for="player-name">Como podemos te chamar?</label>
        <input id="player-name" v-model="name" maxlength="18" placeholder="Seu nome" @keydown.enter="createRoom" />
        <button class="primary-button" :disabled="connection !== 'Conectado'" @click="createRoom">Criar uma sala <span>↗</span></button>
        <div class="separator"><span></span> ou entre com um código <span></span></div>
        <div class="join-row"><input v-model="joinCode" maxlength="8" placeholder="CÓDIGO" @keydown.enter="joinRoom" /><button class="join-button" :disabled="connection !== 'Conectado'" @click="joinRoom">Entrar <span>→</span></button></div>
        <p class="card-footnote"><span>✦</span> Até 6 jogadores · partidas de até 3 rodadas</p>
      </div>
      <p v-if="error" class="error-message">{{ error }}</p>
      <div class="landing-note">SEM CADASTRO <span>·</span> SÓ CHAMAR A GALERA</div>
    </section>

    <section v-else class="game-wrap">
      <div class="game-topline"><button class="text-button" @click="leave">← Sair da sala</button><div class="room-code-label">SALA <button @click="copyCode">{{ room.code }} <span>▣</span></button></div></div>
      <RoomLobby v-if="room.phase === 'lobby'" :room="room" :player-id="playerId" :is-host="isHost" :self="self" :error="error" @copy-code="copyCode" @send="send" @start="start" />
      <GameResults v-else-if="room.phase === 'finished'" :players="sortedPlayers" :is-host="isHost" @return-lobby="send('returnLobby')" />
      <RoundView v-else :room="room" :players="sortedPlayers" :is-chooser="isChooser" :chooser="chooser" :countdown="countdown" :progress="progress" :chosen-color="chosenColor" :guess-color="guessColor" @update:chosen-color="chosenColor = $event" @update:guess-color="guessColor = $event" @submit-color="submitColor" />
      <p v-if="error && room.phase !== 'lobby'" class="error-message inside-error">{{ error }}</p>
    </section>
    <footer class="footer"><span>COLORFUL <b>✳</b></span><span>FEITO PARA JOGAR JUNTO</span></footer>
  </main>
</template>
