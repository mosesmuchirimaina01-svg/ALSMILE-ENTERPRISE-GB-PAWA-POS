import { useCallback, useRef } from 'react';

/**
 * Audio feedback hook for POS operations.
 * Provides sound effects for scan, payment, and error events.
 */
export const useAudioFeedback = () => {
  const audioCtxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    return audioCtxRef.current;
  }, []);

  const playTone = useCallback((frequency: number, duration: number, volume = 0.15) => {
    try {
      const ctx = getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = frequency;
      osc.type = 'sine';
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Audio not available
    }
  }, [getCtx]);

  const beepScan = useCallback(() => {
    playTone(1200, 0.1);
  }, [playTone]);

  const beepPayment = useCallback(() => {
    playTone(800, 0.15);
    setTimeout(() => playTone(1000, 0.15), 150);
    setTimeout(() => playTone(1200, 0.2), 300);
  }, [playTone]);

  const beepError = useCallback(() => {
    playTone(300, 0.3, 0.1);
  }, [playTone]);

  const speakText = useCallback((text: string) => {
    try {
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.1;
        utterance.volume = 0.8;
        window.speechSynthesis.speak(utterance);
      }
    } catch {
      // Speech not available
    }
  }, []);

  return { beepScan, beepPayment, beepError, speakText };
};
