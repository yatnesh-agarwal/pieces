const multer= require("multer")
const prisma = require("../db/prisma")
const {uploadVideo, deleteVideo} = require("../services/s3.service")
const { generateCreativeBrief } = require("../services/creativeBrief.service")

function httpError(statusCode, message){
    const error = new Error(message)
    error.statusCode = statusCode
    return error
}

function runVideoUpload(req,res){
    return new Promise((resolve, reject) => {
        uploadVideo(req, res, (error) => {
            if (error) return reject(error);
            resolve();
        });
     });
}

async function saveUserInput(req,res){
    let videoKey
    let databaseSaved = false

    try{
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

        await runVideoUpload(req,res)

        videoKey = req.file?.key

        const prompt = req.body.prompt?.trim()
        if (!prompt){
            throw httpError(400,"A non-empty prompt is required")
        }

        if (!req.file){
            throw httpError(400,"A video file is required"); // Video upload not mandatory remove this after testing
        }

        const creativeBrief = await generateCreativeBrief(prompt)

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
        console.log("Error: ",err)
    }
}

module.exports = {saveUserInput}