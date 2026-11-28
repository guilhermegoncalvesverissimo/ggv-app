"use client";

import { PhotoGrid } from "@/components/ui/PhotoGrid";
import { deleteTripPhoto, uploadTripPhoto } from "@/lib/viagens/api";
import type { TripPhoto } from "@/lib/viagens/types";

/** The trip's photo grid (the shared PhotoGrid, wired to the trip API). */
export function TripPhotos({
  tripId,
  photos,
  setPhotos,
}: {
  tripId: string;
  photos: TripPhoto[];
  setPhotos: (update: (photos: TripPhoto[]) => TripPhoto[]) => void;
}) {
  return (
    <PhotoGrid
      photos={photos}
      setPhotos={setPhotos}
      upload={(p) => uploadTripPhoto(tripId, p)}
      remove={(id) => deleteTripPhoto(tripId, id)}
    />
  );
}
