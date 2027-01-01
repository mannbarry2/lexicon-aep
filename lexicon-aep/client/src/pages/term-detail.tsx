import { useQuery } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { TermWithMetadata } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { PageBand, SpeakTag } from "@/components/page-band";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { cleanHtml } from "@/lib/clean-html";
import { track } from "@/lib/data-layer";
import { usePageView } from "@/hooks/use-page-view";
import { format } from "date-fns";
import { ThumbsUp, ThumbsDown, Edit, ArrowLeft, ArrowRight, History } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { useReaderLimit } from "@/lib/reader-limit";
import { SignInCard } from "@/components/sign-in-card";
import { FREE_TERMS } from "@shared/reader-limit";
import { TermImages } from "@/components/term-images";
import { ShareButtons } from "@/components/share-buttons";
import { Helmet } from 'react-helmet';
import { SITE_NAME, SITE_URL, SOCIAL_IMAGE, isPlaceholder, plainText, termDescription, termTitle } from "@shared/seo";

export default function TermDetail() {
  const [slugMatch, slugParams] = useRoute("/term/:slug");
  const [idMatch, idParams] = useRoute("/term/id/:id");
  const [, setLocation] = useLocation();
  const { isAdmin, isLoggedIn } = useAuth();
  const { toast } = useToast();
  const [upvoteAnimation, setUpvoteAnimation] = useState(false);
  const [downvoteAnimation, setDownvoteAnimation] = useState(false);
  const [localUpvotes, setLocalUpvotes] = useState<number | null>(null);
  const [localDownvotes, setLocalDownvotes] = useState<number | null>(null);
  const [isLinkedInBrowser, setIsLinkedInBrowser] = useState(false);
  
  // Detect LinkedIn browser once component mounts
  useEffect(() => {
    setIsLinkedInBrowser(isInAppBrowser());
  }, []);

  // Determine if we're using a slug or ID
  const isSlugRoute = slugMatch && !idMatch;
  const isIdRoute = !slugMatch && idMatch;

  // Use the appropriate API endpoint
  const apiEndpoint = isSlugRoute 
    ? `/api/terms/slug/${slugParams?.slug}`
    : isIdRoute
      ? `/api/terms/${idParams?.id}`
      : null;

  // Fetch term details
  const { data: term, isLoading, isError } = useQuery<TermWithMetadata>({
    queryKey: [apiEndpoint],
    enabled: !!apiEndpoint,
  });

  // An entry with no definition yet does not count as one of the free terms
  const limit = useReaderLimit(term && !isPlaceholder(term) ? term.slug : undefined);

  usePageView(term?.slug ?? (isError ? `missing:${apiEndpoint}` : undefined), () =>
    term
      ? {
          type: "term",
          title: termTitle(term.name),
          term: {
            id: term.id,
            slug: term.slug,
            name: term.name.trim(),
            status: term.isLegacy ? "legacy" : "current",
            category: term.categories[0]?.name,
            categories: term.categories.map((category) => category.name),
            word_count: plainText(term.definition).split(" ").filter(Boolean).length,
            image_count: term.images?.length ?? 0,
            has_definition: !isPlaceholder(term),
            last_updated: String(term.updatedAt).slice(0, 10),
            access: limit.known ? "full" : limit.locked || limit.checking ? "locked" : "free",
          },
        }
      : { type: "not_found", title: `Term not found | ${SITE_NAME}` },
  );

  // Initialize local vote counts from term data when it loads
  useEffect(() => {
    if (term) {
      setLocalUpvotes(term.upvotes);
      setLocalDownvotes(term.downvotes);
    }
  }, [term]);

  // Handle voting
  const handleVote = async (isUpvote: boolean) => {
    if (!term) return;
    
    try {
      if (isUpvote) {
        setUpvoteAnimation(true);
        setTimeout(() => setUpvoteAnimation(false), 500);
      } else {
        setDownvoteAnimation(true);
        setTimeout(() => setDownvoteAnimation(false), 500);
      }
      
      const responseData = await apiRequest("POST", "/api/votes", {
        termId: term.id,
        isUpvote,
      });
      track("vote", { content_type: "term", content_id: term.slug, item_id: term.slug, vote_type: isUpvote ? "up" : "down" });
      
      // Update local vote counts from the server response
      if (responseData && typeof responseData === 'object') {
        const { termUpvotes, termDownvotes } = responseData as any;
        if (typeof termUpvotes === 'number' && typeof termDownvotes === 'number') {
          setLocalUpvotes(termUpvotes);
          setLocalDownvotes(termDownvotes);
        }
      }

      // Invalidate all relevant queries to refresh vote counts everywhere
      queryClient.invalidateQueries({ queryKey: [apiEndpoint] });
      queryClient.invalidateQueries({ queryKey: ["/api/terms"] });
      queryClient.invalidateQueries({ queryKey: [`/api/terms/${term.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/terms/slug/${term.slug}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/terms/by-category"] });
      queryClient.invalidateQueries({ queryKey: ["/api/terms/by-ids"] });
    } catch (error) {
      console.error("Error voting:", error);
      toast({
        title: "Error",
        description: "Failed to register your vote. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handle edit button
  const handleEdit = () => {
    if (!term) return;
    setLocation(`/edit-meaning?term=${term.id}`);
  };

  // A failed refresh must not replace a page that is already showing
  if (isError && !term) {
    return (
      <Layout>
        <Helmet>
          <title>{`Term not found | ${SITE_NAME}`}</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <div className="py-10">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-2xl font-bold text-foreground">Term not found</h1>
            <p className="mt-2 text-muted-foreground">The term you're looking for doesn't exist or has been removed.</p>
            <Button
              onClick={() => setLocation("/")}
              className="mt-4"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Browse all terms
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  if (isLoading || !term) {
    return (
      <Layout>
        <div className="py-6">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-6">
              <Button
                variant="outline"
                onClick={() => window.history.back()}
                className="bg-ink text-white hover:bg-panel border-0"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            </div>
            
            <div className="bg-white border border-border rounded-[10px] overflow-hidden">
              <div className="p-6">
                <div className="flex justify-between items-start">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-6 w-24" />
                </div>
                <Skeleton className="h-6 w-full mt-4" />
                <Skeleton className="h-24 w-full mt-4" />
                <div className="mt-6">
                  <Skeleton className="h-4 w-32" />
                  <div className="flex gap-2 mt-2">
                    <Skeleton className="h-6 w-16" />
                    <Skeleton className="h-6 w-20" />
                    <Skeleton className="h-6 w-24" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  const canonicalUrl = `${SITE_URL}/term/${term.slug}`;
  const firstImage = term.images?.[0];
  const termImageUrl =
    firstImage?.firebaseUrl ||
    (firstImage?.filename ? `${SITE_URL}/uploads/${firstImage.filename}` : SOCIAL_IMAGE);
  const title = termTitle(term.name);
  const description = termDescription(term);

  return (
    <Layout>
      {/* The server sends the same tags for robots that do not run scripts (server/seo-render.ts) */}
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonicalUrl} />
        {isPlaceholder(term) && <meta name="robots" content="noindex" />}
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={termImageUrl} />
        <meta property="og:image:alt" content={title} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={termImageUrl} />
        <meta name="format-detection" content="telephone=no" />
      </Helmet>
      <PageBand narrow>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mb-4 inline-flex min-h-[44px] items-center font-semibold text-turquoise hover:text-white"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </button>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <h1 className="break-words text-[2rem] text-white md:text-5xl">{term.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <SpeakTag legacy={term.isLegacy} />
              {term.categories.length > 0 && (
                <span className="text-lg text-mist">
                  {term.categories.map((category) => category.name).join(", ")}
                </span>
              )}
            </div>
          </div>
          {isAdmin && (
            <Button
              className="h-11 bg-panel text-white hover:bg-line border-0"
              size="sm"
              onClick={handleEdit}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit Term
            </Button>
          )}
        </div>
      </PageBand>
      <div className="pb-2 pt-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div>
            <div>
              <div>
                {limit.locked ? (
                  <SignInCard definition={term.definition} onJoined={limit.join} />
                ) : limit.checking ? (
                  <div className="space-y-3" aria-busy="true">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-2/3" />
                  </div>
                ) : (
                <div className={cn(
                  "prose prose-lg max-w-none",
                  isLinkedInBrowser && "text-base"
                )}>
                  {isLinkedInBrowser && (
                    <div className="mb-4 px-2 py-1 text-xs text-muted-foreground bg-muted rounded-md border border-border">
                      {/iphone|ipad|ipod/i.test(navigator.userAgent) 
                        ? "You're viewing on iOS. For best experience, tap the '...' and select 'Open in Safari'."
                        : "You're viewing in LinkedIn browser. For best experience, open in your device's browser."}
                    </div>
                  )}
                  <div 
                    className={cn(
                      "term-definition text-foreground",
                      isLinkedInBrowser && "leading-relaxed space-y-4"
                    )}
                    dangerouslySetInnerHTML={{ 
                      __html: cleanHtml(isLinkedInBrowser 
                        ? term.definition
                            // Replace emoji images with text alternatives
                            .replace(/<img[^>]*class="emoji"[^>]*alt="([^"]*)"[^>]*>/g, "$1")
                            // Add extra spacing to list items
                            .replace(/<li>/g, '<li style="margin-bottom: 8px;">')
                            // Improve sandwich term highlighting
                            .replace(/<span[^>]*class="sandwich"[^>]*>([^<]*)<\/span>/g, 
                              '<span style="background-color: #FFEB3B; padding: 2px 4px; border-radius: 3px; font-weight: 500;">$1</span>')
                            // Specifically handle "Rule Sandwich" highlighting
                            .replace(/([Tt]he\s+[Rr]ule\s+[Ss]andwich)/g, 
                              '<span style="background-color: #FFEB3B; padding: 2px 4px; border-radius: 3px; font-weight: 500; display: inline-block; margin: 0 1px;">$1</span>')
                            // Improve iOS formatting for paragraphs
                            .replace(/<p>/g, '<p style="margin-bottom: 1em; line-height: 1.6;">')
                            // Force proper newlines for iOS
                            .replace(/<br>/g, '<br style="display: block; content: \'\'; margin-top: 0.5em;">')
                        : term.definition)
                    }}
                  />
                </div>
                )}
                {!limit.isLoading && !limit.known && !limit.locked && limit.position >= FREE_TERMS - 1 && (
                  <p className="mt-8 rounded-[10px] bg-muted px-5 py-4 text-base">
                    This is term {limit.position} of {FREE_TERMS} that you can read without signing in.
                  </p>
                )}
              </div>
              
              {/* Current/Legacy references */}
              {term.isLegacy && term.currentTerm && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-border bg-muted p-6">
                  <div>
                    <p className="text-base text-muted-foreground">Current name</p>
                    <p className="font-display text-2xl font-bold">{term.currentTerm.name}</p>
                  </div>
                  <a
                    href={`/term/${term.currentTerm.slug}`}
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-ink px-5 py-2.5 font-bold text-white hover:bg-panel hover:text-white"
                    onClick={(e) => {
                      e.preventDefault();
                      setLocation(`/term/${term.currentTerm!.slug}`);
                    }}
                  >
                    See the current term
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </div>
              )}

              {!term.isLegacy && term.legacyNames && term.legacyNames.length > 0 && (
                <div className="mt-8 rounded-[10px] border border-border bg-muted p-6">
                  <p className="text-base text-muted-foreground">Previously known as</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {term.legacyNames.map((legacy) => (
                      <a
                        key={legacy.id}
                        href={`/term/${legacy.slug}`}
                        className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-white px-4 py-2 font-semibold text-foreground hover:text-primary"
                        onClick={(e) => {
                          e.preventDefault();
                          setLocation(`/term/${legacy.slug}`);
                        }}
                      >
                        {legacy.name}
                        <History className="ml-2 h-4 w-4" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Images section */}
              {term.images && !limit.locked && !limit.checking && (
                <TermImages
                  termId={term.id}
                  images={term.images || []}
                  isAdmin={isAdmin}
                  isLoggedIn={isLoggedIn}
                />
              )}
              
              {/* Social Share Buttons */}
              <div className="mt-8 pt-6 border-t border-border">
                <ShareButtons 
                  title={`${term.name} | AEP Lexicon`}
                  url={canonicalUrl}
                  description={plainText(term.definition)}
                />
              </div>
              
              {/* Voting and metadata */}
              <div className="mt-8 pt-6 border-t border-border flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center space-x-3">
                  <button
                    className="btn-business btn-business-secondary flex items-center"
                    onClick={() => handleVote(true)}
                  >
                    <ThumbsUp 
                      className={cn(
                        "h-5 w-5 mr-2 text-primary",
                        upvoteAnimation && "animate-[clap_0.5s_ease-in-out]"
                      )} 
                    />
                    <span className="font-medium">{localUpvotes !== null ? localUpvotes : term.upvotes}</span>
                  </button>
                  <button
                    className="btn-business btn-business-secondary flex items-center"
                    onClick={() => handleVote(false)}
                  >
                    <ThumbsDown 
                      className={cn(
                        "h-5 w-5 mr-2 text-muted-foreground",
                        downvoteAnimation && "animate-[clap_0.5s_ease-in-out]"
                      )} 
                    />
                    <span className="font-medium">{localDownvotes !== null ? localDownvotes : term.downvotes}</span>
                  </button>
                </div>
                <div className="text-base text-muted-foreground">
                  Last updated: {format(new Date(term.updatedAt), "MMMM d, yyyy")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="-mb-16 mt-12 bg-muted py-9">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-4 px-4 sm:px-6 lg:px-8">
          <img
            src="/barry-mann.jpg"
            alt="Barry Mann, Adobe Experience Platform specialist"
            width={100}
            height={100}
            loading="lazy"
            className="h-[100px] w-[100px] rounded-full border-[5px] border-turquoise object-cover"
          />
          <div className="min-w-[240px] flex-1">
            <p className="font-display text-xl font-bold">The AEP Lexicon is a project by Barry Mann</p>
            <p className="mt-1">
              Independent AEP specialist. I'm a London-based practitioner and can support EST as well.
            </p>
          </div>
          <a
            href="https://barrymann.com?utm_source=aep_lexicon&utm_medium=term&utm_campaign=portfolio"
            className="font-bold underline"
          >
            barrymann.com
          </a>
        </div>
      </div>
    </Layout>
  );
}