import { PageHero } from '@/components/PageHero';
import { legal } from '@/lib/content';
import { PageFaq } from '@/components/PageFaq';
import { PageSchema } from '@/components/PageSchema';
import { schemaFor, seoFor } from '@/lib/seo';

export const metadata = seoFor('/privacy/');

export default function PrivacyPage() {
  return (
    <main>
      <PageHero
        eyebrow="Privacy"
        title="Privacy Policy"
        body="Dianne's Place is designed to treat personal inquiries with care and to avoid unsafe collection of sensitive health information."
      />
      <section className="content-section">
        <p>{legal.privacyStatement}</p>
        <h2>General Contact Forms</h2>
        <p>
          General contact forms are for non-emergency inquiries only. Do not submit urgent medical
          information, crisis details, insurance numbers, full treatment histories, or protected
          health information through general forms unless a secure intake system is clearly active.
        </p>
        <h2>Tracking and Cookies</h2>
        <p>
          This site loads no analytics or marketing technologies. They remain prohibited on sensitive
          workflows unless compliance controls permit them. See the{' '}
          <a href="/cookie-policy/">Cookie Policy</a>.
        </p>
      </section>
      <PageFaq path="/privacy/" />
      <PageSchema {...schemaFor('/privacy/')} />
    </main>
  );
}
