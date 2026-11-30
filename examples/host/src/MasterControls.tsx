import { Button } from "@cloudflare/kumo/components/button";
import { DropdownMenu } from "@cloudflare/kumo/components/dropdown";
import { LayerDialog } from "@cloudflare/kumo/components/layer-dialog";
import { ArrowCounterClockwise, GearSix, SlidersHorizontal } from "@phosphor-icons/react";
import { useState } from "react";
import { Protected, useIntentUI } from "../../../packages/react/src";
import type { SiteDocument } from "./siteDocument";

/** The site's only fixed UI: Intent UI's settings and starting over, in a corner. */
export function MasterControls({ site }: { site: SiteDocument }) {
  const { openSettings } = useIntentUI();
  const [confirming, setConfirming] = useState(false);
  return (
    // Protected: the controls themselves can't be customized away.
    <Protected reason="Master controls">
      <div className="fixed bottom-4 left-4 z-40">
        <DropdownMenu>
          <DropdownMenu.Trigger
            render={<Button variant="secondary" shape="circle" icon={SlidersHorizontal} aria-label="Master controls" className="shadow-lg" />}
          />
          <DropdownMenu.Content>
            <DropdownMenu.Item onClick={openSettings}>
              <GearSix size={16} aria-hidden />
              Intent UI settings
            </DropdownMenu.Item>
            <DropdownMenu.Item variant="danger" onClick={() => setConfirming(true)}>
              <ArrowCounterClockwise size={16} aria-hidden />
              Start over
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
        {confirming && <StartOverDialog onClose={() => setConfirming(false)} onConfirm={site.startOver} />}
      </div>
    </Protected>
  );
}

/** Confirms, then deletes the whole generated site. */
function StartOverDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm();
      onClose();
    } catch (cause) {
      setError((cause as Error).message);
      setPending(false);
    }
  };
  return (
    <LayerDialog.Alert open onOpenChange={(open) => !open && onClose()}>
      <LayerDialog.Content size="sm">
        <LayerDialog.Title>Start over?</LayerDialog.Title>
        <LayerDialog.Body>
          <p className="m-0 text-sm text-kumo-subtle">Every page, the navigation and everything else built here is deleted. This can't be undone.</p>
          {error && <p className="m-0 mt-2 text-sm text-kumo-danger">{error}</p>}
        </LayerDialog.Body>
        <LayerDialog.Actions dismissLabel="Cancel">
          <LayerDialog.Action variant="destructive" loading={pending} onClick={() => void confirm()}>
            Delete and start over
          </LayerDialog.Action>
        </LayerDialog.Actions>
      </LayerDialog.Content>
    </LayerDialog.Alert>
  );
}
