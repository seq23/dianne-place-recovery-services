'use client';

import { useEffect, useState } from 'react';
import { markNoticeRead, shouldShowNotice } from '@/lib/cookieNotice';

export function CookieNotice({ onClose }: { onClose: () => void }) {
  return (
    <aside className="cookie-banner" aria-label="Cookie notice">
      <div>
        <h2>Cookies on this site</h2>
        <p>
          This site does not use analytics or marketing cookies, so there is nothing to choose. Your
          browser only remembers that you closed this notice.
        </p>
      </div>
      <a href="/cookie-policy/">Cookie Policy</a>
      <button type="button" onClick={onClose}>
        OK
      </button>
    </aside>
  );
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(shouldShowNotice(() => window.localStorage));
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <CookieNotice
      onClose={() => {
        markNoticeRead(() => window.localStorage);
        setVisible(false);
      }}
    />
  );
}
