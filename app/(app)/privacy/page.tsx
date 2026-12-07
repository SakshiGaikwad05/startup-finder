import type { Metadata } from "next";
import { Bullets, InfoPage, Section, textLink } from "@/components/InfoPage";
import { CONTACT } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Privacy · Daily Startup Finder",
  description: "What Daily Startup Finder stores, what it doesn't, and how to have your data deleted.",
};

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy" subtitle="Last updated October 2026">
      <Section title="In short">
        <p>
          No accounts, no passwords, no ads or tracking. We store only the profile you give us, to match jobs to you.
        </p>
      </Section>

      <Section title="What is stored">
        <Bullets>
          <li>
            <b>Your profile:</b> skills, target roles, years of experience, preferred locations and startup types, and your first
            name if you add it.
          </li>
          <li>
            <b>Your tracking:</b> startups and jobs you save, application statuses and notes, and startups you pin.
          </li>
          <li>
            <b>Login cookie</b> (<code>sf_uid</code>): a random token, one-way hashed in the database, readable only by the
            server. Signing out deletes it.
          </li>
          <li>
            <b>Browser storage</b> on your device only: your theme, dashboard filters and whether you hid the getting-started
            checklist.
          </li>
          <li>
            <b>Telegram alerts</b>, only if you connect them: your Telegram chat id, your alert settings, and a record of which posts
            we sent you (so you never get the same one twice). Disconnecting or replying /stop removes the chat id.
          </li>
        </Bullets>
      </Section>

      <Section title="Live hiring posts">
        <p>
          The Live hiring page shows public hiring posts from X, Reddit and Hacker News. We store the post text, its link, the
          poster&apos;s public handle and any apply link or contact they included in the post, so you can open the original.
          These are posts, not verified job listings.
        </p>
      </Section>

      <Section title="Your resume">
        <p>
          Your PDF is read in memory to suggest skills and roles, then discarded. Only what you confirm is saved.
        </p>
      </Section>

      <Section title="Your private link">
        <p>
          Anyone with the link can open your profile. Getting a new one on My profile disables the old link.
        </p>
      </Section>

      <Section title="Rate limiting">
        <p>Your IP address is kept briefly in memory to limit how often requests can be made. It isn&apos;t written to the database.</p>
      </Section>

      <Section title="Where data is hosted">
        <p>The app runs on Render and the database on Neon, both in the United States.</p>
      </Section>

      <Section title="Company information">
        <p>
          Company details come from public sources such as YC pages. Emails are shown only when published on the company&apos;s own site.
        </p>
      </Section>

      <Section title="Deleting your data">
        <p>
          Signing out clears the cookie. To delete your profile and tracking, email{" "}
          <a href={`mailto:${CONTACT.email}`} className={textLink}>
            {CONTACT.email}
          </a>{" "}
          with your private link.
        </p>
      </Section>
    </InfoPage>
  );
}
