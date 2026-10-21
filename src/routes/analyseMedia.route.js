const express = require("express")
const { analyseMediaHandler } = require("../services/analyseMedia.controller")
// const { extractMetaData } = require("../controllers/mediaAnalysis.controller")
const analyseMediaRouter = express.Router()

analyseMediaRouter.get("/:projectId/userInput/:userInputId/analyseMedia",analyseMediaHandler)

module.exports = {
    analyseMediaRouter
}