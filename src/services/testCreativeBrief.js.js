require("dotenv").config();

const {generateCreativeBrief} = require("./creativeBrief.service");

async function test() {
    try {
        const brief = await generateCreativeBrief(
            "Create a cinematic, fast-paced travel video for Instagram Reels. Use smooth transitions, uplifting music, and a visually engaging style."
        );

        console.log(JSON.stringify(brief, null, 2));
    } catch (error) {
        console.error("Creative Brief generation failed:", error.message);
    }
}

test();