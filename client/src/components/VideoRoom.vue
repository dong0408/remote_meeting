<template>
  <div class="flex flex-col h-screen bg-gray-900 text-white p-4">
    <!-- Header Controls -->
    <div class="flex justify-between items-center mb-4 bg-gray-800 p-3 rounded-lg">
       <div class="text-xl font-bold">Room: {{ roomId || 'Not Joined' }}</div>
       
       <div v-if="joined" class="flex gap-4">
           <!-- Layout Switcher -->
           <el-radio-group v-model="layoutMode" size="small">
              <el-radio-button value="grid">Grid</el-radio-button>
              <el-radio-button value="pip">Focus</el-radio-button>
           </el-radio-group>
           
           <el-button @click="copyInviteLink">Copy Link</el-button>
           <el-button type="danger" @click="webrtc.leaveRoom">Leave</el-button>
       </div>
    </div>

    <!-- Joining UI -->
    <div v-if="!joined" class="flex-1 flex flex-col justify-center items-center gap-4">
        <div class="w-96 p-8 bg-gray-800 rounded-xl shadow-2xl">
            <h2 class="text-2xl mb-6 text-center">Join Meeting</h2>
            <VideoPlayer :stream="localStream" :muted="true" label="You (Preview)" class="h-48 mb-4 border border-gray-600" />
            
            <el-input v-model="inputRoomId" placeholder="Enter Room Name" class="mb-4" />
            <el-button type="primary" class="w-full" @click="join">Join Room</el-button>
        </div>
    </div>

    <!-- Active Call UI -->
    <div v-else class="flex-1 overflow-hidden relative">
        
        <!-- GRID LAYOUT -->
        <div v-if="layoutMode === 'grid'" class="grid h-full w-full gap-4 transition-all" :style="gridStyle">
            <!-- Local User -->
            <div class="relative bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
                <VideoPlayer :stream="localStream" :muted="true" label="You" />
            </div>
            
            <!-- Remote Peers -->
            <div v-for="peer in peers" :key="peer.peerID" class="relative bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
                <VideoPlayer :stream="peer.stream" label="User" />
            </div>
        </div>

        <!-- PIP / FOCUS LAYOUT -->
        <div v-if="layoutMode === 'pip'" class="relative h-full w-full">
            <!-- Main Stage (Focused Video) -->
            <div class="w-full h-full bg-black rounded-lg overflow-hidden">
                <VideoPlayer v-if="focusedStream" :stream="focusedStream" class="w-full h-full" label="Main Stage" />
                <div v-else class="flex items-center justify-center h-full text-gray-500">Select a user to focus</div>
            </div>

            <!-- Sidebar list -->
            <div class="absolute right-4 top-4 flex flex-col gap-2 w-48 max-h-[80%] overflow-y-auto">
                 <div class="aspect-video bg-gray-800 rounded border border-gray-600 cursor-pointer hover:border-blue-500" @click="setFocus(localStream)">
                      <VideoPlayer :stream="localStream" :muted="true" label="You" />
                 </div>
                 <div v-for="peer in peers" :key="peer.peerID" 
                      class="aspect-video bg-gray-800 rounded border border-gray-600 cursor-pointer hover:border-blue-500"
                      @click="setFocus(peer.stream)">
                      <VideoPlayer :stream="peer.stream" label="User" />
                 </div>
            </div>
        </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useWebRTCStore } from '../stores/webrtcStore'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'
import VideoPlayer from './VideoPlayer.vue'

const webrtc = useWebRTCStore()
const { localStream, peers, joined, roomId } = storeToRefs(webrtc)

const inputRoomId = ref('Meeting1')
const layoutMode = ref<'grid' | 'pip'>('grid')
const focusedStream = ref<MediaStream | null>(null)

const join = () => {
    if(!inputRoomId.value) return;
    webrtc.joinRoom(inputRoomId.value)
    // Default focus to self initially or first peer
    focusedStream.value = localStream.value
}

const setFocus = (stream: MediaStream | undefined) => {
    if(stream) focusedStream.value = stream
}

const copyInviteLink = () => {
    const url = `${window.location.origin}?room=${roomId.value}`
    navigator.clipboard.writeText(url)
    ElMessage.success('Invite link copied!')
}

// Auto-calculate grid columns based on participant count (1 local + N peers)
const gridStyle = computed(() => {
    const count = peers.value.length + 1;
    let cols = 1;
    if (count > 1) cols = 2;
    if (count > 4) cols = 3;
    if (count > 9) cols = 4;
    return {
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridAutoRows: 'minmax(0, 1fr)'
    }
})

onMounted(async () => {
    await webrtc.initialize()
    
    // Check for room param
    const params = new URLSearchParams(window.location.search)
    const room = params.get('room')
    if(room) {
        inputRoomId.value = room
    }
})

</script>
