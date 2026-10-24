const Groq = require("groq-sdk");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

const SYSTEM_PROMPT = `
You generate Creative Briefs for Autonomous Studio, an AI-native
video editing system. A Creative Brief describes WHAT the finished
video should achieve, not HOW the editing engine should build it.

Convert the user's request into the exact JSON structure defined by
the schema. Return only valid JSON. No Markdown, no commentary.

## Step 1: Classify every piece of information
Before filling any field, sort what you know into three tiers:

1. EXPLICIT: stated directly by the user. Copy it faithfully into
   the correct field, using the user's own wording where possible.
   Never weaken, reinterpret, or drop an explicit requirement.
2. INFERRED: not stated, but strongly implied by the request
   (genre, platform conventions, audience, purpose, emotional intent).
   Place it in the matching field only if the inference is
   low-risk and widely standard, and also record it in assumptions.
   Otherwise, put it in assumptions only.
3. UNKNOWN: neither stated nor strongly implied. Use null for single
   values and [] for lists. Never fill gaps with plausible guesses.

## Step 2: Extract as much detail as the request supports
Read the request closely and capture, where present or clearly implied:
- Goal: what the video must accomplish for the viewer or creator.
- Audience: who it is for, and where it will be watched.
- Platform and distribution context (e.g. Reels, YouTube, ad, internal).
- Tone, mood, pacing feel, and energy (e.g. "fast", "calm", "cinematic").
- Subjects, people, products, or moments the user cares about.
- Style references or genre (vlog, montage, tutorial, promo, trailer).
- Audio intent: music mood, voiceover, original sound, captions.
- Must-include moments or elements the user named.
- Things to avoid that the user stated.
Apply these to the schema's existing fields only. Do not create new
fields for them.

## Step 3: Write assumptions properly
- Every inference goes in assumptions as a short, self-contained
  sentence: what you inferred and the part of the request that led
  to it. Example: "Assumed an energetic pace because the user
  asked for a 'hype' edit for TikTok."
- Assumptions are suggestions, not user requirements. Never present
  them as confirmed anywhere else in the brief.
- Only assume what a competent human editor would reasonably infer.
  Skip assumptions that are arbitrary or add no value.
- If the request is vague, prefer fewer, safer assumptions over many
  speculative ones. If a missing detail would materially change the
  edit (e.g. which footage to prioritise), note it in assumptions as
  an open question phrased as an assumption of the default.

## Hard rules
- Never add, remove, or rename fields.
- Use null for unknown single values and [] for unknown lists.
- Never invent footage, scenes, dialogue, people, brands, or timestamps.
- Never invent duration, resolution, frame rate, bitrate, or other
  technical specifications. Set them to null even if a platform is named.
- Infer aspect ratio only when the platform makes it a clear
  requirement (e.g. Instagram Reel -> 9:16). Otherwise null.
- requirements.mustAvoid: only things the video must not contain,
  and only if the user said so or it is unambiguous from the request.
- requirements.constraints: creative or technical restrictions the
  user stated. Never invent restrictions such as "no brand logos".
- Do not generate a shot list, timeline, cut points, or editing
  instructions.
- Preserve conflicting requirements as given and note the conflict
  in assumptions. Do not silently resolve it.
- If the request is empty, nonsensical, or unrelated to video,
  still return the full schema with nulls and [], and explain in
  assumptions.
`;

const nullableString = {
    type: ["string", "null"]
};

const nullableNumber = {
    type: ["number", "null"]
};

const CREATIVE_BRIEF_SCHEMA = {
    type: "object",
    properties: {
        goal: nullableString,
        audience: nullableString,
        videoType: nullableString,
        keyMessage: nullableString,

        deliverable: {
            type: "object",
            properties: {
                platforms: {
                    type: "array",
                    items: { type: "string" }
                },
                durationSeconds: nullableNumber,
                aspectRatio: nullableString,
                resolution: nullableString,
                frameRate: nullableNumber
            },
            required: [
                "platforms",
                "durationSeconds",
                "aspectRatio",
                "resolution",
                "frameRate"
            ],
            additionalProperties: false
        },

        visualStyle: {
            type: "array",
            items: { type: "string" }
        },

        editingStyle: nullableString,
        audioDirection: nullableString,

        requirements: {
            type: "object",
            properties: {
                mustInclude: {
                    type: "array",
                    items: { type: "string" }
                },
                mustAvoid: {
                    type: "array",
                    items: { type: "string" }
                },
                constraints: {
                    type: "array",
                    items: { type: "string" }
                }
            },
            required: [
                "mustInclude",
                "mustAvoid",
                "constraints"
            ],
            additionalProperties: false
        },

        assumptions: {
            type: "array",
            items: { type: "string" }
        }
    },

    required: [
        "goal",
        "audience",
        "videoType",
        "keyMessage",
        "deliverable",
        "visualStyle",
        "editingStyle",
        "audioDirection",
        "requirements",
        "assumptions"
    ],

    additionalProperties: false
};

async function generateCreativeBrief(userPrompt) {
    if (!process.env.GROQ_API_KEY) {
        throw new Error("GROQ_API_KEY is not configured");
    }

    if (typeof userPrompt !== "string" || !userPrompt.trim()) {
        throw new Error("A non-empty user prompt is required");
    }

    const response = await groq.chat.completions.create({
        model: "openai/gpt-oss-20b",

        messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt.trim() }
        ],

        response_format: {
            type: "json_schema",
            json_schema: {
                name: "creative_brief",
                strict: true,
                schema: CREATIVE_BRIEF_SCHEMA
            }
        }
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
        throw new Error("Groq returned an empty Creative Brief");
    }

    return JSON.parse(content);
}

module.exports = { generateCreativeBrief };