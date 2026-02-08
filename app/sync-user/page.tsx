"use client";

import { useState } from "react";
import {
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { setDoc, doc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const users = [
  { name: "Admin", email: "admin@pedia.com", password: "UnlocKeD", role: "fullAccess" },
  { name: "Nurse 1", email: "nurse1@pedia.com", password: "nurse9592", role: "limitedAccess" },
  { name: "Nurse 2", email: "nurse2@pedia.com", password: "nurse9592", role: "limitedAccess" },
  { name: "Nurse 5", email: "nurse5@pedia.com", password: "nurse999163", role: "limitedAccess" },
  { name: "Nurse 6", email: "nurse6@pedia.com", password: "nurse666", role: "limitedAccess" },
  { name: "Nurse 7", email: "nurse7@pedia.com", password: "nurse777", role: "limitedAccess" },
  { name: "ZCMC MCC", email: "zcmcmcc@pedia.com", password: "mcczcmc", role: "limitedAccess" },
  { name: "Guest", email: "guest@pedia.com", password: "guest123", role: "guest" },
  { name: "Pedia Head", email: "pediahead@pedia.com", password: "pedia1234", role: "fullAccess" },
];

export default function SyncUsersPage() {
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  const syncUsers = async () => {
    setLoading(true);
    setLog([]);

    for (const user of users) {
      try {
        // 1. Sign in to get UID
        const userCredential = await signInWithEmailAndPassword(
          auth,
          user.email,
          user.password
        );

        const authUser = userCredential.user;

        // 2. Create Firestore document using UID
        await setDoc(doc(db, "users", authUser.uid), {
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: serverTimestamp(),
        });

        // 3. Sign out before next user
        await signOut(auth);

        setLog((prev) => [
          ...prev,
          `✅ Synced ${user.email} (UID: ${authUser.uid})`,
        ]);
      } catch (err: any) {
        setLog((prev) => [
          ...prev,
          `⚠️ ${user.email}: ${err.message}`,
        ]);
      }
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-green-50">
      <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-md">
        <h1 className="text-2xl font-bold text-green-700 mb-4 text-center">
          Sync Users to Firestore
        </h1>

        <button
          onClick={syncUsers}
          disabled={loading}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50"
        >
          {loading ? "Syncing..." : "Sync All Users"}
        </button>

        <div className="mt-4 text-sm space-y-1">
          {log.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
