/**
 * The beds of a room as seats (`valley/PlaceCanvas` `SeatTarget`): the id a hand's drop finds a bed by (`data-seat`), and the way back
 * from it to the room and the spot. Room ids hold a colon ("cottage:loft"), spot ids never a slash.
 */

/** The seat id of the bed at `spotId` of room `roomId`. */
export function bedSeat(roomId: string, spotId: string): string {
  return `bed:${roomId}/${spotId}`;
}

/** The room and spot a bed seat id names, or null when it is no bed's. */
export function parseBedSeat(seat: string | null): { roomId: string; spotId: string } | null {
  if (seat === null || !seat.startsWith('bed:')) return null;
  const at = seat.lastIndexOf('/');
  if (at <= 4 || at === seat.length - 1) return null;
  return { roomId: seat.slice(4, at), spotId: seat.slice(at + 1) };
}
