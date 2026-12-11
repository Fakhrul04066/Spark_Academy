CREATE TABLE "ExamQuestionImage" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  CONSTRAINT "ExamQuestionImage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ExamQuestionImage_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "ExamQuestion" ADD COLUMN "imageId" TEXT;
CREATE UNIQUE INDEX "ExamQuestion_imageId_key" ON "ExamQuestion"("imageId");
ALTER TABLE "ExamQuestion" ADD CONSTRAINT "ExamQuestion_imageId_fkey"
  FOREIGN KEY ("imageId") REFERENCES "ExamQuestionImage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
