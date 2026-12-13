// The site loads no analytics or marketing script (Clarity was removed in #27), so there is no choice to
// offer: the banner is a notice, and the only thing kept in the browser is that it was read.
export const NOTICE_KEY = 'dprs-cookie-notice';
export const OLD_CHOICE_KEY = 'dprs-cookie-preferences';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// `store` is a function because merely reading window.localStorage throws when a browser blocks storage.
export function markNoticeRead(store: () => Store): void {
  try {
    store().setItem(NOTICE_KEY, 'read');
  } catch {
    // Storage blocked: the notice closes for this page and shows again on the next.
  }
}

// Someone who answered the old banner is not asked again. Their old answer is deleted, so a "yes" to
// analytics given back then can never be read as consent to anything added later.
export function shouldShowNotice(store: () => Store): boolean {
  try {
    const s = store();
    if (s.getItem(OLD_CHOICE_KEY) !== null) {
      s.setItem(NOTICE_KEY, 'read');
      s.removeItem(OLD_CHOICE_KEY);
    }
    return s.getItem(NOTICE_KEY) === null;
  } catch {
    return true;
  }
}
