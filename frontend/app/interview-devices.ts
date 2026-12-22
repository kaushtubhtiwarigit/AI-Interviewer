export function requestInterviewDevices(
  signal: AbortSignal,
  devices: { micId?: string; cameraId?: string } = {},
): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return Promise.reject(
      new Error(
        "Open this page over HTTPS in a browser that supports camera and microphone access.",
      ),
    );
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    let pendingMicrophone: MediaStream | null = null;
    const finish = () => {
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      pendingMicrophone?.getTracks().forEach(track => track.stop());
      finish();
      reject(new DOMException("Device request cancelled", "AbortError"));
    };
    const timer = setTimeout(() => {
      pendingMicrophone?.getTracks().forEach(track => track.stop());
      finish();
      reject(
        new Error(
          "Camera and microphone did not respond. Allow access in your browser, close other apps using them, then try again.",
        ),
      );
    }, 20000);
    if (signal.aborted) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          ...(devices.micId ? { deviceId: { exact: devices.micId } } : {}),
        },
        video: false,
      })
      .then(async (microphone) => {
        pendingMicrophone = microphone;
        if (settled) {
          microphone.getTracks().forEach((t) => t.stop());
          throw new DOMException("Device request cancelled", "AbortError");
        }
        try {
          const camera = await navigator.mediaDevices.getUserMedia({
            video: devices.cameraId
              ? { deviceId: { exact: devices.cameraId } }
              : true,
          });
          return new MediaStream([
            ...microphone.getTracks(),
            ...camera.getTracks(),
          ]);
        } catch (error) {
          microphone.getTracks().forEach((t) => t.stop());
          throw error;
        }
      })
      .then(
        (media) => {
          if (settled) {
            media.getTracks().forEach((track) => track.stop());
            return;
          }
          finish();
          resolve(media);
        },
        (error: unknown) => {
          if (settled) return;
          finish();
          const name = error instanceof DOMException ? error.name : "";
          const message =
            name === "NotAllowedError"
              ? "Allow camera and microphone access in your browser, then try again."
              : name === "NotFoundError"
                ? "Connect a camera and microphone, then try again."
                : "Could not open your camera and microphone. Close other apps using them, then try again.";
          reject(new Error(message));
        },
      );
  });
}
