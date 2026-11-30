import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, InfoPage, Section, textLink } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Terms · Daily Startup Finder",
  description: "Terms for using Daily Startup Finder.",
};

export default function TermsPage() {
  return (
    <InfoPage title="Terms" subtitle="Last updated October 2026">
      <Section title="The service">
        <p>
          A free tool that matches public startup and job data to your profile. We&apos;re not an employer or recruiter — you apply
          directly on company sites.
        </p>
      </Section>

      <Section title="Accuracy">
        <p>
          Data comes from public sources and may be out of date. Check the company&apos;s own page before applying. Match scores are a guide, not a promise.
        </p>
      </Section>

      <Section title="Fair use">
        <Bullets>
          <li>Use the app for your own job search or research.</li>
          <li>Don&apos;t try to overload, scrape or break into the app or its API.</li>
          <li>Be respectful when you contact companies using emails shown here.</li>
        </Bullets>
      </Section>

      <Section title="No warranty">
        <p>
          The service is provided as is, without warranties of any kind. To the extent the law allows, its creator isn&apos;t liable
          for losses arising from using it.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          These terms may change as the app does. Your data is handled as described in the{" "}
          <Link href="/privacy" className={textLink}>
            Privacy page
          </Link>
          .
        </p>
      </Section>
    </InfoPage>
  );
}
