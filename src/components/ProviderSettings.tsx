import React, { useState, useEffect, useRef } from 'react';
import { X, ToggleLeft, ToggleRight, RotateCcw } from 'lucide-react';
import {
  providers,
  isProviderEnabled,
  setProviderEnabled,
  PROVIDERS_CHANGED_EVENT,
} from '@/utils/providers';

// Also expose controls for lang-variant bases that aren't in the main providers array
const LANG_VARIANT_BASES = [
  { id: 'vidsrc-cc',   name: 'VidSrc.cc',    desc: 'Dubbed language variants' },
] as const;

interface Props {
  open: boolean;
  onClose: () => void;
}

const ProviderSettings: React.FC<Props> = ({ open, onClose }) => {
  // Re-render when providers change
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const h = () => forceUpdate(n => n + 1);
    window.addEventListener(PROVIDERS_CHANGED_EVENT, h);
    return () => window.removeEventListener(PROVIDERS_CHANGED_EVENT, h);
  }, []);

  // Close on backdrop click / Escape
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const toggle = (id: string) => setProviderEnabled(id, !isProviderEnabled(id));

  const resetAll = () => {
    localStorage.removeItem('halo_disabled_providers');
    window.dispatchEvent(new Event(PROVIDERS_CHANGED_EVENT));
  };

  const enabledCount = providers.filter(p => isProviderEnabled(p.id)).length;

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[100000]"
        style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className="fixed top-0 right-0 h-full z-[100001] flex flex-col"
        style={{
          width: 'min(380px, 100vw)',
          background: 'rgba(10,13,24,0.97)',
          backdropFilter: 'blur(40px) saturate(180%)',
          WebkitBackdropFilter: 'blur(40px) saturate(180%)',
          borderLeft: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '-20px 0 60px rgba(0,0,0,0.7)',
          animation: 'settings-slide-in 280ms cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 shrink-0"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
        >
          <div>
            <h2 className="text-sm font-semibold text-white">Server Settings</h2>
            <p className="text-xs text-white/35 mt-0.5">
              {enabledCount} of {providers.length} servers enabled
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={resetAll}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-white/40 hover:text-white/70 transition-colors"
              style={{ border: '1px solid rgba(255,255,255,0.07)' }}
              title="Enable all"
            >
              <RotateCcw size={11} />
              Reset
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/40 hover:text-white transition-colors"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto py-3" style={{ scrollbarWidth: 'none' }}>

          {/* Main servers */}
          <SectionLabel label="Main Servers" />
          {providers.map(p => (
            <ProviderRow
              key={p.id}
              name={p.name}
              desc={p.warning ?? ''}
              enabled={isProviderEnabled(p.id)}
              onToggle={() => toggle(p.id)}
            />
          ))}

          {/* Lang-variant controls */}
          <SectionLabel label="Dubbed / Language Variants" note="Controls server availability in language mode" />
          {LANG_VARIANT_BASES.map(b => (
            <ProviderRow
              key={b.id}
              name={b.name}
              desc={b.desc}
              enabled={isProviderEnabled(b.id)}
              onToggle={() => toggle(b.id)}
            />
          ))}
        </div>

        {/* Footer hint */}
        <div
          className="px-5 py-3 shrink-0 text-center"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <p className="text-[11px] text-white/25 leading-relaxed">
            Disabled servers are hidden from the player, language selector, and all server lists.
          </p>
        </div>
      </div>

      <style>{`
        @keyframes settings-slide-in {
          from { transform: translateX(100%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
      `}</style>
    </>
  );
};

const SectionLabel: React.FC<{ label: string; note?: string }> = ({ label, note }) => (
  <div className="px-5 pt-4 pb-1.5">
    <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30">{label}</p>
    {note && <p className="text-[10px] text-white/20 mt-0.5">{note}</p>}
  </div>
);

const ProviderRow: React.FC<{ name: string; desc: string; enabled: boolean; onToggle: () => void }> = ({
  name, desc, enabled, onToggle,
}) => (
  <button
    onClick={onToggle}
    className="w-full flex items-center gap-3 px-5 py-3 transition-colors text-left"
    style={{ background: 'transparent' }}
    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
  >
    {/* Status dot */}
    <span
      className="shrink-0 w-1.5 h-1.5 rounded-full mt-0.5 transition-colors"
      style={{ background: enabled ? '#a855f7' : 'rgba(255,255,255,0.15)' }}
    />

    <div className="flex-1 min-w-0">
      <p className={`text-sm font-medium leading-snug transition-colors ${enabled ? 'text-white' : 'text-white/35 line-through decoration-white/20'}`}>
        {name}
      </p>
      {desc && (
        <p className="text-[11px] text-white/30 leading-snug mt-0.5 truncate">{desc}</p>
      )}
    </div>

    {/* Toggle icon */}
    {enabled
      ? <ToggleRight size={22} className="shrink-0 text-purple-400" />
      : <ToggleLeft  size={22} className="shrink-0 text-white/20" />
    }
  </button>
);

export default ProviderSettings;
