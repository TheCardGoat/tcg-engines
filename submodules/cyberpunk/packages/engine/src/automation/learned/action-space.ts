/** Versioned integer action space shared by training (the OpenSpiel bridge)
 * and inference (the engine's learned strategy). Canonical command encodings
 * hash into slots of this space with linear probing; 2^16 keeps intra-state
 * collisions rare while remaining a practical output size for a policy. */
export const ACTION_SPACE_SIZE = 65536;

/**
 * 1: legacy encoding (gig actions keyed by raw die ids).
 * 2: gig actions keyed by their public identity (owner, location, type, value).
 */
export type ActionEncodingVersion = 1 | 2;
