export const invitationDesignTypes = ["ORIGINAL", "PREMIUM"] as const;

export type InvitationDesignType = (typeof invitationDesignTypes)[number];

export function normalizeInvitationDesignType(value: string | null | undefined): InvitationDesignType {
  return value === "PREMIUM" ? "PREMIUM" : "ORIGINAL";
}
