const ffprobe = require("ffprobe")
const ffprobeStatic = require("ffprobe-static");
const ffmpeg = require("ffmpeg")
const fs = require("node:fs/promises")
const os = require("os")
const path = require("path")

const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const execFileAsync = promisify(execFile);

const { getProjectVideo } = require("./getVideo.controller");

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

async function detectShotBoundaries(videoUrl, threshold = 0.35) {
    const video = await new ffmpeg(videoUrl, {
        overwrite: true,
        timeout: 120_000
    });

    let logs = "";

    video.on("stderr", chunk => {
        logs += chunk.toString();
    });

    await video
        .addCommand(
            "-vf",
            `select='gt(scene,${threshold})',showinfo`
        )
        .addCommand("-an")
        .addCommand("-sn")
        .addCommand("-dn")
        .addCommand("-f", "null")
        .save("/dev/null");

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




async function analyseMedia(projectId, userInputId) {
    const videoUrl = await getProjectVideo(projectId, userInputId)
    const metadata = await extractMetaData(videoUrl)
    const shotBoundaries = await detectShotBoundaries(videoUrl)
    const shots = await createShotSegments(shotBoundaries, metadata.duration);
 
    return {
        metadata, shotBoundaries, shots
    }
}



module.exports = {
    analyseMedia
}