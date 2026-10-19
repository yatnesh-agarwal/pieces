const Groq = require("groq-sdk");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

const SYSTEM_PROMPT = `
You generate Creative Briefs for Autonomous Studio,
an AI-native video editing system.

Convert the user's request into the exact JSON structure
defined by the schema.

Rules:
- Never add, remove, or rename fields.
- Use null for unknown single values.
- Use [] for unknown or empty lists.
- Do not invent footage, scenes, dialogue, or timestamps.
- Preserve the user's explicit requirements.
- Put reasonable creative inferences in assumptions.
- Keep requirements.mustAvoid for things the video must not contain.
- Keep requirements.constraints for creative or technical restrictions.
- Do not generate a shot list, timeline, or editing instructions.
- The Creative Brief describes what the video should achieve,
  not how the editing engine should execute it.
- Never invent duration, resolution, frame rate, or other technical specifications.
- Set unknown technical values to null, even when a platform is specified.
- Infer platform-related aspect ratio only when it is a clear requirement;
  otherwise use null.
- Never invent restrictions such as "no brand logos".
- Put reasonable creative inferences in assumptions, and do not present
  those inferences as confirmed user requirements.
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