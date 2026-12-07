import type { Metadata } from "next";
import { MarketingNav } from "@/components/MarketingNav";
import { Footer } from "@/components/Footer";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://startup-finder.sakshii.tech";

const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Daily Startup Finder",
  url: SITE,
  description: "A free daily shortlist of startups hiring for your skills, with the reason for every match.",
  founder: { "@type": "Person", name: "Sakshi Gaikwad", url: "https://www.sakshii.tech" },
  contactPoint: {
    "@type": "ContactPoint",
    email: "sakshig1606@gmail.com",
    contactType: "customer support",
    availableLanguage: ["English"],
  },
  sameAs: ["https://github.com/SakshiGaikwad05/startup-finder", "https://www.sakshii.tech"],
};

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Daily Startup Finder",
  url: SITE,
  description: "Find startups hiring for your skills, matched to your profile, with the reason for every match.",
  inLanguage: "en",
  speakable: { "@type": "SpeakableSpecification", cssSelector: ["h1", ".landing-lede"] },
  publisher: { "@type": "Organization", name: "Daily Startup Finder" },
};

const software = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Daily Startup Finder",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  url: SITE,
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  description: "Find startups hiring for your skills, matched to your resume, with the reason for every match.",
  featureList: [
    "Match score out of 100, split into role, skills, location and experience",
    "Verified openings only, read from public job boards and company careers pages",
    "Funding with amount, round, announcement date and source",
    "Headquarters country with evidence and confidence",
    "No sign-up, profile saved in the browser with a private link",
  ],
};

const howTo = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How Daily Startup Finder works",
  description: "Three steps to get a daily shortlist of startups hiring for your profile.",
  step: [
    { "@type": "HowToStep", position: 1, name: "Tell us what you do", text: "Upload a resume PDF or type your skills. Add target roles, locations and preferred startup types." },
    { "@type": "HowToStep", position: 2, name: "We run the daily search", text: "One shared search pulls from YC's directory, funding news, remote job boards and public careers pages, then deduplicates, dates and verifies results." },
    { "@type": "HowToStep", position: 3, name: "Get a shortlist with reasons", text: "See the fit score and the evidence behind it. Save startups, track applications and keep your profile on another device with a private link." },
  ],
};

export const metadata: Metadata = {
  title: "Daily Startup Finder: Startups Hiring for People Like You",
  description: "Add your skills once. Every day we scan funding news and public job boards, then show you startups hiring for your profile and exactly why each one fits. No sign-up, free to use.",
  keywords: [
    "startup jobs India",
    "startups hiring",
    "funded startups jobs",
    "remote jobs India",
    "Pune startup jobs",
    "YC jobs",
    "match score jobs",
    "startup job matching",
    "verified startup openings",
  ],
  category: "Career",
  creator: "Sakshi Gaikwad",
  publisher: "Daily Startup Finder",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "Daily Startup Finder",
    title: "Daily Startup Finder: Startups Hiring for People Like You",
    description: "A daily shortlist with verified openings and the reason for every match.",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: "Daily Startup Finder", description: "Startups hiring for people like you, with the reason for every match." },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([organization, website, software, howTo]) }} />
      <noscript>
        <style>{`.reveal{opacity:1 !important;transform:none !important}`}</style>
      </noscript>
      <div className="grain" />
      <MarketingNav />
      <main id="main">{children}</main>
      <Footer hasTabBar={false} />
    </>
  );
}
