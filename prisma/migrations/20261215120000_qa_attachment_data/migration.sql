CREATE TABLE "QaAttachmentData" (
    "attachmentId" TEXT NOT NULL,
    "content" BYTEA NOT NULL,
    CONSTRAINT "QaAttachmentData_pkey" PRIMARY KEY ("attachmentId")
);

ALTER TABLE "QaAttachmentData" ADD CONSTRAINT "QaAttachmentData_attachmentId_fkey"
    FOREIGN KEY ("attachmentId") REFERENCES "AudioAttachment"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
