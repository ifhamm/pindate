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
  place_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemReview {
  id: string;
  item_id: string;
  space_id: string;
  user_id: string;
  rating: number | null;
  review: string | null;
  created_at: string;
  updated_at: string;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

export interface PlaceCandidate {
  place_name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  google_maps_url?: string | null;
}

export interface Itinerary {
  id: string;
  space_id: string;
  created_by: string | null;
  title: string;
  trip_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItineraryStop {
  id: string;
  itinerary_id: string;
  space_id: string;
  item_id: string | null;
  custom_title: string | null;
  place_name: string | null;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string | null;
  time_slot: string | null;
  sort_order: number;
  notes: string | null;
  is_visited: boolean;
  created_at: string;
}

export interface CategoryMeta {
  id: ItemCategory;
  label: string;
  emoji: string;
  bgClass: string;
  hex: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'kuliner', label: 'Kuliner', emoji: '🍜', bgClass: 'bg-[#FFF3E0]', hex: '#FFE6C2' },
  { id: 'date', label: 'Date/Nongkrong', emoji: '☕', bgClass: 'bg-[#FFE2EB]', hex: '#FFD0DF' },
  { id: 'nonton', label: 'Nonton', emoji: '🎬', bgClass: 'bg-[#EFE8FA]', hex: '#E5D9F8' },
  { id: 'kado', label: 'Kado/Barang', emoji: '🛍️', bgClass: 'bg-[#FCE8EF]', hex: '#F9D6E2' },
  { id: 'lainnya', label: 'Lainnya', emoji: '✨', bgClass: 'bg-[#FFF0F5]', hex: '#FFE4EE' },
];
