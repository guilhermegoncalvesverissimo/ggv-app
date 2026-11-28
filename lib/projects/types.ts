import type { TripPhoto } from "@/lib/viagens/types";

export type ProjectStatus = "active" | "idea" | "paused" | "done";

export type Project = {
  id: string;
  name: string;
  description?: string;
  url?: string;
  tags: string[];
  status: ProjectStatus;
  emoji?: string;
  /** Small square photo (data URL) shown instead of the emoji/letter. */
  icon?: string | null;
  color: string;
  /** Managed by the photo routes, never sent in a PATCH. */
  photos?: TripPhoto[];
  createdAt: number;
  updatedAt: number;
};

export const STORAGE_KEY = "ggv:projects:v1";
