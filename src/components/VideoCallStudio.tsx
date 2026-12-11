import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Send,
  UserPlus,
  Video,
  VideoOff,
} from 'lucide-react';
import { CARD_THEMES, ProfileData, UiLanguage } from '../types/profile';
import {
  CallChatMessage,
  CallStatus,
  RemotePeer,
  generateRoomCode,
  normalizeRoomCode,
} from '../hooks/useWebRTCCall';
import { AvatarFrame } from './AvatarFrame';

interface VideoCallStudioProps {
  profile: ProfileData;
  language: UiLanguage;
  initialRoomCode?: string;
  callState: {
    selfId: string;
    status: CallStatus;
    roomId: string;
    localStream: MediaStream | null;
    remotePeers: RemotePeer[];
    audioEnabled: boolean;
    videoEnabled: boolean;
    isScreenSharing: boolean;
    mediaNotice: string | null;
    callError: string | null;
    chatMessages: CallChatMessage[];
    callStartedAt: number | null;
    joinRoom: (roomId: string) => Promise<void>;
    leaveCall: () => void;
    toggleAudio: () => void;
    toggleVideo: () => void;
    toggleScreenShare: () => Promise<void>;
    sendChatMessage: (text: string) => void;
  };
}

function VideoStreamTile({
  stream,
  muted,
  mirrored,
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={muted}
      className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''}`}
    />
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VideoCallStudio({
  profile,
  language,
  initialRoomCode = '',
  callState,
}: VideoCallStudioProps) {
  const [roomInput, setRoomInput] = useState(initialRoomCode);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const theme = CARD_THEMES[profile.cardTheme];
  const displayName = profile.fullName.trim() || 'Your Name';

  useEffect(() => {
    if (initialRoomCode) {
      setRoomInput(initialRoomCode);
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (callState.status !== 'connected' || !callState.callStartedAt) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - callState.callStartedAt!) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callState.status, callState.callStartedAt]);

  function getInviteUrl(code: string): string {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    return url.toString();
  }

  async function handleCopyInvite(code: string) {
    try {
      await navigator.clipboard.writeText(getInviteUrl(code));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleStartNewCall() {
    const code = generateRoomCode();
    setRoomInput(code);
    void callState.joinRoom(code);
  }

  function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = normalizeRoomCode(roomInput);
    if (!cleaned) return;
    void callState.joinRoom(cleaned);
  }

  function handleSendChat(e: FormEvent) {
    e.preventDefault();
    if (!chatText.trim()) return;
    callState.sendChatMessage(chatText);
    setChatText('');
  }

  // Lobby View (when idle)
  if (callState.status === 'idle') {
    return (
      <section aria-label="Video Call Launcher" className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Caller Profile Identity */}
        <div className="lg:col-span-5 rounded-2xl border border-gray-200 bg-white p-7">
          <p className="text-xs font-medium text-gray-500">
            {language === 'hinglish' ? 'Aapki Caller Identity' : 'Calling As'}
          </p>

          <div className="mt-5 flex items-center gap-4">
            <AvatarFrame
              photoUrl={profile.photoUrl}
              fullName={displayName}
              shape={profile.avatarShape}
              zoom={profile.photoZoom}
              offsetX={profile.photoOffsetX}
              offsetY={profile.photoOffsetY}
              filter={profile.photoFilter}
              surfaceBg={theme.surface}
              accentColor={profile.accentColor}
              borderColor={theme.border}
              sizeClassName="h-20 w-20"
            />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-gray-900 truncate">
                {displayName}
              </h2>
              {profile.handle && (
                <p className="text-sm font-medium text-[#2563EB] truncate">{profile.handle}</p>
              )}
              {profile.headline && (
                <p className="mt-0.5 text-xs text-gray-500 truncate">{profile.headline}</p>
              )}
            </div>
          </div>

          <p className="mt-6 border-t border-gray-100 pt-5 text-sm leading-relaxed text-gray-600">
            {language === 'hinglish'
              ? 'Call par aapka naam aur profile photo samne wale ko dikhai dega. Naya call room banayein aur link share karke kisi se bhi video call karein.'
              : 'Your saved profile photo and name appear on the call screen. Start a room and share the invite link to video call anyone directly in the browser.'}
          </p>

          {callState.callError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
            >
              {callState.callError}
            </p>
          )}
        </div>

        {/* Right: Start or Join Call */}
        <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white p-7 space-y-7">
          <div>
            <h3 className="font-display text-xl font-bold text-gray-900">
              {language === 'hinglish' ? 'Nayi Video Call Shuru Karein' : 'Start a New Video Call'}
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              {language === 'hinglish'
                ? 'Ek click mein private video call room banayein aur kisi ko bhi link bhejein.'
                : 'Create a private call room and share the invite link with anyone.'}
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={handleStartNewCall}
                className="inline-flex min-h-[46px] items-center gap-2.5 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
              >
                <Video className="h-4 w-4" aria-hidden="true" />
                <span>
                  {language === 'hinglish' ? 'Instant Video Call Shuru Karein' : 'Start Instant Video Call'}
                </span>
              </button>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h3 className="font-display text-base font-semibold text-gray-900">
              {language === 'hinglish' ? 'Room Code ya Link se Join Karein' : 'Join with a Room Code or Link'}
            </h3>
            <form onSubmit={handleJoinSubmit} className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder={
                  language === 'hinglish'
                    ? 'Room code (jaise meet-4821-abc) ya link paste karein'
                    : 'Enter room code (e.g. meet-4821-abc) or paste invite link'
                }
                aria-label="Room code or invite link"
                className="flex-1 min-h-[44px] rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
              <button
                type="submit"
                disabled={!normalizeRoomCode(roomInput)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <UserPlus className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                <span>{language === 'hinglish' ? 'Call Join Karein' : 'Join Call'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  // Active Call Room View
  const totalParticipants = 1 + callState.remotePeers.length;
  const gridColsClass =
    totalParticipants <= 1
      ? 'grid-cols-1 lg:grid-cols-2'
      : totalParticipants === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section
      aria-label="Active Video Call"
      className="rounded-2xl border border-gray-800 bg-[#0F1117] text-white overflow-hidden"
    >
      {/* Top Call Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-800 px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-display font-semibold text-white">
            Room: {callState.roomId}
          </span>
          <span className="text-gray-500" aria-hidden="true">
            ·
          </span>
          <span className="text-gray-300 tabular-nums">{formatDuration(elapsedSeconds)}</span>
          <span className="text-gray-500" aria-hidden="true">
            ·
          </span>
          <span className="text-gray-400 tabular-nums">
            {totalParticipants} {totalParticipants === 1 ? 'Participant' : 'Participants'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleCopyInvite(callState.roomId)}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-gray-700 bg-gray-800/80 px-3.5 py-1.5 text-xs font-medium text-gray-100 transition-colors hover:bg-gray-700 whitespace-nowrap cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-gray-300" aria-hidden="true" />
                <span>
                  {language === 'hinglish' ? 'Invite Link Copy Karein' : 'Copy Invite Link'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {callState.mediaNotice && (
        <div className="border-b border-gray-800 bg-amber-950/40 px-6 py-2.5 text-xs text-amber-200">
          {callState.mediaNotice}
        </div>
      )}

      {/* Main Stage + Optional Chat Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className={`${showChat ? 'lg:col-span-8' : 'lg:col-span-12'} p-6`}>
          <div className={`grid gap-5 ${gridColsClass}`}>
            {/* Local User Tile */}
            <div className="relative aspect-video overflow-hidden rounded-xl border border-gray-800 bg-[#181B23]">
              {callState.localStream && (callState.videoEnabled || callState.isScreenSharing) ? (
                <VideoStreamTile
                  stream={callState.localStream}
                  muted
                  mirrored={!callState.isScreenSharing}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6">
                  <AvatarFrame
                    photoUrl={profile.photoUrl}
                    fullName={displayName}
                    shape={profile.avatarShape}
                    zoom={profile.photoZoom}
                    offsetX={profile.photoOffsetX}
                    offsetY={profile.photoOffsetY}
                    filter={profile.photoFilter}
                    surfaceBg="#232733"
                    accentColor={profile.accentColor}
                    borderColor="#323746"
                    sizeClassName="h-24 w-24"
                  />
                  <span className="text-xs font-medium text-gray-400">
                    {language === 'hinglish' ? 'Camera band hai' : 'Camera is off'}
                  </span>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 py-3">
                <span className="text-sm font-medium text-white truncate">
                  {displayName} (You)
                </span>
                {!callState.audioEnabled && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-300">
                    <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Muted</span>
                  </span>
                )}
              </div>
            </div>

            {/* Remote Participants OR Waiting Card */}
            {callState.remotePeers.length === 0 ? (
              <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-dashed border-gray-700 bg-[#151821] p-6 text-center">
                <p className="font-display text-lg font-semibold text-white">
                  {language === 'hinglish'
                    ? 'Doosre person ke join karne ka intezaar hai'
                    : 'Waiting for someone to join'}
                </p>
                <p className="mt-2 max-w-sm text-xs leading-relaxed text-gray-400">
                  {language === 'hinglish'
                    ? `Yeh invite link ya room code (${callState.roomId}) jisse call karni hai unhe bhejein.`
                    : `Share the invite link or room code (${callState.roomId}) with anyone you want to video call.`}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyInvite(callState.roomId)}
                  className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {language === 'hinglish' ? 'Invite Link Copy Karein' : 'Copy Invite Link'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              callState.remotePeers.map((peer) => {
                const hasRemoteVideo =
                  peer.stream &&
                  peer.videoEnabled &&
                  peer.stream.getVideoTracks().some((t) => t.readyState === 'live');

                return (
                  <div
                    key={peer.id}
                    className="relative aspect-video overflow-hidden rounded-xl border border-gray-800 bg-[#181B23]"
                  >
                    {peer.stream && <VideoStreamTile stream={peer.stream} muted={false} />}
                    {!hasRemoteVideo && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#181B23] p-6">
                        <AvatarFrame
                          photoUrl={peer.photoUrl}
                          fullName={peer.name}
                          shape="circle"
                          zoom={1}
                          offsetX={0}
                          offsetY={0}
                          filter="natural"
                          surfaceBg="#232733"
                          accentColor="#60A5FA"
                          borderColor="#323746"
                          sizeClassName="h-24 w-24"
                        />
                        <span className="text-xs font-medium text-gray-400">
                          {peer.connectionState === 'connected'
                            ? 'Camera is off'
                            : 'Connecting video...'}
                        </span>
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 py-3">
                      <span className="text-sm font-medium text-white truncate">{peer.name}</span>
                      {!peer.audioEnabled && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-300">
                          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Muted</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* In-call Chat Drawer */}
        {showChat && (
          <aside
            aria-label="In-call Chat"
            className="lg:col-span-4 flex h-[380px] lg:h-auto lg:min-h-[380px] flex-col border-t border-gray-800 lg:border-t-0 lg:border-l bg-[#13161F]"
          >
            <div className="border-b border-gray-800 px-4 py-3 text-sm font-semibold text-white">
              In-Call Messages
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {callState.chatMessages.length === 0 ? (
                <p className="text-xs text-gray-500">
                  No messages yet. Say hello to start chatting during the call.
                </p>
              ) : (
                callState.chatMessages.map((msg) => {
                  const isMine = msg.senderId === callState.selfId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-gray-400 mb-1">{msg.senderName}</span>
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                          isMine ? 'bg-[#2563EB] text-white' : 'bg-gray-800 text-gray-100'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={handleSendChat} className="flex items-center gap-2 border-t border-gray-800 p-3">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 min-h-[38px] rounded-lg border border-gray-700 bg-gray-900 px-3 py-1.5 text-xs text-white placeholder:text-gray-500 focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-gray-800 bg-[#0B0D12] px-6 py-4">
        <button
          type="button"
          onClick={callState.toggleAudio}
          disabled={!callState.localStream}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
            callState.audioEnabled
              ? 'bg-gray-800 text-white hover:bg-gray-700'
              : 'bg-rose-600 text-white hover:bg-rose-500'
          }`}
        >
          {callState.audioEnabled ? (
            <>
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>Mute</span>
            </>
          ) : (
            <>
              <MicOff className="h-4 w-4" aria-hidden="true" />
              <span>Unmute</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={callState.toggleVideo}
          disabled={!callState.localStream}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
            callState.videoEnabled
              ? 'bg-gray-800 text-white hover:bg-gray-700'
              : 'bg-rose-600 text-white hover:bg-rose-500'
          }`}
        >
          {callState.videoEnabled ? (
            <>
              <Video className="h-4 w-4" aria-hidden="true" />
              <span>Stop Video</span>
            </>
          ) : (
            <>
              <VideoOff className="h-4 w-4" aria-hidden="true" />
              <span>Start Video</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void callState.toggleScreenShare()}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            callState.isScreenSharing
              ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
              : 'bg-gray-800 text-white hover:bg-gray-700'
          }`}
        >
          <MonitorUp className="h-4 w-4" aria-hidden="true" />
          <span>{callState.isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowChat((prev) => !prev)}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            showChat
              ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
              : 'bg-gray-800 text-white hover:bg-gray-700'
          }`}
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <button
          type="button"
          onClick={callState.leaveCall}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-rose-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
        >
          <PhoneOff className="h-4 w-4" aria-hidden="true" />
          <span>{language === 'hinglish' ? 'Call Cut Karein' : 'End Call'}</span>
        </button>
      </div>
    </section>
  );
}
