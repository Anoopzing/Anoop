import { useCallback, useEffect, useRef, useState } from 'react';
import { ProfileData } from '../types/profile';

export interface RemotePeer {
  id: string;
  name: string;
  handle: string;
  photoUrl: string | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  stream: MediaStream | null;
  connectionState: RTCPeerConnectionState | 'connecting';
}

export interface CallChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export type CallStatus = 'idle' | 'joining' | 'connected';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function generatePeerId(): string {
  return `peer-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

export function normalizeRoomCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('?room=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://dummy.local/${trimmed}`);
      const roomParam = url.searchParams.get('room');
      if (roomParam) {
        return roomParam
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '')
          .slice(0, 48);
      }
    }
  } catch {
    // Fall back to direct string sanitization
  }
  return trimmed
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 48);
}

export function generateRoomCode(): string {
  const words = ['meet', 'call', 'link', 'room', 'talk'];
  const prefix = words[Math.floor(Math.random() * words.length)];
  const code = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 5);
  return `${prefix}-${code}-${suffix}`;
}

export function useWebRTCCall(profile: ProfileData) {
  const [status, setStatus] = useState<CallStatus>('idle');
  const [roomId, setRoomId] = useState<string>('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<CallChatMessage[]>([]);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);

  const selfIdRef = useRef<string>(generatePeerId());
  const wsRef = useRef<WebSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const activeRoomRef = useRef<string>('');
  const audioEnabledRef = useRef(true);
  const videoEnabledRef = useRef(true);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

  useEffect(() => {
    videoEnabledRef.current = videoEnabled;
  }, [videoEnabled]);

  const sendWs = useCallback((payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = pcsRef.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onnegotiationneeded = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pcsRef.current.delete(peerId);
    }
    pendingCandidatesRef.current.delete(peerId);
    makingOfferRef.current.delete(peerId);
    setRemotePeers((prev) => prev.filter((p) => p.id !== peerId));
  }, []);

  const cleanupCall = useCallback(() => {
    if (activeRoomRef.current) {
      sendWs({
        type: 'leave',
        roomId: activeRoomRef.current,
        peerId: selfIdRef.current,
      });
    }

    for (const peerId of Array.from(pcsRef.current.keys())) {
      closePeerConnection(peerId);
    }

    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }

    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    cameraTrackRef.current = null;
    activeRoomRef.current = '';
    setLocalStream(null);
    setRemotePeers([]);
    setIsScreenSharing(false);
    setCallStartedAt(null);
    setStatus('idle');
  }, [closePeerConnection, sendWs]);

  useEffect(() => {
    return () => {
      cleanupCall();
    };
  }, [cleanupCall]);

  const createPeerConnection = useCallback(
    (peerMeta: Omit<RemotePeer, 'stream' | 'connectionState'>, initiateOffer: boolean) => {
      const existing = pcsRef.current.get(peerMeta.id);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcsRef.current.set(peerMeta.id, pc);

      setRemotePeers((prev) => {
        if (prev.some((p) => p.id === peerMeta.id)) return prev;
        return [
          ...prev,
          {
            ...peerMeta,
            stream: null,
            connectionState: 'connecting',
          },
        ];
      });

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (!stream) return;
        setRemotePeers((prev) =>
          prev.map((p) => (p.id === peerMeta.id ? { ...p, stream } : p))
        );
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'signal',
            roomId: activeRoomRef.current,
            targetId: peerMeta.id,
            fromId: selfIdRef.current,
            signal: { candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        setRemotePeers((prev) =>
          prev.map((p) => (p.id === peerMeta.id ? { ...p, connectionState: state } : p))
        );
      };

      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current.set(peerMeta.id, true);
          await pc.setLocalDescription();
          if (pc.localDescription) {
            sendWs({
              type: 'signal',
              roomId: activeRoomRef.current,
              targetId: peerMeta.id,
              fromId: selfIdRef.current,
              signal: { sdp: pc.localDescription },
            });
          }
        } catch {
          // Ignore negotiation interruption
        } finally {
          makingOfferRef.current.set(peerMeta.id, false);
        }
      };

      if (initiateOffer && !localStreamRef.current) {
        // Ensure receive-only SDP negotiation still starts when local user has no media tracks
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      return pc;
    },
    [sendWs]
  );

  const handleIncomingSignal = useCallback(
    async (
      fromId: string,
      signal: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
    ) => {
      let pc = pcsRef.current.get(fromId);
      if (!pc) {
        pc = createPeerConnection(
          {
            id: fromId,
            name: 'Guest',
            handle: '',
            photoUrl: null,
            audioEnabled: true,
            videoEnabled: true,
          },
          false
        );
      }

      const polite = selfIdRef.current < fromId;

      if (signal.sdp) {
        const offerCollision =
          signal.sdp.type === 'offer' &&
          (makingOfferRef.current.get(fromId) || pc.signalingState !== 'stable');

        if (offerCollision && !polite) {
          return;
        }

        await pc.setRemoteDescription(signal.sdp);

        const queued = pendingCandidatesRef.current.get(fromId) || [];
        pendingCandidatesRef.current.delete(fromId);
        for (const candidate of queued) {
          try {
            await pc.addIceCandidate(candidate);
          } catch {
            // Ignore stale ICE candidates
          }
        }

        if (signal.sdp.type === 'offer') {
          await pc.setLocalDescription();
          if (pc.localDescription) {
            sendWs({
              type: 'signal',
              roomId: activeRoomRef.current,
              targetId: fromId,
              fromId: selfIdRef.current,
              signal: { sdp: pc.localDescription },
            });
          }
        }
      } else if (signal.candidate) {
        if (pc.remoteDescription) {
          try {
            await pc.addIceCandidate(signal.candidate);
          } catch {
            // Ignore invalid ICE candidate
          }
        } else {
          const list = pendingCandidatesRef.current.get(fromId) || [];
          list.push(signal.candidate);
          pendingCandidatesRef.current.set(fromId, list);
        }
      }
    },
    [createPeerConnection, sendWs]
  );

  const acquireLocalMedia = useCallback(async () => {
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setAudioEnabled(false);
      setVideoEnabled(false);
      setMediaNotice('Camera/microphone access is unavailable in this browser context. Joined in view-only mode.');
      return null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      cameraTrackRef.current = stream.getVideoTracks()[0] || null;
      setAudioEnabled(stream.getAudioTracks().some((t) => t.enabled));
      setVideoEnabled(stream.getVideoTracks().some((t) => t.enabled));
      return stream;
    } catch {
      // Fallback to audio-only if camera is unavailable or denied
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        setAudioEnabled(true);
        setVideoEnabled(false);
        setMediaNotice('Camera unavailable — joined with microphone audio and your profile photo.');
        return audioStream;
      } catch {
        setAudioEnabled(false);
        setVideoEnabled(false);
        setMediaNotice('Camera and microphone permissions were blocked. Joined in view-only mode.');
        return null;
      }
    }
  }, []);

  const joinRoom = useCallback(
    async (rawRoomId: string) => {
      const normalized = normalizeRoomCode(rawRoomId) || generateRoomCode();
      cleanupCall();
      setCallError(null);
      setChatMessages([]);
      setStatus('joining');
      setRoomId(normalized);
      activeRoomRef.current = normalized;

      const stream = await acquireLocalMedia();
      localStreamRef.current = stream;
      setLocalStream(stream);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'join',
            roomId: normalized,
            peer: {
              id: selfIdRef.current,
              name: profile.fullName.trim() || 'Guest',
              handle: profile.handle.trim(),
              photoUrl: profile.photoUrl,
              audioEnabled: audioEnabledRef.current,
              videoEnabled: videoEnabledRef.current,
            },
          })
        );
      };

      ws.onmessage = async (event) => {
        let data: any;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        if (data.type === 'error') {
          setCallError(data.message || 'Unable to join this call room.');
          cleanupCall();
          return;
        }

        if (data.type === 'room:joined') {
          setStatus('connected');
          setCallStartedAt(Date.now());
          const peers = Array.isArray(data.peers) ? data.peers : [];
          for (const peer of peers) {
            createPeerConnection(peer, true);
          }
          return;
        }

        if (data.type === 'peer:joined' && data.peer) {
          createPeerConnection(data.peer, false);
          return;
        }

        if (data.type === 'peer:left' && data.peerId) {
          closePeerConnection(data.peerId);
          return;
        }

        if (data.type === 'peer:media-state') {
          setRemotePeers((prev) =>
            prev.map((p) =>
              p.id === data.peerId
                ? {
                    ...p,
                    audioEnabled: Boolean(data.audioEnabled),
                    videoEnabled: Boolean(data.videoEnabled),
                  }
                : p
            )
          );
          return;
        }

        if (data.type === 'signal' && data.fromId && data.signal) {
          await handleIncomingSignal(data.fromId, data.signal);
          return;
        }

        if (data.type === 'chat:message') {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === data.id)) return prev;
            return [
              ...prev,
              {
                id: data.id,
                senderId: data.senderId,
                senderName: data.senderName,
                text: data.text,
                timestamp: data.timestamp,
              },
            ];
          });
        }
      };

      ws.onerror = () => {
        setCallError('Unable to reach the video call server. Please try again.');
      };

      ws.onclose = () => {
        if (activeRoomRef.current) {
          setStatus((current) => (current === 'connected' ? 'idle' : current));
        }
      };
    },
    [
      acquireLocalMedia,
      cleanupCall,
      closePeerConnection,
      createPeerConnection,
      handleIncomingSignal,
      profile.fullName,
      profile.handle,
      profile.photoUrl,
    ]
  );

  const toggleAudio = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getAudioTracks();
    if (tracks.length === 0) return;

    const next = !audioEnabledRef.current;
    tracks.forEach((t) => {
      t.enabled = next;
    });
    setAudioEnabled(next);
    sendWs({
      type: 'media-state',
      roomId: activeRoomRef.current,
      peerId: selfIdRef.current,
      audioEnabled: next,
      videoEnabled: videoEnabledRef.current,
    });
  }, [sendWs]);

  const toggleVideo = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getVideoTracks();
    if (tracks.length === 0) return;

    const next = !videoEnabledRef.current;
    tracks.forEach((t) => {
      t.enabled = next;
    });
    setVideoEnabled(next);
    sendWs({
      type: 'media-state',
      roomId: activeRoomRef.current,
      peerId: selfIdRef.current,
      audioEnabled: audioEnabledRef.current,
      videoEnabled: next,
    });
  }, [sendWs]);

  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      const cameraTrack = cameraTrackRef.current;
      if (cameraTrack && localStreamRef.current) {
        for (const pc of pcsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(cameraTrack);
          }
        }
        const newStream = new MediaStream([
          cameraTrack,
          ...localStreamRef.current.getAudioTracks(),
        ]);
        localStreamRef.current = newStream;
        setLocalStream(newStream);
      }
      setIsScreenSharing(false);
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported in this browser.');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenTrackRef.current = screenTrack;
      for (const pc of pcsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(screenTrack);
        }
      }

      const audioTracks = localStreamRef.current ? localStreamRef.current.getAudioTracks() : [];
      const combined = new MediaStream([screenTrack, ...audioTracks]);
      localStreamRef.current = combined;
      setLocalStream(combined);
      setIsScreenSharing(true);
      setVideoEnabled(true);

      screenTrack.onended = () => {
        void toggleScreenShare();
      };
    } catch {
      // User canceled screen share picker
    }
  }, [isScreenSharing]);

  const sendChatMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !activeRoomRef.current) return;
      sendWs({
        type: 'chat',
        roomId: activeRoomRef.current,
        senderId: selfIdRef.current,
        senderName: profile.fullName.trim() || 'Guest',
        text: trimmed,
        timestamp: Date.now(),
      });
    },
    [profile.fullName, sendWs]
  );

  return {
    selfId: selfIdRef.current,
    status,
    roomId,
    localStream,
    remotePeers,
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    mediaNotice,
    callError,
    chatMessages,
    callStartedAt,
    joinRoom,
    leaveCall: cleanupCall,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    sendChatMessage,
  };
}
