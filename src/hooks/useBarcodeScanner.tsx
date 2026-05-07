import { useEffect, useRef, useCallback } from 'react';

/**
 * Global barcode scanner hook.
 * Listens for rapid keystrokes (typical of barcode scanners)
 * and triggers a callback with the scanned code.
 * Also plays a beep sound on successful scan.
 */
export const useBarcodeScanner = (
  onScan: (code: string) => void,
  options?: { enabled?: boolean; minLength?: number; maxDelay?: number }
) => {
  const { enabled = true, minLength = 4, maxDelay = 50 } = options || {};
  const bufferRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playBeep = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.frequency.value = 1200;
      oscillator.type = 'square';
      gain.gain.value = 0.15;
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.1);
    } catch {
      // Audio not available
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea (unless it's the barcode field)
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      
      // Only capture from non-input contexts (scanner fires globally)
      // or from inputs that have data-barcode-scanner attribute
      if (isInput && !target.hasAttribute('data-barcode-scanner')) return;

      if (timerRef.current) clearTimeout(timerRef.current);

      if (e.key === 'Enter' && bufferRef.current.length >= minLength) {
        e.preventDefault();
        const code = bufferRef.current.trim();
        bufferRef.current = '';
        playBeep();
        onScan(code);
        return;
      }

      // Only capture printable characters
      if (e.key.length === 1) {
        bufferRef.current += e.key;
      }

      // Clear buffer after delay (scanner types much faster than humans)
      timerRef.current = setTimeout(() => {
        bufferRef.current = '';
      }, maxDelay);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [enabled, minLength, maxDelay, onScan, playBeep]);

  return { playBeep };
};
