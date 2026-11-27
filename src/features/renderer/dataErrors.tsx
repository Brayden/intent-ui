import { createContext, useContext, useEffect, type ReactNode } from "react";
import { NodeError } from "./components/NodeError";

/*
 * How a block shows an input that failed to load. A source's error is whatever the service behind
 * it said, which can include internal URLs or ids: people who build pages see it, people who only
 * use them see a plain message, and the app's error reporter gets the details either way.
 */
export type DataErrorSettings = {
  /** Show the failure's message in place (builders), or only that the data couldn't load. */
  showDetails: boolean;
  /** Receives every failure with its message, e.g. for the app's own logging. */
  report?: (input: string, message: string) => void;
};

const DataErrorsContext = createContext<DataErrorSettings>({ showDetails: true });

export function DataErrorsProvider({ value, children }: { value: DataErrorSettings; children: ReactNode }) {
  return <DataErrorsContext.Provider value={value}>{children}</DataErrorsContext.Provider>;
}

/** The first of a view's inputs that failed, if any (loading isn't failing). */
export function failedInput(inputs: Record<string, { status: string; error?: string }>): { name: string; message?: string } | undefined {
  const entry = Object.entries(inputs).find(([, input]) => input.status !== "ok" && input.status !== "loading");
  return entry && { name: entry[0], message: entry[1].error };
}

/** Shown in place of a component whose data is missing because an input failed. */
export function FailedInput({ id, name, message }: { id: string; name: string; message?: string }) {
  const { showDetails, report } = useContext(DataErrorsContext);
  useEffect(() => {
    report?.(name, message ?? "unknown error");
  }, [report, name, message]);
  const text = showDetails ? `Couldn't load "${name}"${message ? `: ${message}` : ""}` : "Couldn't load this data";
  return <NodeError id={id} message={text} />;
}
