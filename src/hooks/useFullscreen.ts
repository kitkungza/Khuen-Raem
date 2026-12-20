import { useCallback, useEffect, useState } from 'react';
import { soundManager } from '../engine/soundManager';

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

interface WebkitHTMLElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as WebkitDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitDocument;
  const root = document.documentElement as WebkitHTMLElement;
  return Boolean(
    doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      root.requestFullscreen ||
      root.webkitRequestFullscreen
  );
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    Boolean(getFullscreenElement())
  );
  const [supported] = useState<boolean>(() => isFullscreenSupported());

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    soundManager.unlock();
    soundManager.playSfx('static');
    const doc = document as WebkitDocument;
    const root = document.documentElement as WebkitHTMLElement;

    if (!getFullscreenElement()) {
      const req = root.requestFullscreen ?? root.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(root))
          .then(() => setIsFullscreen(true))
          .catch(() => undefined);
      }
    } else {
      const exit = doc.exitFullscreen ?? doc.webkitExitFullscreen;
      if (exit) {
        Promise.resolve(exit.call(doc))
          .then(() => setIsFullscreen(false))
          .catch(() => undefined);
      }
    }
  }, []);

  return {
    isFullscreen,
    supported,
    toggleFullscreen,
  };
}
