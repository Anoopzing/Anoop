import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';

interface UserAccount {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  passwordHash: string;
  createdAt: number;
}

interface PublicProfileRecord {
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

interface ConversationRecord {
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

interface SmsMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  messageType: 'sms' | 'call_invite';
  roomId: string;
  createdAt: number;
}

interface CallInviteRecord {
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

interface DatabaseState {
  users: UserAccount[];
  profiles: PublicProfileRecord[];
  conversations: ConversationRecord[];
  messages: SmsMessageRecord[];
  callInvites: CallInviteRecord[];
}

interface OtpChallenge {
  id: string;
  purpose: 'signup' | 'login';
  channel: 'email' | 'phone';
  contact: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
  signupPayload?: {
    fullName: string;
    username: string;
    passwordHash: string;
  };
  loginUid?: string;
}

interface PeerMetadata {
  id: string;
  name: string;
  handle: string;
  photoUrl: string | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
}

interface RoomClient {
  ws: WebSocket;
  peer: PeerMetadata;
}

interface AuthenticatedRequest extends Request {
  authUser?: UserAccount;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(__dirname, '.data');
const DB_FILE = path.join(DATA_DIR, 'websms-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const otpChallenges = new Map<string, OtpChallenge>();
const rooms = new Map<string, Map<string, RoomClient>>();
const userSockets = new Map<string, Set<WebSocket>>();

function loadDatabase(): DatabaseState {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return {
        users: [],
        profiles: [],
        conversations: [],
        messages: [],
        callInvites: [],
      };
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      callInvites: Array.isArray(parsed.callInvites) ? parsed.callInvites : [],
    };
  } catch {
    return {
      users: [],
      profiles: [],
      conversations: [],
      messages: [],
      callInvites: [],
    };
  }
}

const dbState = loadDatabase();

function saveDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(dbState, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

function createAuthToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAuthToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 30);
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 120);
}

function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!/^\+?[0-9]{7,15}$/.test(cleaned)) return '';
  return cleaned;
}

function isValidAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('https://') ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed.slice(0, 220000);
  }
  return '';
}

function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 48);
}

function sanitizePublicUser(user: UserAccount) {
  return {
    uid: user.uid,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    phone: user.phone,
  };
}

async function deliverOtp(
  channel: 'email' | 'phone',
  contact: string,
  otp: string
): Promise<{ deliveryMode: 'live' | 'preview'; previewOtp?: string }> {
  if (channel === 'email' && process.env.RESEND_API_KEY) {
    try {
      const fromEmail = process.env.RESEND_FROM_EMAIL || 'websms <onboarding@resend.dev>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [contact],
          subject: 'Your websms verification code',
          text: `Your websms OTP code is ${otp}. It expires in 5 minutes.`,
        }),
      });
      if (res.ok) {
        return { deliveryMode: 'live' };
      }
    } catch {
      // Fall back to preview mode if gateway call fails
    }
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const fromNum = process.env.TWILIO_FROM_NUMBER;
  if (
    channel === 'phone' &&
    sid &&
    /^AC[a-f0-9]{32}$/i.test(sid) &&
    token &&
    fromNum
  ) {
    try {
      const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
      const body = new URLSearchParams({
        To: contact,
        From: fromNum,
        Body: `Your websms verification code is ${otp}. Valid for 5 minutes.`,
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      );
      if (res.ok) {
        return { deliveryMode: 'live' };
      }
    } catch {
      // Fall back to preview mode if gateway call fails
    }
  }

  return { deliveryMode: 'preview', previewOtp: otp };
}

function safeSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function pushToUser(uid: string, payload: unknown) {
  const sockets = userSockets.get(uid);
  if (!sockets) return;
  for (const ws of sockets) {
    safeSend(ws, payload);
  }
}

function broadcastToRoom(
  roomId: string,
  payload: unknown,
  excludePeerId?: string
) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const [peerId, client] of room.entries()) {
    if (excludePeerId && peerId === excludePeerId) continue;
    safeSend(client.ws, payload);
  }
}

function removePeerFromRoom(roomId: string, peerId: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  if (!room.has(peerId)) return;

  room.delete(peerId);
  broadcastToRoom(roomId, {
    type: 'peer:left',
    peerId,
  });

  if (room.size === 0) {
    rooms.delete(roomId);
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const uid = token ? verifyAuthToken(token) : null;
  if (!uid) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const user = dbState.users.find((u) => u.uid === uid);
  if (!user) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.authUser = user;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl =
      process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL)
        ? process.env.APP_URL.replace(/\/$/, '')
        : `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl =
      process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL)
        ? process.env.APP_URL.replace(/\/$/, '')
        : `${req.protocol}://${req.get('host')}`;
    const safeUrl = baseUrl.replace(/[<>&"']/g, '');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${safeUrl}/</loc>\n` +
        `    <changefreq>weekly</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>\n`
    );
  });

  // --- AUTH: Sign Up Step 1 (Request OTP) ---
  app.post('/api/auth/signup/request-otp', async (req, res) => {
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 60) : '';
    const username = normalizeUsername(req.body?.username);
    const channel = req.body?.channel === 'phone' ? 'phone' : 'email';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const contact =
      channel === 'email'
        ? normalizeEmail(req.body?.contact)
        : normalizePhone(req.body?.contact);

    if (!fullName) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!username || username.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 letters or numbers.' });
      return;
    }
    if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (channel === 'phone' && !contact) {
      res.status(400).json({ error: 'Please enter a valid phone number (7-15 digits).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (dbState.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'This username is already taken.' });
      return;
    }
    if (
      channel === 'email' &&
      dbState.users.some((u) => u.email && u.email === contact)
    ) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }
    if (
      channel === 'phone' &&
      dbState.users.some((u) => u.phone && u.phone === contact)
    ) {
      res.status(409).json({ error: 'An account with this phone number already exists. Please sign in.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;
    otpChallenges.set(challengeId, {
      id: challengeId,
      purpose: 'signup',
      channel,
      contact,
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      signupPayload: {
        fullName,
        username,
        passwordHash: hashPassword(password),
      },
    });

    const delivery = await deliverOtp(channel, contact, otp);
    res.json({
      challengeId,
      channel,
      contact,
      deliveryMode: delivery.deliveryMode,
      previewOtp: delivery.previewOtp,
    });
  });

  // --- AUTH: Sign Up Step 2 (Verify OTP & Create Account) ---
  app.post('/api/auth/signup/verify-otp', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    const challenge = otpChallenges.get(challengeId);
    if (!challenge || challenge.purpose !== 'signup' || !challenge.signupPayload) {
      res.status(400).json({ error: 'OTP session expired. Please request a new code.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      otpChallenges.delete(challengeId);
      res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
      return;
    }
    if (challenge.attempts >= 5) {
      otpChallenges.delete(challengeId);
      res.status(429).json({ error: 'Too many invalid attempts. Please request a new OTP.' });
      return;
    }

    challenge.attempts += 1;
    if (hashOtp(otp) !== challenge.otpHash) {
      res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
      return;
    }

    otpChallenges.delete(challengeId);

    // Re-check uniqueness before creating
    const { fullName, username, passwordHash } = challenge.signupPayload;
    if (dbState.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'Username was just claimed. Please choose another.' });
      return;
    }

    const uid = `u_${crypto.randomBytes(10).toString('hex')}`;
    const now = Date.now();
    const newUser: UserAccount = {
      uid,
      fullName,
      username,
      email: challenge.channel === 'email' ? challenge.contact : '',
      phone: challenge.channel === 'phone' ? challenge.contact : '',
      passwordHash,
      createdAt: now,
    };

    const newProfile: PublicProfileRecord = {
      uid,
      fullName,
      username,
      headline: '',
      bio: '',
      location: '',
      website: '',
      avatarUrl: '',
      accentColor: '#2563EB',
      isPublic: true,
      updatedAt: now,
    };

    dbState.users.push(newUser);
    dbState.profiles.push(newProfile);
    saveDatabase();

    const token = createAuthToken(uid);
    res.json({
      token,
      user: sanitizePublicUser(newUser),
      profile: newProfile,
    });
  });

  // --- AUTH: Password Sign In ---
  app.post('/api/auth/login-password', (req, res) => {
    const rawIdentifier =
      typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawIdentifier || !password) {
      res.status(400).json({ error: 'Please enter your email, phone, or username and password.' });
      return;
    }

    const lower = rawIdentifier.toLowerCase();
    const asUsername = normalizeUsername(rawIdentifier);
    const asPhone = normalizePhone(rawIdentifier);

    const user = dbState.users.find(
      (u) =>
        (u.email && u.email === lower) ||
        (asPhone && u.phone && u.phone === asPhone) ||
        (asUsername && u.username === asUsername)
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Please check your details and password.' });
      return;
    }

    const profile =
      dbState.profiles.find((p) => p.uid === user.uid) || {
        uid: user.uid,
        fullName: user.fullName,
        username: user.username,
        headline: '',
        bio: '',
        location: '',
        website: '',
        avatarUrl: '',
        accentColor: '#2563EB',
        isPublic: true,
        updatedAt: user.createdAt,
      };

    const token = createAuthToken(user.uid);
    res.json({
      token,
      user: sanitizePublicUser(user),
      profile,
    });
  });

  // --- AUTH: Sign In Step 1 (Request OTP via Email or Phone) ---
  app.post('/api/auth/login/request-otp', async (req, res) => {
    const channel = req.body?.channel === 'phone' ? 'phone' : 'email';
    const contact =
      channel === 'email'
        ? normalizeEmail(req.body?.contact)
        : normalizePhone(req.body?.contact);

    if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (channel === 'phone' && !contact) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const user = dbState.users.find((u) =>
      channel === 'email' ? u.email === contact : u.phone === contact
    );
    if (!user) {
      res.status(404).json({
        error:
          channel === 'email'
            ? 'No account found with this email. Please Sign Up first.'
            : 'No account found with this phone number. Please Sign Up first.',
      });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;
    otpChallenges.set(challengeId, {
      id: challengeId,
      purpose: 'login',
      channel,
      contact,
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      loginUid: user.uid,
    });

    const delivery = await deliverOtp(channel, contact, otp);
    res.json({
      challengeId,
      channel,
      contact,
      deliveryMode: delivery.deliveryMode,
      previewOtp: delivery.previewOtp,
    });
  });

  // --- AUTH: Sign In Step 2 (Verify OTP) ---
  app.post('/api/auth/login/verify-otp', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    const challenge = otpChallenges.get(challengeId);
    if (!challenge || challenge.purpose !== 'login' || !challenge.loginUid) {
      res.status(400).json({ error: 'OTP session expired. Please request a new code.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      otpChallenges.delete(challengeId);
      res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
      return;
    }
    if (challenge.attempts >= 5) {
      otpChallenges.delete(challengeId);
      res.status(429).json({ error: 'Too many invalid attempts. Please request a new OTP.' });
      return;
    }

    challenge.attempts += 1;
    if (hashOtp(otp) !== challenge.otpHash) {
      res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
      return;
    }

    otpChallenges.delete(challengeId);

    const user = dbState.users.find((u) => u.uid === challenge.loginUid);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const profile =
      dbState.profiles.find((p) => p.uid === user.uid) || {
        uid: user.uid,
        fullName: user.fullName,
        username: user.username,
        headline: '',
        bio: '',
        location: '',
        website: '',
        avatarUrl: '',
        accentColor: '#2563EB',
        isPublic: true,
        updatedAt: user.createdAt,
      };

    const token = createAuthToken(user.uid);
    res.json({
      token,
      user: sanitizePublicUser(user),
      profile,
    });
  });

  // --- AUTH: Current User ---
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const profile = dbState.profiles.find((p) => p.uid === user.uid);
    res.json({
      user: sanitizePublicUser(user),
      profile: profile || null,
    });
  });

  // --- PROFILES: Search Directory ---
  app.get('/api/profiles', requireAuth, (req: AuthenticatedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const list = dbState.profiles
      .filter((p) => p.isPublic && p.uid !== req.authUser!.uid)
      .filter((p) => {
        if (!q) return true;
        return (
          p.fullName.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q) ||
          p.headline.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 60);

    res.json({ profiles: list });
  });

  // --- PROFILES: Update My Profile ---
  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 60) : '';
    const username = normalizeUsername(req.body?.username || user.username);

    if (!fullName) {
      res.status(400).json({ error: 'Profile name cannot be empty.' });
      return;
    }
    if (!username || username.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters.' });
      return;
    }
    if (dbState.users.some((u) => u.username === username && u.uid !== user.uid)) {
      res.status(409).json({ error: 'This username is already in use by another account.' });
      return;
    }

    user.fullName = fullName;
    user.username = username;

    const existing = dbState.profiles.find((p) => p.uid === user.uid);
    const updated: PublicProfileRecord = {
      uid: user.uid,
      fullName,
      username,
      headline:
        typeof req.body?.headline === 'string' ? req.body.headline.trim().slice(0, 80) : '',
      bio: typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 180) : '',
      location:
        typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 60) : '',
      website:
        typeof req.body?.website === 'string' ? req.body.website.trim().slice(0, 80) : '',
      avatarUrl: isValidAvatarUrl(req.body?.avatarUrl),
      accentColor:
        typeof req.body?.accentColor === 'string'
          ? req.body.accentColor.trim().slice(0, 20)
          : '#2563EB',
      isPublic: req.body?.isPublic !== false,
      updatedAt: Date.now(),
    };

    if (existing) {
      Object.assign(existing, updated);
    } else {
      dbState.profiles.push(updated);
    }
    saveDatabase();

    res.json({ user: sanitizePublicUser(user), profile: updated });
  });

  // --- CONVERSATIONS & SMS ---
  app.get('/api/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
    const uid = req.authUser!.uid;
    const list = dbState.conversations
      .filter((c) => c.participantA === uid || c.participantB === uid)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 50);
    res.json({ conversations: list });
  });

  app.get('/api/conversations/:peerUid/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const uid = req.authUser!.uid;
    const peerUid = typeof req.params.peerUid === 'string' ? req.params.peerUid : '';
    const conversationId = [uid, peerUid].sort().join('_');
    const conv = dbState.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      res.json({ messages: [] });
      return;
    }
    if (conv.participantA !== uid && conv.participantB !== uid) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const messages = dbState.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(-100);
    res.json({ messages });
  });

  app.post('/api/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const sender = req.authUser!;
    const recipientUid =
      typeof req.body?.recipientUid === 'string' ? req.body.recipientUid : '';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1000) : '';
    const messageType = req.body?.messageType === 'call_invite' ? 'call_invite' : 'sms';
    const roomId = sanitizeRoomId(req.body?.roomId || '');

    if (!recipientUid || recipientUid === sender.uid) {
      res.status(400).json({ error: 'Invalid recipient.' });
      return;
    }
    if (!text) {
      res.status(400).json({ error: 'Message text cannot be empty.' });
      return;
    }

    const recipientProfile = dbState.profiles.find((p) => p.uid === recipientUid);
    const senderProfile = dbState.profiles.find((p) => p.uid === sender.uid);
    if (!recipientProfile) {
      res.status(404).json({ error: 'Recipient profile not found.' });
      return;
    }

    const [pA, pB] = [sender.uid, recipientUid].sort();
    const conversationId = `${pA}_${pB}`;
    const isSenderA = pA === sender.uid;
    const now = Date.now();

    let conv = dbState.conversations.find((c) => c.id === conversationId);
    const senderName = senderProfile?.fullName || sender.fullName;
    const senderAvatar = senderProfile?.avatarUrl || '';

    if (!conv) {
      conv = {
        id: conversationId,
        participantA: pA,
        participantB: pB,
        participantAName: isSenderA ? senderName : recipientProfile.fullName,
        participantBName: isSenderA ? recipientProfile.fullName : senderName,
        participantAAvatar: isSenderA ? senderAvatar : recipientProfile.avatarUrl,
        participantBAvatar: isSenderA ? recipientProfile.avatarUrl : senderAvatar,
        lastMessageText: text.slice(0, 300),
        lastSenderId: sender.uid,
        createdAt: now,
        updatedAt: now,
      };
      dbState.conversations.push(conv);
    } else {
      conv.participantAName = isSenderA ? senderName : recipientProfile.fullName;
      conv.participantBName = isSenderA ? recipientProfile.fullName : senderName;
      conv.participantAAvatar = isSenderA ? senderAvatar : recipientProfile.avatarUrl;
      conv.participantBAvatar = isSenderA ? recipientProfile.avatarUrl : senderAvatar;
      conv.lastMessageText = text.slice(0, 300);
      conv.lastSenderId = sender.uid;
      conv.updatedAt = now;
    }

    const msg: SmsMessageRecord = {
      id: `msg_${now}_${crypto.randomBytes(4).toString('hex')}`,
      conversationId,
      senderId: sender.uid,
      senderName,
      text,
      messageType,
      roomId,
      createdAt: now,
    };

    dbState.messages.push(msg);
    saveDatabase();

    pushToUser(recipientUid, { type: 'sms:message', conversation: conv, message: msg });
    pushToUser(sender.uid, { type: 'sms:message', conversation: conv, message: msg });

    res.json({ conversation: conv, message: msg });
  });

  // --- CALL INVITES ---
  app.get('/api/call-invites/incoming', requireAuth, (req: AuthenticatedRequest, res) => {
    const uid = req.authUser!.uid;
    const cutoff = Date.now() - 120000;
    const incoming = dbState.callInvites
      .filter((inv) => inv.calleeId === uid && inv.status === 'ringing' && inv.createdAt >= cutoff)
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json({ invites: incoming });
  });

  app.post('/api/call-invites', requireAuth, (req: AuthenticatedRequest, res) => {
    const caller = req.authUser!;
    const calleeUid = typeof req.body?.calleeUid === 'string' ? req.body.calleeUid : '';
    const roomId = sanitizeRoomId(req.body?.roomId);

    if (!calleeUid || calleeUid === caller.uid || !roomId) {
      res.status(400).json({ error: 'Invalid call invite parameters.' });
      return;
    }

    const calleeProfile = dbState.profiles.find((p) => p.uid === calleeUid);
    const callerProfile = dbState.profiles.find((p) => p.uid === caller.uid);
    if (!calleeProfile) {
      res.status(404).json({ error: 'Recipient not found.' });
      return;
    }

    const now = Date.now();
    const invite: CallInviteRecord = {
      id: `call_${now}_${crypto.randomBytes(4).toString('hex')}`,
      callerId: caller.uid,
      callerName: callerProfile?.fullName || caller.fullName,
      callerAvatar: callerProfile?.avatarUrl || '',
      calleeId: calleeUid,
      calleeName: calleeProfile.fullName,
      roomId,
      status: 'ringing',
      createdAt: now,
      updatedAt: now,
    };

    dbState.callInvites.push(invite);
    saveDatabase();

    pushToUser(calleeUid, { type: 'call:incoming', invite });
    res.json({ invite });
  });

  app.patch('/api/call-invites/:inviteId', requireAuth, (req: AuthenticatedRequest, res) => {
    const uid = req.authUser!.uid;
    const invite = dbState.callInvites.find((i) => i.id === req.params.inviteId);
    if (!invite) {
      res.status(404).json({ error: 'Call invite not found.' });
      return;
    }
    if (invite.status !== 'ringing') {
      res.status(400).json({ error: 'Call invite is no longer active.' });
      return;
    }

    const status = req.body?.status;
    const isCalleeAction =
      uid === invite.calleeId && (status === 'accepted' || status === 'declined');
    const isCallerAction = uid === invite.callerId && status === 'ended';

    if (!isCalleeAction && !isCallerAction) {
      res.status(403).json({ error: 'Not authorized to update this invite.' });
      return;
    }

    invite.status = status;
    invite.updatedAt = Date.now();
    saveDatabase();

    pushToUser(invite.callerId, { type: 'call:invite-updated', invite });
    pushToUser(invite.calleeId, { type: 'call:invite-updated', invite });

    res.json({ invite });
  });

  // --- HTTP + WebSocket Server ---
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoomId: string | null = null;
    let currentPeerId: string | null = null;
    let authenticatedUid: string | null = null;

    ws.on('message', (rawData) => {
      let msg: any;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'auth:register' && typeof msg.token === 'string') {
        const uid = verifyAuthToken(msg.token);
        if (!uid) return;
        authenticatedUid = uid;
        let set = userSockets.get(uid);
        if (!set) {
          set = new Set();
          userSockets.set(uid, set);
        }
        set.add(ws);
        return;
      }

      if (msg.type === 'join') {
        const roomId = sanitizeRoomId(msg.roomId);
        const peer = msg.peer;
        if (!roomId || !peer || typeof peer.id !== 'string' || !peer.id.trim()) {
          safeSend(ws, { type: 'error', message: 'Invalid room or peer details.' });
          return;
        }

        if (currentRoomId && currentPeerId) {
          removePeerFromRoom(currentRoomId, currentPeerId);
        }

        let room = rooms.get(roomId);
        if (!room) {
          room = new Map();
          rooms.set(roomId, room);
        }

        if (room.size >= 6 && !room.has(peer.id)) {
          safeSend(ws, {
            type: 'error',
            message: 'This call room is currently full (maximum 6 participants).',
          });
          return;
        }

        const sanitizedPeer: PeerMetadata = {
          id: peer.id.slice(0, 64),
          name: (peer.name || 'Guest').slice(0, 60),
          handle: (peer.handle || '').slice(0, 40),
          photoUrl:
            typeof peer.photoUrl === 'string' && peer.photoUrl.length <= 220000
              ? peer.photoUrl
              : null,
          audioEnabled: Boolean(peer.audioEnabled),
          videoEnabled: Boolean(peer.videoEnabled),
        };

        const existingPeers = Array.from(room.values()).map((c) => c.peer);
        room.set(sanitizedPeer.id, { ws, peer: sanitizedPeer });
        currentRoomId = roomId;
        currentPeerId = sanitizedPeer.id;

        safeSend(ws, {
          type: 'room:joined',
          roomId,
          selfId: sanitizedPeer.id,
          peers: existingPeers,
        });

        broadcastToRoom(
          roomId,
          {
            type: 'peer:joined',
            peer: sanitizedPeer,
          },
          sanitizedPeer.id
        );
        return;
      }

      if (msg.type === 'signal') {
        if (!currentRoomId || !currentPeerId) return;
        const room = rooms.get(currentRoomId);
        const target = room?.get(msg.targetId);
        if (!target) return;

        safeSend(target.ws, {
          type: 'signal',
          fromId: currentPeerId,
          signal: msg.signal,
        });
        return;
      }

      if (msg.type === 'media-state') {
        if (!currentRoomId || !currentPeerId) return;
        const room = rooms.get(currentRoomId);
        const client = room?.get(currentPeerId);
        if (!client) return;

        client.peer.audioEnabled = Boolean(msg.audioEnabled);
        client.peer.videoEnabled = Boolean(msg.videoEnabled);

        broadcastToRoom(
          currentRoomId,
          {
            type: 'peer:media-state',
            peerId: currentPeerId,
            audioEnabled: client.peer.audioEnabled,
            videoEnabled: client.peer.videoEnabled,
          },
          currentPeerId
        );
        return;
      }

      if (msg.type === 'chat') {
        if (!currentRoomId || !currentPeerId) return;
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 500) : '';
        if (!text) return;

        const room = rooms.get(currentRoomId);
        const sender = room?.get(currentPeerId);

        broadcastToRoom(currentRoomId, {
          type: 'chat:message',
          id: `${currentPeerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderId: currentPeerId,
          senderName: sender?.peer.name || 'Guest',
          text,
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'leave') {
        if (currentRoomId && currentPeerId) {
          removePeerFromRoom(currentRoomId, currentPeerId);
          currentRoomId = null;
          currentPeerId = null;
        }
      }
    });

    ws.on('close', () => {
      if (currentRoomId && currentPeerId) {
        removePeerFromRoom(currentRoomId, currentPeerId);
      }
      if (authenticatedUid) {
        const set = userSockets.get(authenticatedUid);
        if (set) {
          set.delete(ws);
          if (set.size === 0) userSockets.delete(authenticatedUid);
        }
      }
    });
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
