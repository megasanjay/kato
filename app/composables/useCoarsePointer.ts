import { useMediaQuery } from "@vueuse/core";

/**
 * True on touch-first devices (phones, tablets), which have no hover or
 * double-click. False during SSR, so only read it in event handlers or after
 * mount.
 */
export const useCoarsePointer = () => useMediaQuery("(pointer: coarse)");
