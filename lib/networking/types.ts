export type Encounter = {
  id: string;
  /** Unix ms timestamp */
  at: number;
  /** Free-text notes about this meeting. */
  notes?: string;
  /** Photos (stored in the private bucket, see lib/photos). */
  photos?: import("@/lib/viagens/types").TripPhoto[];
};

export type Person = {
  id: string;
  name: string;
  /** Optional emoji or short label shown when there's no avatar. */
  badge?: string;
  /** Optional compressed JPEG data URL. */
  avatar?: string;
  encounters: Encounter[];
  createdAt: number;
};

export const STORAGE_KEY = "ggv:people:v1";
