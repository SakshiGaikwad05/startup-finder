import posthog from "posthog-js";

// Analytics is off unless a project token is configured, so forks and local runs send nothing.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
if (token) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    defaults: "2026-08-30",
  });
}
