import { Vibration } from "react-native";
import { haptics } from "@/components/haptics";

// "Your step timer is up" has to be noticed from across a kitchen. iOS gets its
// usual haptic plus vibration, Android vibrates, and the web app also beeps
// (many laptops and iPhones in the browser can't vibrate).
type AudioCtor = typeof AudioContext;
let audio: AudioContext | null = null;

/** Call from the tap that starts a timer: browsers only allow sound after a tap. */
export function prepareTimerAlert() {
  if (process.env.EXPO_OS !== "web") return;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return;
    audio ??= new Ctor();
    void audio.resume();
  } catch { /* no sound on this browser */ }
}

export function timerAlert() {
  haptics.success();
  try { Vibration.vibrate([0, 500, 250, 500, 250, 500]); } catch { /* not supported */ }
  if (!audio) return;
  try {
    for (let i = 0; i < 3; i++) {
      const at = audio.currentTime + i * 0.45;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(0.25, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.35);
    }
  } catch { /* sound is a bonus */ }
}
