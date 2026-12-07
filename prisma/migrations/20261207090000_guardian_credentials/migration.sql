CREATE TABLE "GuardianCredential" (
    "studentId" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "encryptedPassword" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "GuardianCredential_pkey" PRIMARY KEY ("studentId"),
    CONSTRAINT "GuardianCredential_studentId_fkey" FOREIGN KEY ("studentId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
