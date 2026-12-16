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
        <h2>{{ room.phase === 'choose' ? (isChooser ? 'Sua vez de escolher.' : `${chooser?.name} está escolhendo.`) : room.phase === 'preview' ? (isChooser ? 'Sua cor está aparecendo.' : 'Memorize essa cor.') : room.phase === 'guess' ? (isChooser ? 'Os palpites estão chegando.' : 'Encontre a cor de memória.') : 'Revelando as respostas.' }}</h2></div>
      <div class="stage-counter"><strong>{{ String(room.stage).padStart(2, '0') }}</strong><span>/ {{ String(room.players.length).padStart(2, '0') }} ETAPAS</span></div>
    </div>
    <div class="timer-track"><div :style="{ width: `${progress}%` }"></div></div>
    <div class="round-layout">
      <div class="play-card">
        <div class="play-card-top"><span>{{ room.phase === 'choose' ? (isChooser ? 'Escolha sua cor' : 'Quem escolhe') : room.phase === 'preview' ? 'Memorize a cor' : room.phase === 'guess' ? 'Palpite de memória' : 'Resultado da etapa' }}</span><span class="timer"><i>◷</i> 00:{{ String(countdown).padStart(2, '0') }}</span></div>
        <div v-if="room.phase === 'choose' && isChooser" class="chooser-panel">
          <ColorSelector :model-value="chosenColor" title="Sua cor" description="Escolha qualquer tom — os outros vão tentar chegar o mais perto possível." button-text="Confirmar cor" @update:model-value="emit('update:chosenColor', $event)" @submit="emit('submit-color')" />
        </div>
        <div v-else-if="room.phase === 'choose'" class="waiting-panel"><div class="waiting-orb"><span></span></div><strong>{{ chooser?.name }} está pensando numa cor</strong><p>A cor aparece por 5 segundos; depois você terá 45 segundos para adivinhar.</p></div>
        <div v-else-if="room.phase === 'preview'" class="preview-panel"><div class="target-swatch-large" :style="{ backgroundColor: room.chooserColor }"></div><strong>{{ isChooser ? 'Os outros jogadores estão memorizando.' : 'Guarde esse tom na memória.' }}</strong><p>A cor vai desaparecer em {{ countdown }} segundos.</p></div>
        <div v-else-if="room.phase === 'guess' && !isChooser" class="guess-columns">
          <div class="target-column"><div class="column-label">Cor escondida</div><div class="target-swatch-hidden" aria-label="A cor escolhida foi escondida"><span>?</span></div><small>Tente lembrar o tom que apareceu</small></div>
          <div class="guess-column"><div class="column-label">Seu palpite</div><ColorSelector :model-value="guessColor" title="Ajuste a sua cor" description="Escolha o tom de que você se lembra." :button-text="room.ownGuess ? 'Atualizar palpite' : 'Enviar palpite'" :submitted="!!room.ownGuess" :show-hex="false" @update:model-value="emit('update:guessColor', $event)" @submit="emit('submit-color')" /></div>
        </div>
        <div v-else-if="room.phase === 'guess'" class="chooser-wait"><div class="target-swatch-hidden" aria-hidden="true"><span>✓</span></div><strong>Os outros estão tentando lembrar</strong><p>Os resultados aparecem assim que todos enviarem.</p></div>
        <div v-else class="reveal-panel">
          <div class="revealed-answer"><span>Resposta</span><b>{{ room.chooserColor }}</b></div>
          <div v-if="room.chooserBonus" class="chooser-bonus"><span>Bônus de quem escolheu</span><b>+{{ room.chooserBonus }} <small>pts</small></b></div>
          <div v-for="guess in room.guesses" :key="guess.id" class="reveal-guess"><span class="mini-swatch" :style="{ backgroundColor: guess.color || '#ddddda' }"></span><span>{{ room.players.find(p => p.id === guess.id)?.name || 'Saiu da sala' }}</span><b>{{ guess.points ?? '—' }} <small>PTS</small></b></div>
          <small class="next-note">Próxima etapa em instantes…</small>
        </div>
      </div>
      <PlayerScoreboard :players="players" :current-chooser-id="room.currentChooserId" />
    </div>
  </section>
</template>
