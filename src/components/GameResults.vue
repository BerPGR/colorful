<script setup>
defineProps({ players: { type: Array, required: true }, isHost: Boolean })
defineEmits(['return-lobby'])
const initials = (value) => (value || '?').trim().slice(0, 1).toUpperCase()
</script>

<template>
  <section class="result-screen">
    <p class="eyebrow"><span class="eyebrow-line"></span> FIM DE JOGO</p>
    <h1>Uma vitória<br /><span class="headline-accent">bem colorida.</span></h1>
    <div class="podium-list">
      <div v-for="(player, index) in players" :key="player.id" class="score-row">
        <span class="rank">{{ String(index + 1).padStart(2, '0') }}</span>
        <span class="player-avatar" :class="`avatar-${index % 6}`">{{ initials(player.name) }}</span>
        <strong>{{ player.name }}</strong>
        <span class="score-total">{{ player.score }} <small>pts</small></span>
      </div>
    </div>
    <button v-if="isHost" class="primary-button back-button" @click="$emit('return-lobby')">Voltar à sala <span>↗</span></button>
    <div v-else class="return-waiting"><span>✳</span> Aguardando o organizador voltar à sala…</div>
  </section>
</template>
