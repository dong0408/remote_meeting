<template>
  <div class="flex flex-col h-screen bg-gray-900 text-white p-4">
    <div class="flex-1 flex justify-center items-center gap-4 relative">
      
      <!-- Video Container 1 (Main View) -->
      <div class="w-full h-full bg-black rounded-lg overflow-hidden relative group">
        <!-- If swapped=true, show local; else remote -->
        <video 
           ref="mainVideoRef" 
           autoplay 
           playsinline 
           :muted="isSwapped"
           class="w-full h-full object-cover"
           :class="{ 'transform -scale-x-100': isSwapped }"
        ></video>
        
        <div v-if="!mainStreamActive" class="absolute inset-0 flex items-center justify-center bg-gray-800">
             <div class="text-2xl text-gray-400">Waiting for connection...</div>
        </div>

        <div class="absolute bottom-4 left-4 bg-black/50 px-3 py-1 rounded">
             {{ isSwapped ? 'You (Main)' : 'Remote User' }}
        </div>
      </div>

      <!-- Video Container 2 (PiP Overlay) -->
      <!-- Click to swap -->
      <div 
        @click="webrtc.toggleSwap"
        class="absolute top-4 right-4 w-64 h-48 bg-black rounded-lg overflow-hidden border-2 border-gray-700 shadow-xl cursor-pointer hover:border-blue-500 transition-colors z-10"
      >
        <!-- If swapped=true, show remote; else local -->
        <video 
           ref="pipVideoRef" 
           autoplay 
           playsinline 
           :muted="!isSwapped"
           class="w-full h-full object-cover"
           :class="{ 'transform -scale-x-100': !isSwapped }"
        ></video>
        <div class="absolute bottom-2 left-2 text-sm bg-black/50 px-2 py-0.5 rounded">
            {{ isSwapped ? 'Remote' : 'You' }}
        </div>
      </div>
    </div>

    <!-- Controls -->
    <div class="mt-4 p-4 bg-gray-800 rounded-lg flex flex-col gap-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
           <span class="text-gray-400">Your ID:</span>
           <code class="bg-gray-700 px-2 py-1 rounded select-all cursor-pointer" @click="copyId">{{ me }}</code>
        </div>
        
        <div v-if="!callAccepted" class="flex gap-2">
          <el-input 
            v-model="targetId" 
            placeholder="Enter ID to call" 
            class="w-64"
          />
          <el-button type="primary" @click="initiateCall" :disabled="!targetId">
            <div class="i-ep-phone mr-1"></div> Call
          </el-button>
        </div>

        <div v-else>
           <el-button type="danger" @click="webrtc.endCall">
             <div class="i-ep-phone-filled mr-1"></div> Hang Up
           </el-button>
        </div>
      </div>

      <!-- Incoming Call Alert -->
      <div v-if="incomingCall && !callAccepted" class="bg-green-900/50 border border-green-500 p-4 rounded-lg flex items-center justify-between animate-pulse">
         <div>
            <span class="font-bold">{{ incomingCall.name || 'Unknown' }}</span> is calling you...
         </div>
         <div class="flex gap-2">
             <el-button type="success" @click="webrtc.answerCall">
                Answer
             </el-button>
             <el-button type="danger" @click="webrtc.endCall">
                Reject
             </el-button>
         </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useWebRTCStore } from '../stores/webrtcStore'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'

const webrtc = useWebRTCStore()
const { localStream, remoteStream, me, incomingCall, callAccepted, isSwapped } = storeToRefs(webrtc)

const mainVideoRef = ref<HTMLVideoElement | null>(null)
const pipVideoRef = ref<HTMLVideoElement | null>(null)
const targetId = ref('')

onMounted(async () => {
  await webrtc.initialize()
})

const copyId = () => {
  navigator.clipboard.writeText(me.value)
  ElMessage.success('ID copied to clipboard')
}

const initiateCall = () => {
    if(!targetId.value) return;
    webrtc.callUser(targetId.value)
}

// Logic to determine which stream goes where
const mainStreamActive = computed(() => {
    return isSwapped.value ? !!localStream.value : (callAccepted.value && !!remoteStream.value)
})

// Update videos when streams or swap state changes
const updateVideos = () => {
    if (!mainVideoRef.value || !pipVideoRef.value) return;
    
    // Main Video Logic
    if (isSwapped.value) {
        if (localStream.value) mainVideoRef.value.srcObject = localStream.value
    } else {
         if (remoteStream.value) mainVideoRef.value.srcObject = remoteStream.value
    }

    // PiP Video Logic
    if (isSwapped.value) {
        if (remoteStream.value) pipVideoRef.value.srcObject = remoteStream.value
    } else {
        if (localStream.value) pipVideoRef.value.srcObject = localStream.value
    }
}

watch([localStream, remoteStream, isSwapped, callAccepted], () => {
    updateVideos()
}, { deep: true, flush: 'post' })

// Also watch refs
watch([mainVideoRef, pipVideoRef], () => {
    updateVideos()
})

</script>

<style scoped>
/* Element Plus Overrides */
</style>
