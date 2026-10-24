const express = require("express")
const healthRouter = require("./routes/health.route")
const userInputRouter = require("./routes/userInput.route")
const newProjectRouter = require("./routes/newProject.route")
const { analyseMediaRouter } = require("./routes/analyseMedia.route")
const directorRouter = require("./routes/director.route")
const app = express()
app.use(express.json())

app.use("/health",healthRouter)

app.use("/project",newProjectRouter)

app.use("/project",userInputRouter)

app.use("/project",analyseMediaRouter)

app.use("/project",directorRouter)

module.exports = app
