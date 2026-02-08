"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { auth } from "../lib/firebase"; // adjust path
import { onAuthStateChanged } from "firebase/auth";
import { getUserPermissions } from "../lib/role"; // adjust path

interface UserContextType {
  username: string | null;
  permissions: string[];
  setUser: (username: string, permissions: string[]) => void;
  logout: () => void;
}

const UserContext = createContext<UserContextType>({
  username: null,
  permissions: [],
  setUser: () => {},
  logout: () => {},
});

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [username, setUsername] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);

  // Restore user from Firebase on app load
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user?.email) {
        const name = user.email.split("@")[0];
        setUsername(name);
        setPermissions(getUserPermissions(name));
      } else {
        setUsername(null);
        setPermissions([]);
      }
    });

    return () => unsubscribe();
  }, []);

  const setUser = (name: string, perms: string[]) => {
    setUsername(name);
    setPermissions(perms);
  };

  const logout = async () => {
    await auth.signOut();
    setUsername(null);
    setPermissions([]);
  };

  return (
    <UserContext.Provider value={{ username, permissions, setUser, logout }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);
