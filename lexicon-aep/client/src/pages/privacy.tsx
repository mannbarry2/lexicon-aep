import { Layout } from "@/components/layout";
import { PageBand } from "@/components/page-band";

const storage = [
  {
    name: "bm_notice",
    kind: "Cookie",
    purpose: "Remembers that you have closed the cookie notice.",
    length: "6 months",
    provider: "This site",
  },
  {
    name: "lexicon-terms-read",
    kind: "Local storage",
    purpose: "Counts the terms read before an email address is needed.",
    length: "Until you clear your browser data",
    provider: "This site",
  },
  {
    name: "lexicon-reader",
    kind: "Local storage",
    purpose: "Notes that you have given an email address, so that you are not asked again.",
    length: "Until you clear your browser data",
    provider: "This site",
  },
  {
    name: "lexicon-signed-in",
    kind: "Local storage",
    purpose: "Notes that you are signed in, so that pages open without a delay.",
    length: "Until you sign out",
    provider: "This site",
  },
  {
    name: "firebaseLocalStorageDb, firebase-heartbeat-database",
    kind: "Browser database",
    purpose: "Keeps you signed in.",
    length: "Until you clear your browser data",
    provider: "Google Firebase",
  },
  {
    name: "_ga, _ga_603E69PNCL",
    kind: "Cookie",
    purpose: "Tells visits apart, so that visits and page views can be counted.",
    length: "Up to 2 years",
    provider: "Google Analytics",
  },
  {
    name: "kndctr_ and AMCV_ cookies",
    kind: "Cookie",
    purpose: "Tells visits apart, so that visits and page views can be counted. Set if Adobe's measurement is active.",
    length: "Up to 2 years",
    provider: "Adobe Experience Platform",
  },
];

const h2 = "mt-12 mb-3 text-2xl";
const p = "mb-4 text-lg leading-relaxed";
const ul = "mb-4 list-disc space-y-2 pl-6 text-lg leading-relaxed";

export default function Privacy() {
  return (
    <Layout>
      <PageBand narrow>
        <h1 className="text-[2rem] text-white md:text-5xl">Privacy policy</h1>
      </PageBand>
      <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6 lg:px-8">
        <p className="mb-4 text-base text-muted-foreground">Last updated: 1 January 2027</p>
        <p className={p}>
          This policy explains what personal data the AEP Lexicon collects, why, and the choices you have.
        </p>

        <h2 className={h2}>Who is responsible</h2>
        <p className={p}>
          The AEP Lexicon is run by Barry Mann, London, United Kingdom, who is the controller of your personal
          data. To ask a question or make a request, please send a message through{" "}
          <a className="font-semibold underline" href="https://www.linkedin.com/in/barrymann/">
            LinkedIn
          </a>
          .
        </p>

        <h2 className={h2}>What is collected, and why</h2>
        <ul className={ul}>
          <li>
            <strong>Your email address or account.</strong> You can read five terms without giving any details. To
            read more, you can enter your email address or sign in with Google. Google then passes on your name,
            email address and profile picture. Your details are kept with the date you joined. They are used to give
            you access and to understand who uses the Lexicon. The legal basis is legitimate interests.
          </li>
          <li>
            <strong>Votes.</strong> Only the totals are kept. A vote is not linked to you or your account.
          </li>
          <li>
            <strong>Technical records.</strong> The hosting service records IP addresses, browser types and the
            pages requested. They are used to keep the site secure and working. The legal basis is legitimate
            interests.
          </li>
          <li>
            <strong>Analytics.</strong> Google Analytics and Adobe Experience Platform measure visits, the pages
            read, searches, and clicks on links and share buttons. They run on every visit. Names and email
            addresses are not sent to them. The legal basis is legitimate interests.
          </li>
        </ul>
        <p className={p}>
          Your email address is not sold or passed on for marketing. You will not be sent marketing email unless
          you have agreed to it separately.
        </p>

        <h2 className={h2}>Who processes the data</h2>
        <ul className={ul}>
          <li>Google: sign-in, hosting, image storage and analytics.</li>
          <li>Adobe: analytics.</li>
          <li>Neon: the database that holds email addresses, terms and vote totals.</li>
        </ul>
        <p className={p}>
          These companies may process data outside the United Kingdom, including in the United States, under the
          safeguards in their data processing terms.
        </p>

        <h2 className={h2}>How long it is kept</h2>
        <ul className={ul}>
          <li>Your email address and name: until you ask for them to be deleted.</li>
          <li>Analytics data about individual visits: up to 14 months.</li>
        </ul>

        <h2 className={h2} id="cookies">
          Cookies and similar storage
        </h2>
        <p className={p}>
          Cookies are set when you visit. You can delete or block them in your browser settings. To stop Google
          Analytics on every website, you can also install the{" "}
          <a className="font-semibold underline" href="https://tools.google.com/dlpage/gaoptout">
            Google Analytics opt-out add-on
          </a>
          .
        </p>
        <dl className="divide-y divide-border rounded-[10px] border border-border">
          {storage.map((item) => (
            <div key={item.name} className="grid gap-x-8 gap-y-1 p-5 md:grid-cols-[17rem_1fr]">
              <dt className="break-words font-mono text-[15px] font-medium">{item.name}</dt>
              <dd className="text-base">
                {item.purpose}
                <span className="mt-1 block text-muted-foreground">
                  {item.kind}. {item.provider}. {item.length}.
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <h2 className={h2}>Your rights</h2>
        <p className={p}>
          You can ask for a copy of your data, ask for it to be corrected or deleted, object to its use, ask for its
          use to be limited, or ask for it in a portable form. If you are not satisfied with the response, you can
          complain to the{" "}
          <a className="font-semibold underline" href="https://ico.org.uk/make-a-complaint/">
            Information Commissioner's Office
          </a>
          .
        </p>

        <h2 className={h2}>Changes to this policy</h2>
        <p className={p}>Any changes will be published on this page with a new date.</p>
      </div>
    </Layout>
  );
}
