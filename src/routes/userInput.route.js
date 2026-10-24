const express = require("express");
const { saveUserInput } = require("../controllers/saveUserInput.controller");
const upload = require("../middlewares/upload");

const userInputRouter = express.Router();

userInputRouter.post(
  "/:projectId/userInput",
  upload.single("video"),
  saveUserInput
);

module.exports = userInputRouter;