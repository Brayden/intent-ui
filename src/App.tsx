import { Empty } from "@cloudflare/kumo/components/empty";
import { Toasty } from "@cloudflare/kumo/components/toast";
import { TooltipProvider } from "@cloudflare/kumo/components/tooltip";
import { useRoute } from "./app/router";
import { ConfirmProvider } from "./lib/confirm";
import { CatalogGallery } from "./features/catalog";
import { HomePage } from "./features/home";
import { PackProvider, PackToggle } from "./features/packs";
import { WorkspacePage } from "./features/workspace";

function Routes() {
  const route = useRoute();
  if (route.name === "home") return <HomePage />;
  if (route.name === "catalog")
    return (
      <>
        <CatalogGallery />
        <PackToggle />
      </>
    );
  if (route.name === "workspace")
    return (
      <>
        <WorkspacePage key={route.id} id={route.id} pageId={route.pageId} params={route.params} />
        <PackToggle />
      </>
    );
  return <Empty title="Page not found" />;
}

export default function App() {
  return (
    <main className="min-h-screen bg-kumo-canvas">
      <Toasty>
        <TooltipProvider>
          <ConfirmProvider>
            <PackProvider>
              <Routes />
            </PackProvider>
          </ConfirmProvider>
        </TooltipProvider>
      </Toasty>
    </main>
  );
}
