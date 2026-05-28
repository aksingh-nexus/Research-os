import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@prooflayer.ai";
  const passwordHash = await bcrypt.hash("password123", 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "Demo User", passwordHash },
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "demo-workspace" },
    update: {},
    create: {
      name: "Demo Workspace",
      slug: "demo-workspace",
      createdById: user.id,
      members: { create: { userId: user.id, role: "OWNER" } },
    },
  });

  await prisma.sourceAuthority.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: "Internal Standards" } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: "Internal Standards",
      type: "INTERNAL_POLICY",
      pattern: "architecture",
      score: 0.95,
    },
  });

  console.log("Seed complete:", { email, password: "password123", workspaceId: workspace.id });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
