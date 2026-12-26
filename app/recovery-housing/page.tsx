import Link from 'next/link';
import { DisclaimerBox } from '@/components/DisclaimerBox';
import { SiteImage } from '@/components/media/SiteImage';
import { PageHero } from '@/components/PageHero';
import { PageFaq } from '@/components/PageFaq';
import { PageSchema } from '@/components/PageSchema';
import { site } from '@/lib/content';
import { recoveryHousingService, schemaFor, seoFor } from '@/lib/seo';

export const metadata = seoFor('/recovery-housing/');

const serviceSchema = recoveryHousingService();

export default function RecoveryHousingPage() {
  return (
    <main>
      <PageHero
        eyebrow="Structured recovery housing"
        title="A substance-free home base for the next chapter."
        body="Dianne's Place is designed for adults committed to recovery who are seeking structure, accountability, community, and a safe place to continue rebuilding."
      />
      <section className="content-section">
        <SiteImage slotId="recovery-housing-kitchen" />
        <div className="card-grid">
          <article className="card">
            <h2>What kind of community will you live in?</h2>
            <p>
              Residents are welcomed into a supportive environment where dignity, respect, and
              meaningful connection are central to daily life.
            </p>
          </article>
          <article className="card">
            <h2>What structure and accountability should you expect?</h2>
            <p>
              The housing model emphasizes routines, personal responsibility, healthy boundaries,
              recovery participation, and progress toward independent living.
            </p>
          </article>
          <article className="card">
            <h2>How do residents grow and stay connected?</h2>
            <p>
              Dianne&apos;s Place helps residents connect with peer support, community resources,
              employment and education pathways, and appropriate outside care.
            </p>
          </article>
        </div>
        <p className="pricing-line">
          Pricing: <Link href="/contact">contact us for current rates</Link> or call{' '}
          <a href={site.phoneHref}>{site.phone}</a>.
        </p>
        <DisclaimerBox />
        <div className="button-row">
          <Link className="button primary" href="/contact">
            Ask About Availability
          </Link>
          <Link className="button secondary" href="/referrals">
            Make a Referral
          </Link>
        </div>
      </section>
      <PageFaq path="/recovery-housing/" />
      <PageSchema {...schemaFor('/recovery-housing/')} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }} />
    </main>
  );
}
