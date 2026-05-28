"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const [name, setName] = useState("Demo User");
  const [email, setEmail] = useState("demo@prooflayer.ai");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.auth.signup(email, password, name);
      router.push(nextPath?.startsWith("/workspace") ? nextPath : "/workspace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    }
  };

  return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <form onSubmit={onSubmit} style={{ width: 360, border: "1px solid #eaeaea", borderRadius: 12, padding: 24, background: "white" }}>
        <h1 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Create account</h1>
        <label style={{ display: "block", fontSize: 12, marginBottom: 6 }}>Name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} style={{ width: "100%", border: "1px solid #ddd", borderRadius: 8, padding: 10, marginBottom: 12 }} />
        <label style={{ display: "block", fontSize: 12, marginBottom: 6 }}>Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: "100%", border: "1px solid #ddd", borderRadius: 8, padding: 10, marginBottom: 12 }} />
        <label style={{ display: "block", fontSize: 12, marginBottom: 6 }}>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: "100%", border: "1px solid #ddd", borderRadius: 8, padding: 10, marginBottom: 12 }} />
        {error && <div style={{ color: "#b91c1c", fontSize: 12, marginBottom: 12 }}>{error}</div>}
        <button type="submit" style={{ width: "100%", background: "#ff7a00", color: "white", borderRadius: 10, padding: 10, fontWeight: 600 }}>
          Sign up
        </button>
        <div style={{ marginTop: 12, fontSize: 12, opacity: 0.75 }}>
          Already have an account?{" "}
          <a href={nextPath ? `/auth/login?next=${encodeURIComponent(nextPath)}` : "/auth/login"} style={{ textDecoration: "underline" }}>
            Login
          </a>
        </div>
      </form>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>Loading…</div>}>
      <SignupForm />
    </Suspense>
  );
}

