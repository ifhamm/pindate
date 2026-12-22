import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react';
import { X } from '@phosphor-icons/react';

type CardTone = 'cream' | 'cream-soft' | 'pink' | 'sage' | 'butter' | 'sand';

const TONE_CLASSES: Record<CardTone, string> = {
  cream: 'bg-cream',
  'cream-soft': 'bg-cream-soft',
  pink: 'bg-pink',
  sage: 'bg-sage',
  butter: 'bg-butter',
  sand: 'bg-sand',
};

export interface StickerCardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  darkShadow?: boolean;
}

export function StickerCard({
  tone = 'cream',
  darkShadow = false,
  className = '',
  children,
  ...props
}: StickerCardProps) {
  return (
    <div
      className={`rounded-3xl border-2 border-espresso ${TONE_CLASSES[tone]} ${
        darkShadow ? 'shadow-sticker-dark' : 'shadow-sticker'
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

type ButtonVariant = 'pink' | 'sage' | 'butter' | 'cream' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  pink: 'bg-pink text-espresso border-2 border-espresso shadow-sticker-dark sticker-press',
  sage: 'bg-sage text-espresso border-2 border-espresso shadow-sticker-dark sticker-press',
  butter: 'bg-butter text-espresso border-2 border-espresso shadow-sticker-dark sticker-press',
  cream: 'bg-cream text-espresso border-2 border-espresso shadow-sticker sticker-press',
  ghost: 'bg-transparent text-espresso border-2 border-transparent hover:bg-sand/40',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-2xl gap-2',
  lg: 'px-5 py-3.5 text-base rounded-2xl gap-2',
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
      className={`inline-flex items-center justify-center font-display font-semibold cursor-pointer select-none disabled:opacity-60 disabled:cursor-not-allowed ${BUTTON_VARIANT_CLASSES[variant]} ${BUTTON_SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 rounded-full border-2 border-espresso border-t-transparent animate-spin"
        />
      ) : null}
      {children}
    </button>
  );
}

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
      className={`inline-flex items-center gap-1 rounded-full border-2 border-espresso px-2.5 py-0.5 font-display text-xs font-semibold text-espresso ${TONE_CLASSES[tone]} ${className}`}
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
      className={`w-full rounded-2xl border-2 border-espresso bg-cream px-4 py-3 text-sm font-semibold text-espresso placeholder:text-espresso/45 focus:outline-none focus:ring-2 focus:ring-pink ${className}`}
      {...props}
    />
  );
}

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-espresso/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-t-2 border-x-2 border-espresso bg-cream px-5 pt-3 safe-bottom max-h-[88dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-sand" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-espresso">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-espresso bg-cream-soft text-espresso cursor-pointer sticker-press"
          >
            <X size={18} weight="duotone" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
