<script setup>
defineProps({ room: { type: Object, required: true }, playerId: String, isHost: Boolean, self: Object, error: String })
defineEmits(['copy-code', 'send', 'start'])
const initials = (value) => (value || '?').trim().slice(0, 1).toUpperCase()
</script>

<template>
  <section>
    <div class="lobby-layout">
      <div class="lobby-main">
        <p class="eyebrow"><span class="eyebrow-line"></span> SALA DE ESPERA</p>
        <h1>Reúna seu<br /><span class="headline-accent">time de cores.</span></h1>
        <p class="lead">Compartilhe o código e espere todo mundo ficar pronto.</p>
        <div class="lobby-code" @click="$emit('copy-code')"><span>Código da sala</span><strong>{{ room.code }}</strong><small>Toque para copiar ↗</small></div>
        <div class="players-heading"><span>Jogadores <b>{{ room.players.length }}/6</b></span><span>Como estão</span></div>
        <div class="player-list">
          <div v-for="(player, idx) in room.players" :key="player.id" class="player-row">
            <div class="player-avatar" :class="`avatar-${idx % 6}`">{{ initials(player.name) }}</div>
            <div class="player-meta"><strong>{{ player.name }} <span v-if="player.id === playerId" class="you-label">você</span></strong><small v-if="player.id === room.hostId">Organizador</small><small v-else>Jogador</small></div>
            <span v-if="player.id === room.hostId" class="host-pill">Organiza ✦</span><span v-else :class="['ready-pill', player.ready ? 'ready' : 'waiting']"><i></i>{{ player.ready ? 'Pronto' : 'Aguardando' }}</span>
          </div>
          <div v-if="room.players.length < 6" class="player-row empty-row"><div class="player-avatar empty-avatar">+</div><span>Aguardando alguém entrar…</span></div>
        </div>
      </div>
      <aside class="lobby-side">
        <div class="settings-card"><div class="settings-title"><span>Regras da sala</span><span>⚙</span></div><label>Quantas rodadas?</label><div class="round-options"><button v-for="n in 3" :key="n" :class="{ selected: room.rounds === n }" :disabled="!isHost" @click="$emit('send', 'rounds', { rounds: n })">{{ n }}</button></div><p>Em cada rodada, todo mundo escolhe uma cor.</p></div>
        <div v-if="!isHost" class="ready-card"><span class="ready-icon">✳</span><strong>Todo mundo pronto?</strong><p>Confirme quando estiver na partida.</p><button class="primary-button" :class="{ 'ready-button': self?.ready }" @click="$emit('send', 'ready')">{{ self?.ready ? 'Estou pronto ✓' : 'Estou pronto' }} <span>→</span></button></div>
        <div v-else class="ready-card host-card"><span class="ready-icon">✳</span><strong>Está tudo pronto?</strong><p>{{ room.players.length < 2 ? 'Convide pelo menos mais uma pessoa.' : room.players.every(p => p.ready) ? 'Todos estão prontos para jogar.' : 'Espere todo mundo confirmar.' }}</p><button class="primary-button" :disabled="room.players.length < 2 || !room.players.every(p => p.ready)" @click="$emit('start')">Começar partida <span>→</span></button></div>
        <div class="rules-note"><span>ⓘ</span><p>Em cada etapa, uma pessoa escolhe uma cor e o resto tenta adivinhar. Quem chegar mais perto ganha mais pontos.</p></div>
      </aside>
    </div>
    <p v-if="error" class="error-message inside-error">{{ error }}</p>
  </section>
</template>
