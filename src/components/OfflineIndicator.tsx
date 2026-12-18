import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-pink-400/30 bg-[#3B175E] px-3.5 py-2 text-xs font-medium text-pink-50 shadow-xl"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F472B6]" />
      <span>Mode Offline — Menampilkan katalog tersimpan terakhir (baca saja).</span>
    </div>
  );
};
