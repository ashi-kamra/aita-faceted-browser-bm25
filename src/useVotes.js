import { useState, useEffect } from "react";

export const VOTE_OPTIONS = ["YTA", "NTA", "ESH", "NAH"];
const STORAGE_KEY = "aita-votes-v1";

// Shape of the saved data: { [postId]: { YTA: 3, NTA: 1, ... } }
function loadVotes() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}

export function useVotes() {
  const [votes, setVotes] = useState(loadVotes);

  // Save after every change so counts survive a page refresh
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(votes)); } catch { /* storage unavailable */ }
  }, [votes]);

  // Every click adds exactly 1 (no toggling off), so clicking twice adds 2
  const addVote = (postId, option) =>
    setVotes(v => ({ ...v, [postId]: { ...v[postId], [option]: (v[postId]?.[option] || 0) + 1 } }));

  const getCount = (postId, option) => votes[postId]?.[option] || 0;

  return { getCount, addVote };
}
