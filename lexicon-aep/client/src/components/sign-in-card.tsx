import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { FaGoogle } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { plainText } from "@shared/seo";

interface SignInCardProps {
  definition: string;
  /** The page's own address, for readers who need to open it in another browser. */
  url: string;
}

/** Shown in place of a definition once the free terms have been read. */
export function SignInCard({ definition, url }: SignInCardProps) {
  const { signIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const inApp = isInAppBrowser();

  // Never more than half, so that a short definition is not given away in full
  const text = plainText(definition);
  const preview = text.slice(0, Math.min(150, Math.floor(text.length / 2))).replace(/\s+\S*$/, "");

  const handleSignIn = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await signIn();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const openElsewhere = (
    <>
      <p className="mt-5 break-all rounded-lg border border-border bg-white px-4 py-3 text-base">{url}</p>
      <Button
        onClick={handleCopy}
        className="mt-4 h-12 w-full bg-ink px-6 text-base font-bold text-white hover:bg-panel sm:w-auto"
      >
        {copied ? <Check className="mr-2 h-5 w-5" /> : <Copy className="mr-2 h-5 w-5" />}
        {copied ? "Link copied" : "Copy link"}
      </Button>
    </>
  );

  return (
    <div>
      {preview && (
        <p
          aria-hidden="true"
          className="select-none text-lg leading-relaxed [-webkit-mask-image:linear-gradient(#000,transparent)] [mask-image:linear-gradient(#000,transparent)]"
        >
          {preview}&hellip;
        </p>
      )}
      <section aria-labelledby="sign-in-heading" className="mt-4 rounded-[10px] border border-border bg-muted p-6 sm:p-8">
        <h2 id="sign-in-heading" className="text-2xl">
          Sign in to keep reading
        </h2>
        {inApp ? (
          <>
            <p className="mt-3 text-lg">
              You have read five terms. Access to the rest is free with a Google account. Google sign-in
              needs a full browser, so please open this page in Chrome or Safari.
            </p>
            {openElsewhere}
          </>
        ) : (
          <>
            <p className="mt-3 text-lg">
              You have read five terms. Sign in with a Google account for free access to the rest of the
              Lexicon.
            </p>
            <Button
              onClick={handleSignIn}
              disabled={busy}
              className="mt-5 h-12 w-full bg-ink px-6 text-base font-bold text-white hover:bg-panel sm:w-auto"
            >
              {busy ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <FaGoogle className="mr-2 h-5 w-5" />}
              {busy ? "Signing in" : "Sign in with Google"}
            </Button>
            {failed && (
              <div role="alert">
                <p className="mt-4 text-base">
                  Sign-in was not completed. Please allow pop-ups for this site and try again, or open this
                  page in another browser.
                </p>
                {openElsewhere}
              </div>
            )}
          </>
        )}
        <p className="mt-5 text-base text-muted-foreground">
          Your name and email address are kept with your account. See the{" "}
          <a href="/privacy" className="font-semibold underline">
            privacy policy
          </a>
          .
        </p>
      </section>
    </div>
  );
}
