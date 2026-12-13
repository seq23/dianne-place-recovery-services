// The site has no server that takes messages, and it should not: a note about recovery can hold health
// details. The contact form therefore opens the visitor's own email app with the message filled in, and
// nothing typed here is sent to or kept by this site.
export function contactMailto(to: string, fields: { name: string; reply: string; message: string }): string {
  const name = fields.name.trim();
  const body = [
    fields.message.trim(),
    '',
    ...(name ? [`Name: ${name}`] : []),
    ...(fields.reply.trim() ? [`Reply to: ${fields.reply.trim()}`] : [])
  ].join('\r\n').trim();
  const subject = name ? `Website message from ${name}` : 'Website message';
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
