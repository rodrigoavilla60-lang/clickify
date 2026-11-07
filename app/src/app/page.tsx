import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { LandingPage } from "@/components/landing-page";

export default async function Home() {
  if (await currentUser()) redirect("/hoje");
  return <LandingPage />;
}
