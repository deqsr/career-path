import { compareTaskCode, type CodeDiff } from "./computeTaskCodeDiff";

export const MAX_CANDIDATE_LENGTH = 60_000;
export type CandidatePreview = { base: string; candidate: string; diff: CodeDiff };
export type CandidateRestore = { before: string; after: string };

export function reviewTaskCandidate(base: string, candidate: string): CandidatePreview {
  return {
    base, candidate,
    diff: candidate.length > MAX_CANDIDATE_LENGTH ? { kind: "too-large" } : compareTaskCode(base, candidate),
  };
}

export function isCurrentCandidate(preview: CandidatePreview | null, code: string, candidate: string): preview is CandidatePreview {
  return Boolean(preview && preview.base === code && preview.candidate === candidate && preview.diff.kind === "changed");
}

export function canRestoreCandidate(restore: CandidateRestore | null, code: string): restore is CandidateRestore {
  return Boolean(restore && restore.after === code && restore.before !== restore.after);
}
