const express = require("express")
const newProjectRouter = express.Router()
const {customAlphabet} = require("nanoid")
const prisma = require("../db/prisma")

const nanoid = customAlphabet("1234567890abcdefghijklmnopqrstuwxyz",15)

newProjectRouter.post("/",async (req,res,next)=>{
   try{
        const projectId = nanoid(15)
        const project = await prisma.project.create({
            data: {
                projectId
            }
        })
        res.status(201).json({
            message: "Project created successfully!",
            project: {
                projectId: project.projectId,
                projectURL: `/project/${projectId}`
            }
        });

    }
    catch(err){
        next(err)
    }
})

module.exports = newProjectRouter