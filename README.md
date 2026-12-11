# AITA Faceted Browser
 
A faceted search browser for 300 posts from Reddit's r/AITAH, built with React and Vite. It works like an online shopping page: filter the posts with the facets on the left, or search by keyword and narrow the ranked results with the same facets.

Besides running it locally, this browser can also be accessible through this link: https://ashi-kamra.github.io/aita-faceted-browser-bm25/
 
## Features
 
**Facets**
 
- **Core of conflict**: one checkbox per label (Failure to Adhere to Social Standards, Perceived Discrepancy, Approaches to Confrontation, Psychological Roots). Uses ALL logic, so ticking several boxes keeps only posts that carry every ticked label.
- **Labeled by**: Ashi Labeled or AI Labeled. Uses ANY logic, since each post has exactly one labeler.
- **Upvotes**, **Comments**, and **Word count**: Min and Max sliders on a log scale, because the values are heavily skewed (upvotes run from 0 to 8,000).
- Counts beside the checkboxes update as you filter. A box that would give zero results is greyed out.
 
**Search**
 
- BM25 keyword search over each post's title and body.
- Results are ranked by match score, with matched words highlighted and a snippet around the first match.
- A "Why this matched" table on each result shows how each query word contributed to the score.
- Ten example queries appear as clickable chips under the search box.
- Search runs first and the facets then narrow the results, so the two can be combined.
 
**Other**
 
- Each post has YTA, NTA, ESH, and NAH vote buttons with counts. Every click adds one vote.
- Sort by best match, upvotes, comments, or post length.
- Posts are tagged with their conflict labels and a labeler tag (blue for Ashi, purple for AI). Light and dark mode follow your system setting.
 
## Getting started
 
You need [Node.js](https://nodejs.org) 18 or later.
 
```bash
npm install
npm run dev
```
 
Open the local address the terminal prints, usually `http://localhost:5173`.
 
To make a production build:
 
```bash
npm run build     # output goes to dist/
npm run preview   # serve the built site locally
```
 
## Project structure
 
```
src/
  App.jsx          Page layout, facet components, post cards, search box
  filters.js       Data loading, derived fields, facet logic, search-then-filter
  bm25.js          BM25 index, scoring, snippets, highlighting, score breakdown
  queries.js       The ten example queries
  useVotes.js      Vote counts, saved in the browser
  styles.css       Styles
  data/posts.json  The dataset
```
 
## The dataset
 
`src/data/posts.json` holds 300 posts. Each has an `id`, `title`, `post` (body text), `link`, `upvotes`, `comments`, `conflicts` (a list of labels), and `topComments`. The word count and labeler are derived in `filters.js` when the page loads.
 
- Posts with IDs 1 to 200 are tagged **Ashi Labeled**, and the rest are **AI Labeled**. The cutoff is `ASHI_LABELED_MAX_ID` in `src/filters.js`.
- The `Core of Conflict` column in the original CSV can hold several comma-separated labels. These are split into the `conflicts` list so each label gets its own checkbox.
 
## How the search works
 
The BM25 code follows the one from the class notebook: the same tokenizer (lowercase words, with internal apostrophes kept), the same IDF formula (`log(N / df)`), and `k1 = 1.2`, `b = 0.75`. The index is built once in the browser over all posts, so scores don't change when facets are applied.
 
Known limits, which come from keeping the notebook's behavior:
 
- There is no stemming, so "cheating" does not match "cheated" or "cheat".
- There is no stopword removal, so filler words like "post" and "story" in a query count toward the score.
- Matching is by exact word, so it can miss posts that describe a situation in different words.
 
## Notes
 
- Votes are saved in your browser's `localStorage`. They persist across refreshes but are not shared between people or browsers.
- The posts are public Reddit content. Check your course or platform rules before making a copy of the dataset public.
 
## Built with
 
Claude, [React](https://react.dev), and [Vite](https://vitejs.dev). Everything, including the search index, runs in the browser.
 
