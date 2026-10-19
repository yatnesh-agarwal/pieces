const express = require("express")
const healthRouter = express.Router()

healthRouter.get("/",(req,res)=>{
    res.status(200).json({
        message: "Hey there!"
    })
})

module.exports = healthRouter