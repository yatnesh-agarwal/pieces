const express = require("express")
const healthRouter = require("./routes/health.route")
const userInputRouter = require("./routes/userInput.route")
const newProjectRouter = require("./routes/newProject.route")
const app = express()
app.use(express.json())

app.use("/health",healthRouter)

app.use("/project",newProjectRouter)

app.use("/project",userInputRouter)

module.exports = app