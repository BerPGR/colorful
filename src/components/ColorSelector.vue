<script setup>
defineProps({
  modelValue: { type: String, required: true },
  title: { type: String, default: 'Sua tentativa' },
  description: { type: String, default: '' },
  buttonText: { type: String, default: '' },
  submitted: { type: Boolean, default: false },
  showHex: { type: Boolean, default: true },
})
const emit = defineEmits(['update:modelValue', 'submit'])
</script>

<template>
  <div class="color-selector">
    <div class="selector-swatch" :style="{ backgroundColor: modelValue }"></div>
    <label class="picker-controls selector-controls">
      <span class="picker-label">{{ title }} <input :value="modelValue" type="color" @input="emit('update:modelValue', $event.target.value.toUpperCase())" /></span>
      <span v-if="showHex" class="hex-value">{{ modelValue.toUpperCase() }}</span>
    </label>
    <p v-if="description" class="selector-description">{{ description }}</p>
    <button v-if="buttonText" class="primary-button" :class="{ submitted }" @click="emit('submit')">{{ buttonText }} <span>→</span></button>
    <small v-if="submitted" class="submitted-note">Palpite enviado · você ainda pode mudar</small>
  </div>
</template>
