import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { jsonCreated, jsonError, jsonOk, requireBody } from "@/server/http";
import { createWorkspaceSchema } from "@/server/validation/workspace";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET() {
  try {
    if (isDemoMode()) {
      return jsonOk({ workspaces: demo.listWorkspaces() });
    }
    const user = await requireSessionUser();
    const workspaces = await prisma.workspace.findMany({
      where: { members: { some: { userId: user.id } } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        updatedAt: true,
        members: { where: { userId: user.id }, select: { role: true } },
        _count: { select: { documents: true, chats: true } },
      },
    });
    return jsonOk({ workspaces });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (isDemoMode()) {
      const body = requireBody(createWorkspaceSchema, await req.json());
      const workspace = demo.createWorkspace(body.name);
      return jsonCreated({ workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug, createdAt: workspace.createdAt } });
    }
    const user = await requireSessionUser();
    const body = requireBody(createWorkspaceSchema, await req.json());

    const workspace = await prisma.workspace.create({
      data: {
        name: body.name,
        createdById: user.id,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
      select: { id: true, name: true, slug: true, createdAt: true },
    });

    return jsonCreated({ workspace });
  } catch (error) {
    return jsonError(error);
  }
}
