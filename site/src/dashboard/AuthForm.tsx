import { Banner, Button, Input, Tabs } from "@cloudflare/kumo";
import { useState, type FormEvent } from "react";
import { cloud, type Account } from "./api";

/** Sign up or log in to the dashboard. */
export function AuthForm({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      onSignedIn(mode === "signup" ? await cloud.signUp(email, password) : await cloud.logIn(email, password));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-20">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="m-0 text-2xl font-semibold text-kumo-strong">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
        <p className="m-0 text-sm text-kumo-subtle">Get a publishable key and add Intent UI to your app, with no server to run.</p>
      </div>
      <Tabs
        variant="segmented"
        value={mode}
        onValueChange={(value: string) => setMode(value === "login" ? "login" : "signup")}
        tabs={[
          { value: "signup", label: "Sign up" },
          { value: "login", label: "Log in" },
        ]}
      />
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input
          label="Password"
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          description={mode === "signup" ? "At least 10 characters." : undefined}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && <Banner variant="error" description={error} />}
        <Button type="submit" variant="primary" loading={pending}>
          {mode === "signup" ? "Create account" : "Log in"}
        </Button>
      </form>
    </div>
  );
}
