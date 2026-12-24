import type { CustomCanvasSpec } from "../registry";
import type { SortBucket, SortCard } from "../models/sorter";
import { makeSorterCanvas } from "../primitives/canvas-factories";

// Product Sense, chapter 7.2: which way in does a student need? Halaqa and its
// students are fictional. The rule, stated in the reasons:
// - Browse: the person does not yet know what there is.
// - Search: the person knows what they want and what it is called.
// - Filter: a long list, narrowed by facts the person knows (day, place, time).
// Three cards point the wrong way on the surface: "search box" is a browse
// case, "looking for" is a filter case, and "400 groups" is a search case.

export const BROWSE_BUCKETS: SortBucket[] = [
  { id: "browse", label: "Browse", sub: "see what is there" },
  { id: "search", label: "Search", sub: "you know the name" },
  { id: "filter", label: "Filter", sub: "narrow by facts" },
];

export const BROWSE_CARDS: SortCard[] = [
  {
    id: "twelve",
    text: "12 groups for one course. Tariq has no name in mind.",
    answer: "browse",
    why: {
      search: "Search needs a name or word he knows. He has none. Twelve groups can simply be looked through.",
      filter: "Filters help narrow a long list. Twelve groups are quick to scroll, so filters only add steps.",
    },
  },
  {
    id: "exact-name",
    text: "Tariq knows the exact name of his group.",
    answer: "search",
    why: {
      browse: "Browse is for seeing what exists. He already knows what he wants, so typing the name is direct.",
      filter: "Filters narrow by facts like day or place. He has something better: the name itself.",
    },
  },
  {
    id: "faculties",
    text: "400 groups. He compares them by day and place.",
    answer: "filter",
    why: {
      browse: "Browsing 400 groups is too much scrolling when he knows which day and place he needs.",
      search: "Search fits a known name. He has no name, only facts: a day and a place. Filter by them.",
    },
  },
  {
    id: "empty-box",
    text: "Samir sees a search box but has no word to type.",
    answer: "browse",
    why: {
      search: "A search box needs a word from his memory. He has none. Show him the groups to recognise.",
      filter: "Filters narrow a list he understands. He does not yet know what there is to narrow.",
    },
  },
  {
    id: "lina",
    text: "Lina told Amal the name of a good group.",
    answer: "search",
    why: {
      browse: "Browsing works, but Amal has the name. Looking through everything for one known group is slow.",
      filter: "Filters need facts such as day or place. Amal was given a name, so search for the name.",
    },
  },
  {
    id: "first-year",
    text: "A first-year does not know what groups exist.",
    answer: "browse",
    why: {
      search: "Search asks people to recall a word. A new student cannot search for what they never saw.",
      filter: "Filters help once you know the list. A new student needs to see what is in it first.",
    },
  },
  {
    id: "looking",
    text: "400 groups. He is looking for any evening one.",
    answer: "filter",
    why: {
      browse: "Reading 400 groups to find the evening ones is slow. The time is a fact you can filter on.",
      search: "Looking for does not mean search. He has no name, only a time of day. That is a filter.",
    },
  },
  {
    id: "lab-prep",
    text: "Of 400 groups, Lina wants 'Physics lab prep'.",
    answer: "search",
    why: {
      browse: "Browse is for finding out what exists. She knows the name already, so let her type it.",
      filter: "A long list suggests filters, but she has the name. One search beats several filter choices.",
    },
  },
  {
    id: "library",
    text: "200 groups. Yousef needs Monday, at the library.",
    answer: "filter",
    why: {
      browse: "He knows his day and place. Looking through 200 groups makes him check both on each one.",
      search: "Search fits a name. Monday and library are facts about groups, so offer them as filters.",
    },
  },
];

export const productPatternBrowseSearchFilter: CustomCanvasSpec = {
  kind: "custom",
  title: "Browse, search or filter?",
  purpose: "Sort nine moments of looking for a study group into browse, search or filter, with a short reason after each wrong try.",
  limits:
    "The three work together and most screens offer more than one. No source gives a list size where filters start to help. The rule rests on NN/g and Baymard advice, partly from shops. Halaqa is fictional.",
  component: makeSorterCanvas({
    buckets: BROWSE_BUCKETS,
    cards: BROWSE_CARDS,
    deckLabel: "Looking for a group",
    prompt: "Which way in helps most here?",
    hint: "Tap the tray this card belongs in, or drag the card onto it.",
    endNote: "Not sure what exists: browse. Know the name: search. Long list, known facts: filter.",
  }),
};
