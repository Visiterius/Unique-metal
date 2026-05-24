import { redirect } from "next/navigation";
import { getSessionProfile, homePathForRole } from "@/lib/auth";

// Landing route: send people to the right place based on their role.
// (The proxy already redirects logged-out users to /login.)
export default async function Home() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  redirect(homePathForRole(session.profile));
}
