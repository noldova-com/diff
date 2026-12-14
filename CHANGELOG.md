# Changelog

**Scope:** What each published version of `@noldova/diff` holds, newest first.

Each version's section is written by the pull request that changes the version, from the pull requests merged since the previous version; other pull requests don't edit this file.

## 0.0.4

Says how far the best matches of a change's lines differ, so a tool that writes files by them knows which places are sure.

- `LineMatcher.bounds` gives the two outermost of the matches that are as good, a `LineMatchBounds`: `earliest` puts each modified line as early among the original ones as any best match does, and `latest` as late. A line that both put at one place has that place in every best match.
- How alike two lines are is now one whole number, the share of their words that both have, rounded once, in place of a fraction compared with a tolerance. `LineMatcher.match` can pair other lines only where two matches were as good to within a billionth, and matches of short lines that are as good always count so.

## 0.0.3

Pairs the alike lines of a change, so a view and a tool that writes files by the pairs can follow one rule.

- `LineMatcher.match` pairs the lines of a change's two sides that share more than half of their words, in order on both sides, and `LineMatcher.steps` does it in steps, so a long change doesn't hold a page.
- Each pair, a `LineMatch`, says whether it's certain: whether every match that is as good holds it.
- A change of over 40,000 pairs of lines, or with over 20 million words to compare, isn't compared, and gives `null` rather than an empty list.
- The package now needs `@noldova/context.core` and `@noldova/context.exceptions` 0.0.20 or newer, below 0.1.0.

## 0.0.2

Diffs of texts with many changes stay fast, and give an edit that turns the original into the modified text rather than always the shortest one.

- A line diff ends its search for the shortest edit after a fixed cost and splits where it reached furthest, so texts over a few repeated lines with half their lines changed diff in well under a second; the changes still turn the original into the modified text.
- A character diff of a text over 2,048 characters diffs its words first, then the characters inside the changed words, so a 5,000,000-character text with many changes diffs in under a second.
- Diffs count lines in typed arrays rather than maps, and walk their regions from a work list rather than by recursion, so a long text can no longer overflow the stack.

## 0.0.1

The first published version of `@noldova/diff`.

- Line and character diffs, and a 3-way merge of line sequences, that diff two 100,000-line texts reading each line only a few times.
