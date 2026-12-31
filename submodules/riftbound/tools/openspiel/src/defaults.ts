/** Bridge defaults shared by the server and its tests. */

/** OpenSpiel integer action space size. Canonical move encodings hash into
 * slots of this space with linear probing; 2^16 keeps intra-state collisions
 * rare while remaining a practical input size for value networks. */
export const ACTION_SPACE_SIZE = 65536;

/** Engine steps after which an unfinished game is drawn (returns 0). The
 * engine's own headless bound; complete duels usually end well before. */
export const MAX_ACTIONS = 2000;

export const SERVER_VERSION = "riftbound-bridge@1/rules-2026-10-09";
export const BRIDGE_PROTOCOL_VERSION = 1;
