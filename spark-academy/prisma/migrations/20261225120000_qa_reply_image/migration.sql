ALTER TABLE "QuestionReply" ADD COLUMN "imageId" TEXT;
CREATE UNIQUE INDEX "QuestionReply_imageId_key" ON "QuestionReply"("imageId");
ALTER TABLE "QuestionReply" ADD CONSTRAINT "QuestionReply_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "AudioAttachment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
