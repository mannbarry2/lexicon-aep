import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Category, TermWithMetadata } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TermCard } from "@/components/term-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearch } from "@/hooks/use-search";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageBand, SpeakTag } from "@/components/page-band";
import { firstTerms } from "@/lib/page-data";
import { track } from "@/lib/data-layer";
import { FEATURED_TERM_IDS, PAGE_SIZE } from "@shared/seo";

export default function BrowseCategories() {
  const { searchQuery } = useSearch();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  
  // Fetch all categories
  const { data: categories, isLoading: isLoadingCategories } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
  });
  
  // Fetch featured terms for Words of the Week
  const { data: featuredTerms, isLoading: isLoadingFeatured } = useQuery<TermWithMetadata[]>({
    queryKey: ["/api/terms/by-ids", { ids: FEATURED_TERM_IDS }],
    queryFn: async () => {
      // Fetch each term individually since we don't have a bulk fetch endpoint
      const terms = await Promise.all(
        FEATURED_TERM_IDS.map(async (id) => {
          const response = await fetch(`/api/terms/${id}`);
          if (!response.ok) {
            throw new Error(`Failed to fetch term ${id}`);
          }
          return response.json();
        })
      );
      return terms;
    }
  });

  // Fetch terms by category
  const { data: terms, isLoading: isLoadingTerms, isPlaceholderData } = useQuery<TermWithMetadata[]>({
    queryKey: [
      "/api/terms/by-category", 
      { 
        categoryId: selectedCategory ? parseInt(selectedCategory) : undefined,
        search: searchQuery 
      }
    ],
    // Ensure query runs on initial load with all categories
    enabled: true,
    // The first page came with the HTML, so show it while the full list loads
    placeholderData: () =>
      !selectedCategory && !searchQuery && pageFromUrl() === 1 ? firstTerms?.terms : undefined,
  });

  return (
    <Layout>
      <PageBand>
        <h1 className="text-balance text-[1.75rem] text-mist sm:text-4xl md:text-4xl lg:text-[2.875rem] lg:leading-[1.14]">
          The definitive terminology guide{" "}
          <span className="text-white sm:block">for Adobe Experience Platform</span>
        </h1>
      </PageBand>
      <div className="pb-6 pt-10 md:pt-12">
        {/* Words of the week */}
        <div data-track-location="words_of_the_week" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12">
          <h2 className="mb-5 text-2xl md:text-[1.95rem]">Words of the week</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {isLoadingFeatured ? (
              // Loading skeletons
              <>
                <div className="bg-white border border-border rounded-[10px] overflow-hidden p-5">
                  <div className="flex justify-between">
                    <Skeleton className="h-6 w-20" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                  <Skeleton className="h-7 w-full mt-3" />
                  <Skeleton className="h-4 w-full mt-2" />
                  <Skeleton className="h-4 w-3/4 mt-1" />
                </div>
                <div className="bg-white border border-border rounded-[10px] overflow-hidden p-5">
                  <div className="flex justify-between">
                    <Skeleton className="h-6 w-20" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                  <Skeleton className="h-7 w-full mt-3" />
                  <Skeleton className="h-4 w-full mt-2" />
                  <Skeleton className="h-4 w-3/4 mt-1" />
                </div>
              </>
            ) : featuredTerms && featuredTerms.length > 0 ? (
              // Render the featured terms
              featuredTerms.map((term) => <TermCard key={term.id} term={term} />)
            ) : (
              // Fallback when no featured terms are available
              <div className="col-span-2 text-center py-6">
                <p className="text-muted-foreground">Featured terms will appear here.</p>
              </div>
            )}
          </div>
        </div>
      
        {/* Category header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <h2 className="text-2xl md:text-[1.95rem]">Browse by category</h2>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-muted-foreground">
              <span className="flex items-center gap-2"><SpeakTag /> Name in use today</span>
              <span className="flex items-center gap-2"><SpeakTag legacy /> Previous name</span>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div data-track-location="term_list" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {isLoadingCategories ? (
            <div className="flex items-center space-x-2 overflow-x-auto py-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-24 rounded-full" />
              ))}
            </div>
          ) : categories && categories.length > 0 ? (
            <Tabs 
              defaultValue="all" 
              className="w-full"
              onValueChange={(value) => {
                console.log("Tab changed:", value);
                track("filter", {
                  filter_type: "category",
                  filter_value: categories.find((category) => String(category.id) === value)?.name ?? "All",
                });
                setSelectedCategory(value === "all" ? null : value);
                // A new category starts at its first page
                window.history.replaceState(window.history.state, "", window.location.pathname);
              }}
            >
              <div className="pb-2">
                <TabsList className="flex h-auto flex-wrap justify-start gap-2.5 bg-transparent p-0">
                  <TabsTrigger
                    value="all"
                    className={cn(
                      "rounded-lg px-4 py-2.5 text-base font-semibold text-foreground bg-muted hover:bg-accent data-[state=active]:text-white data-[state=active]:bg-ink data-[state=active]:shadow-none"
                    )}
                  >
                    All
                  </TabsTrigger>
                  {categories.map((category) => (
                    <TabsTrigger
                      key={category.id}
                      value={String(category.id)}
                      className={cn(
                        "rounded-lg px-4 py-2.5 text-base font-semibold text-foreground bg-muted hover:bg-accent data-[state=active]:text-white data-[state=active]:bg-ink data-[state=active]:shadow-none"
                      )}
                    >
                      {category.name}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>

              <TabsContent value="all" className="mt-6">
                <CategoryContent 
                  terms={terms} 
                  isLoading={isLoadingTerms} 
                  categoryName="All Categories"
                  categoryId={undefined}
                  total={isPlaceholderData ? firstTerms?.total : undefined}
                />
              </TabsContent>

              {categories.map((category) => (
                <TabsContent key={category.id} value={String(category.id)} className="mt-6">
                  <CategoryContent 
                    terms={terms} 
                    isLoading={isLoadingTerms}
                    categoryName={category.name}
                    categoryId={category.id}
                  />
                </TabsContent>
              ))}
            </Tabs>
          ) : (
            <div className="text-center py-12">
              <h3 className="mt-2 text-xl font-semibold text-foreground">
                No categories found
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Categories will appear as terms are added with new categories.
              </p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

const PAGE_SIZE_MOBILE = 5;

function pageFromUrl() {
  const page = parseInt(new URLSearchParams(window.location.search).get("page") ?? "1", 10);
  return page > 0 ? page : 1;
}

interface PagerProps {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}

/** Previous / Next as real links, so that search engines can follow them. */
function Pager({ page, pageCount, onChange }: PagerProps) {
  const href = (n: number) =>
    n === 1 ? window.location.pathname : `${window.location.pathname}?page=${n}`;
  const step = (n: number, label: string, icon: "left" | "right") => {
    const content = (
      <>
        {icon === "left" && <ChevronLeft className="h-5 w-5" aria-hidden="true" />}
        {label}
        {icon === "right" && <ChevronRight className="h-5 w-5" aria-hidden="true" />}
      </>
    );
    const shape =
      "flex min-h-[44px] items-center gap-1 rounded-lg border px-4 text-base font-semibold";
    if (n < 1 || n > pageCount) {
      return (
        <span aria-hidden="true" className={cn(shape, "border-border text-muted-foreground/50")}>
          {content}
        </span>
      );
    }
    return (
      <a
        href={href(n)}
        rel={icon === "left" ? "prev" : "next"}
        className={cn(shape, "border-input text-foreground hover:bg-accent")}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          window.history.pushState(window.history.state, "", href(n));
          onChange(n);
        }}
      >
        {content}
      </a>
    );
  };
  return (
    <nav aria-label="Pages of terms" className="mt-7 flex items-center justify-center gap-4">
      {step(page - 1, "Previous", "left")}
      <span className="whitespace-nowrap text-base" aria-live="polite">
        Page {page} of {pageCount}
      </span>
      {step(page + 1, "Next", "right")}
    </nav>
  );
}

interface CategoryContentProps {
  terms: TermWithMetadata[] | undefined;
  isLoading: boolean;
  categoryName: string;
  categoryId?: number;
  /** How many terms there are, when `terms` holds only the first page. */
  total?: number;
}

function CategoryContent({ terms, isLoading, categoryName, categoryId, total }: CategoryContentProps) {
  const pageSize = useIsMobile() ? PAGE_SIZE_MOBILE : PAGE_SIZE;
  const { searchQuery } = useSearch();
  const [page, setPage] = useState(pageFromUrl);
  const top = useRef<HTMLDivElement>(null);
  const lastSearch = useRef(searchQuery);

  // The browser's Back and Forward buttons move between pages
  useEffect(() => {
    const onPopState = () => setPage(pageFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // A new search starts at its first page
  useEffect(() => {
    if (lastSearch.current === searchQuery) return;
    lastSearch.current = searchQuery;
    setPage(1);
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [searchQuery]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-white border border-border rounded-[10px] overflow-hidden p-5">
            <div className="flex justify-between">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-16" />
            </div>
            <Skeleton className="h-7 w-full mt-3" />
            <Skeleton className="h-4 w-full mt-2" />
            <Skeleton className="h-4 w-3/4 mt-1" />
          </div>
        ))}
      </div>
    );
  }

  if (!terms || terms.length === 0) {
    return (
      <div className="text-center py-12">
        <h3 className="mt-2 text-xl font-semibold text-foreground">
          No terms found
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          No terms in {categoryName}
        </p>
      </div>
    );
  }
  
  // Client-side filtering using category ID as the primary method
  // and falling back to name matching only if needed
  let filteredTerms = terms;
  
  if (categoryId) {
    // Primary filtering method: Use category ID (most reliable, handles renamed categories)
    filteredTerms = terms.filter(term => 
      term.categories.some(cat => cat.id === categoryId)
    );
    
    console.log(`Client-side filtering by ID: ${categoryId} (${categoryName}) - found ${filteredTerms.length} terms`);
  } 
  else if (categoryName !== "All Categories") {
    // Fallback method: Use category name matching (less reliable but handles older data)
    filteredTerms = terms.filter(term => {
      return term.categories.some(cat => 
        cat.name.toLowerCase() === categoryName.toLowerCase() ||
        // Handle renamed categories (e.g., "food" vs "old food")
        cat.name.toLowerCase().includes(categoryName.toLowerCase()) ||
        categoryName.toLowerCase().includes(cat.name.toLowerCase())
      );
    });
    
    console.log(`Client-side filtering by name: ${categoryName} - found ${filteredTerms.length} terms`);
  }

  const count = total ?? filteredTerms.length;
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(page, pageCount);
  const first = (current - 1) * pageSize;
  const shown = filteredTerms.slice(first, first + pageSize);

  return (
    <div ref={top} className="scroll-mt-4">
      {/* Category header */}
      {categoryId && (
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl">{categoryName}</h3>
        </div>
      )}
      
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((term) => (
          <TermCard key={term.id} term={term} />
        ))}
      </div>
      
      {/* Count indicator */}
      {pageCount > 1 && (
        <Pager
          page={current}
          pageCount={pageCount}
          onChange={(n) => {
            setPage(n);
            top.current?.scrollIntoView({ block: "start" });
          }}
        />
      )}
      <div className="mt-4 text-center text-base text-muted-foreground">
        {pageCount > 1
          ? `Showing ${first + 1} to ${first + shown.length} of ${count} terms`
          : `${count} ${count === 1 ? "term" : "terms"}`}
      </div>
    </div>
  );
}