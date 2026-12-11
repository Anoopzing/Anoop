import { Download } from 'lucide-react';

export type WorkspaceMode = 'profile' | 'directory' | 'call';

interface TopBarProps {
  onDownload: () => void;
  isExporting: boolean;
  onSelectMode: (mode: WorkspaceMode, scrollTarget?: string) => void;
  activeMode: WorkspaceMode;
}

export function TopBar({
  onDownload,
  isExporting,
  onSelectMode,
  activeMode,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onSelectMode('profile', 'studio');
          }}
          className="font-display text-xl font-bold tracking-tight text-gray-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 rounded"
        >
          websms
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-600">
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              onSelectMode('profile', 'studio');
            }}
            className={`hover:text-gray-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              activeMode === 'profile' ? 'text-gray-900' : ''
            }`}
          >
            Studio
          </a>
          <a
            href="#search-sms"
            onClick={(e) => {
              e.preventDefault();
              onSelectMode('directory', 'search-sms');
            }}
            className={`hover:text-gray-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              activeMode === 'directory' ? 'text-[#2563EB]' : ''
            }`}
          >
            Search &amp; SMS
          </a>
          <a
            href="#video-call"
            onClick={(e) => {
              e.preventDefault();
              onSelectMode('call', 'video-call');
            }}
            className={`hover:text-gray-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              activeMode === 'call' ? 'text-[#2563EB]' : ''
            }`}
          >
            Video Call
          </a>
          <a
            href="#saved-profiles"
            onClick={(e) => {
              e.preventDefault();
              onSelectMode('profile', 'saved-profiles');
            }}
            className="hover:text-gray-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Saved Profiles
          </a>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onDownload}
            disabled={isExporting}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isExporting ? 'Exporting...' : 'Download Card'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
