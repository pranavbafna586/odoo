import { redirect } from "next/navigation";

// Root just funnels into the app; proxy handles the auth redirect from there.
export default function Home() {
  redirect("/dashboard");
}
