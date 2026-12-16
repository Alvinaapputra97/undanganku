import { z } from "zod";
import type { InvitationDesignType } from "@/lib/invitation-design";
import { isLocalMediaUrl } from "@/lib/media-storage-types";

export const invitationPhotoKinds = ["BRIDE", "GROOM", "PREWEDDING", "GALLERY", "OTHER"] as const;
export type InvitationPhotoKind = (typeof invitationPhotoKinds)[number];
const writableInvitationPhotoKinds = ["BRIDE", "GROOM", "PREWEDDING", "GALLERY"] as const;

export const storedMediaUrlSchema = z.string().max(2048).refine((value) =>
  isLocalMediaUrl(value) || z.url().safeParse(value).success,
);

export const invitationPhotoSchema = z.union([
  z.object({
    url: storedMediaUrlSchema,
    kind: z.enum(writableInvitationPhotoKinds),
  }).strict(),
  storedMediaUrlSchema.transform((url) => ({ url, kind: "GALLERY" as const })),
]);

export function getWeddingGalleryPhotoLimit(designType: InvitationDesignType) {
  return designType === "PREMIUM" ? 15 : 5;
}

export function getWeddingGalleryPhotoCount(photos: { kind: string }[]) {
  return photos.filter((photo) =>
    photo.kind === "PREWEDDING" || photo.kind === "GALLERY" || photo.kind === "OTHER",
  ).length;
}

export function hasValidInvitationPhotoCounts(
  photos: { kind: InvitationPhotoKind }[],
  maxWeddingGalleryPhotos = 15,
  existingWeddingGalleryPhotoCount = 0,
) {
  const counts = photos.reduce<Record<InvitationPhotoKind, number>>((result, photo) => {
    result[photo.kind] += 1;
    return result;
  }, { BRIDE: 0, GROOM: 0, PREWEDDING: 0, GALLERY: 0, OTHER: 0 });

  const weddingGalleryPhotoCount =
    counts.PREWEDDING + counts.GALLERY + counts.OTHER;
  return counts.BRIDE <= 1 &&
    counts.GROOM <= 1 &&
    weddingGalleryPhotoCount <= Math.max(maxWeddingGalleryPhotos, existingWeddingGalleryPhotoCount);
}

export function normalizeInvitationPhotoKind(value: string): InvitationPhotoKind {
  switch (value) {
    case "BRIDE":
    case "GROOM":
    case "PREWEDDING":
      return value;
    case "GALLERY":
    case "OTHER":
    default:
      return "GALLERY";
  }
}
