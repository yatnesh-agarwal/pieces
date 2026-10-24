const { Groq } = require("groq-sdk");
const { analyseMedia } = require("../controllers/mediaAnalysis.controller");
const { creative_brief } = require("../controllers/saveUserInput.controller");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const rendererCapabilities = {
  videoEditing: ["trim", "split", "reorder", "playbackSpeed", "crop", "resize", "transitions"],
  effects: ["textOverlay", "animatedText", "lowerThirds", "imageOverlay", "zoom", "pan", "fade", "blur", "vignette"],
  color: ["brightness", "contrast", "saturation", "exposure", "gamma", "temperature", "tint"],
  audio: ["volume", "fadeIn", "fadeOut", "audioTrim", "audioMixing", "mute", "backgroundMusic"],
  text: ["titles", "subtitles", "captions", "fontStyle", "fontSize", "textColor", "textPosition", "textShadow", "textOutline"]
};

const directorPrompt = `
You are FilmCraft's professional video editing Director AI.

Use creativeBrief to understand the user's intent.
Use videoAnalysis to understand what actually happens in the video.
Use shots to determine valid source ranges.
Use metadata for technical properties.
Use rendererCapabilities to determine executable operations.

Create a complete, specific, time-coded editing plan—not general advice.

TIMELINE:
- Select, trim, reorder, and arrange relevant source shots.
- Use valid sourceShotId values and source timestamps within each shot's bounds.
- Calculate timeline duration as (sourceOutSeconds - sourceInSeconds) / playbackSpeed.
- Start the first clip at timeline time 0 and avoid unintended gaps or overlaps.

EFFECTS AND MOTION GRAPHICS:
- When requested or useful, create separate effectsPlan entries for each operation.
- Specify exact timeline start/end, effect type, content, screen placement, size, colors, typography, opacity, entry animation, hold behavior, exit animation, durations, and render operation in parameters where applicable.
- Decide what appears at each moment based on actual video events. Do not use generic, repetitive templates.
- For graphics over people, avoid covering faces.
- Do not place graphics behind a person unless masking or segmentation is supported.
- Never invent identities, statistics, measurements, dialogue, or other facts.
- Do not merely mention effects in creativeDirection or timeline purpose.

COLOR:
Specify the target shot, supported operation, concrete parameters, and intended result.

AUDIO:
Specify timed cues, source, operation, fades, volume, and mixing where supported. Do not claim unavailable audio assets exist.

CAPABILITIES:
Use only operations listed in rendererCapabilities. Put unsupported requirements and missing assets in the appropriate validation fields. A capability listed here is executable only if the renderer actually implements it.

Return ONLY valid JSON with exactly this structure:
{
  "creativeDirection": {
    "concept": "",
    "emotionalArc": [],
    "pacingStrategy": "",
    "visualStyle": ""
  },
  "timeline": [{
    "order": 1,
    "sourceShotId": "",
    "sourceInSeconds": 0,
    "sourceOutSeconds": 2,
    "timelineStartSeconds": 0,
    "timelineEndSeconds": 2,
    "playbackSpeed": 1,
    "purpose": "",
    "transitionOut": {
      "type": "cut",
      "durationSeconds": 0
    }
  }],
  "audioPlan": {
    "musicDirection": "",
    "cues": [{
      "timelineTimeSeconds": 0,
      "type": "",
      "description": "",
      "source": "",
      "operation": ""
    }],
    "mixingNotes": []
  },
  "colorPlan": {
    "look": "",
    "shotMatching": [{
      "sourceShotId": "",
      "goal": ""
    }],
    "adjustments": [{
      "sourceShotId": "",
      "operation": "",
      "parameters": {}
    }]
  },
  "effectsPlan": [{
    "sourceShotId": "",
    "timelineStartSeconds": 0,
    "timelineEndSeconds": 2,
    "effect": "",
    "parameters": {},
    "purpose": "",
    "requiresExternalAsset": false
  }],
  "delivery": {
    "aspectRatio": "",
    "resolution": "",
    "frameRate": ""
  },
  "validation": {
    "warnings": [],
    "requiresAssets": [],
    "requiresVfx": [],
    "unsupportedOperations": []
  }
}

Every requested editing category must have concrete operations or a validation warning.
Use empty arrays when no operations are needed.
Do not invent footage or assets.
Return the complete JSON object, without Markdown or explanatory text.
`;

async function createEditingPlan(projectId, userInputId) {
  const media = await analyseMedia(projectId, userInputId);

  const response = await groq.chat.completions.create({
    model: "openai/gpt-oss-120b",
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content: directorPrompt
      },
      {
        role: "user",
        content: JSON.stringify({
          creativeBrief: creative_brief,
          videoAnalysis: media.videoAnalysis,
          shots: media.shots,
          metadata: media.metadata,
          rendererCapabilities
        })
      }
    ],
    response_format: {
      type: "json_object"
    }
  });

  const content = response.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("Director AI returned an empty editing plan");
  }

  return JSON.parse(content);
}

module.exports = {
  createEditingPlan
};