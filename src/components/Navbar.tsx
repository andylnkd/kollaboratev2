import { getCurrentViewer } from "@/lib/auth";
import NavbarClient from "@/components/NavbarClient";

export default async function Navbar() {
  const viewer = await getCurrentViewer();

  return (
    <NavbarClient
      viewer={{
        clerkConfigured: viewer.clerkConfigured,
        isAuthenticated: viewer.isAuthenticated,
        isOperator: viewer.isOperator,
        name: viewer.name,
        plan: viewer.plan,
      }}
    />
  );
}
