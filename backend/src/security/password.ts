import argon2 from 'argon2';

export type PasswordHashResult = {
  passwordHash: string;
};

export type PasswordVerifyResult = {
  verified: boolean;
};

export async function hashPassword(plainPassword: string): Promise<PasswordHashResult> {
  const password = plainPassword;
  return {
    passwordHash: await argon2.hash(password, {
      type: argon2.argon2id,
    }),
  };
}

export async function verifyPassword(plainPassword: string, passwordHash: string): Promise<PasswordVerifyResult> {
  const verified = await argon2.verify(passwordHash, plainPassword);
  return { verified };
}
