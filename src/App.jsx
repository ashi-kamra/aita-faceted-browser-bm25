import { useState, useMemo } from "react";
import {
  POSTS, INDEX, LABELS, LABELERS, BOUNDS, STEPS, toValue, toPos, applyFilters, hasQuery,
} from "./filters.js";
import { explain, snippet, highlightParts } from "./bm25.js";
import { TEST_QUERIES } from "./queries.js";
import { useVotes, VOTE_OPTIONS } from "./useVotes.js";

/* Wraps every query word in <mark>. With no query it just renders the text. */
function Highlight({ text, query }) {
  if (!query) return text;
  return (
    <>
      {highlightParts(text, query).map((part, i) =>
        part.hit ? <mark key={i}>{part.text}</mark> : part.text)}
    </>
  );
}

function SearchBox({ query, onChange }) {
  return (
    <div>
      <div className="search">
        <input type="search" value={query} onChange={e => onChange(e.target.value)}
          placeholder="Search posts by keyword" aria-label="Search posts" />
        {query && <button onClick={() => onChange("")}>Clear</button>}
      </div>
      <div className="chips">
        <span className="chips-label">Try a query:</span>
        {TEST_QUERIES.map(q => (
          <button key={q} className="chip" onClick={() => onChange(q)}>{q}</button>
        ))}
      </div>
    </div>
  );
}

/* counts is optional: without it the facet shows no numbers and never disables a box. */
function CheckboxFacet({ title, options, selected, counts, onToggle }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {options.map(label => {
        const on = selected.includes(label);
        const count = counts?.[label];
        const disabled = !on && count === 0;
        return (
          <label key={label} className={"check" + (disabled ? " off" : "")}>
            <input type="checkbox" checked={on} disabled={disabled} onChange={() => onToggle(label)} />
            {label}
            {count !== undefined && <span className="count">{count}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

function RangeFacet({ label, bounds, value, onChange }) {
  const [lo, hi] = value;
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="readout">{lo.toLocaleString()} to {hi.toLocaleString()}</div>
      <div className="range">
        <span>Min</span>
        <input type="range" min="0" max={STEPS} value={toPos(lo, bounds)} aria-label={label + " minimum"}
          onChange={e => onChange([Math.min(toValue(+e.target.value, bounds), hi), hi])} />
        <span>Max</span>
        <input type="range" min="0" max={STEPS} value={toPos(hi, bounds)} aria-label={label + " maximum"}
          onChange={e => onChange([lo, Math.max(toValue(+e.target.value, bounds), lo)])} />
      </div>
    </fieldset>
  );
}

/* Per-word breakdown of why a post scored the way it did. */
function Explain({ p, query }) {
  const { rows, total } = explain(INDEX, p.i, query);
  return (
    <details className="explain">
      <summary>Why this matched</summary>
      <table>
        <thead><tr><th>Word</th><th>Times in post</th><th>IDF</th><th>Score</th></tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.word}>
              <td>{r.word}</td>
              <td>{r.tf}</td>
              <td>{r.inCollection ? r.idf.toFixed(2) : "not in any post"}</td>
              <td>{r.contribution.toFixed(2)}</td>
            </tr>
          ))}
          <tr><td colSpan="3"><strong>Total</strong></td><td><strong>{total.toFixed(2)}</strong></td></tr>
        </tbody>
      </table>
      <p className="explain-note">
        This post has {INDEX.length[p.i]} indexed words (title and body); the average is {Math.round(INDEX.avgdl)}.
      </p>
    </details>
  );
}

function VoteBar({ postId, getCount, onVote }) {
  return (
    <div className="votes" role="group" aria-label="Vote on this post">
      {VOTE_OPTIONS.map(opt => (
        <button key={opt} className="vote" onClick={() => onVote(postId, opt)}>
          {opt} <span className="vote-count">{getCount(postId, opt)}</span>
        </button>
      ))}
    </div>
  );
}

function PostCard({ p, query, getCount, onVote }) {
  const long = p.post.length > 260;
  // With a query, the preview is a window around the first matched word instead of the opening text.
  const preview = query ? snippet(p.post, query, 260)
                        : (long ? p.post.slice(0, 260).trimEnd() + "…" : p.post);
  return (
    <article className="card">
      <h2><Highlight text={p.title} query={query} /></h2>
      <div className="meta">
        {p.score !== undefined && <span>match score {p.score.toFixed(2)}</span>}
        <span>{p.upvotes.toLocaleString()} upvotes</span>
        <span>{p.comments.toLocaleString()} comments</span>
        <span>{p.words.toLocaleString()} words</span>
        <a href={p.link} target="_blank" rel="noopener noreferrer">View on Reddit</a>
      </div>
      <div className="tags">
        {p.conflicts.map(c => <span className="tag" key={c}>{c}</span>)}
        <span className={"tag tag-labeler " + (p.labeler === "Ashi Labeled" ? "tag-ashi" : "tag-ai")}>
          {p.labeler}
        </span>
      </div>
      {long
        ? <details>
            <summary><Highlight text={preview} query={query} /></summary>
            <p><Highlight text={p.post} query={query} /></p>
          </details>
        : <p><Highlight text={preview} query={query} /></p>}
      {query && <Explain p={p} query={query} />}
      <VoteBar postId={p.id} getCount={getCount} onVote={onVote} />
    </article>
  );
}

export default function App() {
  const [query, setQuery] = useState("");
  const [conflicts, setConflicts] = useState([]);
  const [upvotes, setUpvotes] = useState(BOUNDS.upvotes);
  const [comments, setComments] = useState(BOUNDS.comments);
  const [words, setWords] = useState(BOUNDS.words);
  const [labelers, setLabelers] = useState([]);
  const [sort, setSort] = useState("default");
  const { getCount, addVote } = useVotes();

  const searching = hasQuery(query);
  const activeQuery = searching ? query : "";

  // Search first (ranked by BM25), then facets. With no query this is just the facet filter.
  const results = useMemo(
    () => applyFilters(POSTS, { conflicts, upvotes, comments, words, labelers, query }),
    [conflicts, upvotes, comments, words, labelers, query]);

  // Facet counts: how many current results carry each label
  const counts = useMemo(
    () => Object.fromEntries(LABELS.map(l => [l, results.filter(p => p.conflicts.includes(l)).length])),
    [results]);

  // Labeler counts ignore this facet's own ticks, so an unticked box shows what it would add
  const labelerCounts = useMemo(() => {
    const others = applyFilters(POSTS, { conflicts, upvotes, comments, words, labelers: [], query });
    return Object.fromEntries(LABELERS.map(l => [l, others.filter(p => p.labeler === l).length]));
  }, [conflicts, upvotes, comments, words, query]);

  // "default" keeps the order results came in: best match first when searching, dataset order otherwise
  const shown = useMemo(() => {
    if (sort === "default") return results;
    return [...results].sort((a, b) => b[sort] - a[sort]);
  }, [results, sort]);

  const toggleIn = setter => l => setter(c => c.includes(l) ? c.filter(x => x !== l) : [...c, l]);
  const reset = () => {
    setQuery(""); setConflicts([]); setUpvotes(BOUNDS.upvotes); setComments(BOUNDS.comments);
    setWords(BOUNDS.words); setLabelers([]);
  };

  return (
    <>
      <header><h1>Am I the Asshole? Post Browser</h1></header>
      <div className="layout">
        <aside>
          <CheckboxFacet title="Core of conflict" options={LABELS} selected={conflicts} counts={counts}
            onToggle={toggleIn(setConflicts)} />
          <CheckboxFacet title="Labeled by" options={LABELERS} selected={labelers} counts={labelerCounts}
            onToggle={toggleIn(setLabelers)} />
          <RangeFacet label="Upvotes" bounds={BOUNDS.upvotes} value={upvotes} onChange={setUpvotes} />
          <RangeFacet label="Comments" bounds={BOUNDS.comments} value={comments} onChange={setComments} />
          <RangeFacet label="Word count" bounds={BOUNDS.words} value={words} onChange={setWords} />
          <button onClick={reset}>Reset filters</button>
        </aside>
        <main>
          <SearchBox query={query} onChange={setQuery} />
          <div className="bar">
            <strong>{shown.length} of {POSTS.length} posts</strong>
            <label>Sort by{" "}
              <select value={sort} onChange={e => setSort(e.target.value)}>
                <option value="default">{searching ? "Best match" : "Dataset order"}</option>
                <option value="upvotes">Most upvotes</option>
                <option value="comments">Most comments</option>
                <option value="words">Longest posts</option>
              </select>
            </label>
          </div>
          {shown.length === 0
            ? <div className="empty"><p>No posts match these filters.</p>
                <button className="primary" onClick={reset}>Reset filters</button></div>
            : shown.map(p => (
                <PostCard key={p.id} p={p} query={activeQuery} getCount={getCount} onVote={addVote} />
              ))}
        </main>
      </div>
    </>
  );
}
