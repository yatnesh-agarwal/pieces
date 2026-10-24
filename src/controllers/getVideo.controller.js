const prisma = require("../db/prisma");
const { getVideoUrl } = require("../services/s3.service");

async function getProjectVideo(projectId, userInputId) {
    try{
        // const {projectId, userInputId} = req.params
        const input = await prisma.userInput.findFirst({
        where: {
            id: BigInt(userInputId),
            projectId,
        },
        select: {
            videoKey: true,
            videoMimeType: true,
        },
        });
        // console.log(`Input: ${input}`)
        if (!input || !input.videoKey){
            const error = new Error("Video not found");
            error.statusCode = 404;
            throw error
        }

        const videoUrl = await getVideoUrl(input.videoKey)

        // return res.status(200).json({
        //     videoUrl,
        //     videoMimeType: input.videoMimeType,
        //     expiresIn: 600,
        // })
        return {
            videoUrl,
            videoMimeType: input.videoMimeType || "video/mp4",
        }


    }
    catch(err){
        console.error("Error retrieving video:", err);

        // return res.status(500).json({
        // error: "Failed to retrieve video",
        // })
        const error = new Error("Failed to retrieve video!",err);
        error.statusCode = 500;
        throw error

    }
}

module.exports = {
    getProjectVideo
}
