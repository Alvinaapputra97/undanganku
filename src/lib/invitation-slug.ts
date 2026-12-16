import { randomUUID } from "node:crypto";

export function getInvitationSlugBase(title: string) {
  return title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function createInvitationSlug(title: string) {
  const baseSlug = getInvitationSlugBase(title);
  if (!baseSlug) return null;
  return `${baseSlug}-${randomUUID().slice(0, 8)}`;
}
