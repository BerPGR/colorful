<script setup>
defineProps({ players: { type: Array, required: true }, currentChooserId: { type: String, default: null } })
const initials = (value) => (value || '?').trim().slice(0, 1).toUpperCase()
</script>

<template>
  <aside class="score-card">
    <div class="score-card-head"><span>Placar</span><span>✳</span></div>
    <div v-for="(player, index) in players" :key="player.id" class="score-player">
      <span class="score-rank">{{ String(index + 1).padStart(2, '0') }}</span>
      <span class="player-avatar small-avatar" :class="`avatar-${index % 6}`">{{ initials(player.name) }}</span>
      <span class="score-name">{{ player.name }}<small v-if="player.id === currentChooserId">Escolhendo</small></span>
      <b>{{ player.score }}</b>
    </div>
    <div class="score-foot">{{ players.length }} jogadores na partida</div>
  </aside>
</template>
