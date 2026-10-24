const express = require("express");
const { createEditingPlan } = require("../services/director.service");

const directorRouter = express.Router();

directorRouter.post("/:projectId/:userInputId/director", async (req, res, next) => {
    try {
        const { projectId, userInputId } = req.params;

        const editingPlan = await createEditingPlan(projectId, userInputId);

        res.status(200).json({ editingPlan });
    } catch (err) {
        next(err);
    }
});

module.exports = directorRouter;