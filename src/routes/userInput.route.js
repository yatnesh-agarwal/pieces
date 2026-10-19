const express = require("express");
const { saveUserInput } = require("../controllers/saveUserInput.controller");

const userInputRouter = express.Router();

userInputRouter.post("/:projectId/userInput", saveUserInput);

module.exports = userInputRouter;