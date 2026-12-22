export type Platform = 'tiktok' | 'instagram';

export type ItemCategory = 'kuliner' | 'date' | 'nonton' | 'kado' | 'lainnya';

export type ItemStatus = 'wishlist' | 'planned' | 'done';

export type SpaceRole = 'owner' | 'member';

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Space {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
}

export interface SpaceMembership {
  role: SpaceRole;
  joined_at: string;
  space: Space;
}

export interface WishlistItem {
  id: string;
  space_id: string;
  added_by: string | null;
  platform: Platform;
  original_url: string;
  canonical_url: string | null;
  title: string;
  author_name: string | null;
  thumbnail_url: string | null;
  category: ItemCategory;
  status: ItemStatus;
  planned_date: string | null;
  notes: string | null;
  rating: number | null;
  review: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryMeta {
  id: ItemCategory;
  label: string;
  emoji: string;
  bgClass: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'kuliner', label: 'Kuliner', emoji: '🍜', bgClass: 'bg-butter' },
  { id: 'date', label: 'Date/Nongkrong', emoji: '☕', bgClass: 'bg-pink' },
  { id: 'nonton', label: 'Nonton', emoji: '🎬', bgClass: 'bg-sage' },
  { id: 'kado', label: 'Kado/Barang', emoji: '🛍️', bgClass: 'bg-sand' },
  { id: 'lainnya', label: 'Lainnya', emoji: '✨', bgClass: 'bg-cream-soft' },
];
