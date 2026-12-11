import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Video,
} from 'lucide-react';
import { generateRoomCode } from '../hooks/useWebRTCCall';
import {
  AuthUser,
  ConversationThread,
  ServerProfile,
  SmsMessageItem,
  fetchConversations,
  fetchDirectoryProfiles,
  fetchMessagesWithPeer,
  sendCallInvite,
  sendSmsToPeer,
} from '../services/apiClient';
import { UiLanguage } from '../types/profile';
import { AvatarFrame } from './AvatarFrame';

interface PeopleSearchAndSmsProps {
  token: string;
  authUser: AuthUser;
  language: UiLanguage;
  liveSmsEvent: { conversation: ConversationThread; message: SmsMessageItem } | null;
  onStartVideoCall: (roomId: string) => void;
}

type LeftTab = 'people' | 'inbox';

function formatMessageTime(ts: number): string {
  if (!ts) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function PeopleSearchAndSms({
  token,
  authUser,
  language,
  liveSmsEvent,
  onStartVideoCall,
}: PeopleSearchAndSmsProps) {
  const [leftTab, setLeftTab] = useState<LeftTab>('people');
  const [searchTerm, setSearchTerm] = useState('');
  const [people, setPeople] = useState<ServerProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<ServerProfile | null>(null);
  const [messages, setMessages] = useState<SmsMessageItem[]>([]);
  const [smsText, setSmsText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  async function loadInitialData() {
    setIsSearching(true);
    setErrorMsg(null);
    try {
      const [profRes, convRes] = await Promise.all([
        fetchDirectoryProfiles(token, ''),
        fetchConversations(token),
      ]);
      setPeople(profRes.profiles);
      setConversations(convRes.conversations);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load directory.');
    } finally {
      setIsSearching(false);
    }
  }

  useEffect(() => {
    void loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!selectedPerson) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    fetchMessagesWithPeer(token, selectedPerson.uid)
      .then((res) => {
        if (!cancelled) setMessages(res.messages);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load messages.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, selectedPerson?.uid]);

  // Apply real-time WebSocket SMS updates
  useEffect(() => {
    if (!liveSmsEvent) return;
    const { conversation, message } = liveSmsEvent;

    setConversations((prev) => {
      const without = prev.filter((c) => c.id !== conversation.id);
      return [conversation, ...without];
    });

    if (
      selectedPerson &&
      (conversation.participantA === selectedPerson.uid ||
        conversation.participantB === selectedPerson.uid)
    ) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
    }
  }, [liveSmsEvent, selectedPerson]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const filteredPeople = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return people;
    return people.filter(
      (p) =>
        p.fullName.toLowerCase().includes(term) ||
        p.username.toLowerCase().includes(term) ||
        p.headline.toLowerCase().includes(term) ||
        p.location.toLowerCase().includes(term)
    );
  }, [people, searchTerm]);

  async function handleRefreshSearch(e?: FormEvent) {
    e?.preventDefault();
    setIsSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetchDirectoryProfiles(token, searchTerm);
      setPeople(res.profiles);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setIsSearching(false);
    }
  }

  async function handleSendSms(e: FormEvent) {
    e.preventDefault();
    if (!selectedPerson || !smsText.trim() || isSending) return;
    setIsSending(true);
    setErrorMsg(null);
    try {
      const res = await sendSmsToPeer(token, {
        recipientUid: selectedPerson.uid,
        text: smsText,
        messageType: 'sms',
      });
      setSmsText('');
      setConversations((prev) => {
        const without = prev.filter((c) => c.id !== res.conversation.id);
        return [res.conversation, ...without];
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send SMS.');
    } finally {
      setIsSending(false);
    }
  }

  async function handleCallPerson(person: ServerProfile) {
    setErrorMsg(null);
    const roomId = generateRoomCode();
    try {
      await Promise.all([
        sendCallInvite(token, { calleeUid: person.uid, roomId }),
        sendSmsToPeer(token, {
          recipientUid: person.uid,
          text: `Video call invite (${roomId})`,
          messageType: 'call_invite',
          roomId,
        }),
      ]);
      onStartVideoCall(roomId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start video call.');
    }
  }

  function handleSelectConversation(conv: ConversationThread) {
    const isA = conv.participantA === authUser.uid;
    const otherUid = isA ? conv.participantB : conv.participantA;
    const matched = people.find((p) => p.uid === otherUid);
    if (matched) {
      setSelectedPerson(matched);
      return;
    }
    setSelectedPerson({
      uid: otherUid,
      fullName: isA ? conv.participantBName : conv.participantAName,
      username: '',
      headline: '',
      bio: '',
      location: '',
      website: '',
      avatarUrl: isA ? conv.participantBAvatar : conv.participantAAvatar,
      accentColor: '#2563EB',
      isPublic: true,
      updatedAt: conv.updatedAt,
    });
  }

  return (
    <section aria-label="Search Profiles and SMS" className="space-y-5">
      {errorMsg && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          {errorMsg}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Search & People / Inbox */}
        <div className="lg:col-span-5 flex flex-col rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="border-b border-gray-100 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => setLeftTab('people')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    leftTab === 'people'
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {language === 'hinglish' ? 'Log Search Karein' : 'Find People'}
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('inbox')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    leftTab === 'inbox'
                      ? 'bg-white text-gray-900 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  SMS Inbox ({conversations.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleRefreshSearch()}
                disabled={isSearching}
                aria-label="Refresh directory"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSearching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {leftTab === 'people' && (
              <form onSubmit={handleRefreshSearch} className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    language === 'hinglish'
                      ? 'Naam, username ya city search karein...'
                      : 'Search by name, username, role, or city...'
                  }
                  aria-label="Search profiles"
                  className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-gray-50/60 pl-9 pr-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </form>
            )}
          </div>

          <div className="max-h-[480px] min-h-[320px] overflow-y-auto divide-y divide-gray-100">
            {leftTab === 'people' ? (
              filteredPeople.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <p className="text-sm font-medium text-gray-700">
                    {isSearching
                      ? 'Searching profiles...'
                      : searchTerm.trim()
                        ? language === 'hinglish'
                          ? `"${searchTerm}" naam ki koi profile nahi mili.`
                          : `No profiles matched "${searchTerm}".`
                        : language === 'hinglish'
                          ? 'Abhi koi aur user registered nahi hai. Doosra account banakar search aur SMS try karein.'
                          : 'No other registered users yet. Create a second account or invite a friend to test search and SMS.'}
                  </p>
                </div>
              ) : (
                filteredPeople.map((person) => {
                  const isSelected = selectedPerson?.uid === person.uid;
                  return (
                    <div
                      key={person.uid}
                      className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                        isSelected ? 'bg-[#2563EB]/5' : 'hover:bg-gray-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPerson(person)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        <AvatarFrame
                          photoUrl={person.avatarUrl || null}
                          fullName={person.fullName}
                          shape="circle"
                          zoom={1}
                          offsetX={0}
                          offsetY={0}
                          filter="natural"
                          surfaceBg="#F3F4F6"
                          accentColor={person.accentColor || '#2563EB'}
                          borderColor="#E5E7EB"
                          sizeClassName="h-11 w-11"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-sm font-semibold text-gray-900 truncate">
                            {person.fullName}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {[
                              person.username ? `@${person.username}` : '',
                              person.headline,
                              person.location,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'websms member'}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPerson(person)}
                          aria-label={`SMS ${person.fullName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer"
                        >
                          <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCallPerson(person)}
                          aria-label={`Video call ${person.fullName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
                        >
                          <Video className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )
            ) : conversations.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-gray-700">
                  {language === 'hinglish'
                    ? 'Abhi koi SMS conversation nahi hai.'
                    : 'No SMS conversations yet. Search for a person to start messaging.'}
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isA = conv.participantA === authUser.uid;
                const otherUid = isA ? conv.participantB : conv.participantA;
                const otherName = isA ? conv.participantBName : conv.participantAName;
                const otherAvatar = isA ? conv.participantBAvatar : conv.participantAAvatar;
                const isSelected = selectedPerson?.uid === otherUid;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#2563EB]/5' : 'hover:bg-gray-50'
                    }`}
                  >
                    <AvatarFrame
                      photoUrl={otherAvatar || null}
                      fullName={otherName}
                      shape="circle"
                      zoom={1}
                      offsetX={0}
                      offsetY={0}
                      filter="natural"
                      surfaceBg="#F3F4F6"
                      accentColor="#2563EB"
                      borderColor="#E5E7EB"
                      sizeClassName="h-11 w-11"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-semibold text-gray-900 truncate">
                          {otherName}
                        </p>
                        <span className="text-[11px] text-gray-400 tabular-nums shrink-0">
                          {formatMessageTime(conv.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500 truncate">
                        {conv.lastSenderId === authUser.uid ? 'You: ' : ''}
                        {conv.lastMessageText}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Selected Profile + SMS Thread + Video Call */}
        <div className="lg:col-span-7 flex flex-col rounded-2xl border border-gray-200 bg-white overflow-hidden">
          {!selectedPerson ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <MessageSquare className="h-8 w-8 text-gray-300 mb-3" aria-hidden="true" />
              <h3 className="font-display text-lg font-semibold text-gray-900">
                {language === 'hinglish'
                  ? 'SMS ya Video Call karne ke liye kisi ki profile chunein'
                  : 'Select a profile to SMS or Video Call'}
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-gray-500">
                {language === 'hinglish'
                  ? 'Left list mein kisi ka naam search karein aur unhe message ya video call bhejein.'
                  : 'Search for anyone by name or username on the left to view their profile, send SMS messages, or start a live video call.'}
              </p>
            </div>
          ) : (
            <>
              {/* Recipient Profile Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <AvatarFrame
                    photoUrl={selectedPerson.avatarUrl || null}
                    fullName={selectedPerson.fullName}
                    shape="circle"
                    zoom={1}
                    offsetX={0}
                    offsetY={0}
                    filter="natural"
                    surfaceBg="#F3F4F6"
                    accentColor={selectedPerson.accentColor || '#2563EB'}
                    borderColor="#E5E7EB"
                    sizeClassName="h-12 w-12"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-gray-900 truncate">
                      {selectedPerson.fullName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500">
                      {selectedPerson.username && (
                        <span className="font-medium text-[#2563EB]">
                          @{selectedPerson.username}
                        </span>
                      )}
                      {selectedPerson.headline && <span>{selectedPerson.headline}</span>}
                      {selectedPerson.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          <span>{selectedPerson.location}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCallPerson(selectedPerson)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  <span>{language === 'hinglish' ? 'Video Call Karein' : 'Video Call'}</span>
                </button>
              </div>

              {selectedPerson.bio && (
                <div className="border-b border-gray-100 bg-gray-50/60 px-5 py-2.5 text-xs text-gray-600">
                  {selectedPerson.bio}
                </div>
              )}

              {/* SMS Messages Stream */}
              <div className="flex-1 max-h-[360px] min-h-[280px] overflow-y-auto bg-[#F8F9FA] p-5 space-y-3">
                {messages.length === 0 ? (
                  <p className="py-10 text-center text-xs text-gray-500">
                    {language === 'hinglish'
                      ? `${selectedPerson.fullName} ko pehla SMS bhejein.`
                      : `No messages with ${selectedPerson.fullName} yet. Send an SMS below to start.`}
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === authUser.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            isMine
                              ? 'bg-[#2563EB] text-white'
                              : 'border border-gray-200 bg-white text-gray-900'
                          }`}
                        >
                          <p className="break-words">{msg.text}</p>
                          {msg.messageType === 'call_invite' && msg.roomId && (
                            <button
                              type="button"
                              onClick={() => onStartVideoCall(msg.roomId)}
                              className={`mt-2 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                                isMine
                                  ? 'bg-white/20 text-white hover:bg-white/30'
                                  : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                              }`}
                            >
                              <Video className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Join Video Call</span>
                            </button>
                          )}
                        </div>
                        <span className="mt-1 px-1 text-[11px] text-gray-400 tabular-nums">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* SMS Composer */}
              <form
                onSubmit={handleSendSms}
                className="flex items-center gap-2.5 border-t border-gray-200 bg-white px-4 py-3"
              >
                <input
                  type="text"
                  maxLength={1000}
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  placeholder={
                    language === 'hinglish'
                      ? `${selectedPerson.fullName} ko SMS likhein...`
                      : `Write an SMS to ${selectedPerson.fullName}...`
                  }
                  aria-label="SMS message input"
                  className="flex-1 min-h-[42px] rounded-lg border border-gray-300 bg-gray-50/70 px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
                <button
                  type="submit"
                  disabled={!smsText.trim() || isSending}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{language === 'hinglish' ? 'SMS Bhejein' : 'Send SMS'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
