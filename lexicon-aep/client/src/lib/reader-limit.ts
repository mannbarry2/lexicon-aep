import { useEffect, useLayoutEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { FREE_TERMS, READER_KEY, READ_KEY, SIGNED_IN_KEY } from "@shared/reader-limit";

// Used when the browser does not allow storage, so the count then lasts for one visit
let memory: string[] = [];
let joinedThisVisit = false;

function termsRead(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(READ_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return memory;
  }
}

function remember(slug: string) {
  const read = termsRead();
  if (read.includes(slug)) return;
  memory = [...read, slug];
  try {
    localStorage.setItem(READ_KEY, JSON.stringify(memory));
  } catch {
    // Kept in memory instead
  }
}

function rememberSignIn(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(SIGNED_IN_KEY, "1");
    else localStorage.removeItem(SIGNED_IN_KEY);
  } catch {
    // Only used to avoid a short wait on the next visit
  }
}

function hasJoined(): boolean {
  try {
    return joinedThisVisit || localStorage.getItem(READER_KEY) === "1";
  } catch {
    return joinedThisVisit;
  }
}

/**
 * Five terms are free, then the reader is asked for an email address or to sign in. Terms already read stay open.
 * The count lives in the browser, so search engines always see every definition.
 */
export function useReaderLimit(slug: string | undefined) {
  const { isLoggedIn, isLoading } = useAuth();
  const [joined, setJoined] = useState(hasJoined);
  const read = termsRead();
  const withinLimit = !slug || read.includes(slug) || read.length < FREE_TERMS;
  const known = isLoggedIn || joined;
  const locked = !known && !withinLimit;

  // The page's first script may have hidden the text. From here on, this app decides.
  useLayoutEffect(() => document.documentElement.classList.remove("over-limit"), []);

  useEffect(() => {
    if (!isLoading) rememberSignIn(isLoggedIn);
  }, [isLoading, isLoggedIn]);

  useEffect(() => {
    if (slug && !isLoading && !known && withinLimit) remember(slug);
  }, [slug, isLoading, known, withinLimit]);

  const join = () => {
    joinedThisVisit = true;
    try {
      localStorage.setItem(READER_KEY, "1");
    } catch {
      // Kept for this visit only
    }
    setJoined(true);
  };

  return {
    /** The reader has used the free terms and is not signed in. */
    locked: locked && !isLoading,
    /** Over the limit, but not yet known whether the reader is signed in. */
    checking: locked && isLoading,
    /** Which free term this is, from 1 to 5. */
    position: slug ? (read.includes(slug) ? read.indexOf(slug) : read.length) + 1 : 0,
    /** The reader is signed in or has given an email address. */
    known,
    isLoading,
    join,
  };
}
