import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}
export async function matchesPassword(password, stored) {
  const [salt, expected] = (stored || "").split(":");
  const key = await derive(
    password,
    salt || "00000000000000000000000000000000",
  );
  return !!expected && timingSafeEqual(key, Buffer.from(expected, "hex"));
}
