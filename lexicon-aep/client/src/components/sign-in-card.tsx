import { FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { FaGoogle } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { plainText } from "@shared/seo";
import { track } from "@/lib/data-layer";

interface SignInCardProps {
  definition: string;
  /** Called once the email address is saved. */
  onJoined: () => void;
}

/** Shown in place of a definition once the free terms have been read. */
export function SignInCard({ definition, onJoined }: SignInCardProps) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState("");

  // Never more than half, so that a short definition is not given away in full
  const text = plainText(definition);
  const preview = text.slice(0, Math.min(150, Math.floor(text.length / 2))).replace(/\s+\S*$/, "");

  const handleEmail = async (event: FormEvent) => {
    event.preventDefault();
    setBusy("email");
    setError("");
    try {
      const response = await fetch("/api/readers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (response.ok) {
        onJoined();
        track("sign_up", { method: "email" });
        return;
      }
      const answer = await response.json().catch(() => null);
      setError(answer?.message ?? "Please try again");
    } catch {
      setError("There is no connection. Please try again");
    }
    setBusy(null);
  };

  const handleGoogle = async () => {
    setBusy("google");
    setError("");
    try {
      await signIn();
    } catch {
      setError("Google sign-in was not completed. You can use your email address instead");
      setBusy(null);
    }
  };

  return (
    <div>
      {/* A few words alone would only look like a fault */}
      {preview.length >= 40 && (
        <p
          aria-hidden="true"
          className="select-none text-lg leading-relaxed [-webkit-mask-image:linear-gradient(#000,transparent)] [mask-image:linear-gradient(#000,transparent)]"
        >
          {preview}&hellip;
        </p>
      )}
      <section aria-labelledby="sign-in-heading" className="mt-4 rounded-[10px] border border-border bg-muted p-6 sm:p-8">
        <h2 id="sign-in-heading" className="text-2xl">
          Continue reading, free of charge
        </h2>
        <p className="mt-3 text-lg">
          You have read five terms. Enter your email address to open the rest of the Lexicon. No password is
          needed.
        </p>
        <form onSubmit={handleEmail} className="mt-5">
          <Label htmlFor="reader-email" className="text-base font-semibold">
            Email address
          </Label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <Input
              id="reader-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? "reader-error" : undefined}
              className="h-12 bg-white text-base sm:max-w-sm md:text-base"
            />
            <Button
              type="submit"
              disabled={busy !== null}
              className="h-12 bg-ink px-6 text-base font-bold text-white hover:bg-panel"
            >
              {busy === "email" && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
              Continue
            </Button>
          </div>
          {error && (
            <p id="reader-error" role="alert" className="mt-3 text-base font-semibold text-destructive">
              {error}.
            </p>
          )}
        </form>
        {/* Google does not allow its sign-in inside apps such as LinkedIn */}
        {!isInAppBrowser() && (
          <p className="mt-4 text-base">
            Or{" "}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy !== null}
              className="inline-flex min-h-[44px] items-center font-bold text-primary underline underline-offset-4 hover:text-foreground"
            >
              <FaGoogle className="mr-2 h-4 w-4" aria-hidden="true" />
              sign in with Google
            </button>
          </p>
        )}
        <p className="mt-4 text-base text-muted-foreground">
          Your email address is kept to show who uses the Lexicon. See the{" "}
          <a href="/privacy" className="font-semibold underline">
            privacy policy
          </a>
          .
        </p>
      </section>
    </div>
  );
}
