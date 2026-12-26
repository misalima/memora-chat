import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  id?: string;
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (value: T) => void;
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

const MENU_GAP = 6;
const VIEWPORT_PAD = 8;
const MENU_MAX_HEIGHT = 240;

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-4 w-4 shrink-0 text-teal-800/70 transition-transform dark:text-teal-300/70 ${
        open ? 'rotate-180' : ''
      }`}
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function measureMenu(trigger: HTMLElement): MenuPosition {
  const rect = trigger.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_PAD;
  const spaceAbove = rect.top - VIEWPORT_PAD;
  const placement =
    spaceBelow < 140 && spaceAbove > spaceBelow ? 'top' : 'bottom';
  const available = placement === 'bottom' ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(120, Math.min(MENU_MAX_HEIGHT, available - MENU_GAP));

  return {
    top:
      placement === 'bottom'
        ? rect.bottom + MENU_GAP
        : Math.max(VIEWPORT_PAD, rect.top - MENU_GAP - maxHeight),
    left: Math.min(
      Math.max(VIEWPORT_PAD, rect.left),
      window.innerWidth - rect.width - VIEWPORT_PAD,
    ),
    width: rect.width,
    maxHeight,
  };
}

export function Select<T extends string>({
  id,
  value,
  options,
  onChange,
  label,
  labelledBy,
  disabled = false,
  size = 'md',
  className = '',
}: SelectProps<T>) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const listboxId = `${triggerId}-listbox`;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex] ?? options[0];

  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const openMenu = (index = selectedIndex) => {
    if (disabled) return;
    setActiveIndex(index);
    setOpen(true);
  };

  const choose = (next: T) => {
    onChange(next);
    close();
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    setMenuPosition(measureMenu(triggerRef.current));
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      if (triggerRef.current) setMenuPosition(measureMenu(triggerRef.current));
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) {
        return;
      }
      close(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const option = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    option?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openMenu(
          event.key === 'ArrowUp'
            ? Math.max(0, options.length - 1)
            : selectedIndex,
        );
        return;
      }
      setActiveIndex((current) => {
        if (event.key === 'ArrowDown') {
          return Math.min(options.length - 1, current + 1);
        }
        return Math.max(0, current - 1);
      });
      return;
    }

    if (event.key === 'Home' && open) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === 'End' && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      const option = options[activeIndex];
      if (option) choose(option.value);
      return;
    }

    if (event.key === 'Tab' && open) {
      close(false);
    }
  };

  const triggerSize =
    size === 'sm'
      ? 'min-h-8 gap-2 rounded-lg py-1.5 pl-2.5 pr-2.5 text-sm'
      : 'min-h-11 gap-3 rounded-xl py-2.5 pl-3.5 pr-3.5 text-sm';

  return (
    <div ref={rootRef} className={`relative ${className}`.trim()}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-activedescendant={
          open ? `${listboxId}-option-${activeIndex}` : undefined
        }
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKeyDown}
        className={`flex w-full items-center border border-teal-100 bg-white text-left text-teal-950 transition hover:border-teal-200 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50 dark:hover:border-white/20 ${triggerSize}`}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label}</span>
        <ChevronIcon open={open} />
      </button>

      {open &&
        menuPosition &&
        createPortal(
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={labelledBy ?? triggerId}
            className="fixed z-[80] overflow-y-auto rounded-xl border border-teal-100 bg-white py-1 shadow-lg shadow-teal-950/10 dark:border-white/10 dark:bg-[#0a1414] dark:shadow-black/40"
            style={{
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              maxHeight: menuPosition.maxHeight,
            }}
          >
            {options.map((option, index) => {
              const selectedOption = option.value === value;
              const active = index === activeIndex;
              return (
                <button
                  key={option.value}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  data-index={index}
                  aria-selected={selectedOption}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(option.value)}
                  className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm ${
                    active
                      ? 'bg-teal-50 text-teal-950 dark:bg-white/[0.08] dark:text-teal-50'
                      : 'text-teal-900 dark:text-teal-100'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {selectedOption ? (
                    <span className="text-teal-700 dark:text-teal-300">
                      <CheckIcon />
                    </span>
                  ) : (
                    <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
