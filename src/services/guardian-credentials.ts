import { compare, hash } from "bcryptjs";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/auth";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { db } from "@/lib/db";
import { check } from "@/lib/security";

function encryptionKey() {
  const configured = process.env.GUARDIAN_ENCRYPTION_KEY;
  if (configured) {
    const key = Buffer.from(configured, "base64");
    if (key.length !== 32 || key.toString("base64") !== configured) {
      throw new Error("Invalid guardian encryption key");
    }
    return key;
  }
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("Guardian encryption key is missing");
  }
  return Buffer.from(hkdfSync("sha256", secret, "", "Spark Academy guardian encryption v1", 32));
}

async function generateCredential(studentId: string, password = randomBytes(24).toString("base64url")) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), nonce);
  cipher.setAAD(Buffer.from(studentId));
  const ciphertext = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return {
    passwordHash: await hash(password, 12),
    encryptedPassword: Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString("base64"),
  };
}

export async function ensureGuardianCredential(tx: Prisma.TransactionClient, studentId: string) {
  if (await tx.guardianCredential.findUnique({ where: { studentId }, select: { studentId: true } })) return;
  await tx.guardianCredential.createMany({
    data: { studentId, ...await generateCredential(studentId) },
    skipDuplicates: true,
  });
}

export async function verifyGuardianPassword(email: string, password: string) {
  const student = await db.user.findUnique({
    where: { email },
    select: {
      id: true, role: true, active: true,
      guardianCredential: { select: { passwordHash: true, version: true } },
    },
  });
  const credential = student?.guardianCredential;
  const valid = await compare(password, credential?.passwordHash ??
    "$2b$12$abcdefghijklmnopqrstuuCglqTiZtqj/G.c7AlMxmAGELqyPG4e");
  if (Buffer.byteLength(password, "utf8") > 72 || !valid || !credential || !student?.active || student.role !== "STUDENT") return null;
  return { id: student.id, version: credential.version };
}

export async function manageGuardianCredential(
  admin: Actor,
  studentId: string,
  action: "reveal" | "generate" | "reset" | "set",
  customPassword?: string,
) {
  check(admin.role === "ADMIN");
  if (action === "set") {
    check(customPassword && customPassword.length >= PASSWORD_MIN_LENGTH && customPassword.trim().length &&
      Buffer.byteLength(customPassword, "utf8") <= 72, 400,
      `Choose a password with at least ${PASSWORD_MIN_LENGTH} characters and at most 72 bytes.`);
  }
  return db.$transaction(async (tx) => {
    const student = await tx.user.findFirst({
      where: { id: studentId, role: "STUDENT", enrollments: { some: {} } },
      select: { id: true },
    });
    check(student, 404, "Enrolled student not found");
    let password: string | undefined;
    if (action === "generate") {
      await ensureGuardianCredential(tx, student.id);
    } else if (action === "set") {
      const credential = await generateCredential(student.id, customPassword);
      await tx.guardianCredential.upsert({
        where: { studentId },
        create: { studentId, ...credential },
        update: { ...credential, version: { increment: 1 } },
      });
    } else if (action === "reset") {
      const data = await generateCredential(student.id);
      const result = await tx.guardianCredential.updateMany({
        where: { studentId }, data: { ...data, version: { increment: 1 } },
      });
      check(result.count, 404, "Guardian credential not found");
    } else {
      const credential = await tx.guardianCredential.findUnique({
        where: { studentId }, select: { encryptedPassword: true },
      });
      check(credential, 404, "Guardian credential not found");
      const encrypted = Buffer.from(credential.encryptedPassword, "base64");
      const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), encrypted.subarray(0, 12));
      decipher.setAAD(Buffer.from(studentId));
      decipher.setAuthTag(encrypted.subarray(12, 28));
      password = Buffer.concat([decipher.update(encrypted.subarray(28)), decipher.final()]).toString("utf8");
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: "guardian." + action, resource: studentId } });
    return password;
  });
}
