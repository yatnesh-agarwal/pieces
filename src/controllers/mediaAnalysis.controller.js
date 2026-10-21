const ffprobe = require("ffprobe")
const ffprobeStatic = require("ffprobe-static");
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

async function mediaAnalysis(req, res) {
    try{
        // console.log("Media analysis running! 1")
        const {projectId, userInputId} = req.params
        // console.log("Step2",`projectId: ${projectId}, userInputId: ${userInputId}`,)

        const videoUrl = await getProjectVideo(projectId, userInputId)
        // console.log("Media analysis running! 3")
        // console.log("VideoUrl: ",videoUrl)

        const info = await getVideoMetaData(videoUrl)
        const streams = info.streams || []
        const video = streams.find(
            (stream) => stream.codec_type == "video" && !stream.disposition?.attached_pic
        )

        const audio = streams.filter(
            (stream) => stream.codec_type == "audio" 
        )

        return res.status(200).json({
            video,audio
        })
    }
    catch (err) {
        console.log("Error while fetching metadata: ", err);
        return;
    }
}

module.exports = {
    mediaAnalysis
}