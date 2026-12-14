import Downloads from '@/components/landing/plasma/Downloads';
import Download from './Download';
import { useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import PlasmaLanding from '@/components/landing/plasma/PlasmaLanding';

/** Mailchimp posts the form directly; no embed script, so nothing third-party runs here. */
const MAILCHIMP_ACTION =
  'https://tech.us13.list-manage.com/subscribe/post?u=4c2e196117cdb095809f3bb3b&id=f31692b207&f_id=008b35e5f0';
/** Mailchimp's bot trap: a real person never fills a field they cannot see. */
const HONEYPOT_FIELD = 'b_4c2e196117cdb095809f3bb3b_f31692b207';

const SUBSCRIBED_MESSAGE = 'Thank you, we will notify you at launch';
/**
 * Mailchimp's own flow: the form posts to Mailchimp and Mailchimp redirects
 * back to crux.garden. That redirect carries nothing that says who arrived, so
 * the browser notes the submit on its way out and reads it on the way back in.
 *
 * Per-browser and easily cleared, so it is a courtesy rather than a record:
 * the list itself lives at Mailchimp. Confirming from another device shows the
 * form again, which costs nothing.
 */
const SUBSCRIBED_KEY = 'crux-garden-subscribed';

function rememberSubscribed() {
  try {
    localStorage.setItem(SUBSCRIBED_KEY, new Date().toISOString());
  } catch {
    // Private windows and blocked storage throw. The redirect still lands, it
    // just lands on the form.
  }
}

/**
 * `?reset` forgets the flag and brings the form back. The subscription itself
 * lives at Mailchimp and is untouched; this only clears what this browser
 * remembers, so the page can be looked at again as a first-time visitor.
 */
const RESET_PARAM = 'reset';

function forgetSubscribed() {
  try {
    localStorage.removeItem(SUBSCRIBED_KEY);
  } catch {
    // Same blocked-storage case as above: nothing was stored, so nothing to clear.
  }
}

function hasSubscribed() {
  try {
    return localStorage.getItem(SUBSCRIBED_KEY) !== null;
  } catch {
    return false;
  }
}
/** `/subscribed` renders the same teaser with the form already answered. */
export default function Landing({ subscribed = false }: { subscribed?: boolean }) {
  const location = useLocation();
  // Declared first so the flag is cleared before the read below sees it.
  const [reset] = useState(() => {
    const asked = new URLSearchParams(window.location.search).has(RESET_PARAM);
    if (asked) forgetSubscribed();
    return asked;
  });
  // Read once on mount; a return trip is a fresh load and reads it again.
  const [remembered] = useState(hasSubscribed);
  const answered = !reset && (subscribed || remembered);

  // Landing on /subscribed is itself proof, and it may be the first time this
  // browser has seen the form — someone confirming the mail on their phone.
  // Unless the visit is a deliberate reset, which would otherwise write the
  // flag straight back.
  useEffect(() => {
    if (subscribed && !reset) rememberSubscribed();
  }, [subscribed, reset]);
  if (location.hash === '#downloads')
    return (
      <PlasmaLanding key="downloads" downloads>
        <Downloads />
      </PlasmaLanding>
    );
  if (location.hash === '#download') return <Download />;
  return (
    <PlasmaLanding>
      {answered ? (
        <p role="status">{SUBSCRIBED_MESSAGE}</p>
      ) : (
        <form
          action={MAILCHIMP_ACTION}
          method="post"
          name="mc-embedded-subscribe-form"
          target="_self"
          onSubmit={rememberSubscribed}
        >
          <label htmlFor="mce-EMAIL">From the Cloud to the Garden</label>
          <div className="row">
            <input
              type="email"
              aria-label="Email address"
              name="EMAIL"
              id="mce-EMAIL"
              placeholder="Email"
              autoComplete="email"
              required
            />
            <input type="hidden" name="tags" value="7209613,7209430" />
            <div aria-hidden="true" className="signup-trap">
              <input
                type="text"
                name={HONEYPOT_FIELD}
                tabIndex={-1}
                autoComplete="off"
                defaultValue=""
              />
            </div>
            <button type="submit" name="subscribe">
              Follow
            </button>
          </div>
        </form>
      )}
    </PlasmaLanding>
  );
}
