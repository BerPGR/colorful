<script setup>
import ColorSelector from './ColorSelector.vue'
import PlayerScoreboard from './PlayerScoreboard.vue'

defineProps({
  room: { type: Object, required: true }, players: { type: Array, required: true },
  isChooser: Boolean, chooser: Object, countdown: Number, progress: Number,
  chosenColor: String, guessColor: String,
})
const emit = defineEmits(['submit-color', 'update:chosenColor', 'update:guessColor'])
</script>

<template>
  <section class="round-screen">
    <div class="round-heading">
      <div><p class="eyebrow"><span class="eyebrow-line"></span> RODADA {{ String(room.round).padStart(2, '0') }} <span class="muted">/ {{ String(room.rounds).padStart(2, '0') }}</span></p>
        <h2>{{ room.phase === 'choose' ? (isChooser ? 'Sua vez de escolher.' : `${chooser?.name} está escolhendo.`) : room.phase === 'guess' ? (isChooser ? 'Sua cor está no ar.' : 'Encontre essa cor.') : 'Revelando as respostas.' }}</h2></div>
      <div class="stage-counter"><strong>{{ String(room.stage).padStart(2, '0') }}</strong><span>/ {{ String(room.players.length).padStart(2, '0') }} ETAPAS</span></div>
    </div>
    <div class="timer-track"><div :style="{ width: `${progress}%` }"></div></div>
    <div class="round-layout">
      <div class="play-card">
        <div class="play-card-top"><span>{{ room.phase === 'choose' ? (isChooser ? 'ESCOLHA SUA COR' : 'QUEM ESCOLHE') : 'COR ESCOLHIDA' }}</span><span class="timer"><i>◷</i> 00:{{ String(countdown).padStart(2, '0') }}</span></div>
        <div v-if="room.phase === 'choose' && isChooser" class="chooser-panel">
          <ColorSelector :model-value="chosenColor" title="Sua cor" description="Escolha qualquer tom — os outros vão tentar chegar o mais perto possível." button-text="Confirmar cor" @update:model-value="emit('update:chosenColor', $event)" @submit="emit('submit-color')" />
        </div>
        <div v-else-if="room.phase === 'choose'" class="waiting-panel"><div class="waiting-orb"><span></span></div><strong>{{ chooser?.name }} está pensando numa cor</strong><p>Assim que escolher, você terá 45 segundos para adivinhar.</p></div>
        <div v-else-if="room.phase === 'guess' && !isChooser" class="guess-columns">
          <div class="target-column"><div class="column-label">COR ESCOLHIDA</div><div class="target-swatch-large" :style="{ backgroundColor: room.chooserColor }"></div><span class="target-hex">{{ room.chooserColor }}</span><small>Chegue o mais perto possível</small></div>
          <div class="guess-column"><div class="column-label">SEU PALPITE</div><ColorSelector :model-value="guessColor" title="Ajuste a sua cor" description="Use o seletor para aproximar seu palpite da cor ao lado." :button-text="room.ownGuess ? 'Atualizar palpite' : 'Enviar palpite'" :submitted="!!room.ownGuess" @update:model-value="emit('update:guessColor', $event)" @submit="emit('submit-color')" /></div>
        </div>
        <div v-else-if="room.phase === 'guess'" class="chooser-wait"><div class="target-swatch-large" :style="{ backgroundColor: room.chooserColor }"></div><strong>Os outros estão tentando adivinhar</strong><p>Os resultados aparecem assim que todos enviarem.</p></div>
        <div v-else class="reveal-panel">
          <div class="revealed-answer"><span>RESPOSTA</span><b>{{ room.chooserColor }}</b></div>
          <div v-for="guess in room.guesses" :key="guess.id" class="reveal-guess"><span class="mini-swatch" :style="{ backgroundColor: guess.color || '#ddddda' }"></span><span>{{ room.players.find(p => p.id === guess.id)?.name || 'Saiu da sala' }}</span><b>{{ guess.points ?? '—' }} <small>PTS</small></b></div>
          <small class="next-note">Próxima etapa em instantes…</small>
        </div>
      </div>
      <PlayerScoreboard :players="players" :current-chooser-id="room.currentChooserId" />
    </div>
  </section>
</template>
