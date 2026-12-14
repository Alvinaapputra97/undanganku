type EventWithLocation = {
  address: string | null | undefined;
  mapsUrl: string | null | undefined;
};

export function findLastEventWithLocation<T extends EventWithLocation>(
  events: readonly T[],
): T | undefined {
  return [...events].reverse().find((event) => Boolean(event.address?.trim() && event.mapsUrl?.trim()));
}
