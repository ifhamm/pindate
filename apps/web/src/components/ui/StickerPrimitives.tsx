import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react';
import { CircleNotch, X } from '@phosphor-icons/react';

type CardTone = 'cream' | 'cream-soft' | 'pink' | 'sage' | 'butter' | 'sand';

const TONE_CLASSES: Record<CardTone, string> = {
  cream: 'bg-white border border-[#F3DCE4]',
  'cream-soft': 'bg-[#FFF7FA] border border-[#F3DCE4]',
  pink: 'bg-[#FFF0F5] border border-[#F3DCE4]',
  sage: 'bg-[#E6F5EC] border border-[#CBEAD7]',
  butter: 'bg-[#FFF3E0] border border-[#F5DFC2]',
  sand: 'bg-[#FDEEF3] border border-[#F3DCE4]',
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
      className={`rounded-[22px] ${TONE_CLASSES[tone]} shadow-soft ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

type ButtonVariant =
  | 'plush'
  | 'pink'
  | 'sage'
  | 'butter'
  | 'cream'
  | 'danger'
  | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  plush: 'btn-plush text-white font-semibold',
  pink: 'bg-[#FFE2EB] text-[#B83258] hover:bg-[#FFD4E2] transition-colors',
  sage: 'bg-[#E6F5EC] text-[#2B7A50] hover:bg-[#D7EFE0] transition-colors',
  butter: 'bg-[#FFF3E0] text-[#B86A14] hover:bg-[#FFE8C4] transition-colors',
  cream:
    'bg-white text-[#3A232B] border border-[#F3DCE4] hover:bg-[#FFF7FA] shadow-soft-sm transition-colors',
  danger: 'bg-[#FFF0F5] text-[#D94A6B] hover:bg-[#FFE0E9] transition-colors',
  ghost:
    'bg-transparent text-[#8A6A74] hover:bg-[#FFF0F5] hover:text-[#3A232B] transition-colors',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-full gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-2xl gap-2',
  lg: 'px-5 py-3.5 text-[15px] rounded-2xl gap-2',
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
      className={`inline-flex items-center justify-center whitespace-nowrap font-display font-medium cursor-pointer select-none disabled:opacity-55 disabled:cursor-not-allowed ${BUTTON_VARIANT_CLASSES[variant]} ${BUTTON_SIZE_CLASSES[size]} ${className}`}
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
  cream: 'bg-[#FFF7FA] text-[#8A6A74]',
  'cream-soft': 'bg-[#FFF7FA] text-[#8A6A74]',
  pink: 'bg-[#FFF0F5] text-[#C94568]',
  sage: 'bg-[#E6F5EC] text-[#2B7A50]',
  butter: 'bg-[#FFF3E0] text-[#B86A14]',
  sand: 'bg-[#FFE2EB] text-[#B83258]',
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
      className={`w-full rounded-2xl border border-[#F3DCE4] bg-[#FFF7FA] px-4 py-3 text-sm font-medium text-[#3A232B] placeholder:text-[#8A6A74]/70 focus:bg-white focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition ${className}`}
      {...props}
    />
  );
}

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  footer,
  children,
}: BottomSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#3A232B]/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white shadow-soft max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 bg-white px-5 pt-3 pb-3.5 border-b border-[#F5E6EC]">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#F3DCE4] sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#3A232B]">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF0F5] text-[#8A6A74] hover:text-[#3A232B] transition-colors cursor-pointer"
            >
              <X size={18} weight="bold" />
            </button>
          </div>
        </div>

        <div
          className={`flex-1 overflow-y-auto rose-scrollbar px-5 py-5 ${
            footer ? '' : 'safe-bottom'
          }`}
        >
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-[#F3DCE4] bg-white px-5 py-3.5 safe-bottom">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
