const express = require("express")
const { mediaAnalysis } = require("../controllers/mediaAnalysis.controller")
const analyseMediaRouter = express.Router()

analyseMediaRouter.get("/:projectId/userInput/:userInputId/analyseMedia",mediaAnalysis)

module.exports = {
    analyseMediaRouter
}