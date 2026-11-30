import { Banner } from "@cloudflare/kumo/components/banner";
import { GeneratedPage, IntentUIProvider } from "@intent-ui/react";
import { bindings } from "./bindings";
import { useCloudflareTools } from "./cloudflareTools";
import { MasterControls } from "./MasterControls";
import { useSiteDocument } from "./siteDocument";

/*
 * A Cloudflare dashboard you build by describing it. The whole screen, navigation included, is one
 * generated app (<GeneratedPage app>), fed by your Cloudflare account through the site's own tools
 * (cloudflareTools.ts). The only fixed UI is the master controls in the corner.
 */

const publishableKey: string | undefined = import.meta.env.VITE_INTENT_UI_PUBLISHABLE_KEY || undefined;

export function App() {
  const { tools, problem } = useCloudflareTools();
  if (!publishableKey) return <Setup message="Add your Intent UI publishable key to .env (VITE_INTENT_UI_PUBLISHABLE_KEY), then restart npm run dev." />;
  return (
    <IntentUIProvider publishableKey={publishableKey} components={bindings} tools={tools}>
      {problem && <Setup message={`Cloudflare tools aren't available: ${problem}`} />}
      <Site />
    </IntentUIProvider>
  );
}

function Site() {
  const site = useSiteDocument();
  return (
    <>
      {/* Remounted on "Start over", so a fresh app is created. */}
      <GeneratedPage key={site.generation} app basePath="/" id={site.id ?? undefined} title="Home" onCreate={site.created} />
      <MasterControls site={site} />
    </>
  );
}

function Setup({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl p-6">
      <Banner variant="alert" title="Setup needed" description={message} />
    </div>
  );
}
