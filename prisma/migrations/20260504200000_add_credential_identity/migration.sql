-- CreateTable
CREATE TABLE "CredentialIdentity" (
    "userId" TEXT NOT NULL,
    "usernameNorm" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CredentialIdentity_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "CredentialIdentity_usernameNorm_key" ON "CredentialIdentity"("usernameNorm");

-- AddForeignKey
ALTER TABLE "CredentialIdentity" ADD CONSTRAINT "CredentialIdentity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
