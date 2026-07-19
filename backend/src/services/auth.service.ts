import { User } from "@prisma/client";
import { userRepository, UserRepository } from "../repositories/user.repository";
import { AppError } from "../utils/AppError";
import { hashPassword, comparePassword } from "../utils/password";
import { signAccessToken, signRefreshToken } from "../utils/jwt";
import {
  AuthTokens,
  LoginInput,
  RegisterInput,
  SafeUser,
} from "../types/auth.types";

function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class AuthService {
  constructor(private readonly userRepo: UserRepository) {}

  async register(input: RegisterInput): Promise<{ user: SafeUser; tokens: AuthTokens }> {
    const existing = await this.userRepo.findByEmail(input.email);
    if (existing) {
      throw AppError.conflict("An account with this email already exists");
    }

    const hashedPassword = await hashPassword(input.password);

    const user = await this.userRepo.create({
      name: input.name,
      email: input.email,
      password: hashedPassword,
    });

    const tokens = this.issueTokens(user);

    return { user: toSafeUser(user), tokens };
  }

  async login(input: LoginInput): Promise<{ user: SafeUser; tokens: AuthTokens }> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      throw AppError.unauthorized("Invalid email or password");
    }

    const isPasswordValid = await comparePassword(input.password, user.password);
    if (!isPasswordValid) {
      throw AppError.unauthorized("Invalid email or password");
    }

    const tokens = this.issueTokens(user);

    return { user: toSafeUser(user), tokens };
  }

  async getMe(userId: string): Promise<SafeUser> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw AppError.notFound("User not found");
    }
    return toSafeUser(user);
  }

  private issueTokens(user: User): AuthTokens {
    const payload = { userId: user.id, email: user.email, role: user.role };
    return {
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  }
}

export const authService = new AuthService(userRepository);
