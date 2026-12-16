<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  modelValue: { type: String, required: true },
  title: { type: String, default: 'Sua tentativa' },
  description: { type: String, default: '' },
  buttonText: { type: String, default: '' },
  submitted: { type: Boolean, default: false },
  showHex: { type: Boolean, default: true },
})
const emit = defineEmits(['update:modelValue', 'submit'])
const board = ref(null)
const hsv = ref(hexToHsv(props.modelValue))
const color = computed(() => hsvToHex(hsv.value))
const pureHue = computed(() => `hsl(${hsv.value.h} 100% 50%)`)
const cursorStyle = computed(() => ({ left: `${hsv.value.s * 100}%`, top: `${(1 - hsv.value.v) * 100}%`, backgroundColor: color.value }))

watch(() => props.modelValue, (value) => { hsv.value = hexToHsv(value) })

function hexToHsv(value) {
  const hex = /^#[\da-f]{6}$/i.test(value) ? value.slice(1) : 'e86f52'
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  let hue = 0
  if (delta) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6)
    else if (max === g) hue = 60 * ((b - r) / delta + 2)
    else hue = 60 * ((r - g) / delta + 4)
  }
  return { h: (hue + 360) % 360, s: max ? delta / max : 0, v: max }
}

function hsvToHex({ h, s, v }) {
  const chroma = v * s
  const segment = h / 60
  const x = chroma * (1 - Math.abs(segment % 2 - 1))
  const [r, g, b] = segment < 1 ? [chroma, x, 0] : segment < 2 ? [x, chroma, 0] : segment < 3 ? [0, chroma, x] : segment < 4 ? [0, x, chroma] : segment < 5 ? [x, 0, chroma] : [chroma, 0, x]
  const m = v - chroma
  return `#${[r, g, b].map((channel) => Math.round((channel + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

function setColor(next) {
  hsv.value = next
  emit('update:modelValue', hsvToHex(next))
}

function updateBoard(event) {
  if (!board.value) return
  const bounds = board.value.getBoundingClientRect()
  const saturation = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width))
  const value = 1 - Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
  setColor({ ...hsv.value, s: saturation, v: value })
}

function startBoardPointer(event) {
  event.currentTarget.setPointerCapture(event.pointerId)
  updateBoard(event)
}

function onBoardKeydown(event) {
  const amount = event.shiftKey ? 0.1 : 0.025
  const next = { ...hsv.value }
  if (event.key === 'ArrowRight') next.s = Math.min(1, next.s + amount)
  else if (event.key === 'ArrowLeft') next.s = Math.max(0, next.s - amount)
  else if (event.key === 'ArrowUp') next.v = Math.min(1, next.v + amount)
  else if (event.key === 'ArrowDown') next.v = Math.max(0, next.v - amount)
  else return
  event.preventDefault()
  setColor(next)
}
</script>

<template>
  <div class="color-selector">
    <div class="selector-swatch" :style="{ backgroundColor: color }"></div>
    <div class="picker-controls selector-controls">
      <span class="picker-label"><span class="picker-color-dot" :style="{ backgroundColor: color }"></span>{{ title }}</span>
      <span v-if="showHex" class="hex-value">{{ color }}</span>
    </div>
    <div class="picker-board-wrap">
      <div
        ref="board"
        class="saturation-board"
        :style="{ '--picker-hue': pureHue }"
        role="group"
        aria-label="Área para ajustar saturação e luminosidade"
        tabindex="0"
        @keydown="onBoardKeydown"
        @pointerdown="startBoardPointer"
        @pointermove="(event) => event.currentTarget.hasPointerCapture(event.pointerId) && updateBoard(event)"
      ><span class="saturation-cursor" :style="cursorStyle"></span></div>
      <label class="hue-control">
        <span>Tom</span>
        <input aria-label="Ajustar tom da cor" type="range" min="0" max="359" :value="hsv.h" @input="setColor({ ...hsv, h: Number($event.target.value) })" />
      </label>
    </div>
    <p v-if="description" class="selector-description">{{ description }}</p>
    <button v-if="buttonText" class="primary-button" :class="{ submitted }" @click="emit('submit')">{{ buttonText }} <span>→</span></button>
    <small v-if="submitted" class="submitted-note">Palpite enviado · você ainda pode mudar</small>
  </div>
</template>
