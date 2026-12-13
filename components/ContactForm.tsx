'use client';

import { useState, type FormEvent } from 'react';
import { contactMailto } from '@/lib/contactMessage';

type Props = { email: string; phone: string; phoneHref: string };

// Without JavaScript the browser still hands the fields to the email app (a mailto action), so what
// someone typed never lands in the page address.
export function ContactForm({ email, phone, phoneHref }: Props) {
  const [opened, setOpened] = useState(false);

  function openEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? '');
    window.location.href = contactMailto(email, { name: text('name'), reply: text('email'), message: text('message') });
    setOpened(true);
  }

  return (
    <form
      className="form-grid"
      aria-label="General contact form"
      action={`mailto:${email}`}
      method="post"
      encType="text/plain"
      onSubmit={openEmail}
    >
      <p>This opens your own email app with your message filled in. You press Send there.</p>
      <label>
        Name
        <input name="name" type="text" autoComplete="name" aria-label="Name" />
      </label>
      <label>
        Email address
        <input name="email" type="email" autoComplete="email" aria-label="Email address" />
      </label>
      <label>
        Message
        <textarea name="message" required aria-label="Message" />
      </label>
      <label>
        <span>
          <input type="checkbox" required aria-label="Consent to general contact" /> I consent to being
          contacted about my inquiry and understand this is not an emergency or clinical intake form.
        </span>
      </label>
      <button className="button primary" type="submit">
        Open my email to send
      </button>
      <p role="status">
        {opened ? (
          <>
            Your message is not sent until you press Send in your email app. If it did not open, email{' '}
            <a href={`mailto:${email}`}>{email}</a> or call <a href={phoneHref}>{phone}</a>.
          </>
        ) : null}
      </p>
    </form>
  );
}
