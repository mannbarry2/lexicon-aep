import { Link } from "wouter";
import { Helmet } from "react-helmet";
import { Layout } from "@/components/layout";
import { PageBand } from "@/components/page-band";

export default function NotFound() {
  return (
    <Layout>
      <Helmet>
        <title>Page not found | AEP Lexicon</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <PageBand narrow>
        <h1 className="text-[2rem] text-white md:text-5xl">Page not found</h1>
      </PageBand>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-lg">
          This page does not exist or has been removed.{" "}
          <Link href="/" className="text-primary">
            Browse all terms
          </Link>
        </p>
      </div>
    </Layout>
  );
}
