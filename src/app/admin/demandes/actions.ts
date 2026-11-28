"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { APPLICATION_STATUSES } from "@/lib/travel-application-options";

const schema = z.object({
  id: z.string().min(1),
  status: z.enum(APPLICATION_STATUSES),
});

export async function updateApplicationStatus(formData: FormData) {
  await requireUser();

  const parsed = schema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;

  await prisma.travelApplication.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status },
  });

  revalidatePath("/admin/demandes");
  revalidatePath(`/admin/demandes/${parsed.data.id}`);
}
