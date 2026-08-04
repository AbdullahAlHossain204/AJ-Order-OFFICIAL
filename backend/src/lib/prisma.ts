import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

// Type-safe Multi-tenant Prisma Client Extension
export const getTenantPrisma = (shopId: string) => {
  return prisma.$extends({
    query: {
      customer: {
        async findMany({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async findFirst({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async count({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async create({ args, query }: { args: any; query: any }) {
          // UncheckedInput allows directly passing shopId without full relation object
          args.data = { shopId, ...args.data } as typeof args.data;
          return query(args);
        },
        async updateMany({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async deleteMany({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        }
      },
      order: {
        async findMany({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async findFirst({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async count({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async create({ args, query }: { args: any; query: any }) {
          // UncheckedInput allows directly passing shopId without full relation object
          args.data = { shopId, ...args.data } as typeof args.data;
          return query(args);
        },
        async updateMany({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        },
        async deleteMany({ args, query }: { args: any; query: any }) {
          args.where = { ...args.where, shopId };
          return query(args);
        }
      }
    }
  });
};