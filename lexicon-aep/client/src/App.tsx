import { Switch, Route } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import BrowseTermbase from "@/pages/browse-termbase";
import BrowseCategories from "@/pages/browse-categories";
import ManageCategories from "@/pages/manage-categories";
import AddWord from "@/pages/add-word";
import EditMeaning from "@/pages/edit-meaning";
import TermDetail from "@/pages/term-detail";
import ImageManagement from "@/pages/image-management";
import About from "@/pages/about";
import Privacy from "@/pages/privacy";
import AdminPage from "@/pages/admin";
import NotFound from "@/pages/not-found";
import { useLocation, useSearch } from "wouter";
import { HOME_DESCRIPTION, HOME_TITLE, PAGE_META, SITE_NAME, SITE_URL, SOCIAL_IMAGE } from "@shared/seo";
import { SearchProvider } from "@/hooks/use-search";
import { ErrorDialogProvider } from "@/hooks/use-error-dialog";
import Helmet from "react-helmet";
import { AuthProvider } from "@/hooks/use-firebase-auth";
import { ProtectedRoute } from "@/components/protected-route";
import { PageViews } from "@/hooks/use-page-view";

function App() {
  const [location] = useLocation();
  const search = useSearch();
  const home = location === "/" || location === "/categories";
  const page = home ? Number(new URLSearchParams(search).get("page")) || 1 : 1;
  const homeTitle = page > 1 ? `${HOME_TITLE}, page ${page}` : HOME_TITLE;
  const title = PAGE_META[location]?.title ?? (home ? homeTitle : SITE_NAME);
  const description = PAGE_META[location]?.description ?? HOME_DESCRIPTION;
  const url = `${SITE_URL}${home ? (page > 1 ? `/?page=${page}` : "/") : location}`;

  return (
    <ErrorDialogProvider>
      <AuthProvider>
        <SearchProvider>
          <Helmet>
            <title>{title}</title>
            <meta name="description" content={description} />
            <link rel="canonical" href={url} />
            <meta property="og:site_name" content={SITE_NAME} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />
            <meta property="og:type" content="website" />
            <meta property="og:url" content={url} />
            <meta property="og:image" content={SOCIAL_IMAGE} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={title} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={SOCIAL_IMAGE} />
          </Helmet>
          <PageViews title={title} />
          <Switch>
            <Route path="/" component={BrowseCategories} />
            <Route path="/categories" component={BrowseCategories} />
            <Route path="/manage-categories">
              <ProtectedRoute adminOnly={true}>
                <ManageCategories />
              </ProtectedRoute>
            </Route>
            <Route path="/add-word">
              <ProtectedRoute adminOnly={true}>
                <AddWord />
              </ProtectedRoute>
            </Route>
            <Route path="/edit-meaning">
              <ProtectedRoute adminOnly={true}>
                <EditMeaning />
              </ProtectedRoute>
            </Route>
            <Route path="/term/:slug" component={TermDetail} />
            <Route path="/term/id/:id" component={TermDetail} />
            <Route path="/images">
              <ProtectedRoute adminOnly={true}>
                <ImageManagement />
              </ProtectedRoute>
            </Route>
            <Route path="/about" component={About} />
            <Route path="/privacy" component={Privacy} />
            <Route path="/admin">
              <ProtectedRoute adminOnly={true}>
                <AdminPage />
              </ProtectedRoute>
            </Route>
            <Route component={NotFound} />
          </Switch>
          <Toaster />
        </SearchProvider>
      </AuthProvider>
    </ErrorDialogProvider>
  );
}

export default App;