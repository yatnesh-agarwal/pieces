const { analyseMedia } = require("../controllers/mediaAnalysis.controller");

async function analyseMediaHandler(req, res, next) {
    try {
        const { projectId, userInputId } = req.params

        const result = await analyseMedia(projectId, userInputId)

        return res.status(200).json(result)
    } catch (err) {
        return next(err)
    }
}

module.exports = {
    analyseMediaHandler
}