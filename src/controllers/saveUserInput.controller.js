const prisma = require("../db/prisma")
const { uploadLocalVideo, deleteVideo } = require("../services/s3.service")
const { generateCreativeBrief } = require("../services/creativeBrief.service")
const {GoogleGenAI} = require("@google/genai");
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
})
const systemPrompt = `
Analyze the video from beginning to end for a downstream AI video editor.

Describe what is VISIBLY and AUDIBLY happening, in chronological order.
Be specific and objective. Do not invent people, actions, dialogue,
sounds, or events that cannot be established from the video.

TIMESTAMP REQUIREMENTS:
- Cover the entire video, from 0 seconds to the end.
- Divide it into small, meaningful time intervals.
- Prefer intervals of 1-3 seconds when action changes frequently.
- Give accurate startTimeSeconds and endTimeSeconds for each event.
- Split an interval whenever a meaningful action, camera view,
  visible object, or audio event changes.
- Describe continuous actions across their actual duration.
- Never assign timestamps beyond the video's duration.
- If a timestamp is uncertain, use an approximate value.
- Do not invent precision that cannot be supported by the footage.

For every event describe:
- The exact visible action and what changes during this interval.
- People, animals, objects, and their movements.
- Camera movement, shot type, and framing.
- Relevant sounds, speech, and commentary when audible.
- Editing relevance and confidence.

Example of the required detail:
If a bird enters a room between 2 and 6 seconds, describe when it
first appears, how it moves, where it goes, and when it leaves,
using separate intervals if its behavior changes.

Return ONLY valid JSON in this structure:
{
  "outputFormat": {
    "videoSummary": "Chronological summary of the entire video",
    "events": [
      {
        "eventId": "event_1",
        "startTimeSeconds": 0.0,
        "endTimeSeconds": 2.0,
        "description": "Specific observable action during this interval",
        "entities": [],
        "visualComposition": "Camera angle, framing, and movement",
        "audioDescription": "Audible speech or sounds, or none detected",
        "editingRelevance": "Potential editing use",
        "suggestedUse": "keep",
        "confidence": 0.0
      }
    ],
    "analysisNotes": []
  }
}

Use unique event IDs. Do not combine unrelated actions into one event.
Do not describe events from commentary as visually confirmed unless
they are actually visible. Do not add Markdown or extra fields.
`;


function httpError(statusCode, message){
    const error = new Error(message)
    error.statusCode = statusCode
    return error
}

async function creative_brief(prompt) {
    return await generateCreativeBrief(prompt);
}

async function saveUserInput(req,res){
    let videoKey
    let databaseSaved = false

    try{
        const videoFile = req.file
        const {projectId} = req.params
        const project = await prisma.project.findUnique({
            where: {projectId},
            select: {projectId : true}
        })

        if (!project){
            return res.status(404).json({
                error: "Project not found!"
            })
        }

        const prompt = req.body.prompt?.trim()
        if (!prompt){
            throw httpError(400,"A non-empty prompt is required")
        }

        if (!req.file){
            throw httpError(400,"A video file is required"); // Video upload not mandatory remove this after testing
        }

        // const creativeBrief = await generateCreativeBrief(prompt)
        const creativeBrief = await creative_brief(prompt)
        videoKey = await uploadLocalVideo({
            filePath: videoFile.path,
            mimeType: videoFile.mimetype,
            projectId,
        })

        const savedInput = await prisma.$transaction(async (tx) => {
            const input = await tx.userInput.create({
                data: {
                    projectId,
                    prompt,
                    videoKey,
                    videoMimeType: req.file.mimetype,
                    videoSize: BigInt(req.file.size),
                    creativeBrief
                },
            })

            await tx.project.update({
                where: {projectId},
                data: {status: "INPUT_RECEIVED"}
            })
            return input
        })

        databaseSaved = true
        return res.status(201).json({
            message: "Prompt and video saved successfully.",
            projectId,
            userInputId: String(savedInput.id),
            status: "INPUT_RECEIVED",
            creativeBrief
        });

    }catch(err){
        if (videoKey && !databaseSaved) {
            await deleteVideo(videoKey).catch((deleteError) => {
                console.error("Failed to remove uploaded video:", deleteError)
            })
        }
        console.log("Error: ",err)
        return res.status(err.statusCode || 500).json({
            error: err.message || "Failed to save prompt and video.",
        })
    }
}





// async function runVideoAnalysis(videoFile) {
//     if (!videoFile) {
//         throw httpError(400, "Upload a video first!");
//     }

//     let uploadedFile = await ai.files.upload({
//         file: videoFile.path,
//         config: {
//             mimeType: videoFile.mimetype,
//         },
//     });

//     // Wait until Gemini finishes processing the video.
//     while (
//         !uploadedFile.state ||
//         uploadedFile.state.toString() !== "ACTIVE"
//     ) {
//         if (uploadedFile.state?.toString() === "FAILED") {
//             throw new Error("Gemini failed to process the video.");
//         }

//         await new Promise(resolve => setTimeout(resolve, 5000));

//         uploadedFile = await ai.files.get({
//             name: uploadedFile.name,
//         });
//     }

//     const response = await ai.models.generateContent({
//         model: "gemini-3-flash-preview",
//         contents: [
//             {
//                 fileData: {
//                     fileUri: uploadedFile.uri,
//                     mimeType: uploadedFile.mimeType,
//                 },
//             },
//             {
//                 text: systemPrompt,
//             },
//         ],
//         config: {
//             responseMimeType: "application/json",
//         },
//     });

//     return JSON.parse(response.text);
// }


module.exports = {saveUserInput, creative_brief}
