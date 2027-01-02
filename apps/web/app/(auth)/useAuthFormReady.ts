"use client";

import * as React from "react";

// SSR and the first hydration render must not permit native credential entry
// or submission. Enable the form only once its React handlers are installed.
export function useAuthFormReady(): boolean {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => { setReady(true); }, []);
  return ready;
}
