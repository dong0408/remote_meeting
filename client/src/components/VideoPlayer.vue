<template>
  <div class="relative w-full h-full bg-black rounded overflow-hidden">
    <video 
      ref="videoRef"
      autoplay
      playsinline
      class="w-full h-full object-cover"
    ></video>
    <div class="absolute bottom-2 left-2 bg-black/50 text-white px-2 py-1 text-xs rounded">
      {{ label }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'

const props = defineProps<{
  stream: MediaStream | undefined
  muted?: boolean
  label?: string
}>()

const videoRef = ref<HTMLVideoElement | null>(null)

watch(() => props.stream, (newStream) => {
    console.log('[VideoPlayer] Stream updated:', newStream?.id, 'Active:', newStream?.active);
    if(videoRef.value) {
        if (newStream) {
            videoRef.value.srcObject = newStream;
            videoRef.value.play().catch(e => console.error('[VideoPlayer] Play error:', e));
        } else {
            videoRef.value.srcObject = null;
        }
    }
}, { immediate: true })

onMounted(() => {
    if(videoRef.value) {
        videoRef.value.muted = !!props.muted
    }
})
</script>
