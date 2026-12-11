CREATE TABLE "ProfilePhoto" (
    "userId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ProfilePhoto_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "ProfilePhoto_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
