import { ContactForm } from '@/components/ContactForm';
import { DisclaimerBox } from '@/components/DisclaimerBox';
import { SiteImage } from '@/components/media/SiteImage';
import { PageHero } from '@/components/PageHero';
import { site } from '@/lib/content';
import { PageFaq } from '@/components/PageFaq';
import { PageSchema } from '@/components/PageSchema';
import { schemaFor, seoFor } from '@/lib/seo';

export const metadata = seoFor('/contact/');

export default function ContactPage() {
  return (
    <main>
      <PageHero
        eyebrow="Contact Dianne's Place"
        title="Contact Dianne's Place about recovery housing."
        body="Whether you are seeking recovery housing, making a referral, supporting a loved one, or asking questions, Dianne's Place is here to respond with care."
      />
      <section className="content-section">
        <SiteImage slotId="contact-calm-inquiry" />
        <div className="card-grid">
          <article className="card">
            <h2>Phone</h2>
            <p>
              <a href={site.phoneHref}>{site.phone}</a>
            </p>
          </article>
          <article className="card">
            <h2>Email</h2>
            <p>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </p>
          </article>
          <article className="card">
            <h2>Location</h2>
            <p>{site.location}</p>
          </article>
        </div>

        <h2>Send a Message</h2>
        <ContactForm email={site.email} phone={site.phone} phoneHref={site.phoneHref} />
        <DisclaimerBox />
      </section>
      <PageFaq path="/contact/" />
      <PageSchema {...schemaFor('/contact/')} />
    </main>
  );
}
