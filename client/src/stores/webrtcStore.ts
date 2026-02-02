import { defineStore } from 'pinia';
import { ref } from 'vue';
import { io, Socket } from 'socket.io-client';

const protocol = window.location.protocol === 'https:' ? 'https' : 'http';
// If using https on client, backend is likely https too.
const SIGNALING_SERVER_URL = `${protocol}://${window.location.hostname}:3001`;

export const useWebRTCStore = defineStore('webrtc', () => {
    const localStream = ref<MediaStream | null>(null);
    const remoteStream = ref<MediaStream | null>(null);
    const socket = ref<Socket | null>(null);
    const peerConnection = ref<RTCPeerConnection | null>(null);

    const me = ref<string>('');
    const incomingCall = ref<{ isReceivingCall: boolean; from: string; name: string; signal: any } | null>(null);
    const callAccepted = ref(false);
    const callEnded = ref(false);
    const callerName = ref('');
    const idToCall = ref('');

    // UI State
    const isSwapped = ref(false);

    const servers = {
        iceServers: [
            {
                urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'],
            },
        ],
    };

    const initialize = async () => {
        try {
            localStream.value = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch (err) {
            console.error("Error accessing media devices:", err);
            alert("Failed to access camera/mic. Please ensure you are using HTTPS or localhost.");
        }

        socket.value = io(SIGNALING_SERVER_URL);

        socket.value.on('me', (id: string) => {
            me.value = id;
        });

        socket.value.on('callUser', (data: any) => {
            incomingCall.value = {
                isReceivingCall: true,
                from: data.from,
                name: data.name,
                signal: data.signal
            };
        });

        socket.value.on('callAccepted', (signal: any) => {
            callAccepted.value = true;
            peerConnection.value?.setRemoteDescription(new RTCSessionDescription(signal));
        });

        socket.value.on('ice-candidate', (candidate: any) => {
            if (peerConnection.value) {
                peerConnection.value.addIceCandidate(new RTCIceCandidate(candidate));
            }
        });

        // Listen for remote hangup
        socket.value.on('callEnded', () => {
            cleanupCall();
        });
    };

    const createPeerConnection = () => {
        const pc = new RTCPeerConnection(servers);

        pc.onicecandidate = (event) => {
            if (event.candidate && socket.value) {
                const target = idToCall.value || incomingCall.value?.from;
                if (target) {
                    socket.value.emit('ice-candidate', { to: target, candidate: event.candidate });
                }
            }
        };

        pc.ontrack = (event) => {
            remoteStream.value = event.streams[0];
        };

        if (localStream.value) {
            localStream.value.getTracks().forEach((track) => {
                pc.addTrack(track, localStream.value!);
            });
        }

        peerConnection.value = pc;
        return pc;
    };

    const callUser = async (id: string) => {
        idToCall.value = id;
        const pc = createPeerConnection();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.value?.emit('callUser', {
            userToCall: id,
            signalData: offer,
            from: me.value,
            name: callerName.value
        });
    };

    const answerCall = async () => {
        callAccepted.value = true;
        const pc = createPeerConnection();

        if (incomingCall.value) {
            await pc.setRemoteDescription(new RTCSessionDescription(incomingCall.value.signal));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            socket.value?.emit('answerCall', {
                signal: answer,
                to: incomingCall.value.from
            });
        }
    };

    const endCall = () => {
        const target = idToCall.value || incomingCall.value?.from;
        if (target && socket.value) {
            socket.value.emit('endCall', { to: target });
        }
        cleanupCall();
    };

    const cleanupCall = () => {
        callEnded.value = true;
        callAccepted.value = false;
        incomingCall.value = null;
        idToCall.value = '';

        if (peerConnection.value) {
            peerConnection.value.close();
            peerConnection.value = null;
        }

        // Reset flags for new call capability without reload
        setTimeout(() => {
            callEnded.value = false;
        }, 1000);

        // Optional: Re-initialize specific parts if needed, but keeping socket open
    };

    const toggleSwap = () => {
        isSwapped.value = !isSwapped.value;
    };

    return {
        localStream,
        remoteStream,
        me,
        incomingCall,
        callAccepted,
        callEnded,
        callerName,
        idToCall,
        isSwapped,
        initialize,
        callUser,
        answerCall,
        endCall,
        toggleSwap
    };
});
