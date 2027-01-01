import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { ThumbsUp, ThumbsDown, ArrowRight, History } from "lucide-react";
import { SpeakTag } from "@/components/page-band";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { selectTerm, track } from "@/lib/data-layer";
import { useToast } from "@/hooks/use-toast";
import { TermWithMetadata } from "@shared/schema";

interface TermCardProps {
  term: TermWithMetadata;
}

export function TermCard({ term }: TermCardProps) {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isVoting, setIsVoting] = useState(false);
  const [upvoteAnimation, setUpvoteAnimation] = useState(false);
  const [downvoteAnimation, setDownvoteAnimation] = useState(false);
  const [localUpvotes, setLocalUpvotes] = useState(term.upvotes);
  const [localDownvotes, setLocalDownvotes] = useState(term.downvotes);

  const handleCardClick = (e: React.MouseEvent) => {
    // Don't navigate if clicking on a button
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }
    selectTerm(term.slug, (e.target as HTMLElement).closest("[data-track-location]")?.getAttribute("data-track-location") ?? "main");
    setLocation(`/term/${term.slug}`);
  };

  const handleVote = async (isUpvote: boolean) => {
    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please sign in to vote on terms",
        variant: "destructive",
      });
      return;
    }

    setIsVoting(true);
    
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
    } finally {
      setIsVoting(false);
    }
  };

  return (
    <div
      className={cn(
        "card-business flex h-full flex-col rounded-[10px] p-0 cursor-pointer"
      )}
      onClick={handleCardClick}
    >
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 break-words text-xl md:text-[22px]">
            <a
              href={`/term/${term.slug}`}
              className="text-foreground hover:text-primary"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setLocation(`/term/${term.slug}`);
              }}
            >
              {term.name}
            </a>
          </h3>
          <SpeakTag legacy={term.isLegacy} />
        </div>
        <div className="mt-3 flex-1">
          <p className="text-base text-foreground truncate-3-lines">
          {term.definition
            .replace(/<[^>]+>/g, " ")
            .replace(/&nbsp;/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/\s+/g, " ")
            .trim()}
          </p>
        </div>

        {/* Voting buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-y-2">
          <button
            className={cn(
              "btn-business btn-business-secondary mr-2 !px-2 !py-1",
              isVoting && "opacity-50 pointer-events-none"
            )}
            onClick={(e) => {
              e.stopPropagation();
              handleVote(true);
            }}
            disabled={isVoting}
          >
            <ThumbsUp
              className={cn(
                "h-4 w-4 inline mr-1 text-primary",
                upvoteAnimation && "animate-[clap_0.5s_ease-in-out]"
              )}
            />
            <span className="text-sm font-medium">{localUpvotes}</span>
          </button>
          <button
            className={cn(
              "btn-business btn-business-secondary !px-2 !py-1",
              isVoting && "opacity-50 pointer-events-none"
            )}
            onClick={(e) => {
              e.stopPropagation();
              handleVote(false);
            }}
            disabled={isVoting}
          >
            <ThumbsDown
              className={cn(
                "h-4 w-4 inline mr-1 text-muted-foreground",
                downvoteAnimation && "animate-[clap_0.5s_ease-in-out]"
              )}
            />
            <span className="text-sm font-medium">{localDownvotes}</span>
          </button>
          {term.categories.length > 0 && (
            <span className="ml-3 text-sm text-muted-foreground">
              {term.categories.map((category) => category.name).join(", ")}
            </span>
          )}
        </div>

        {/* Show current term for legacy terms */}
        {term.isLegacy && term.currentTerm && (
          <div className="mt-4 pt-4 border-t border-border">
            <h4 className="text-sm font-semibold text-muted-foreground md:text-sm">
              Current name
            </h4>
            <a
              href={`/term/${term.currentTerm.slug}`}
              className="mt-2 inline-flex items-center btn-business bg-ink text-white hover:bg-panel hover:text-white text-sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setLocation(`/term/${term.currentTerm!.slug}`);
              }}
            >
              {term.currentTerm.name}
              <ArrowRight className="ml-1 h-4 w-4" />
            </a>
          </div>
        )}

        {/* Show legacy names for current terms */}
        {!term.isLegacy && term.legacyNames && term.legacyNames.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <h4 className="text-sm font-semibold text-muted-foreground md:text-sm">
              Previously known as
            </h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {term.legacyNames.map((legacy) => (
                <a
                  key={legacy.id}
                  href={`/term/${legacy.slug}`}
                  className="inline-flex items-center btn-business btn-business-secondary text-sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setLocation(`/term/${legacy.slug}`);
                  }}
                >
                  {legacy.name}
                  <History className="ml-1 h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
