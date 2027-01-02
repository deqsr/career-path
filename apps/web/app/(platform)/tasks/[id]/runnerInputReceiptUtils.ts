export type RunnerInputReceipt = {
  submitted_code_sha256: string;
  submitted_stdin_sha256: string;
  runner_response_received: boolean;
};

export type InputIdentity = "match" | "mismatch" | "unavailable";

export function isRunnerInputReceipt(value: unknown): value is RunnerInputReceipt {
  if (!value || typeof value !== "object") return false;
  const receipt = value as Partial<RunnerInputReceipt>;
  const digest = (hash: unknown) => typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash);
  return digest(receipt.submitted_code_sha256) && digest(receipt.submitted_stdin_sha256) &&
    typeof receipt.runner_response_received === "boolean";
}

export async function verifyRunnerInput(
  receipt: unknown, code: string, stdin: string,
  subtle: SubtleCrypto | null = globalThis.crypto?.subtle ?? null,
): Promise<InputIdentity> {
  if (!isRunnerInputReceipt(receipt) || !subtle) return "unavailable";
  // TextEncoder substitutes invalid UTF-16; the server rejects non-UTF-8 input.
  // Do not accidentally label a replacement encoding as exact.
  const wellFormed = (text: string) => {
    for (let index = 0; index < text.length; index++) {
      const unit = text.charCodeAt(index);
      if (unit >= 0xd800 && unit <= 0xdbff) {
        const next = text.charCodeAt(++index);
        if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      } else if (unit >= 0xdc00 && unit <= 0xdfff) return false;
    }
    return true;
  };
  if (!wellFormed(code) || !wellFormed(stdin)) return "unavailable";
  try {
    const digest = async (text: string) => {
      const bytes = new TextEncoder().encode(text);
      const hash = await subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, "0")).join("");
    };
    const [codeDigest, stdinDigest] = await Promise.all([digest(code), digest(stdin)]);
    return codeDigest === receipt.submitted_code_sha256 &&
      stdinDigest === receipt.submitted_stdin_sha256 ? "match" : "mismatch";
  } catch {
    return "unavailable";
  }
}
