import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { ProfileData } from '../types/profile';

export interface DirectoryProfile {
  uid: string;
  fullName: string;
  searchName: string;
  handle: string;
  searchHandle: string;
  headline: string;
  bio: string;
  location: string;
  website: string;
  avatarUrl: string;
  accentColor: string;
  isPublic: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ConversationThread {
  id: string;
  participantA: string;
  participantB: string;
  participants: [string, string];
  participantAName: string;
  participantBName: string;
  participantAAvatar: string;
  participantBAvatar: string;
  lastMessageText: string;
  lastSenderId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SmsMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  messageType: 'sms' | 'call_invite';
  roomId: string;
  createdAt?: Timestamp | null;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function getConversationId(uid1: string, uid2: string): string {
  return [uid1, uid2].sort().join('_');
}

export async function compressAvatarForDirectory(photoUrl: string | null): Promise<string> {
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
      const dx = (size - drawW) / 2;
      const dy = (size - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const compressed = canvas.toDataURL('image/jpeg', 0.76);
      resolve(compressed.length <= 155000 ? compressed : '');
    };
    img.onerror = () => resolve('');
    img.src = photoUrl;
  });
}

export async function publishUserProfile(
  uid: string,
  email: string,
  profile: ProfileData,
  fallbackPhotoUrl: string | null,
  isPublic = true
): Promise<DirectoryProfile> {
  const fullName = (profile.fullName.trim() || 'websms User').slice(0, 60);
  const handle = profile.handle.trim().slice(0, 40);
  const avatarUrl = await compressAvatarForDirectory(profile.photoUrl || fallbackPhotoUrl);

  const payloadBase = {
    uid,
    fullName,
    searchName: fullName.toLowerCase(),
    handle,
    searchHandle: handle.toLowerCase(),
    headline: profile.headline.trim().slice(0, 80),
    bio: profile.bio.trim().slice(0, 180),
    location: profile.location.trim().slice(0, 60),
    website: profile.website.trim().slice(0, 80),
    avatarUrl: avatarUrl.slice(0, 159000),
    accentColor: (profile.accentColor || '#2563EB').slice(0, 20),
    isPublic,
  };

  const publicPath = `publicProfiles/${uid}`;
  const publicRef = doc(db, 'publicProfiles', uid);

  try {
    const snap = await getDoc(publicRef);
    if (!snap.exists()) {
      await setDoc(publicRef, {
        ...payloadBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(publicRef, {
        fullName: payloadBase.fullName,
        searchName: payloadBase.searchName,
        handle: payloadBase.handle,
        searchHandle: payloadBase.searchHandle,
        headline: payloadBase.headline,
        bio: payloadBase.bio,
        location: payloadBase.location,
        website: payloadBase.website,
        avatarUrl: payloadBase.avatarUrl,
        accentColor: payloadBase.accentColor,
        isPublic: payloadBase.isPublic,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  if (email) {
    const privatePath = `usersPrivate/${uid}`;
    const privateRef = doc(db, 'usersPrivate', uid);
    try {
      const privSnap = await getDoc(privateRef);
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid,
          email: email.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, {
          email: email.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }

  return payloadBase;
}

export async function fetchMyDirectoryProfile(uid: string): Promise<DirectoryProfile | null> {
  const path = `publicProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as DirectoryProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function searchPublicProfiles(searchQuery: string): Promise<DirectoryProfile[]> {
  const path = 'publicProfiles';
  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('isPublic', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const all = snap.docs.map((d) => d.data() as DirectoryProfile);
    const term = searchQuery.trim().toLowerCase();
    const filtered = term
      ? all.filter(
          (p) =>
            p.searchName.includes(term) ||
            p.searchHandle.includes(term) ||
            p.headline.toLowerCase().includes(term) ||
            p.location.toLowerCase().includes(term)
        )
      : all;

    return filtered.sort((a, b) => {
      const ta = a.updatedAt?.toMillis?.() ?? 0;
      const tb = b.updatedAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendSmsMessage(
  sender: { uid: string; fullName: string; avatarUrl: string },
  recipient: { uid: string; fullName: string; avatarUrl: string },
  text: string,
  messageType: 'sms' | 'call_invite' = 'sms',
  roomId = ''
): Promise<string> {
  const cleanText = text.trim().slice(0, 1000);
  if (!cleanText) throw new Error('Message cannot be empty.');
  if (sender.uid === recipient.uid) {
    throw new Error('Cannot send SMS to yourself.');
  }

  const sortedUids = [sender.uid, recipient.uid].sort() as [string, string];
  const conversationId = sortedUids.join('_');
  const isSenderA = sortedUids[0] === sender.uid;

  const participantAName = (isSenderA ? sender.fullName : recipient.fullName).slice(0, 60) || 'User';
  const participantBName = (isSenderA ? recipient.fullName : sender.fullName).slice(0, 60) || 'User';
  const participantAAvatar = (isSenderA ? sender.avatarUrl : recipient.avatarUrl).slice(0, 159000);
  const participantBAvatar = (isSenderA ? recipient.avatarUrl : sender.avatarUrl).slice(0, 159000);

  const convRef = doc(db, 'conversations', conversationId);
  const msgRef = doc(collection(db, 'conversations', conversationId, 'messages'));
  const path = `conversations/${conversationId}/messages`;

  try {
    const convSnap = await getDoc(convRef);
    const batch = writeBatch(db);

    if (!convSnap.exists()) {
      batch.set(convRef, {
        id: conversationId,
        participantA: sortedUids[0],
        participantB: sortedUids[1],
        participants: sortedUids,
        participantAName,
        participantBName,
        participantAAvatar,
        participantBAvatar,
        lastMessageText: cleanText.slice(0, 300),
        lastSenderId: sender.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(convRef, {
        participantAName,
        participantBName,
        participantAAvatar,
        participantBAvatar,
        lastMessageText: cleanText.slice(0, 300),
        lastSenderId: sender.uid,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(msgRef, {
      senderId: sender.uid,
      senderName: (sender.fullName || 'User').slice(0, 60),
      text: cleanText,
      messageType,
      roomId: roomId.slice(0, 64),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return conversationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createCallInvite(
  caller: { uid: string; fullName: string; avatarUrl: string },
  callee: { uid: string; fullName: string },
  roomId: string
): Promise<string> {
  const inviteId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `callInvites/${inviteId}`;
  try {
    await setDoc(doc(db, 'callInvites', inviteId), {
      id: inviteId,
      callerId: caller.uid,
      callerName: (caller.fullName || 'Caller').slice(0, 60),
      callerAvatar: caller.avatarUrl.slice(0, 159000),
      calleeId: callee.uid,
      calleeName: (callee.fullName || 'Recipient').slice(0, 60),
      roomId: roomId.slice(0, 64),
      status: 'ringing',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return inviteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToCallInvite(
  inviteId: string,
  status: 'accepted' | 'declined' | 'ended'
): Promise<void> {
  const path = `callInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'callInvites', inviteId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
