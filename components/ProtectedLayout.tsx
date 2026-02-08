"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "../context/UserContext"; // adjust path if needed

interface ProtectedLayoutProps {
  children: ReactNode;
}

export default function ProtectedLayout({ children }: ProtectedLayoutProps) {
  const { username } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!username) {
      // if not logged in, redirect to login page
      router.push("/login");
    }
  }, [username, router]);

  // Optionally: show nothing while redirecting
  if (!username) return null;

  return <>{children}</>;
}
