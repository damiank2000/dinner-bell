export const canSpeak = () => 'speechSynthesis' in window;

/** What to say for the alerts that are due. */
export const spokenText = (titles: string[]): string =>
  titles.map((t) => t.replace(/°C/g, ' degrees').replace(/:/g, ',').replace(/[.\s]+$/, '')).join('. ') + '.';

/** A generous guess at how long it takes to say, so the next bell doesn't talk over it. */
export const speakingMs = (text: string): number => text.split(/\s+/).length * 450 + 500;

/** iPhones only speak once something has been said from a tap, so call this from a click handler. */
export function unlockSpeech(): void {
  if (canSpeak()) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));
}

export function speak(text: string): void {
  if (!canSpeak()) return;
  const utterance = new SpeechSynthesisUtterance(text);
  // A voice that's on the phone works without a connection.
  const local = window.speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
  const voice = local.find((v) => v.lang.replace('_', '-') === 'en-GB') ?? local[0];
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? 'en-GB';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export const stopSpeaking = () => {
  if (canSpeak()) window.speechSynthesis.cancel();
};
