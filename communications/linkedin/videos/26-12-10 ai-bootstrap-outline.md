# Start with AI feature video — exact caption and action sequence

Companion to the LinkedIn post `../posts/26-12-10 ai-bootstrap.md`. There is no narration. Each caption stays visible through the actions in its row, until the next caption replaces it. Status: **recorded** on 2026-12-10 as `../../video/output/26_12_10_ai_bootstrap.mp4` (2 min 2 s), by `../../video/26_12_10_ai_bootstrap.py`. Captions 8, 10, 11 and 13 were reworded at recording: the interface shows no comment on a step's call counts, and the usage pattern's volume opens per day.

**LinkedIn video thumbnail:** `../../video/output/26_12_10_ai_bootstrap_thumbnail.png`, the frame of caption 5: the summary's **Estimated API cost** and **Estimated inference impact** next to the generated model. Upload it with LinkedIn's **Video thumbnail** control.

**Description typed into the panel** (Web only):

> My system is a web tool for modeling the carbon footprint of digital services. 1,000 users each build a model once a week, interacting about 20 times with the server in that session. Each of them also comes back about twice a week to consult a model, with about 5 server interactions. I develop the system with AI: Fable 5.1 for heavy planning, about 1M output tokens a week, and Opus 5.5 for coding, about 5M output tokens a week.

**Prepared off-camera:**

- One real generation was run on 2026-12-10, after steps could state how many times they call each job, and saved to `../../video/26_12_10_ai_bootstrap_answer.json`. It took 1 call, 1,497 input and 1,316 output tokens, and 7.0 s. The summary shows USD 0.000883 and 151.0 mg CO2-eq (EcoLogits, parent model `mistralai/zai-glm-5-3`).
- The recording script serves the interface from its own process with the AI bootstrap enabled. It replaces `views_ai_bootstrap.complete_mistral` with a replay of the saved completion after a 5 s wait, so the screens are real and reproducible. The summary's estimates come from the saved token counts and latency, so they match the real run.
- Start on the model builder with an empty model (no replacement confirmation) and Edge modeling off, so **Web only** is the default scope.

| # | Exact visible caption | On-screen actions while that caption is visible, in order |
|---|---|---|
| 1 | “New: start an e-footprint model from a plain description, with AI (Beta).” | Open **Modeling actions ▾**, hover **Start with AI** and its Beta badge, click it. The description panel opens. |
| 2 | “e-footprint is a modeling language. AI translates what you know into it.” | Hold on the panel; the cursor passes over **Web only**. |
| 3 | “Our example: e-footprint itself, described in a few plain sentences.” | Paste the description into **Describe your system**; hold long enough to read it. |
| 4 | “About a tenth of a US cent per generation, typically under 1 g CO2-eq.” | Hover the indicative cost and impact note under the field. Click **Build my modeling**; the page waits about 5 s for the answer. |
| 5 | “This generation: under 0.1 US cent and 0.15 g CO2-eq.” | The summary appears over the generated model. Hover **Estimated API cost** (USD 0.000883), then **Estimated inference impact** (151.0 mg CO2-eq). |
| 6 | “Model names are matched to the EcoLogits catalog.” | Scroll to **Changes made to the AI answer**; hover the line mapping **Fable 5.1** to **anthropic/claude-fable-5-1**. |
| 7 | “Your job shifts from writing the model to checking the translation.” | Scroll up to **Review your modeling**; hover its checklist. Close the summary. |
| 8 | “Each step has a time spent, and how many times it calls each job.” | Expand **Interactive modeling** on the canvas (App request × 18, Save model × 20) and open it; hover **Time spent by user** (60 min), then the **App request** and **Save model** counts. |
| 9 | “Proofreading: 18 requests plus 20 saves is more than the 20 interactions described.” | Hold on the two counts. |
| 10 | “Not every interaction saves: 18 requests and 2 saves make 20.” | Set **Save model** to 2, save the step, and hover the updated count on the canvas. |
| 11 | “1,000 weekly users became 143 journeys a day, about 4,300 a month.” | Open **Builders weekly**: its monthly usage volume projection opens beside the panel. Scroll to **Initial number of pattern occurrences** (143, Daily) and hover it, then its comment. Close. |
| 12 | “5M weekly Opus tokens: 200 calls of 25,000 tokens.” | Expand **AI-assisted planning and coding** on the canvas (AI planning call × 20, AI coding call × 200) and hover the 200. Open **AI coding call**; hover **Output token count** (25000), then its comment. Close. |
| 13 | “Results › Sources lists the inputs, with the AI's comments.” | Click **Show results**, then **Sources**; scroll to the rows of the database's initial storage need, the save's data transfer and the Opus output token count, hovering each comment. |
| 14 | “AI translates, you proofread: a reviewable model for 0.15 g CO2-eq.” | Hold on the Sources table; clear the caption and hold the final frame. |

