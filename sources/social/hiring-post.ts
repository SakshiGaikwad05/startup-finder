// Shared parsing for hiring posts found on social feeds (Reddit, X).
// A social post is free text, so we only keep a company name we can point to: an explicit
// "Company:" line, a "|" separated header, "at Foo", or the posting account itself.
// Anything ambiguous is dropped, because a wrong name would attach the job to the wrong startup.
import { SKILL_DICTIONARY } from "@/lib/matching/skills";
import { stripHtml } from "@/lib/text";

export interface HiringPostInput {
  title: string;
  body?: string;
  /** Reddit flair or similar, e.g. "Hiring", "For Hire". */
  flair?: string | null;
  /** Last resort company name (the X account posting it). Reddit passes nothing. */
  fallbackCompany?: string | null;
}

export interface ParsedHiringPost {
  company: string;
  title: string;
  location: string | null;
  salary: string | null;
  minExperience: string | null;
  employmentType: string | null;
  skills: string[];
}

const NOT_HIRING = /\b(for hire|hire me|looking for work|open to work|available for freelance|need a job|seeking (?:a )?(?:job|role|opportunit)|resume attached)\b/i;
const HIRING = /\b(hiring|hire|opening|openings|vacanc(?:y|ies)|position|role|opportunit(?:y|ies)|looking for|join (?:our|us|the team)|apply|internship|intern|job)\b/i;
const ROLE_WORDS = /\b(engineer|engineering|developer|designer|manager|analyst|scientist|architect|consultant|recruiter|marketer|marketing|sales|writer|editor|devops|sre|qa|tester|sde|product|data|ml|ai|full[- ]?stack|frontend|backend|mobile|android|ios|security|cloud|intern|lead|head|executive|associate|specialist|officer|coordinator|accountant|lawyer|support|customer success)\b/i;
/** Ends in a role noun → it is a job title, not a company name. */
const ROLE_NOUN = /\b(engineer|engineering|developer|designer|intern|internship|manager|analyst|scientist|architect|consultant|recruiter|writer|tester|sde|specialist|executive|coordinator|officer)\b/i;
const LOCATION = /\b(remote|hybrid|on[- ]?site|wfh|work from home|anywhere|worldwide|pune|mumbai|bombay|bengaluru|bangalore|hyderabad|delhi|ncr|gurugram|gurgaon|noida|chennai|kolkata|ahmedabad|jaipur|indore|kochi|india|usa|united states|uk|europe)\b/i;
const GENERIC = new Set([
  "hiring", "hire", "we are hiring", "now hiring", "urgent", "urgently hiring", "job", "jobs", "job opening",
  "opening", "openings", "opportunity", "opportunities", "position", "role", "apply", "apply now", "remote",
  "full time", "part time", "contract", "internship", "intern", "fresher", "freshers", "wfh", "work from home",
  "india", "pune", "mumbai", "bangalore", "bengaluru", "hyderabad", "delhi", "ncr", "gurgaon", "noida",
  "location", "salary", "looking for", "we're hiring", "we are looking for", "team", "startup",
]);

/** HTML → plain text, then collapse whitespace. */
function clean(s: string): string {
  return stripHtml(s).replace(/\s+/g, " ").trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Pulls leading "[Hiring] (Remote) [Full-time]" tags off a title; returns them plus the rest. */
export function leadingTags(s: string): { tags: string[]; rest: string } {
  const tags: string[] = [];
  let out = s.trim();
  for (;;) {
    const m = out.match(/^[\[\(\{]\s*([^\]\)\}]{1,40})\s*[\]\)\}]\s*[-–—:|]?\s*/);
    if (!m) break;
    tags.push(m[1].trim());
    out = out.slice(m[0].length);
  }
  return { tags, rest: out.trim() };
}

function splitSegments(s: string): string[] {
  return s
    .split(/\s*[|•·]\s*|\s+[-–—]\s+|\s*:\s*|\s+@\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** True when a segment is a company name rather than a role, place or generic word. */
function plausibleCompany(raw: string): string | null {
  let t = raw
    .trim()
    .replace(/^(company|organisation|organization|employer|startup)\s*[:\-–]\s*/i, "")
    .replace(/^[\s\-–—:|•·]+|[\s\-–—:|•·]+$/g, "");
  t = t.replace(/\s*\((?:remote|hybrid|on[- ]?site|[^)]{0,20})\)\s*$/i, "").trim();
  if (t.length < 2 || t.length > 50) return null;
  if (/https?:\/\/|www\.|@\w|#\w/.test(t)) return null;
  if (!/[a-z]/i.test(t)) return null;
  if (GENERIC.has(t.toLowerCase())) return null;
  if (ROLE_NOUN.test(t)) return null;
  if (LOCATION.test(t) && t.split(/\s+/).length <= 3) return null;
  if (t.split(/\s+/).length > 6) return null;
  if (/[.!?]$/.test(t)) return null;
  return t;
}

/** The hiring company named in a post, or null when the post doesn't clearly name one. */
export function companyFromPost(title: string, body = "", fallback?: string | null): string | null {
  const text = clean(title);
  const bodyText = clean(body).slice(0, 500);

  // 1. An explicit label wins: "Company: Acme".
  const labelled = `${text}\n${bodyText}`.match(/\b(?:company|organisation|organization|employer)\s*[:\-–]\s*([^\n|•:]{2,50})/i);
  if (labelled) {
    const raw = labelled[1].split(/\b(?:location|role|salary|apply|website|title|experience|qualifications?)\b/i)[0];
    const c = plausibleCompany(raw);
    if (c) return c;
  }

  // 2. "Backend Engineer at Acme" / "@Acme".
  for (const m of text.matchAll(/(?:\bat|\b@)\s+([A-Z][\w&.'’\-]*(?:\s+[A-Z][\w&.'’\-]*){0,3})/g)) {
    const c = plausibleCompany(m[1]);
    if (c) return c;
  }

  // 3. "Acme is hiring".
  const isHiring = text.match(/^([^|•\-–:]{2,50}?)\s+(?:is|are)\s+(?:hiring|looking for)/i);
  if (isHiring) {
    const c = plausibleCompany(isHiring[1]);
    if (c) return c;
  }

  // 4. Title segments: "[Hiring] Acme | Backend Engineer | Remote" → Acme.
  for (const seg of splitSegments(leadingTags(text).rest)) {
    const c = plausibleCompany(seg);
    if (c) return c;
  }

  // 5. First few segments of the body.
  for (const seg of splitSegments(bodyText).slice(0, 3)) {
    const c = plausibleCompany(seg);
    if (c) return c;
  }

  // 6. The account that posted it (X only).
  return fallback ? plausibleCompany(fallback) : null;
}

/** Location text from the post, phrased the way parseRemote expects it. */
export function locationFromPost(title: string, body = ""): string | null {
  const text = clean(`${title} ${body.slice(0, 600)}`);
  const remote = /\b(remote|wfh|work from home|anywhere|worldwide)\b/i.test(text);
  const hybrid = /\bhybrid\b/i.test(text);
  const onsite = /\bon[- ]?site\b/i.test(text);
  const cities = [
    ["Pune", /\bpune\b|\bpimpri\b|\bhinjewadi\b/i],
    ["Mumbai", /\bmumbai\b|\bbombay\b|\bnavi mumbai\b|\bthane\b/i],
    ["Bengaluru", /\bbengaluru\b|\bbangalore\b/i],
    ["Hyderabad", /\bhyderabad\b/i],
    ["Delhi NCR", /\bdelhi\b|\bgurugram\b|\bgurgaon\b|\bnoida\b/i],
    ["Chennai", /\bchennai\b/i],
    ["Kolkata", /\bkolkata\b/i],
    ["Ahmedabad", /\bahmedabad\b/i],
    ["Jaipur", /\bjaipur\b/i],
    ["Indore", /\bindore\b/i],
    ["Kochi", /\bkochi\b|\bcochin\b/i],
  ] as const;
  const city = cities.filter(([, re]) => re.test(text)).map(([name]) => name);
  const india = /\bindia\b/i.test(text) || /(?:^|[\s,(])IN(?:[\s,)]|$)/.test(text);

  let out: string | null = null;
  if (remote) out = india ? "Remote (India)" : "Remote";
  else if (city.length) out = city.join(", ");
  else if (india) out = "India";
  if (!out) return null;
  if (hybrid) out += " (Hybrid)";
  else if (onsite) out += " (Onsite)";
  return out;
}

function titleFromPost(title: string, company: string): string {
  const cleaned = leadingTags(clean(title)).rest;
  const withoutCompany = cleaned
    .replace(new RegExp(escapeRegExp(company), "gi"), " ")
    .replace(/^[\s\-–—:|•·]+|[\s\-–—:|•·]+$/g, "")
    .replace(/^(?:we(?:'| a)?re|we are|now|urgently)?\s*(?:hiring|looking for|seeking|need(?:ing)?)\s*(?:a|an|the)?\s*/i, "")
    .replace(/\s+(?:at|@|in|for)$/i, "")
    .trim();
  const segments = splitSegments(withoutCompany).filter((s) => ROLE_WORDS.test(s));
  let out = (segments[0] ?? withoutCompany ?? cleaned).trim();
  out = out.replace(/\s*\((?:remote|hybrid|on[- ]?site)[^)]*\)\s*$/i, "").trim();
  if (!out) out = cleaned || "Open role";
  return out.length > 120 ? `${out.slice(0, 117)}…` : out;
}

function salaryFromPost(text: string): string | null {
  const m = text.match(/[₹$€£]\s?\d[\d.,]*(?:\s*(?:k|lpa|lakhs?|lacs?|cr|crores?|mn|m|bn|billion|million))?(?:\s*(?:-|–|to)\s*[₹$€£]?\s?\d[\d.,]*(?:\s*(?:k|lpa|lakhs?|lacs?|cr|crores?|mn|m|bn|billion|million))?)?/i);
  return m ? m[0].trim() : null;
}

function experienceFromPost(text: string): string | null {
  const m = text.match(/\b(\d+(?:\s*[-–]\s*\d+)?\+?\s*(?:years?|yrs?)(?:\s*of experience)?)\b/i);
  return m ? m[1].trim() : null;
}

function employmentFromPost(text: string): string | null {
  if (/\bintern(ship)?\b/i.test(text)) return "Internship";
  if (/\bpart[- ]time\b/i.test(text)) return "Part-time";
  if (/\bcontract(?:ual|or)?\b|\bfreelance\b/i.test(text)) return "Contract";
  if (/\bfull[- ]time\b/i.test(text)) return "Full-time";
  return null;
}

function skillsFromPost(text: string): string[] {
  return Object.entries(SKILL_DICTIONARY)
    .filter(([, re]) => re.test(text))
    .map(([name]) => name);
}

export function looksLikeHiring(title: string, body = "", flair?: string | null): boolean {
  const text = clean(`${title} ${flair ?? ""}`);
  if (NOT_HIRING.test(text)) return false;
  if (/\b(hiring|now hiring|we'?re hiring|open role|open position|vacancy|internship)\b/i.test(text)) return true;
  if (flair && /hiring|job|opening|vacancy|intern/i.test(flair)) return true;
  // A role word plus an apply/contact signal in the body.
  return ROLE_WORDS.test(title) && (HIRING.test(text) || /\b(apply|dm|email|send (?:your )?resume|contact)\b/i.test(body));
}

/** A hiring post → the fields we store, or null when it isn't a usable hiring post. */
export function parseHiringPost(input: HiringPostInput): ParsedHiringPost | null {
  const { title, body = "", flair, fallbackCompany } = input;
  if (!title.trim() || !looksLikeHiring(title, body, flair)) return null;
  const company = companyFromPost(title, body, fallbackCompany);
  if (!company) return null;
  const text = clean(`${title} ${body}`);
  return {
    company,
    title: titleFromPost(title, company),
    location: locationFromPost(title, body),
    salary: salaryFromPost(text),
    minExperience: experienceFromPost(text),
    employmentType: employmentFromPost(`${title} ${flair ?? ""}`),
    skills: skillsFromPost(text),
  };
}
