-- CreateTable
CREATE TABLE "projects" (
    "project_id" VARCHAR(15) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'AWAITING_INPUT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("project_id")
);

-- CreateTable
CREATE TABLE "user_inputs" (
    "id" BIGSERIAL NOT NULL,
    "project_id" VARCHAR(15) NOT NULL,
    "prompt" TEXT NOT NULL,
    "video_oid" OID NOT NULL,
    "video_mime_type" TEXT,
    "video_size" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_inputs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_inputs_project_id_idx" ON "user_inputs"("project_id");

-- AddForeignKey
ALTER TABLE "user_inputs" ADD CONSTRAINT "user_inputs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("project_id") ON DELETE CASCADE ON UPDATE CASCADE;
