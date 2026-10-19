/*
  Warnings:

  - You are about to drop the column `video_oid` on the `user_inputs` table. All the data in the column will be lost.
  - Added the required column `video_key` to the `user_inputs` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "user_inputs" DROP COLUMN "video_oid",
ADD COLUMN     "video_key" TEXT NOT NULL;
