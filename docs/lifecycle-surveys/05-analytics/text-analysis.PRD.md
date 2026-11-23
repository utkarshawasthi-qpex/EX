# PRD: Text analysis

Module: Lifecycle Surveys — Analytics Dashboards  
Route: Dashboard canvas widget (`text_analysis`)  
Catalog title: **Text analysis**  
Catalog description: Use AI to classify open ended questions

---

## One-sentence summary

Text analysis turns free-text survey answers into a ranked list of **topics** so people leaders can see **what employees are talking about** and **how often**, then read the comments. **Sentiment analysis** is an optional last step in widget creation.

---

## Why this widget exists

Closed-ended scores (scorecard, eNPS, heatmap) tell you *how well* something is going. They do not tell you *why*.

Open-ended questions are where employees name the real issues — unclear direction, meeting load, pay, tools — but a raw dump of hundreds of comments is unreadable. HR Admins and people leaders need a structured view of that text so they can:

1. See the topics that come up most often.
2. Optionally judge whether a topic is mostly a complaint, mixed, or a strength.
3. Drill from a topic into the verbatim comments that created it.
4. Take action from evidence, not from one anecdote.

Sentiment is **not a second catalog widget**. It is turned on in **step 3 (Sentiment analysis)** when creating Text analysis.

---

## Who it is for

| Role | What they use it for |
|---|---|
| HR Admin / People Analytics | Spot recurring topics after a pulse, engagement, onboarding, or exit survey |
| People leader reading a shared dashboard | Understand what their population is saying, then open comments |
| Action planning | Pick a high-volume or highly negative topic as the starting point for an initiative |

Primary user of the dashboard remains the HR Admin. Employees do not see this widget while taking a survey.

---

## What it is (and is not)

**It is:** one dashboard widget, bound to **one open-ended question**, that classifies responses into topics and optional sub-topics.

**It is not:**

- **Text report** — that widget lists verbatim comments with attribution. It does not classify topics.
- **Scorecard sentiment bars** — those are favorability splits on *closed-ended* marker scores (Unfavorable / Neutral / Favorable). Text analysis sentiment is Negative / Neutral / Positive on *open text*.
- A word cloud. Topics are a ranked hierarchy, not a cloud of words.
- A separate “Sentiment analysis” widget.

---

## Problem this solves

HR Admins need to go from “we collected 368 comments” to “Leadership Communication is the top topic (42 mentions), mostly negative, and here are the comments about Unclear direction.”

---

## Data the widget shows

Prototype data: `mockTextAnalysisData` and `mockTextAnalysisComments` in `src/data/mock/analyticsData.ts`.  
Component: `src/components/modules/analytics/widgets/TextAnalysisWidget.tsx`.

The widget header shows the analysis name as the title (teal), with the survey name and source question underneath.

Each **topic** has:

- Name (e.g. Leadership Communication, Work-Life Balance, Compensation)
- Mention count — number of responses that include this topic
- Sentiment mix — counts of Negative, Neutral, and Positive among those mentions
- Optional **sub-topics** (e.g. Unclear direction, Delayed decisions, Town halls)

Mention count for a topic equals the sum of its sentiment mix. When sub-topics exist, the topic’s mentions are the union of its sub-topics.

Each **comment** has:

- Parent topic (and sub-topic when applicable)
- Sentiment (negative / neutral / positive)
- Full response text
- A highlight phrase — the part of the comment that maps to the topic or sub-topic

Topics are sorted by mention count, highest first. Long topic names truncate in the row and show in full on hover.

Dashboard filters scale mention and sentiment counts the same way other widgets shrink when a population is filtered. Below the anonymity threshold, `FilteredWidgetGuard` hides the content.

---

## Two modes

`config.showSentiment` is set in create-widget **step 3: Sentiment analysis**. It is off by default. There is no toggle on the widget itself.

### Text analysis only (`showSentiment` off)

**Topics breakdown** — a ranked horizontal bar chart. Use **Topic** / **Sub-topic**, never “theme”.

- Teal widget title (the analysis name, e.g. “What employees like the most about the company/job”).
- Survey name and source question under the title.
- Summary strip: **Total responses**, **Topics** (count, with sub-topic count), **Top topic** (clickable).
- Ranked rows: rank badge (top 3 filled), topic name, bar on a light track (navy → sky as volume drops), **Responses**, **Share** (% of all responses).
- Topics with sub-topics have a chevron. Expanding shows each sub-topic as an indented row with its own thinner bar, responses, and share. The first topic with sub-topics is expanded by default.
- Click any topic or sub-topic row to read its responses.

No sentiment bars, no Topic map, no sentiment filter.

### Sentiment analysis (`showSentiment` on)

Summary strip at the top, four tiles:

- **Responses analysed** — total (or the filtered sentiment’s count and its share), with the number of topics detected
- **Overall sentiment** — one stacked Negative / Neutral / Positive bar for all responses, then each sentiment’s % and response count. No net sentiment score.
- **Strongest topic** — highest net sentiment among topics with at least 10 responses
- **Biggest concern** — lowest net sentiment among topics with at least 10 responses

Strongest topic and Biggest concern open that topic’s responses.

Filters:

- **Sentiment** — button group All / Negative / Neutral / Positive, each with its count. Choosing one sentiment **slices the analysis** to that sentiment only: comment counts, bars, and the topic map all use only those responses.
- **Topic** — all topics, or one topic
- **Sub-topic** — enabled after a topic is chosen

Tabs:

- **Sentiment by topic** — 100% stacked sentiment bar with Topic, Responses, and Net
- **Topic map** — topic circles with sub-topic circles nested inside, plus a “How to read this map” panel

There is no **View responses** button. Click a topic name, a bar segment, or a map circle to read comments.

---

## Sentiment by topic

- Columns: **Topic**, **Responses**, the sentiment chart, **Net** (right-aligned).
- The chart is a **100% stacked bar** per topic, always in the same order: Negative (red), Neutral (amber), Positive (green) — the same colors as the Scorecard sentiment bar. Each segment prints its percentage inside it; the three add up to 100%.
- The Negative / Neutral / Positive legend is the header of the bar column, centred over the bars. Click a segment to open that sentiment’s responses.
- **Net** = % positive − % negative (−100 to +100), colored green / amber / red.
- Rows are ordered by responses, highest first. Headers are labels only (no sort arrows).
- Click the topic name to open comments for the current filter.

When the Sentiment filter is Negative (or Neutral / Positive), the chart switches to single-color bars of that sentiment’s count, and **Net** becomes **% of topic** — the share of that topic’s comments in that sentiment. Topics with zero comments in that sentiment are hidden.

---

## Topic map methodology

Comments are classified into topics and sub-topics.

- **Each large circle** = one topic, labelled at the top. Its **sub-topics are circles nested inside it** — no drill-in needed. Topics without sub-topics are a single solid circle.
- **Size** = number of responses. Area scales with volume, so twice the area means twice the responses. Sub-topic circles are sized relative to each other within their topic.
- **Color** = net sentiment (% positive − % negative) in five bands using the Scorecard / eNPS palette: −100 to −40 (deep red), −39 to −10 (red), −9 to +9 (amber), +10 to +39 (green), +40 to +100 (deep green). A topic circle’s outline and light tint use the topic’s overall score; each sub-topic circle is filled with its own score. The bands are listed as a legend.
- Click a topic or sub-topic circle to read its responses. Hover shows the full name, count, and net score.
- Circles are packed largest-first toward the centre; position carries no meaning.
- A sentiment filter recalculates size and color from **only that sentiment’s comments**, so every bubble takes that sentiment’s color.

This explanation is shown in a “How to read this map” panel beside the chart.

---

## Hierarchy

Topics with sub-topics have a chevron. Expanding a topic reveals its sub-topics without leaving the widget.

- Chevron expands or collapses. It does not open comments.
- Clicking the topic name opens comments for that row.
- Clicking a sentiment segment opens that sentiment.
- Sub-topic names are visually lighter than parent topics.
- A topic with no sub-topics (e.g. Benefits) has no chevron.

---

## Reading comments

Clicking a topic name, bar, or map circle opens a modal titled with that topic or sub-topic.

**Always:**

- The modal lists the actual responses that contributed to that row.
- The relevant topic/sub-topic phrase is highlighted in the comment text.

When sentiment is on:

- The modal opens on the sentiment that was clicked, or the current Sentiment filter.
- Pills at the top switch the list: **All**, **Negative**, **Neutral**, **Positive**, each with a count.
- Every comment also shows its own sentiment label.

Close returns to the widget.

---

## Creating the widget

Add widget → **Text analysis**.

| Step | What the user does |
|---|---|
| Widget | Choose Text analysis |
| Settings | Name and description |
| Source | Pick one survey and deployment, then **one question** (single-select radios). Label is **Question**. |
| Sentiment analysis | Toggle **Include sentiment analysis** (off by default). There is **no Widget size** control. |

New Text analysis widgets are placed full width. Users can still resize on the canvas.

---

## Why these design choices

| Choice | Reason |
|---|---|
| Original list vs Sentiment views | Topic classification and sentiment mix are different jobs. Sentiment stays optional. |
| Sentiment by topic + Topic map | Table for mix and volume; map for structure. Same data, two readings. |
| Filter slices the analysis | “Show me negative” means counts, bars, and map are negative-only — not a highlight on the full mix. |
| Three sentiments only | Negative / Neutral / Positive matches how comments are labeled. |
| No View responses | Topic names, bars, and map circles already open comments. |
| Topic, not Theme | Matches the taxonomy (Industry → Topic → Sub-topic) in Admin. |

---

## Default layout

Full width, 16 grid rows (`w: 12`, `h: 16`) so filters, tabs, and the topic map fit.

---

## Related widgets

| Widget | Relationship |
|---|---|
| Text report | Same source type (open text). Report shows raw quotes; Text analysis shows classified topics. |
| Summary & Recommendations | May cite topics at a narrative level. Text analysis is the inspectable evidence underneath. |
| Scorecard | Closed-ended marker scores. Complementary, not a substitute for comments. |

---

## Prototype notes

- Topic classification and sentiment labels are mocked. There is no live NLP service in this prototype.
- Comment text is generated from templates so lists are long enough to demo scrolling and highlighting. Real comments would be unique.
- Widget title in the catalog is **Text analysis**. Sentiment is optional (`config.showSentiment`).
- `PRD.md` (EX-04) still describes an older concept: a word cloud plus a separate Sentiment catalog item. This document is the source of truth for the current widget.

---

## Acceptance check

- Create flow last step is labeled **Sentiment analysis** and contains the include toggle.
- Text analysis only: **Topics breakdown** horizontal bars with expandable sub-topics; no sentiment mix, map, or sentiment filter; no “theme” wording.
- Sentiment on: **Sentiment by topic** and **Topic map**; filters Topic / Sub-topic / Sentiment; no View responses.
- Sentiment filter slices counts, bars, map, and the Responses analysed tile to that sentiment.
- Topic map nests sub-topic circles inside topic circles and shows the methodology panel (size = responses, color = net sentiment band).
- Sentiment by topic is a labelled 100% stacked bar (Negative / Neutral / Positive) with Responses and right-aligned Net; legend centred over the bars.
- Top of the sentiment widget shows Responses analysed, the Overall sentiment breakdown (no net score), Strongest topic and Biggest concern.
- Labels say **Topic** / **Sub-topic**, not Theme / Sub-theme.
