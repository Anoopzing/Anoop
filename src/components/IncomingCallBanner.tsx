import { PhoneOff, Video } from 'lucide-react';
import { CallInviteItem } from '../services/apiClient';
import { UiLanguage } from '../types/profile';
import { AvatarFrame } from './AvatarFrame';

interface IncomingCallBannerProps {
  invite: CallInviteItem;
  language: UiLanguage;
  onAccept: (invite: CallInviteItem) => void;
  onDecline: (invite: CallInviteItem) => void;
}

export function IncomingCallBanner({
  invite,
  language,
  onAccept,
  onDecline,
}: IncomingCallBannerProps) {
  return (
    <div
      role="region"
      aria-label="Incoming video call"
      className="fixed bottom-5 right-5 z-50 w-[min(92vw,380px)] rounded-2xl border border-gray-800 bg-[#111318] p-4 text-white shadow-xl"
    >
      <div className="flex items-center gap-3.5">
        <AvatarFrame
          photoUrl={invite.callerAvatar || null}
          fullName={invite.callerName}
          shape="circle"
          zoom={1}
          offsetX={0}
          offsetY={0}
          filter="natural"
          surfaceBg="#1F2937"
          accentColor="#60A5FA"
          borderColor="#374151"
          sizeClassName="h-12 w-12"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-blue-400">Incoming Video Call</p>
          <p className="font-display text-base font-bold text-white truncate">
            {invite.callerName}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onAccept(invite)}
          className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
        >
          <Video className="h-4 w-4" aria-hidden="true" />
          <span>{language === 'hinglish' ? 'Call Uthayein' : 'Answer'}</span>
        </button>
        <button
          type="button"
          onClick={() => onDecline(invite)}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors cursor-pointer"
        >
          <PhoneOff className="h-4 w-4" aria-hidden="true" />
          <span>{language === 'hinglish' ? 'Cut Karein' : 'Decline'}</span>
        </button>
      </div>
    </div>
  );
}
