import {
  useEffect,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { CircleNotch, X } from '@phosphor-icons/react';

type CardTone = 'cream' | 'cream-soft' | 'pink' | 'sage' | 'butter' | 'sand';

const TONE_CLASSES: Record<CardTone, string> = {
  cream: 'bg-white border border-[#EFE6E2]',
  'cream-soft': 'bg-[#F9F5F2] border border-[#EFE6E2]',
  pink: 'bg-[#FFF0F4] border border-[#F5D0DA]',
  sage: 'bg-[#EAF7F0] border border-[#CDE7D9]',
  butter: 'bg-[#FFF5E6] border border-[#F2DFBF]',
  sand: 'bg-[#FFF9DC] border border-[#F3E7B3]',
};

export interface StickerCardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  darkShadow?: boolean;
}

export function StickerCard({
  tone = 'cream',
  darkShadow: _darkShadow = false,
  className = '',
  children,
  ...props
}: StickerCardProps) {
  return (
    <div
      className={`rounded-[18px] ${TONE_CLASSES[tone]} shadow-paper ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

type ButtonVariant =
  | 'tactile'
  | 'plush'
  | 'pink'
  | 'sage'
  | 'butter'
  | 'cream'
  | 'danger'
  | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  tactile: 'btn-tactile text-white font-semibold',
  plush: 'btn-tactile text-white font-semibold',
  pink: 'bg-[#FFF0F4] text-[#C8405D] hover:bg-[#FFE3EB] transition-colors',
  sage: 'bg-[#EAF7F0] text-[#2F7D57] hover:bg-[#DBF1E5] transition-colors',
  butter: 'bg-[#FFF5E6] text-[#C47318] hover:bg-[#FDEBD0] transition-colors',
  cream:
    'bg-white text-[#2D1F22] border border-[#EFE6E2] hover:bg-[#F9F5F2] shadow-paper-sm transition-colors',
  danger: 'bg-[#FFF0F4] text-[#D94B69] hover:bg-[#FFE3EB] transition-colors',
  ghost:
    'bg-transparent text-[#7E686C] hover:bg-[#F9F5F2] hover:text-[#2D1F22] transition-colors',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-full gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-5 py-3 text-sm rounded-xl gap-2',
};

export interface StickerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function StickerButton({
  variant = 'pink',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}: StickerButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center whitespace-nowrap font-semibold cursor-pointer select-none disabled:opacity-55 disabled:cursor-not-allowed ${BUTTON_VARIANT_CLASSES[variant]} ${BUTTON_SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <CircleNotch
          size={16}
          weight="bold"
          aria-hidden="true"
          className="animate-spin shrink-0"
        />
      ) : null}
      {children}
    </button>
  );
}

const BADGE_TONE_CLASSES: Record<CardTone, string> = {
  cream: 'bg-[#F9F5F2] text-[#7E686C]',
  'cream-soft': 'bg-[#F9F5F2] text-[#7E686C]',
  pink: 'bg-[#FFF0F4] text-[#C8405D]',
  sage: 'bg-[#EAF7F0] text-[#2F7D57]',
  butter: 'bg-[#FFF5E6] text-[#C47318]',
  sand: 'bg-[#FFF9DC] text-[#4A3F25]',
};

export interface StickerBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: CardTone;
}

export function StickerBadge({
  tone = 'butter',
  className = '',
  children,
  ...props
}: StickerBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_TONE_CLASSES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export function StickerInput({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-xl border border-[#EFE6E2] bg-[#F9F5F2] px-3.5 py-2.5 text-sm font-medium text-[#2D1F22] placeholder:text-[#7E686C]/70 focus:bg-white focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition ${className}`}
      {...props}
    />
  );
}

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  hideHeader?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  hideHeader = false,
  footer,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#2D1F22]/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="relative w-full max-w-md rounded-t-[26px] sm:rounded-[26px] bg-white shadow-paper max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {hideHeader ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute top-3.5 right-3.5 z-30 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/85 backdrop-blur-md border border-white/70 text-[#2D1F22] shadow-paper-sm hover:bg-white transition-colors cursor-pointer"
          >
            <X size={17} weight="bold" />
          </button>
        ) : (
          <div className="shrink-0 bg-white px-5 pt-3 pb-3.5 border-b border-[#EFE6E2]">
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#EFE6E2] sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-bold tracking-[-0.025em] text-[#2D1F22]">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F9F5F2] border border-[#EFE6E2] text-[#7E686C] hover:text-[#2D1F22] transition-colors cursor-pointer"
              >
                <X size={17} weight="bold" />
              </button>
            </div>
          </div>
        )}

        <div
          className={`flex-1 overflow-y-auto paper-scrollbar ${
            hideHeader ? '' : 'px-5 py-5'
          } ${footer ? '' : 'safe-bottom'}`}
        >
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-[#EFE6E2] bg-white px-4 py-3.5 safe-bottom">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
