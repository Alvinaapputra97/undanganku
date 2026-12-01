import { z } from "zod";
import { isLocalMediaUrl } from "@/lib/media-storage-types";

export const invitationPhotoKinds = ["BRIDE", "GROOM", "PREWEDDING", "GALLERY", "OTHER"] as const;
export type InvitationPhotoKind = (typeof invitationPhotoKinds)[number];

export const storedMediaUrlSchema = z.string().max(2048).refine((value) =>
  isLocalMediaUrl(value) || z.url().safeParse(value).success,
);

export const invitationPhotoSchema = z.union([
  z.object({
    url: storedMediaUrlSchema,
    kind: z.enum(invitationPhotoKinds),
  }).strict(),
  storedMediaUrlSchema.transform((url) => ({ url, kind: "GALLERY" as const })),
]);

export function hasValidInvitationPhotoCounts(photos: { kind: InvitationPhotoKind }[]) {
  const counts = photos.reduce<Record<InvitationPhotoKind, number>>((result, photo) => {
    result[photo.kind] += 1;
    return result;
  }, { BRIDE: 0, GROOM: 0, PREWEDDING: 0, GALLERY: 0, OTHER: 0 });

  return counts.BRIDE <= 1 &&
    counts.GROOM <= 1 &&
    counts.PREWEDDING <= 10 &&
    counts.GALLERY <= 8 &&
    counts.OTHER <= 10;
}

export function normalizeInvitationPhotoKind(value: string): InvitationPhotoKind {
  switch (value) {
    case "BRIDE":
    case "GROOM":
    case "PREWEDDING":
    case "GALLERY":
    case "OTHER":
      return value;
    default:
      return "OTHER";
  }
}
