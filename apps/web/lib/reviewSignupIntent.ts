export const REVIEW_DEMO_SIGNUP_HREF = "/register?intent=review-demo";

/** A fixed in-app choice, not a return URL or redirect target. */
export function isReviewDemoSignup(search: string): boolean {
  const values = new URLSearchParams(search).getAll("intent");
  return values.length === 1 && values[0] === "review-demo";
}

export type WelcomePath = "/current" | "/roadmap" | "/change-impact" | "/dashboard";

export function welcomePaths(demoArrival: boolean): readonly WelcomePath[] {
  return demoArrival
    ? ["/change-impact", "/current", "/roadmap", "/dashboard"]
    : ["/current", "/roadmap", "/change-impact", "/dashboard"];
}
