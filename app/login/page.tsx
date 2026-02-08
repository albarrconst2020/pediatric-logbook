"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { getUserPermissions } from "../../lib/role";
import { useUser } from "../../context/UserContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null); // For friendly messages
  const router = useRouter();
  const { setUser } = useUser();

  // Auto-hide toast after 3 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleLogin = async () => {
    if (!email || !password) {
      setToast("⚠️ Please enter email and password!");
      return;
    }

    setLoading(true);

    try {
      // Firebase sign-in
      await signInWithEmailAndPassword(auth, email, password);

      // Extract username from email
      const username = email.split("@")[0];

      // Get permissions and ensure it's an array
      const userPermissions = getUserPermissions(username);
      const permissionsArray = Array.isArray(userPermissions)
        ? userPermissions
        : [userPermissions];

      // Set user in context
      setUser(username, permissionsArray);

      // Redirect to dashboard
      router.push("/");
    } catch (err: any) {
      // 🚫 No console.error — hide Firebase console errors

      // Friendly pediatric-style message
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        setToast("❌ Incorrect email or password!");
      } else if (err.code === "auth/user-not-found") {
        setToast("❌ User does not exist!");
      } else if (err.code === "auth/too-many-requests") {
        setToast("⚠️ Too many login attempts. Try again later.");
      } else {
        setToast("⚠️ Login error. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-green-50 to-yellow-50 relative overflow-hidden">
      {/* Decorative floating circles */}
      <div className="absolute top-10 left-10 w-24 h-24 bg-green-200 rounded-full opacity-40 animate-pulse"></div>
      <div className="absolute bottom-20 right-20 w-32 h-32 bg-yellow-200 rounded-full opacity-30 animate-pulse"></div>

      <div className="relative z-10 w-full max-w-md p-8 bg-white/90 backdrop-blur-md rounded-3xl shadow-2xl border border-white/30">
        {/* Logo */}
        <div className="flex justify-center mb-6">
          <img
            src="/logo1.png"
            alt="Hospital Logo"
            className="w-24 h-24 rounded-full shadow-md"
          />
        </div>

        <h1 className="text-3xl font-extrabold text-green-800 text-center mb-6">
          Welcome Back
        </h1>

        {/* Input Fields */}
        <div className="flex flex-col gap-4">
          <div className="relative">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-300 rounded-xl p-3 pl-10 focus:outline-none focus:ring-2 focus:ring-green-400 placeholder-gray-400 shadow-sm"
            />
            <span className="absolute left-3 top-3 text-gray-400">📧</span>
          </div>

          <div className="relative">
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-gray-300 rounded-xl p-3 pl-10 focus:outline-none focus:ring-2 focus:ring-green-400 placeholder-gray-400 shadow-sm"
            />
            <span className="absolute left-3 top-3 text-gray-400">🔒</span>
          </div>
        </div>

        {/* Login Button */}
        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full mt-6 bg-gradient-to-r from-green-400 to-yellow-300 text-white font-semibold py-3 rounded-xl shadow-md hover:scale-105 transition transform disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Login"}
        </button>

        {/* Footer */}
        <p className="text-center text-gray-500 mt-4 text-sm">
          Pediatric Dashboard Access
        </p>
      </div>

      {/* Toast Message */}
      {toast && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-red-100 text-red-800 px-6 py-3 rounded-xl shadow-md animate-bounce">
          {toast}
        </div>
      )}
    </div>
  );
}
