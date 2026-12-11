export interface AuthUser {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
}

export interface ServerProfile {
  uid: string;
  fullName: string;
  username: string;
  headline: string;
  bio: string;
  location: string;
  website: string;
  avatarUrl: string;
  accentColor: string;
  isPublic: boolean;
  updatedAt: number;
}

export interface ConversationThread {
  id: string;
  participantA: string;
  participantB: string;
  participantAName: string;
  participantBName: string;
  participantAAvatar: string;
  participantBAvatar: string;
  lastMessageText: string;
  lastSenderId: string;
  createdAt: number;
  updatedAt: number;
}

export interface SmsMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  messageType: 'sms' | 'call_invite';
  roomId: string;
  createdAt: number;
}

export interface CallInviteItem {
  id: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  calleeId: string;
  calleeName: string;
  roomId: string;
  status: 'ringing' | 'accepted' | 'declined' | 'ended';
  createdAt: number;
  updatedAt: number;
}

export interface OtpRequestResponse {
  challengeId: string;
  channel: 'email' | 'phone';
  contact: string;
  deliveryMode: 'live' | 'preview';
  previewOtp?: string;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUser;
  profile: ServerProfile;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function requestSignupOtp(payload: {
  fullName: string;
  username: string;
  channel: 'email' | 'phone';
  contact: string;
  password: string;
}): Promise<OtpRequestResponse> {
  return apiFetch<OtpRequestResponse>('/api/auth/signup/request-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifySignupOtp(payload: {
  challengeId: string;
  otp: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/api/auth/signup/verify-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginWithPassword(payload: {
  identifier: string;
  password: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/api/auth/login-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function requestLoginOtp(payload: {
  channel: 'email' | 'phone';
  contact: string;
}): Promise<OtpRequestResponse> {
  return apiFetch<OtpRequestResponse>('/api/auth/login/request-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyLoginOtp(payload: {
  challengeId: string;
  otp: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/api/auth/login/verify-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function compressAvatarForServer(photoUrl: string | null): Promise<string> {
  if (!photoUrl) return '';
  if (!photoUrl.startsWith('data:')) {
    return photoUrl.slice(0, 1024);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 200;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      const ratio = Math.max(size / img.width, size / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => resolve('');
    img.src = photoUrl;
  });
}

export function updateMyServerProfile(
  token: string,
  payload: {
    fullName: string;
    username: string;
    headline: string;
    bio: string;
    location: string;
    website: string;
    avatarUrl: string;
    accentColor: string;
    isPublic: boolean;
  }
): Promise<{ user: AuthUser; profile: ServerProfile }> {
  return apiFetch<{ user: AuthUser; profile: ServerProfile }>(
    '/api/profile',
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function fetchDirectoryProfiles(
  token: string,
  q = ''
): Promise<{ profiles: ServerProfile[] }> {
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  return apiFetch<{ profiles: ServerProfile[] }>(`/api/profiles${qs}`, {}, token);
}

export function fetchConversations(
  token: string
): Promise<{ conversations: ConversationThread[] }> {
  return apiFetch<{ conversations: ConversationThread[] }>('/api/conversations', {}, token);
}

export function fetchMessagesWithPeer(
  token: string,
  peerUid: string
): Promise<{ messages: SmsMessageItem[] }> {
  return apiFetch<{ messages: SmsMessageItem[] }>(
    `/api/conversations/${encodeURIComponent(peerUid)}/messages`,
    {},
    token
  );
}

export function sendSmsToPeer(
  token: string,
  payload: {
    recipientUid: string;
    text: string;
    messageType?: 'sms' | 'call_invite';
    roomId?: string;
  }
): Promise<{ conversation: ConversationThread; message: SmsMessageItem }> {
  return apiFetch<{ conversation: ConversationThread; message: SmsMessageItem }>(
    '/api/messages',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function sendCallInvite(
  token: string,
  payload: { calleeUid: string; roomId: string }
): Promise<{ invite: CallInviteItem }> {
  return apiFetch<{ invite: CallInviteItem }>(
    '/api/call-invites',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function respondCallInvite(
  token: string,
  inviteId: string,
  status: 'accepted' | 'declined' | 'ended'
): Promise<{ invite: CallInviteItem }> {
  return apiFetch<{ invite: CallInviteItem }>(
    `/api/call-invites/${encodeURIComponent(inviteId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token
  );
}

export function fetchIncomingCallInvites(
  token: string
): Promise<{ invites: CallInviteItem[] }> {
  return apiFetch<{ invites: CallInviteItem[] }>('/api/call-invites/incoming', {}, token);
}
