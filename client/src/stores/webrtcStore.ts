import { defineStore } from 'pinia';
import { ref } from 'vue';
import { io, Socket } from 'socket.io-client';

const protocol = window.location.protocol === 'https:' ? 'https' : 'http';
const SIGNALING_SERVER_URL = `${protocol}://${window.location.hostname}:3001`;

interface Peer {
    peerID: string;
    peer: RTCPeerConnection;
    stream?: MediaStream;
}

export const useWebRTCStore = defineStore('webrtc', () => {
    const localStream = ref<MediaStream | null>(null);
    const socket = ref<Socket | null>(null);

    // Multi-user state
    const peersRef = ref<Peer[]>([]);

    const roomId = ref('');
    const joined = ref(false);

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
            alert("Camera access failed. Ensure HTTPS.");
        }

        socket.value = io(SIGNALING_SERVER_URL);

        // 1. Receive users already in room
        socket.value.on("all-users", (users: string[]) => {
            users.forEach(userId => {
                const peer = createPeer(userId, socket.value!.id, localStream.value);
                peersRef.value.push({
                    peerID: userId,
                    peer: peer,
                    stream: undefined
                });
            });
        });

        // 2. Someone else joined, so we add them
        socket.value.on("user-joined", (payload) => {
            const peer = addPeer(payload.signal, payload.callerID, localStream.value);
            peersRef.value.push({
                peerID: payload.callerID,
                peer: peer,
                stream: undefined
            });
        });

        // 3. We received an answer to our offer
        socket.value.on("receiving-returned-signal", async (payload) => {
            console.log('[WebRTC] Receiving answer from:', payload.id);
            const item = peersRef.value.find(p => p.peerID === payload.id);
            if (item) {
                try {
                    await item.peer.setRemoteDescription(new RTCSessionDescription(payload.signal));
                    console.log('[WebRTC] ✅ Successfully set remote description for:', payload.id);
                } catch (err) {
                    console.error('[WebRTC] ❌ Failed to set remote description:', err);
                }
            }
        });

        // 4. Handle ICE candidates (trickle)
        socket.value.on("ice-candidate", async (payload) => {
            console.log('[WebRTC] Received ICE candidate from:', payload.from);
            const item = peersRef.value.find(p => p.peerID === payload.from);
            if (item && item.peer) {
                try {
                    await item.peer.addIceCandidate(new RTCIceCandidate(payload.candidate));
                    console.log('[WebRTC] ✅ Added ICE candidate from:', payload.from);
                } catch (e) {
                    console.error('[WebRTC] ❌ Failed to add ICE candidate:', e);
                }
            }
        })

        // 5. User left
        socket.value.on('user-left', (id: string) => {
            const index = peersRef.value.findIndex(p => p.peerID === id);
            if (index !== -1) {
                peersRef.value[index].peer.close();
                peersRef.value.splice(index, 1);
            }
        });
    };

    const createPeer = (userToSignal: string, callerID: string, stream: MediaStream | null) => {
        console.log('[WebRTC] Creating peer connection to:', userToSignal);
        const peer = new RTCPeerConnection(servers);

        if (stream) {
            stream.getTracks().forEach(track => {
                peer.addTrack(track, stream);
                console.log(`[WebRTC] Added ${track.kind} track to peer:`, userToSignal);
            });
        }

        peer.onicecandidate = (e) => {
            if (e.candidate) {
                socket.value?.emit("ice-candidate", { target: userToSignal, candidate: e.candidate, from: callerID });
                console.log('[WebRTC] Sent ICE candidate to:', userToSignal);
            }
        };

        peer.ontrack = (e) => {
            console.log('[WebRTC] ✅ Received remote track from:', userToSignal, 'kind:', e.track.kind);
            const index = peersRef.value.findIndex(p => p.peerID === userToSignal);
            if (index !== -1) {
                // Update the object in place but ensure reactivity - actually assigning property on item inside ref array works if deep watch or using standard Vue reactivity.
                // Ideally replace object.
                const updatedPeer: Peer = { ...peersRef.value[index], stream: e.streams[0] };
                peersRef.value[index] = updatedPeer;
                console.log('[WebRTC] ✅ Updated peer stream for:', userToSignal);
            }
        };

        peer.onnegotiationneeded = async () => {
            try {
                console.log('[WebRTC] Negotiation needed for:', userToSignal);
                const offer = await peer.createOffer();
                await peer.setLocalDescription(offer);
                socket.value?.emit("sending-signal", { userToSignal, callerID, signal: offer });
                console.log('[WebRTC] ✅ Sent offer to:', userToSignal);
            } catch (err) {
                console.error('[WebRTC] ❌ Negotiation failed:', err);
            }
        };

        peer.oniceconnectionstatechange = () => {
            console.log(`[WebRTC] ICE state for ${userToSignal}:`, peer.iceConnectionState);
        };

        peer.onconnectionstatechange = () => {
            console.log(`[WebRTC] Connection state for ${userToSignal}:`, peer.connectionState);
        };

        return peer;
    };

    const addPeer = (incomingSignal: any, callerID: string, stream: MediaStream | null) => {
        console.log('[WebRTC] Adding peer (answering):', callerID);
        const peer = new RTCPeerConnection(servers);

        if (stream) {
            stream.getTracks().forEach(track => {
                peer.addTrack(track, stream);
                console.log(`[WebRTC] Added ${track.kind} track to answering peer:`, callerID);
            });
        }

        peer.onicecandidate = (e) => {
            if (e.candidate) {
                socket.value?.emit("ice-candidate", { target: callerID, candidate: e.candidate, from: socket.value!.id });
                console.log('[WebRTC] Sent ICE candidate to:', callerID);
            }
        };

        peer.ontrack = (e) => {
            console.log('[WebRTC] ✅ Received remote track from:', callerID, 'kind:', e.track.kind);
            const index = peersRef.value.findIndex(p => p.peerID === callerID);
            if (index !== -1) {
                const updatedPeer: Peer = { ...peersRef.value[index], stream: e.streams[0] };
                peersRef.value[index] = updatedPeer;
                console.log('[WebRTC] ✅ Updated peer stream for:', callerID);
            }
        };

        peer.oniceconnectionstatechange = () => {
            console.log(`[WebRTC] ICE state for ${callerID}:`, peer.iceConnectionState);
        };

        peer.onconnectionstatechange = () => {
            console.log(`[WebRTC] Connection state for ${callerID}:`, peer.connectionState);
        };

        peer.setRemoteDescription(new RTCSessionDescription(incomingSignal)).then(async () => {
            console.log('[WebRTC] Set remote description for:', callerID);
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            socket.value?.emit("returning-signal", { signal: answer, callerID });
            console.log('[WebRTC] ✅ Sent answer to:', callerID);
        }).catch(err => {
            console.error('[WebRTC] ❌ Failed to handle incoming signal:', err);
        });

        return peer;
    };

    const joinRoom = (id: string) => {
        roomId.value = id;
        joined.value = true;
        socket.value?.emit("join-room", id);
    };

    const leaveRoom = () => {
        peersRef.value.forEach(p => p.peer.close());
        peersRef.value = [];
        window.location.reload();
    }

    return {
        localStream,
        peers: peersRef,
        joined,
        roomId,
        initialize,
        joinRoom,
        leaveRoom
    };
});
