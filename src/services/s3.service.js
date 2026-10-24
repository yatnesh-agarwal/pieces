require("dotenv").config();

const multer = require("multer");
const multerS3 = require("multer-s3");
const fs = require("node:fs");
const { S3Client, DeleteObjectCommand, GetObjectCommand, PutObjectCommand } = require("@aws-sdk/client-s3");
const { randomUUID } = require("node:crypto");


const {getSignedUrl} = require("@aws-sdk/s3-request-presigner")

const s3 = new S3Client({
  region: process.env.AWS_REGION,
});

const bucket = process.env.S3_BUCKET_NAME;

if (!bucket || !process.env.AWS_REGION) {
  throw new Error("AWS_REGION and S3_BUCKET_NAME must be configured");
}

const uploadVideo = multer({
  storage: multerS3({
    s3,
    bucket,
    contentType: multerS3.AUTO_CONTENT_TYPE,

    key(req, file, cb) {
      cb(
        null,
        `projects/${req.params.projectId}/original/${randomUUID()}`
      );
    },
  }),

  limits: {
    files: 1,
    fields: 1,
    parts: 2,
    fieldSize: 64 * 1024,
    fileSize: 2 * 1024 * 1024 * 1024,
  },
}).single("video");

async function deleteVideo(key) {
  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}

async function uploadLocalVideo({ filePath, mimeType, projectId }) {
  const key = `projects/${projectId}/original/${randomUUID()}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: fs.createReadStream(filePath),
      ContentType: mimeType,
    })
  );

  return key;
}


async function getVideoUrl(videoKey) {
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: videoKey
  })

  return getSignedUrl(s3, command, {
    expiresIn: 600,
  })
}

module.exports = { uploadVideo, uploadLocalVideo, deleteVideo, getVideoUrl };
