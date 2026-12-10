# Start with AI — LinkedIn post

> Draft for Vincent's personal LinkedIn, to accompany the Start with AI video
> ([outline](../videos/26-12-10%20ai-bootstrap-outline.md)).

𝗲-𝗳𝗼𝗼𝘁𝗽𝗿𝗶𝗻𝘁 𝗳𝗲𝗮𝘁𝘂𝗿𝗲 𝗵𝗶𝗴𝗵𝗹𝗶𝗴𝗵𝘁: start a model from a plain description, with AI (Beta)

You can think of e-footprint, the open-source tool I develop within the Boavizta association to model the carbon footprint of digital services, as a modeling language. Its words are usage patterns (how many people start which journey, from which device and country), usage journeys and their steps, the jobs each step triggers on servers or AI APIs, and the infrastructure behind them. Once a system is written in that language, e-footprint computes its footprint, hour by hour.

A major part of modeling is then translation: turning your understanding of your system, and the data you have about it, into e-footprint's language. “1,000 users build a model once a week” becomes a usage pattern of 143 journeys a day. “5M output tokens a week with Opus” becomes a weekly journey making 200 calls of 25,000 tokens each.

Turns out AI is very strong at translation. So the e-footprint interface can now start a model from a few sentences describing your system: its usages, their volumes, its infrastructure, the AI models it calls. You get back a complete, computable model, with comments saying how the AI derived its estimates. From there it is an ordinary model, reviewed and edited like any other: the AI translates, you proofread.

𝗙𝗿𝘂𝗴𝗮𝗹 𝗯𝘆 𝗱𝗲𝘀𝗶𝗴𝗻: one request to a small model (GLM-5.3 Flash, on Mistral infrastructure), and a single correction request only when the first answer cannot be built into a model. A generation typically costs about a tenth of a US cent and under half a gram of CO2-eq; the one in the video cost 0.09 cent and 0.15 g, by EcoLogits estimates. Since e-footprint exists to make digital impact visible, the panel shows its own estimated cost and impact, before and after each generation. Your description is neither stored nor logged.

🎥 In the video, e-footprint describes itself: its weekly users, and the AI models I use to develop it. Watch the description turn into a model in a few seconds, then the proofreading: time spent, call counts, volumes, tokens per call, and one count that needed correcting. The feature is in Beta: try Start with AI on https://e-footprint.boavizta.org and tell me how the translation goes.

#efootprint #boavizta #greenit
