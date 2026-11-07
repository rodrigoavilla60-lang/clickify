import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentUser, type User } from "@/lib/auth";

export async function requireAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail || user.email.toLowerCase() !== adminEmail) notFound();
  return user;
}
