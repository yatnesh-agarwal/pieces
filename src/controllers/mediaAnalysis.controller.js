const ffprobe = require("ffprobe")
const ffprobeStatic = require("ffprobe-static");
const fs = require("node:fs/promises")
const os = require("os")
const path = require("path")

const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const execFileAsync = promisify(execFile);

const { getProjectVideo } = require("./getVideo.controller");
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});


const videoAnalysisPrompt = `
Analyze the entire video from beginning to end for a professional
AI video editor.

Produce factual, chronological, editing-ready analysis of BOTH the
visual content and the audio content.

Do not invent events, dialogue, identities, sounds, lyrics, or timestamps.
Distinguish directly observed content from uncertain interpretations.
Cover the entire video duration and do not assign timestamps beyond it.

VISUAL ANALYSIS
For every meaningful visual event, identify:
- What visibly happens and how the action changes over time.
- People, animals, objects, and movements that can be observed.
- Shot type, framing, camera angle, camera movement, and composition.
- Changes in lighting, location, subject position, or visual continuity.
- Whether the moment is useful as an opening, establishing shot,
  action, reaction, detail, emotional beat, cutaway, or ending.
- Whether the event may be important to the user's editing goal.

AUDIO ANALYSIS
Listen to the audio throughout the video and identify the audible
elements that can be established from the provided media.

For each meaningful audio event, describe:
- Speech, dialogue, narration, commentary, or singing, when audible.
- The spoken words only when they can be reliably understood.
- The likely speaker role when distinguishable, without inventing identity.
- Language, vocal delivery, emotion, and intelligibility when reasonably clear.
- Background music, including its audible mood, energy, tempo impression,
  instrumentation, and changes over time when identifiable.
- Environmental ambience, such as traffic, wind, crowds, room tone,
  or nature sounds, when audible.
- Discrete sound effects and significant foreground sounds.
- Silence, pauses, abrupt audio starts or stops, and meaningful changes
  in loudness or audio texture.
- Approximate start and end timestamps for each meaningful audio event.
- Whether the audio overlaps with visible actions and whether the
  relationship is clearly supported by the timestamps.
- Whether audio appears to continue across visual cuts.
- Potential editing relevance, such as dialogue to preserve, a useful
  music beat, a sound bridge, an emotional pause, or a possible audio cut.

Do not claim exact BPM, key, lyrics, speaker identity, or sound source
unless the provided media supports that conclusion.
Do not assume that music or sound effects are present.
If speech is unclear, mark it as unintelligible rather than guessing.
If an audio event cannot be confidently classified, describe what is
audible and record the uncertainty.
Do not claim that a visible action caused a sound unless the connection
is supported by the footage.

TIMESTAMPS
- Use seconds as numeric values.
- Divide the video into meaningful intervals, usually 1-3 seconds
  when actions or sounds change frequently.
- Split intervals when a meaningful visual or audio event begins or ends.
- Continuous events may span multiple visual intervals when appropriate.
- Keep startTimeSeconds less than endTimeSeconds.
- Use approximate timestamps when exact timing is uncertain.
- Never invent precision or exceed the actual video duration.

EDITING GUIDANCE
For every event, assess its potential use in an edit:
- keep: useful content to preserve.
- trim_candidate: potentially unnecessary or weak material.
- highlight: especially important, engaging, or emotionally meaningful.
- transition: potentially useful for a visual or audio transition.
- review: uncertain content requiring further inspection.

These are recommendations, not editing instructions.
Do not assume a recommended cut is safe without considering context.
Identify possible audio-video synchronization issues only when supported.
Do not assume that a detected music beat is frame-accurate.

CONFIDENCE
Provide a confidence score between 0.0 and 1.0 for each event.
Use lower confidence when timing, speech, source identification,
or interpretation is uncertain.

Return ONLY valid JSON using exactly this structure:

{
  "outputFormat": {
    "videoSummary": "Chronological summary of the visual and audible content",
    "events": [
      {
        "eventId": "event_1",
        "startTimeSeconds": 0.0,
        "endTimeSeconds": 2.5,
        "description": "Specific observable visual action",
        "entities": [],
        "visualComposition": "Shot type, framing, camera movement, and composition",
        "audioDescription": "Audible speech, music, ambience, sound effects, or silence",
        "editingRelevance": "Why this moment matters for editing",
        "suggestedUse": "keep",
        "confidence": 0.0
      }
    ],
    "audioAnalysis": {
      "overallDescription": "Summary of the audio content across the video",
      "speech": [
        {
          "startTimeSeconds": 0.0,
          "endTimeSeconds": 2.0,
          "transcript": "Reliably understood words, or an uncertainty description",
          "speaker": "Observable or cautiously described speaker role",
          "language": "Language if identifiable, otherwise unknown",
          "delivery": "Vocal delivery and emotion when clear",
          "confidence": 0.0
        }
      ],
      "music": [
        {
          "startTimeSeconds": 0.0,
          "endTimeSeconds": 10.0,
          "description": "Audible music characteristics",
          "mood": "Perceived mood, or unknown",
          "tempo": "Approximate impression, or unknown",
          "instruments": [],
          "changes": "Meaningful changes in the music",
          "confidence": 0.0
        }
      ],
      "soundEvents": [
        {
          "startTimeSeconds": 0.0,
          "endTimeSeconds": 1.5,
          "type": "ambience | sound_effect | environmental_sound | silence | other",
          "description": "What is audibly present",
          "editingRelevance": "Potential use in the edit",
          "confidence": 0.0
        }
      ],
      "audioQualityNotes": [],
      "analysisNotes": []
    },
    "analysisNotes": []
  }
}

SCHEMA RULES
- Return all required keys, even when their values are empty arrays.
- Use [] when no events of a particular category are detected.
- Use "unknown" when a value cannot be established reliably.
- Keep event IDs unique.
- Do not add fields or change field names.
- Use only valid JSON, with no Markdown or text outside the JSON object.
`;


function httpError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function getVideoMetaData(filePath) {
    try{
        const info = await ffprobe(filePath,{
                path: ffprobeStatic.path
        })
        return info
    }
    catch(err){
        console.log("Error while fetching metadata: ",err)
        return 
    }
}

async function extractMetaData(videoUrl) {
    try{

        const info = await getVideoMetaData(videoUrl)
        const duration = Number(
            info.streams.find(stream => stream.codec_type === "video")?.duration
        )
        const streams = info.streams || []
        const video = streams.find(
            (stream) => stream.codec_type == "video" && !stream.disposition?.attached_pic
        )

        const audio = streams.filter(
            (stream) => stream.codec_type == "audio" 
        )

        return {
            video, audio, duration
        }
    }
    catch (err) {
        console.log("Error while fetching metadata: ", err);
        return;
    }
}

async function detectShotBoundaries(videoPath, threshold = 0.35) {
    const { stderr: logs } = await execFileAsync(
        process.env.FFMPEG_PATH || "ffmpeg",
        [
            "-nostdin",
            "-hide_banner",
            "-i", videoPath,
            "-vf", `select='gt(scene,${threshold})',showinfo`,
            "-an",
            "-sn",
            "-dn",
            "-f", "null",
            "-",
        ],
        {
            // The source is local, so this protects workers without failing
            // ordinary videos because of a slow S3 stream.
            timeout: 300_000,
            maxBuffer: 16 * 1024 * 1024,
        }
    );

    const timestamps = [
        ...logs.matchAll(/pts_time:([0-9]+(?:\.[0-9]+)?)/g)
    ].map(match => Number(match[1]));

    return [...new Set(timestamps)]
        .sort((a, b) => a - b);
}

function createShotSegments(boundaries, duration) {
    const cutPoints = [
        0,
        ...boundaries.filter(
            time => time > 0 && time < duration
        ),
        duration
    ];

    return cutPoints.slice(0, -1).map((startTime, index) => ({
        shotId: `shot_${String(index + 1).padStart(3, "0")}`,
        startTime,
        endTime: cutPoints[index + 1]
    }));
}

async function downloadVideoToTempFile(videoUrl, mimeType) {
    const response = await fetch(videoUrl);
    if (!response.ok) {
        throw httpError(502, `Could not download the project video (HTTP ${response.status}).`);
    }

    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "pieces-video-"));
    const filePath = path.join(directory, "source-video");
    await fs.writeFile(filePath, Buffer.from(await response.arrayBuffer()));

    return {
        directory,
        file: {
            path: filePath,
            mimetype: mimeType || response.headers.get("content-type") || "video/mp4",
        },
    };
}

async function runVideoAnalysis(videoFile) {
    if (!videoFile?.path) {
        throw httpError(400, "Upload a video first!");
    }

    let uploadedFile = await ai.files.upload({
        file: videoFile.path,
        config: {
            mimeType: videoFile.mimetype,
        },
    });

    while (!uploadedFile.state || uploadedFile.state.toString() !== "ACTIVE") {
        if (uploadedFile.state?.toString() === "FAILED") {
            throw new Error("Gemini failed to process the video.");
        }

        await new Promise((resolve) => setTimeout(resolve, 5000));
        uploadedFile = await ai.files.get({ name: uploadedFile.name });
    }

    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
            {
                fileData: {
                    fileUri: uploadedFile.uri,
                    mimeType: uploadedFile.mimeType,
                },
            },
            { text: videoAnalysisPrompt },
        ],
        config: {
            responseMimeType: "application/json",
        },
    });
const responseText = response.text;

try {
  return JSON.parse(responseText);
} catch (error) {
  console.error("Invalid JSON:", error.message);
  console.error("Raw response:", responseText);
  throw error;
}
}




async function analyseMedia(projectId, userInputId) {
    const { videoUrl, videoMimeType } = await getProjectVideo(projectId, userInputId)
    const downloadedVideo = await downloadVideoToTempFile(videoUrl, videoMimeType);

    try {
        const metadata = await extractMetaData(downloadedVideo.file.path)
        const shotBoundaries = await detectShotBoundaries(downloadedVideo.file.path)
        const shots = createShotSegments(shotBoundaries, metadata.duration);
        const videoAnalysis = await runVideoAnalysis(downloadedVideo.file);

        return {
            metadata, shotBoundaries, shots, videoAnalysis
        }
    } finally {
        await fs.rm(downloadedVideo.directory, { recursive: true, force: true });
    }
}



module.exports = {
    analyseMedia
}
