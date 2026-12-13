import { PageHero } from '@/components/PageHero';
import { PageFaq } from '@/components/PageFaq';
import { PageSchema } from '@/components/PageSchema';
import { schemaFor, seoFor } from '@/lib/seo';

export const metadata = seoFor('/cookie-policy/');

export default function CookiePolicyPage() {
  return (
    <main>
      <PageHero
        eyebrow="Cookie controls"
        title="Cookie Policy"
        body="This site does not use analytics or marketing cookies."
      />
      <section className="content-section">
        <h2>Necessary Cookies</h2>
        <p>
          The site itself sets no cookies. Our hosting provider may set one when it is needed to keep
          the site secure. When you close the cookie notice, your browser remembers that you closed it.
        </p>
        <h2>Analytics</h2>
        <p>None. This site loads no analytics or session recording scripts.</p>
        <h2>Marketing / Tracking</h2>
        <p>
          None. This site loads no marketing or tracking pixels. They must not run on sensitive
          healthcare, referral, intake, insurance, or contact workflows unless legal and compliance
          review permits them.
        </p>
      </section>
      <PageFaq path="/cookie-policy/" />
      <PageSchema {...schemaFor('/cookie-policy/')} />
    </main>
  );
}
