/** Bridge defaults shared by the server and its tests. */

/** Engine commands after which an unfinished game is drawn (returns 0). The
 * in-house automation harness caps auto matches at 5000 steps; complete games
 * use far fewer. */
export const MAX_ACTIONS = 3000;

export const SERVER_VERSION = "cyberpunk-bridge@1/rules-2026-11-10";
export const BRIDGE_PROTOCOL_VERSION = 1;
