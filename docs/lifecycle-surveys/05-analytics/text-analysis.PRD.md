# PRD: Text analysis (Lite · Advanced · Widget UI)

Module: Lifecycle Surveys — Analytics Dashboards  
Route: Dashboard canvas widget (`text_analysis`)  
Catalog title: **Text analysis**  
Catalog description: Use AI to classify open ended questions  

Sources:
- Lite classification + visualization: [Text analysis & Sentiment analysis](https://docs.google.com/presentation/d/1a7AEMN3LLCWrlUPkrbf5vZ-jLa1QNUjw4kaJBTB--Fk/edit?usp=sharing)
- Advanced packaging + create flow: locked to the current prototype

This file is the product source of truth for the prototype. Prefer it wherever slide decks conflict.

**Structure**

1. [Lite](#1-lite) — free package, system topics, TextAI Lite classification  
2. [Advanced](#2-advanced) — paid package, custom / AI codebook, AI credits  
3. [Widget UI](#3-widget-ui) — shared canvas experience for both packages  

Sentiment is an **optional display mode** on the same widget for both packages — not a separate catalog item and not what makes Advanced paid.

---

## Shared framing

### Problem

Closed-ended scores say *how well* things are going. Open text says *why* — but hundreds of raw comments are unreadable.

Priya (HR Admin) needs to go from “we collected 368 comments” to “Leadership Communication is the top topic (42 mentions), mostly negative — here are the comments.”

### Solution

One catalog widget — **Text analysis** — with two create packages (**Lite** / **Advanced**) that land on the **same Widget UI**. What differs is how topics are defined and whether AI credits apply.

| | Lite | Advanced |
|---|---|---|
| Cost | Free | AI credits |
| Topics from | System taxonomy (predefined) | Generate with QP AI, upload template, or upload report codebook |
| Create | Name → source (1 question) → optional sentiment | Name → source (multi-question) → model set up (+ sentiment) |
| Canvas UI | Section 3 | Section 3 (identical) |

There is **no upgrade-in-place** from Lite → Advanced. Create a new Advanced widget when needed.

### Who it is for

| Role | Use |
|---|---|
| HR Admin / People Analytics (primary) | Classify open text after pulse, engagement, onboarding, exit |
| People leader on a shared dashboard | Understand their population, open comments for evidence |
| Action planning | Pick a high-volume or highly negative topic to work on |

Employees do not see this widget while taking a survey.

### What it is not

- **Text report** — raw quotes, no topic classification  
- **Scorecard sentiment** — Unfavorable / Neutral / Favorable on closed-ended markers  
- A word cloud  
- A separate “Sentiment analysis” catalog widget  

---

## 1. Lite

### Why Lite exists

Most admins need a fast, trustworthy read of open-ended comments without configuring a model. Lite uses **TextAI Lite** against **predefined system topics and sub-topics**, with a revamped visualization (Section 3).

Compared to older keyword-only approaches (e.g. Pathos-style matching), TextAI Lite classifies by **context**, not only exact keywords — so comments are not left unanalysed when the exact phrase is missing.

### What Lite includes

- Free — no AI credits  
- Topics / sub-topics from the product taxonomy (Admin: Industry → Topic → Sub-topic)  
- Optional sentiment mode (`config.showSentiment`)  
- One open-ended question per widget  
- Same Widget UI as Advanced (Section 3)

### Create flow (Lite)

Add widget → **Text analysis** → **Lite**

| Step | What the user does |
|---|---|
| Package | Choose **Lite** |
| Settings | Name (teal widget title) and description. No Widget size control. |
| Source | One survey, one deployment, **one** open-ended question (single-select). Label: **Question**. |
| Sentiment analysis | Toggle **Include sentiment analysis** (off by default). |

Config: `analysisMode: 'lite'`, `showSentiment` optional.

### Lite in scope

- TextAI Lite topic + sub-topic classification  
- Optional Negative / Neutral / Positive on free text  
- Bound to one open-ended question in one deployment  
- Dashboard filters scale counts; below anonymity threshold, Filtered Widget Guard hides content  

### Lite out of scope

- Custom codebook upload or AI-generated topics (that is Advanced)  
- Multi-question create in one run  
- Industry selection at widget create  
- AI credits  

---

## 2. Advanced

### Why Advanced exists

Some programs need the model shaped to **their** language: a modeling goal, their codebook, translation, censored sub-themes, optional expert review. That richer path costs **AI credits**. The finished widget still looks like Section 3 — Advanced is packaging and create, not a second visualization.

### What Advanced includes

- Paid — **AI credits** (balance shown in product; footer on every Advanced create step)  
- Codebook: **Generate with QuestionPro AI** | **Upload from template file** | **Upload from report codebook**  
- Modeling goal (required)  
- Language for themes / sub-themes; **Also translate verbatim**  
- **Enable censored sub-themes**; **QuestionPro expert review**  
- Multi-select open-ended questions → **one widget per question**, same base name  
- Optional sentiment on the model set up step  
- Same Widget UI as Lite (Section 3)

### Create flow (Advanced)

Add widget → **Text analysis** → **Advanced** (blocked when AI credits = 0)

| Step | What the user does |
|---|---|
| Package | Choose **Advanced**; see **AI credits available** |
| Settings | Base **widget name** and description |
| Source | Survey, deployment, open-ended questions (**multi-select** allowed) |
| Model set up | Language, translate verbatim, modeling goal, codebook (+ upload when needed), additional settings, **Include sentiment analysis** |

On create with N questions → N widgets, each with the same Advanced model config and base name.

Config: `analysisMode: 'advanced'`, `showSentiment`, plus `language`, `translateVerbatim`, `modelingGoal`, `codebookSource`, `codebookFileName?`, `censoredSubThemes`, `expertReview`.

### AI credits

- Shown on the package step (balance only) and in the modal footer for the whole Advanced path  
- Product rule: consumption based on **number of comments analysed**  
- Prototype: mock balance; **block Advanced at 0** with recharge; do not simulate full metering math  

### Advanced in scope

- Package chooser Lite vs Advanced  
- Fixed two-column model set up (Language / Modeling | Codebook / Additional settings) + sentiment card  
- Multi-question → multiple widgets  
- Zero-credit gate + recharge stub  

### Advanced out of scope

- Upgrade a Lite widget to Advanced in place  
- Real credit metering engine in the prototype  
- Changing the canvas Widget UI vs Lite  

---

## 3. Widget UI

Applies to **both Lite and Advanced**. Package only changes topic source and create — not how Priya reads the widget.

Optional mode is set at create via **Include sentiment analysis** (`config.showSentiment`, default off).

### Mode A — Text analysis only (`showSentiment` off)

**Topics breakdown** — the whole widget. No sentiment bars, map, or sentiment filter.

- Teal title (analysis name); survey name + source question underneath  
- Summary strip: **Total responses** · **Topics** (with sub-topic count) · **Top topic**  
- Ranked rows: rank badge, topic name, bar (navy → sky as volume drops), **Responses**, **Share**  
- Chevron expands sub-topics in place (first topic with sub-topics expanded by default)  
- Click topic / sub-topic **name** to open comments  

### Mode B — Sentiment analysis (`showSentiment` on)

**Summary strip (four tiles)**

| Tile | Content |
|---|---|
| Responses analysed | Total (or filtered sentiment count + share); topics detected |
| Overall sentiment | One stacked Negative / Neutral / Positive bar; % and counts. No net score on this tile. |
| Strongest topic | Highest net among topics with ≥ 10 responses (click opens comments) |
| Biggest concern | Lowest net among topics with ≥ 10 responses (click opens comments) |

**Filters** (one row): **Sentiment** (All / Negative / Neutral / Positive) · **Topic** · **Sub-topic** (enabled after a topic is picked).

The Sentiment filter **slices** the analysis: counts, bars, and Topic map use only that sentiment’s comments — not a highlight on the full mix.

**Tabs**

1. **Sentiment by topic** — Topic · Responses · 100% stacked bar (Neg / Neu / Pos, Scorecard colors) · **Net** (% positive − % negative). Ordered by Responses desc; headers are labels only (no sort toggles). With a sentiment filter on: single-color bars; Net becomes **% of topic**; zero rows hidden.  
2. **Topic map** — large circle = topic; sub-topics nested inside. Size = responses (area-proportional). Color = net sentiment in five red / amber / green bands (Scorecard / eNPS palette). Position has no meaning. Sentiment filter recalculates size/color from that sentiment only. “How to read this map” panel beside the chart.

Click topic name, bar segment, or map circle to open comments. No separate **View responses** control.

### Reading comments

Modal titled by topic / sub-topic. Relevant phrase highlighted. With sentiment on: pills **All / Negative / Neutral / Positive** and per-comment sentiment labels.

### Topic / Sub-topic hierarchy

| Behaviour | Rule |
|---|---|
| Chevron | Expand / collapse only — does **not** open comments |
| Name click | Opens comments (list view) |
| No sub-topics | No chevron |
| Sub-topic rows | Visually lighter than parents |
| Mentions | Topic mentions = union of sub-topics / sum of sentiment mix (no double-count) |
| Wording | Always **Topic** / **Sub-topic** — never Theme |

### Layout defaults

Full width, 16 grid rows (`w: 12`, `h: 16`). Resizable on the canvas after create. No Widget size control in create.

### Dashboard filters & anonymity

Dashboard filters scale mention and sentiment counts like other widgets. Below the anonymity threshold, Filtered Widget Guard hides content.

---

## Related widgets

| Widget | Relationship |
|---|---|
| Text report | Same open-text source; raw quotes vs classified topics |
| Summary & Recommendations | Narrative; Text analysis is inspectable evidence |
| Scorecard | Closed-ended markers; complementary for *how well* vs *why* |

---

## Prototype notes

- Classification and sentiment labels are mocked (no live NLP)  
- AI credits are mock balance + zero gate + recharge stub  
- Multi-question Advanced create adds multiple canvas widgets in one confirm  
- Root `PRD.md` (EX-04) may still mention older catalog wording; **this file wins**  

---

## Acceptance check

**Lite**
- Package Lite → Settings → Source (one open-ended question) → optional Sentiment  
- Topics from system taxonomy; no credits UI required  

**Advanced**
- Package Advanced shows AI credits; blocked at 0 with recharge  
- Settings → Source (multi-select) → Model set up (language, goal, codebook, additional, sentiment)  
- Credits visible in footer on Advanced steps  
- N questions → N widgets, one base name  
- Codebook: AI / template upload / report codebook  

**Widget UI (both)**
- Sentiment off: Topics breakdown only  
- Sentiment on: summary strip, Sentiment by topic, Topic map, slicing Sentiment filter  
- Comments modal with highlights (+ sentiment pills when on)  
- Topic / Sub-topic wording; chevron ≠ open comments  
