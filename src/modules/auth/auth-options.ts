import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

async function hydrateUserClaims(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      employeeProfile: {
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          departmentId: true,
          organizationId: true,
          status: true,
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return null;
  }

  if (user.employeeProfile?.status === "TERMINATED") {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.employeeProfile?.fullName ?? user.name ?? user.email,
    role: user.role,
    employeeId: user.employeeProfile?.id ?? null,
    employeeCode: user.employeeProfile?.employeeCode ?? null,
    departmentId: user.employeeProfile?.departmentId ?? null,
    organizationId: user.employeeProfile?.organizationId ?? null,
  };
}

const providers: NextAuthOptions["providers"] = [
  CredentialsProvider({
    name: "Work Email & Password",
    credentials: {
      email: { label: "Work Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = credentials?.email?.toLowerCase().trim();
      const password = credentials?.password;

      if (!email || !password) {
        return null;
      }

      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          employeeProfile: {
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              departmentId: true,
              organizationId: true,
              status: true,
            },
          },
        },
      });

      if (!user || !user.passwordHash || !user.isActive) {
        return null;
      }

      if (user.employeeProfile?.status === "TERMINATED") {
        return null;
      }

      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        name: user.employeeProfile?.fullName ?? user.name ?? user.email,
        role: user.role,
        employeeId: user.employeeProfile?.id ?? null,
        employeeCode: user.employeeProfile?.employeeCode ?? null,
        departmentId: user.employeeProfile?.departmentId ?? null,
        organizationId: user.employeeProfile?.organizationId ?? null,
      };
    },
  }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        if (!user.email) return false;
        const dbUser = await hydrateUserClaims(user.email);
        // Only allow provisioned active company employees to sign in via Google SSO
        return dbUser !== null;
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        if (account?.provider === "google" && user.email) {
          const claims = await hydrateUserClaims(user.email);
          if (claims) {
            token.id = claims.id;
            token.role = claims.role;
            token.employeeId = claims.employeeId;
            token.employeeCode = claims.employeeCode;
            token.departmentId = claims.departmentId;
            token.organizationId = claims.organizationId;
            token.name = claims.name;
            token.email = claims.email;
          }
        } else {
          token.id = user.id;
          token.role = user.role;
          token.employeeId = user.employeeId;
          token.employeeCode = user.employeeCode;
          token.departmentId = user.departmentId;
          token.organizationId = user.organizationId;
        }
      } else if (token.email && !token.role) {
        const claims = await hydrateUserClaims(token.email);
        if (claims) {
          token.id = claims.id;
          token.role = claims.role;
          token.employeeId = claims.employeeId;
          token.employeeCode = claims.employeeCode;
          token.departmentId = claims.departmentId;
          token.organizationId = claims.organizationId;
        }
      }

      if (!token.role) {
        token.role = Role.EMPLOYEE;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.employeeId = token.employeeId ?? null;
        session.user.employeeCode = token.employeeCode ?? null;
        session.user.departmentId = token.departmentId ?? null;
        session.user.organizationId = token.organizationId ?? null;
      }
      return session;
    },
  },
};
