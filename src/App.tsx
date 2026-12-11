import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  LogOut,
  MessageSquare,
  RotateCcw,
  Save,
  Search,
  Video,
} from 'lucide-react';
import { AuthLanding } from './components/AuthLanding';
import { IncomingCallBanner } from './components/IncomingCallBanner';
import { PeopleSearchAndSms } from './components/PeopleSearchAndSms';
import { ProfileCardPreview } from './components/ProfileCardPreview';
import { ProfileEditor } from './components/ProfileEditor';
import { SavedProfilesSection } from './components/SavedProfilesSection';
import { TopBar, WorkspaceMode } from './components/TopBar';
import { VideoCallStudio } from './components/VideoCallStudio';
import { normalizeRoomCode, useWebRTCCall } from './hooks/useWebRTCCall';
import {
  AuthSessionResponse,
  CallInviteItem,
  ConversationThread,
  SmsMessageItem,
  compressAvatarForServer,
  fetchIncomingCallInvites,
  respondCallInvite,
  updateMyServerProfile,
} from './services/apiClient';
import { DEFAULT_PROFILE, ProfileData, UiLanguage } from './types/profile';
import { exportProfileCardToPng } from './utils/imageProcessor';

const ACTIVE_STORAGE_KEY = 'pehchaan_active_profile_v1';
const SAVED_STORAGE_KEY = 'pehchaan_saved_profiles_v1';

function loadActiveProfile(): ProfileData {
  try {
    const raw = localStorage.getItem(ACTIVE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<ProfileData>;
    return { ...DEFAULT_PROFILE, ...parsed };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function loadSavedProfiles(): ProfileData[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [DEFAULT_PROFILE];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [DEFAULT_PROFILE];
    return parsed.map((item) => ({ ...DEFAULT_PROFILE, ...item }));
  } catch {
    return [DEFAULT_PROFILE];
  }
}

function getInitialRoomFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') || '');
  } catch {
    return '';
  }
}

export default function App() {
  const initialRoom = getInitialRoomFromUrl();
  const [authSession, setAuthSession] = useState<AuthSessionResponse | null>(null);
  const [profile, setProfile] = useState<ProfileData>(() => loadActiveProfile());
  const [savedProfiles, setSavedProfiles] = useState<ProfileData[]>(() => loadSavedProfiles());
  const [language, setLanguage] = useState<UiLanguage>('en');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() =>
    initialRoom ? 'call' : 'profile'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [incomingCall, setIncomingCall] = useState<CallInviteItem | null>(null);
  const [liveSmsEvent, setLiveSmsEvent] = useState<{
    conversation: ConversationThread;
    message: SmsMessageItem;
  } | null>(null);

  const callState = useWebRTCCall(profile);

  // Persist local card preferences (non-auth visual drafts)
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota issues for transient drafts
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedProfiles));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedProfiles]);

  // Connect real-time notification socket + check active incoming call invites when authenticated
  useEffect(() => {
    if (!authSession) {
      setIncomingCall(null);
      setLiveSmsEvent(null);
      return;
    }

    fetchIncomingCallInvites(authSession.token)
      .then((res) => {
        if (res.invites.length > 0) {
          setIncomingCall(res.invites[0]);
        }
      })
      .catch(() => {
        // Non-fatal
      });

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth:register', token: authSession.token }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'sms:message' && data.conversation && data.message) {
          setLiveSmsEvent({ conversation: data.conversation, message: data.message });
        } else if (data.type === 'call:incoming' && data.invite) {
          setIncomingCall(data.invite);
        } else if (data.type === 'call:invite-updated' && data.invite) {
          setIncomingCall((curr) => (curr?.id === data.invite.id ? null : curr));
        }
      } catch {
        // Ignore malformed packets
      }
    };

    return () => {
      ws.close();
    };
  }, [authSession]);

  function handleAuthenticated(session: AuthSessionResponse) {
    setAuthSession(session);
    const serverProf = session.profile;
    setProfile((prev) => ({
      ...prev,
      id: serverProf.uid,
      fullName: serverProf.fullName || session.user.fullName,
      handle: serverProf.username ? `@${serverProf.username}` : prev.handle,
      headline: serverProf.headline || '',
      bio: serverProf.bio || '',
      location: serverProf.location || '',
      website: serverProf.website || '',
      email: session.user.email || '',
      photoUrl: serverProf.avatarUrl || prev.photoUrl,
      accentColor: serverProf.accentColor || prev.accentColor,
      updatedAt: Date.now(),
    }));
    // Land directly on Profile Edit (or Call room if opened via ?room= invite link)
    setWorkspaceMode(initialRoom ? 'call' : 'profile');
  }

  function handleSignOut() {
    callState.leaveCall();
    setAuthSession(null);
    setIncomingCall(null);
    setLiveSmsEvent(null);
  }

  function handleSelectMode(mode: WorkspaceMode, scrollTarget?: string) {
    setWorkspaceMode(mode);
    if (scrollTarget) {
      window.setTimeout(() => {
        const el = document.getElementById(scrollTarget);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    }
  }

  function handleProfileChange(patch: Partial<ProfileData>) {
    setProfile((prev) => ({
      ...prev,
      ...patch,
      updatedAt: Date.now(),
    }));
  }

  async function handleSaveProfile() {
    if (!authSession) return;
    setActionError(null);
    const updated: ProfileData = {
      ...profile,
      id: authSession.user.uid,
      updatedAt: Date.now(),
    };

    try {
      const compactAvatar = await compressAvatarForServer(updated.photoUrl);
      const rawUsername = updated.handle.replace(/^@+/, '').trim() || authSession.user.username;
      const res = await updateMyServerProfile(authSession.token, {
        fullName: updated.fullName.trim() || authSession.user.fullName,
        username: rawUsername,
        headline: updated.headline.trim(),
        bio: updated.bio.trim(),
        location: updated.location.trim(),
        website: updated.website.trim(),
        avatarUrl: compactAvatar,
        accentColor: updated.accentColor,
        isPublic: true,
      });

      setAuthSession((prev) =>
        prev ? { ...prev, user: res.user, profile: res.profile } : prev
      );

      const syncedProfile: ProfileData = {
        ...updated,
        fullName: res.profile.fullName,
        handle: `@${res.profile.username}`,
      };

      const nextList = savedProfiles.some((p) => p.id === syncedProfile.id)
        ? savedProfiles.map((p) => (p.id === syncedProfile.id ? syncedProfile : p))
        : [syncedProfile, ...savedProfiles];

      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(nextList));
      setSavedProfiles(nextList);
      setProfile(syncedProfile);

      setSaveFeedback(true);
      window.setTimeout(() => setSaveFeedback(false), 2000);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not save profile. Please try again.'
      );
    }
  }

  function handleCreateNewProfile() {
    const fresh: ProfileData = {
      ...DEFAULT_PROFILE,
      id: `profile-${Date.now()}`,
      fullName: '',
      handle: '',
      headline: '',
      bio: '',
      location: '',
      website: '',
      email: '',
      photoUrl: null,
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      updatedAt: Date.now(),
    };
    setProfile(fresh);
    setWorkspaceMode('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectProfile(item: ProfileData) {
    setProfile(item);
    setWorkspaceMode('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleDeleteProfile(id: string) {
    setSavedProfiles((prev) => prev.filter((item) => item.id !== id));
  }

  function handleReset() {
    setProfile({
      ...DEFAULT_PROFILE,
      id: profile.id,
      updatedAt: Date.now(),
    });
  }

  async function handleDownloadCard() {
    setActionError(null);
    setIsExporting(true);
    try {
      await exportProfileCardToPng(profile);
    } catch {
      setActionError(
        language === 'hinglish'
          ? 'Card PNG download karne mein dikkat aayi. Dubara koshish karein.'
          : 'Could not export the profile card image. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  }

  async function handleCopySummary() {
    const lines = [
      profile.fullName.trim() || 'Your Name',
      [profile.handle.trim(), profile.headline.trim()].filter(Boolean).join(' · '),
      profile.bio.trim(),
      [profile.location.trim(), profile.website.trim(), profile.email.trim()]
        .filter(Boolean)
        .join(' · '),
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyFeedback(true);
      window.setTimeout(() => setCopyFeedback(false), 2000);
    } catch {
      setActionError('Clipboard permission is unavailable in this browser.');
    }
  }

  function handleStartVideoCallRoom(roomId: string) {
    setWorkspaceMode('call');
    void callState.joinRoom(roomId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleAcceptIncomingCall(invite: CallInviteItem) {
    setIncomingCall(null);
    if (authSession) {
      try {
        await respondCallInvite(authSession.token, invite.id, 'accepted');
      } catch {
        // Proceed into call room
      }
    }
    handleStartVideoCallRoom(invite.roomId);
  }

  async function handleDeclineIncomingCall(invite: CallInviteItem) {
    setIncomingCall(null);
    if (authSession) {
      try {
        await respondCallInvite(authSession.token, invite.id, 'declined');
      } catch {
        // Ignore
      }
    }
  }

  // Show Welcome Landing / Sign Up / Sign In screen before authentication
  if (!authSession) {
    return (
      <AuthLanding
        language={language}
        onLanguageChange={setLanguage}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-gray-900">
      <TopBar
        onDownload={handleDownloadCard}
        isExporting={isExporting}
        onSelectMode={handleSelectMode}
        activeMode={workspaceMode}
      />

      <main className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
        {/* Intro + Workspace Mode Switch + Sign Out */}
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1
              className="font-display text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              {workspaceMode === 'call'
                ? language === 'hinglish'
                  ? 'Kisi se bhi live video call karein'
                  : 'Video call anyone directly'
                : workspaceMode === 'directory'
                  ? language === 'hinglish'
                    ? 'Kisi ki bhi profile search karein, SMS aur call karein'
                    : 'Search profiles, send SMS, and video call'
                  : language === 'hinglish'
                    ? 'Apni profile edit karein — naam, bio aur photo'
                    : 'Edit your profile — name, bio & photo'}
            </h1>
            <p className="mt-2.5 text-base leading-relaxed text-gray-600">
              {workspaceMode === 'call'
                ? language === 'hinglish'
                  ? 'Aapki profile photo aur naam ke saath instant call room banayein ya invite link se join karein.'
                  : 'Start an instant video call room with your profile photo and name, or join someone with their link.'
                : workspaceMode === 'directory'
                  ? language === 'hinglish'
                    ? 'Naam ya username se kisi ki bhi profile dhundhein, turant SMS bhejein ya video call lagayein.'
                    : 'Find anyone on websms by name or username, send real-time SMS messages, or start a live video call.'
                  : language === 'hinglish'
                    ? `Signed in as @${authSession.user.username} — apni photo, naam aur bio update karke Save Profile dabaiye.`
                    : `Signed in as @${authSession.user.username} — customize your photo, profile name, and bio, then save.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start">
            <div
              role="tablist"
              aria-label="Workspace mode"
              className="inline-flex shrink-0 flex-wrap items-center gap-1 rounded-xl border border-gray-200 bg-white p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === 'profile'}
                onClick={() => setWorkspaceMode('profile')}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  workspaceMode === 'profile'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Edit Profile
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === 'directory'}
                onClick={() => setWorkspaceMode('directory')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  workspaceMode === 'directory'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Search &amp; SMS</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === 'call'}
                onClick={() => setWorkspaceMode('call')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  workspaceMode === 'call'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Video className="h-4 w-4" aria-hidden="true" />
                <span>{callState.status === 'connected' ? 'Active Call' : 'Video Call'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Workspace 1: Profile Edit */}
        {workspaceMode === 'profile' && (
          <section id="studio" className="scroll-mt-24">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <ProfileEditor
                  profile={profile}
                  onChange={handleProfileChange}
                  language={language}
                  onLanguageChange={setLanguage}
                />
              </div>

              <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-5">
                <ProfileCardPreview profile={profile} />

                <div
                  id="export-actions"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-5 py-4"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleSaveProfile()}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                    >
                      {saveFeedback ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>{language === 'hinglish' ? 'Save Ho Gayi' : 'Saved'}</span>
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {language === 'hinglish' ? 'Profile Save Karein' : 'Save Profile'}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectMode('directory', 'search-sms')}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <MessageSquare className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                      <span>Search &amp; SMS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectMode('call', 'video-call')}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <Video className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                      <span>Video Call</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadCard}
                      disabled={isExporting}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <Download className="h-4 w-4 text-gray-600" aria-hidden="true" />
                      <span>
                        {isExporting
                          ? 'Exporting...'
                          : language === 'hinglish'
                            ? 'PNG Download'
                            : 'Download PNG'}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      {copyFeedback ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
                          <span>{language === 'hinglish' ? 'Bio Copy' : 'Copy Text'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {actionError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
                  >
                    {actionError}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Workspace 2: Search Profiles & Real-Time SMS */}
        {workspaceMode === 'directory' && (
          <section id="search-sms" className="scroll-mt-24">
            <PeopleSearchAndSms
              token={authSession.token}
              authUser={authSession.user}
              language={language}
              liveSmsEvent={liveSmsEvent}
              onStartVideoCall={handleStartVideoCallRoom}
            />
          </section>
        )}

        {/* Workspace 3: Video Call */}
        {workspaceMode === 'call' && (
          <section id="video-call" className="scroll-mt-24">
            <VideoCallStudio
              profile={profile}
              language={language}
              initialRoomCode={initialRoom}
              callState={callState}
            />
          </section>
        )}

        <div className="my-14 border-t border-gray-200" />

        <SavedProfilesSection
          savedProfiles={savedProfiles}
          activeProfileId={profile.id}
          onSelectProfile={handleSelectProfile}
          onDeleteProfile={handleDeleteProfile}
          onCreateNew={handleCreateNewProfile}
          onApplyTemplate={(patch) => {
            handleProfileChange(patch);
            setWorkspaceMode('profile');
          }}
          language={language}
        />
      </main>

      {incomingCall && (
        <IncomingCallBanner
          invite={incomingCall}
          language={language}
          onAccept={(inv) => void handleAcceptIncomingCall(inv)}
          onDecline={(inv) => void handleDeclineIncomingCall(inv)}
        />
      )}

      <footer className="mt-16 border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-gray-500">
          <span>websms · Personal Profile &amp; Video Call Studio</span>
          <span>
            Founder &amp; CEO <strong className="font-semibold text-gray-800">Anoop</strong>
          </span>
        </div>
      </footer>
    </div>
  );
}
