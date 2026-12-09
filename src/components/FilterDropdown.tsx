import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';
import { createPortal } from 'react-dom';

export interface FilterOption {
  label: string;
  value: string;
}

interface FilterDropdownProps {
  label: string;
  options: FilterOption[];
  selected: string; // value
  onSelect: (v: string) => void;
  /** value that means "nothing selected / all" – defaults to '' */
  emptyValue?: string;
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({
  label,
  options,
  selected,
  onSelect,
  emptyValue = '',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});

  const selectedLabel = options.find(o => o.value === selected)?.label ?? label;
  const isActive = selected !== emptyValue && selected !== '';
  const filtered = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase())
  );

  // Position the dropdown panel below the button using fixed coords
  const updatePosition = useCallback(() => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    // On narrow screens use almost full viewport width; otherwise fixed 220px
    const panelWidth = viewportW < 480 ? Math.min(viewportW - 24, 300) : 220;

    // Flip left if would overflow right edge
    let left = rect.left;
    if (left + panelWidth > viewportW - 8) {
      left = rect.right - panelWidth;
    }
    left = Math.max(8, left);

    setPanelStyle({
      position: 'fixed',
      top: rect.bottom + 6,
      left,
      width: panelWidth,
      zIndex: 99999,
    });
  }, []);

  const handleToggle = () => {
    if (!open) {
      updatePosition();
      setSearch('');
    }
    setOpen(prev => !prev);
  };

  // Focus search input when dropdown opens
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        !btnRef.current?.contains(e.target as Node) &&
        !panelRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  // Reposition on scroll/resize so the panel tracks the button
  useEffect(() => {
    if (!open) return;
    const handler = () => updatePosition();
    window.addEventListener('scroll', handler, true);
    window.addEventListener('resize', handler);
    return () => {
      window.removeEventListener('scroll', handler, true);
      window.removeEventListener('resize', handler);
    };
  }, [open, updatePosition]);

  const handleSelect = (value: string) => {
    onSelect(value);
    setOpen(false);
    setSearch('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(emptyValue);
  };

  const panel = open ? createPortal(
    <div
      ref={panelRef}
      style={panelStyle}
      className="rounded-xl overflow-hidden"
      onMouseDown={e => e.stopPropagation()}
    >
      {/* Frosted glass panel */}
      <div
        style={{
          background: 'rgba(14,14,22,0.97)',
          border: '1px solid rgba(255,255,255,0.09)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: '0 16px 48px rgba(0,0,0,0.7), 0 0 0 0.5px rgba(255,255,255,0.06)',
          borderRadius: 12,
          overflow: 'hidden',
        }}
      >
        {/* Search */}
        <div
          className="flex items-center gap-2 px-3 py-2.5"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
        >
          <Search size={13} className="text-white/30 shrink-0" />
          <input
            ref={searchRef}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={`Search ${label}…`}
            className="flex-1 bg-transparent text-[12px] text-white placeholder-white/25 outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-white/25 hover:text-white/60 transition-colors"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {/* Options list */}
        <div
          className="overflow-y-auto"
          style={{ maxHeight: 248, scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-[12px] text-white/25">No results</div>
          ) : (
            filtered.map(opt => {
              const active = opt.value === selected;
              return (
                <button
                  key={opt.value + opt.label}
                  onClick={() => handleSelect(opt.value)}
                  className="w-full flex items-center justify-between px-3 py-[7px] text-[12px] transition-all duration-100 text-left"
                  style={active ? {
                    background: 'linear-gradient(90deg, rgba(124,58,237,0.22), rgba(168,85,247,0.14))',
                    color: '#c084fc',
                  } : {
                    background: 'transparent',
                    color: 'rgba(255,255,255,0.62)',
                  }}
                  onMouseEnter={e => {
                    if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)';
                  }}
                  onMouseLeave={e => {
                    if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                  }}
                >
                  <span>{opt.label}</span>
                  {active && <Check size={12} className="shrink-0" style={{ color: '#a855f7' }} />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      <button
        ref={btnRef}
        onClick={handleToggle}
        className="flex items-center gap-1.5 px-3.5 py-[7px] rounded-full text-[12px] font-medium transition-all duration-150 shrink-0 select-none"
        style={isActive ? {
          background: 'linear-gradient(135deg,#7c3aed,#a855f7)',
          border: '1px solid transparent',
          color: '#fff',
          boxShadow: '0 0 14px rgba(168,85,247,0.4)',
        } : {
          background: open ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.10)',
          color: 'rgba(255,255,255,0.65)',
        }}
      >
        <span>{isActive ? selectedLabel : label}</span>
        {isActive ? (
          <X
            size={12}
            className="shrink-0 opacity-80 hover:opacity-100"
            onClick={handleClear}
          />
        ) : (
          <ChevronDown
            size={13}
            className="shrink-0 transition-transform duration-150"
            style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
          />
        )}
      </button>
      {panel}
    </>
  );
};

export default FilterDropdown;
