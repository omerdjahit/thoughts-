import { liveStance, liveTypes } from "./theme";

/**
 * A tone per thought type, and for replies that take a side. Both follow the active
 * theme (src/lib/theme.ts), so Explore and For You always match.
 */
export const TYPE_TONE = liveTypes;
export const STANCE_TONE = liveStance;
