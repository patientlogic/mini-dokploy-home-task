import Link from "next/link";
import { FormEvent, useState } from "react";
import { authClient } from "@/utils/auth-client";

export default function LoginPage() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name,
          email,
          password,
        });

        if (result.error) {
          throw new Error(result.error.message ?? "Sign up failed");
        }
      } else {
        const result = await authClient.signIn.email({
          email,
          password,
        });

        if (result.error) {
          throw new Error(result.error.message ?? "Sign in failed");
        }
      }

      window.location.href = "/";
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Authentication failed",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-10 font-sans text-zinc-900">
      <main className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">mini-dokploy</h1>
        <p className="mt-2 text-sm text-zinc-600">
          {mode === "sign-in"
            ? "Sign in to manage your deployments."
            : "Create an account to start deploying."}
        </p>

        <div className="mt-6 flex gap-2">
          <button
            className={`rounded-lg px-3 py-1.5 text-sm ${
              mode === "sign-in"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300"
            }`}
            type="button"
            onClick={() => setMode("sign-in")}
          >
            Sign in
          </button>
          <button
            className={`rounded-lg px-3 py-1.5 text-sm ${
              mode === "sign-up"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-300"
            }`}
            type="button"
            onClick={() => setMode("sign-up")}
          >
            Sign up
          </button>
        </div>

        <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
          {mode === "sign-up" && (
            <label className="flex flex-col gap-1">
              <span className="text-sm text-zinc-600">Name</span>
              <input
                className="rounded-lg border border-zinc-300 px-3 py-2"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={isSubmitting}
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-sm text-zinc-600">Email</span>
            <input
              className="rounded-lg border border-zinc-300 px-3 py-2"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-sm text-zinc-600">Password</span>
            <input
              className="rounded-lg border border-zinc-300 px-3 py-2"
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
            />
          </label>

          <button
            className="rounded-lg bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Please wait..."
              : mode === "sign-in"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <p className="mt-6 text-sm text-zinc-500">
          Each account only sees its own deployments.
        </p>
      </main>
    </div>
  );
}
