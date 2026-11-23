# Sentiment analysis

Sentiment is **not a separate dashboard widget** in this prototype.

It is an optional last step when creating **Text analysis**. The create-widget step is labeled **Sentiment analysis**. The toggle is **Include sentiment analysis** (`config.showSentiment`), off by default.

When it is on, Text analysis shows **Sentiment by topic** and **Topic map**. When it is off, the original ranked topic list is shown.

Read: [`text-analysis.PRD.md`](./text-analysis.PRD.md)

## What “sentiment” means here

For each classified topic (and sub-topic) on an open-ended question, responses are counted as **Negative**, **Neutral**, or **Positive**.

- The widget shows that mix as a three-color bar, with percentages on each segment and the total in the Responses column.
- The **Sentiment** filter slices the widget to that sentiment only — counts, bars, and the topic map all use those comments, not the full mix.
- Clicking a segment opens that sentiment’s comments. Pills in the modal switch between All / Negative / Neutral / Positive.

This is comment sentiment on free text. It is not the Scorecard’s Unfavorable / Neutral / Favorable split on closed-ended marker scores.

## Topic map methodology

Each large circle = a topic, with its sub-topics as circles nested inside (no drill-in). Size = number of responses (area-proportional). Color = net sentiment (% positive − % negative) in five red / amber / green bands (Scorecard / eNPS palette). Position has no meaning. A sentiment filter recalculates size and color from only that sentiment’s comments.

## Why it is not its own widget

The topics, source question, and comments are the same whether sentiment is on or off. A second catalog item would duplicate setup and split a single reading path (“what came up” → “how people feel about it” → “read the comments”).
