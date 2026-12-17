import { useEffect, useState } from 'react';

export const SPLASH_BLUE = '#006199';
const LOGO_WIDTH = 200;
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 800) / 920);
const TOTAL_MS = 1120; // 700ms of logo animation + 420ms fade

/** Opening animation: the logo pops, then zooms toward you while the blue fades away. */
export function IntroOverlay() {
  const [done, setDone] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setDone(true), TOTAL_MS);
    return () => clearTimeout(id);
  }, []);

  if (done) return null;
  return (
    <div
      className="intro-overlay"
      aria-hidden
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        backgroundColor: SPLASH_BLUE,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        animation: `intro-overlay ${TOTAL_MS}ms linear forwards`,
      }}
    >
      <img
        src="/splash_logo.png"
        alt=""
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        style={{ animation: 'intro-logo 1120ms linear forwards' }}
      />
    </div>
  );
}
