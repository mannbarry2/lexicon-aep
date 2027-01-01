# AEP Lexicon data layer

A Google data layer: `window.dataLayer`. Google Tag Manager reads it directly. Adobe Experience Platform Tags (Launch) reads it through the **Google Data Layer** extension, with the default name `dataLayer`.

Code: `client/src/lib/data-layer.ts` and `client/src/hooks/use-page-view.tsx`. The array and the Launch script are in `client/index.html`, in that order.

## Rules
- No names, email addresses or account IDs. Anything that looks like an email address in a search or web address becomes `[email]`.
- Google's recommended event names and parameters are used where they exist.
- Values persist until they are replaced, so each event sends every event field. Those that do not apply are `undefined`.
- The site is a single-page app. `page_view` is sent for the first page and for every later one.

## Events
| Event | When | Fields | Type |
|---|---|---|---|
| `page_view` | Every page, once it is known whether the visitor is signed in | `page_title`, `page_location`, `page_referrer`, and the `page`, `term` and `user` objects | Google |
| `term_view` | A term page is shown | `content_type`, `content_id`, `item_id` | Custom |
| `term_limit_reached` | A visitor is asked for an email address | `content_type`, `content_id`, `item_id` | Custom |
| `search` | A search is run with Enter | `search_term`, `search_results` | Google (`search_results` is custom) |
| `select_content` | A term or screenshot is chosen | `content_type` (`term` or `image`), `content_id`, `item_id`, `content_location`, `search_term` (from suggestions) | Google (`content_location` and `search_term` are custom) |
| `share` | A share button is used | `method` (`linkedin`, `x`, `facebook`, `email`, `copy_link`), `content_type`, `content_id`, `item_id` | Google |
| `sign_up` | An email address is given, or a first Google sign-in | `method` (`email`, `google`) | Google |
| `login` | A later Google sign-in | `method` | Google |
| `logout` | Sign-out | | Custom |
| `vote` | A vote is saved | `vote_type` (`up`, `down`), `content_type`, `content_id`, `item_id` | Custom |
| `filter` | A category is chosen on the home page | `filter_type`, `filter_value` | Custom |
| `outbound_click` | A link to another site is clicked | `link_url`, `link_domain`, `link_text`, `link_location` | Custom |

`content_location` and `link_location` can be: `words_of_the_week`, `term_list`, `search_suggestions`, `term_images`, `term_definition`, `header`, `footer`, `main`.

## Objects
**`page`** (on `page_view`)
| Key | Example |
|---|---|
| `page.type` | `home`, `search_results`, `term`, `about`, `privacy`, `admin`, `not_found` |
| `page.section` | `lexicon`, `information`, `admin`, `error` |
| `page.path`, `page.query`, `page.hostname`, `page.language` | `/term/upsert` |
| `page.list_page` | `2` on the home page's list, otherwise `undefined` |
| `page.environment` | `production`, `development` |
| `page.load_type` | `initial`, `virtual` |

**`term`** (on `page_view`; `null` on every page that is not a term)
| Key | Example |
|---|---|
| `term.id`, `term.slug`, `term.name` | `360`, `upsert`, `Upsert` |
| `term.status` | `current`, `legacy` |
| `term.category`, `term.categories` | `AEP`, `["AEP"]` |
| `term.word_count`, `term.image_count`, `term.has_definition` | `155`, `0`, `true` |
| `term.last_updated` | `2027-01-01` |
| `term.access` | `full`, `free`, `locked` |

**`user`** (on every event)
| Key | Values |
|---|---|
| `user.login_status` | `signed_in`, `signed_out` |
| `user.user_type` | `visitor`, `reader`, `owner`. Leave out `owner` to remove Barry's own visits |
| `user.free_terms_read`, `user.free_terms_limit` | `3`, `5` |

## Example
```js
dataLayer.push({
  event: "page_view",
  page_title: "Upsert: definition | AEP Lexicon",
  page_location: "https://lexiconaep.barrymann.com/term/upsert",
  page_referrer: "https://www.linkedin.com/",
  page: { type: "term", section: "lexicon", path: "/term/upsert", load_type: "initial" /* ... */ },
  term: { slug: "upsert", name: "Upsert", category: "AEP", access: "free" /* ... */ },
  user: { login_status: "signed_out", user_type: "visitor", free_terms_read: 1, free_terms_limit: 5 }
});
```

## Setting up Launch
1. Add the **Google Data Layer** extension. Keep the name `dataLayer`.
2. Add data elements from that extension, such as `page.type`, `term.slug`, `user.user_type` and `search_term`.
3. Add a rule for each event, using the extension's Data Push event and the event name, such as `page_view`.
4. Send the data with the Web SDK extension's Send event action. Do not also send a page view on Library Loaded, or the first page counts twice.
