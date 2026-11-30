import { Button, Loader } from "@cloudflare/kumo";
import { Toasty } from "@cloudflare/kumo/components/toast";
import { useEffect, useState } from "react";
import { navigate } from "../router";
import { cloud, type Account } from "./api";
import { AuthForm } from "./AuthForm";
import { ProjectsView } from "./ProjectsView";
import { ProjectView } from "./ProjectView";

/** /dashboard: sign up or log in, then projects (/dashboard) and a project (/dashboard/projects/:id). */
export function DashboardApp({ pathname }: { pathname: string }) {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  useEffect(() => {
    document.title = "Dashboard · Intent UI";
    // Not signed in (or the API is unreachable): show the sign-in form.
    cloud.me().then(setAccount, () => setAccount(null));
  }, []);

  if (account === undefined) {
    return (
      <div className="flex justify-center py-32">
        <Loader />
      </div>
    );
  }
  if (account === null) return <AuthForm onSignedIn={setAccount} />;

  const projectId = /^\/dashboard\/projects\/([^/]+)/.exec(pathname)?.[1];
  const logOut = async () => {
    await cloud.logOut();
    setAccount(null);
    navigate("/dashboard");
  };
  return (
    <Toasty>
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
        <div className="flex items-center justify-between gap-3 text-sm text-kumo-subtle">
          <span>
            Signed in as <span className="font-medium text-kumo-default">{account.email}</span>
          </span>
          <Button size="sm" variant="ghost" onClick={() => void logOut()}>
            Log out
          </Button>
        </div>
        {projectId ? <ProjectView key={projectId} id={decodeURIComponent(projectId)} /> : <ProjectsView />}
      </div>
    </Toasty>
  );
}
