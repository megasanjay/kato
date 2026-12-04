// Gyro access for the wallpaper parallax. iOS Safari only shares device
// orientation after the person allows it, and only asks from inside a tap.
// Other browsers share it without asking. This calls the browser API directly
// rather than img-auto-parallax's helper, so asking doesn't have to wait for
// that library to download (iOS needs the request inside the tap itself). The
// library picks up the readings once they start arriving.

type MotionPermission = "unknown" | "granted" | "denied";

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export const useMotionPermission = () => {
  // Per visit: iOS doesn't let a page check the answer without asking again.
  const state = useState<MotionPermission>(
    "motion-permission",
    () => "unknown",
  );

  /** True where the browser asks first (iOS Safari). Client-only. */
  const needsPermission = () =>
    import.meta.client &&
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof (DeviceOrientationEvent as DeviceOrientationEventWithPermission)
      .requestPermission === "function";

  /**
   * Asks for motion access. Call it directly from a click or tap handler, with
   * nothing awaited before it, or iOS ignores the request.
   */
  const request = async () => {
    if (!needsPermission()) {
      state.value = "granted";

      return state.value;
    }

    try {
      const result = await (
        DeviceOrientationEvent as DeviceOrientationEventWithPermission
      ).requestPermission!();

      state.value = result === "granted" ? "granted" : "denied";
    } catch {
      state.value = "denied";
    }

    return state.value;
  };

  return { state, needsPermission, request };
};
