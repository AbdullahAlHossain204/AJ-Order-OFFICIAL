import { Prisma, User } from "@prisma/client";
import { prisma } from "../lib/prisma";

/**
 * Repository Pattern: this is the ONLY module allowed to talk to
 * Prisma for the User model. Services depend on this interface,
 * never on `prisma` directly, so the ORM can be swapped or mocked
 * in tests without touching business logic.
 */
export class UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  }
}

export const userRepository = new UserRepository();
