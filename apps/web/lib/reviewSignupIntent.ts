export const REVIEW_DEMO_SIGNUP_HREF = "/register?intent=review-demo";
const REVIEW_DEMO_LOGIN_HREF = "/login?intent=review-demo";

/** A fixed in-app choice, not a return URL or redirect target. */
export function isReviewDemoSignup(search: string): boolean {
  const values = new URLSearchParams(search).getAll("intent");
  return values.length === 1 && values[0] === "review-demo";
}

/** Carry only the known practice intent between auth forms; never forward a return URL. */
export function reviewAuthHref(path: "/register" | "/login", search: string): string {
  if (!isReviewDemoSignup(search)) return path;
  return path === "/register" ? REVIEW_DEMO_SIGNUP_HREF : REVIEW_DEMO_LOGIN_HREF;
}

export function reviewSignInDestination(search: string): "/change-impact" | "/dashboard" {
  return isReviewDemoSignup(search) ? "/change-impact" : "/dashboard";
}

export type WelcomePath = "/current" | "/roadmap" | "/change-impact" | "/dashboard";

export function welcomePaths(demoArrival: boolean): readonly WelcomePath[] {
  return demoArrival
    ? ["/change-impact", "/current", "/roadmap", "/dashboard"]
    : ["/current", "/roadmap", "/change-impact", "/dashboard"];
}
