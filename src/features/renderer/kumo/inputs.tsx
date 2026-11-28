import { Autocomplete } from "@cloudflare/kumo/components/autocomplete";
import { Button } from "@cloudflare/kumo/components/button";
import { Combobox } from "@cloudflare/kumo/components/combobox";
import { DatePicker } from "@cloudflare/kumo/components/date-picker";
import { DateRangePicker } from "@cloudflare/kumo/components/date-range-picker";
import { InputArea } from "@cloudflare/kumo/components/input";
import { Label } from "@cloudflare/kumo/components/label";
import { Pagination } from "@cloudflare/kumo/components/pagination";
import { Popover } from "@cloudflare/kumo/components/popover";
import { Radio } from "@cloudflare/kumo/components/radio";
import { Select } from "@cloudflare/kumo/components/select";
import { SensitiveInput } from "@cloudflare/kumo/components/sensitive-input";
import { Slider } from "@cloudflare/kumo/components/slider";
import { Switch } from "@cloudflare/kumo/components/switch";
import { TagInput } from "@cloudflare/kumo/components/tag-input";
import { Toolbar } from "@cloudflare/kumo/components/toolbar";
import { CalendarIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type {
  AutocompleteProps,
  ComboboxProps,
  DatePickerProps,
  DateRangePickerProps,
  PaginationProps,
  RadioGroupProps,
  SelectProps,
  SensitiveInputProps,
  SliderProps,
  SwitchProps,
  TagInputProps,
  TextAreaProps,
} from "../../../../shared/catalog";
import { isTruthy } from "../../../../shared/spec";
import type { CatalogComponentProps } from "../catalog/types";
import { useInToolbar } from "./toolbar";
import { toOptions, useBound, type Option } from "./useBound";

const asString = (value: unknown) => (value === undefined || value === null ? "" : String(value));
const asList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value === undefined || value === null || value === "" ? [] : [String(value)]);

/** ISO date (YYYY-MM-DD) for a local calendar day, and back. */
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const fromIsoDay = (value: unknown): Date | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(asString(value));
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
};
const dayLabel = (value: unknown) => fromIsoDay(value)?.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export function KumoSelect({ nodeId, node, props, scope }: CatalogComponentProps<SelectProps>) {
  const options = toOptions(props.options, props.labelField, props.valueField);
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  const inToolbar = useInToolbar();
  if (inToolbar) {
    // In a Toolbar, the trigger is a flush Toolbar.Button (Kumo's pattern); the label is its name.
    return (
      <Select
        aria-label={props.label ?? props.placeholder ?? "Choose"}
        placeholder={props.placeholder}
        value={asString(value) || null}
        onValueChange={(next: unknown) => void change(asString(next), false)}
        items={options.map((option) => ({ value: option.value, label: option.label }))}
        render={<Toolbar.Button />}
      />
    );
  }
  return (
    <Select
      className="min-w-48"
      label={props.label}
      aria-label={props.label ? undefined : (props.placeholder ?? "Choose")}
      description={props.description}
      placeholder={props.placeholder}
      size={props.size}
      value={asString(value) || null}
      onValueChange={(next: unknown) => void change(asString(next), false)}
      items={options.map((option) => ({ value: option.value, label: option.label }))}
    />
  );
}

export function KumoCombobox({ nodeId, node, props, scope }: CatalogComponentProps<ComboboxProps>) {
  const options = toOptions(props.options, props.labelField, props.valueField);
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, props.multiple ? [] : "");
  const byValue = new Map(options.map((option) => [option.value, option]));
  const inToolbar = useInToolbar();
  const same = (a: Option, b: Option) => a.value === b.value;
  if (props.multiple) {
    const selected = asList(value).flatMap((v) => byValue.get(v) ?? []);
    return (
      <Combobox
        label={props.label}
        description={props.description}
        size={props.size}
        items={options}
        multiple
        value={selected}
        isItemEqualToValue={same}
        onValueChange={(next: unknown) => void change(((next as Option[]) ?? []).map((option) => option.value), false)}
      >
        <Combobox.TriggerMultipleWithInput
          className="min-w-64"
          placeholder={props.placeholder ?? "Choose…"}
          renderItem={(option: Option) => <Combobox.Chip key={option.value}>{option.label}</Combobox.Chip>}
          inputSide="right"
        />
        <ComboboxPopup />
      </Combobox>
    );
  }
  return (
    <Combobox
      label={props.label}
      description={props.description}
      size={props.size}
      items={options}
      value={byValue.get(asString(value)) ?? null}
      isItemEqualToValue={same}
      onValueChange={(next: unknown) => void change((next as Option | null)?.value ?? "", false)}
    >
      {inToolbar ? (
        // In a Toolbar: Kumo's pattern, the input drawn as a flush Toolbar.Input.
        <Combobox.TriggerInput aria-label={props.label ?? props.placeholder ?? "Choose"} placeholder={props.placeholder ?? "Choose…"} render={<Toolbar.Input />} />
      ) : (
        <Combobox.TriggerInput className="min-w-64" placeholder={props.placeholder ?? "Choose…"} />
      )}
      <ComboboxPopup />
    </Combobox>
  );
}

function ComboboxPopup() {
  return (
    <Combobox.Content className="max-h-64 overflow-y-auto">
      <Combobox.Empty />
      <Combobox.List>
        {(option: Option) => (
          <Combobox.Item key={option.value} value={option}>
            {option.label}
          </Combobox.Item>
        )}
      </Combobox.List>
    </Combobox.Content>
  );
}

export function KumoAutocomplete({ nodeId, node, props, scope }: CatalogComponentProps<AutocompleteProps>) {
  const suggestions = toOptions(props.options, props.labelField, props.valueField).map((option) => option.label);
  const { value, write, fire } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  const inToolbar = useInToolbar();
  return (
    // Enter runs the action (the input group takes no key handler, so catch it around it).
    <div className={inToolbar ? "flex flex-1 items-stretch" : undefined} onKeyDown={(event) => event.key === "Enter" && void fire()}>
    <Autocomplete
      label={props.label}
      description={props.description}
      items={suggestions}
      value={asString(value)}
      onValueChange={(next: unknown) => void write(asString(next))}
    >
      <Autocomplete.InputGroup
        // In a Toolbar it takes no frame of its own (Autocomplete has no Toolbar part to render as).
        className={inToolbar ? "h-full min-w-0 rounded-none bg-transparent shadow-none ring-0 focus-within:ring-0" : "min-w-64"}
        size={inToolbar ? undefined : props.size}
        placeholder={props.placeholder}
      />
      <Autocomplete.Content>
        <Autocomplete.List>
          {(item: string) => (
            <Autocomplete.Item key={item} value={item}>
              {item}
            </Autocomplete.Item>
          )}
        </Autocomplete.List>
      </Autocomplete.Content>
    </Autocomplete>
    </div>
  );
}

export function KumoRadioGroup({ nodeId, node, props, scope }: CatalogComponentProps<RadioGroupProps>) {
  const options = toOptions(props.options, props.labelField, props.valueField);
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  return (
    <Radio.Group
      legend={props.legend}
      description={props.description}
      orientation={props.orientation}
      appearance={props.appearance}
      value={asString(value)}
      onValueChange={(next: unknown) => void change(asString(next), false)}
    >
      {options.map((option) => (
        <Radio.Item key={option.value} value={option.value} label={option.label} description={option.description} />
      ))}
    </Radio.Group>
  );
}

export function KumoSwitch({ nodeId, node, props, scope }: CatalogComponentProps<SwitchProps>) {
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, undefined);
  const on = isTruthy(value);
  return (
    <Switch
      label={props.label}
      size={props.size}
      checked={props.invert ? !on : on}
      onCheckedChange={(next: boolean) => void change(props.invert ? !next : next, false)}
    />
  );
}

export function KumoSlider({ nodeId, node, props, scope }: CatalogComponentProps<SliderProps>) {
  const fallback = props.range ? [props.min, props.max] : props.min;
  const { value, write, fire } = useBound<unknown>(props.bind, nodeId, node, scope, fallback);
  const current = Array.isArray(value) ? value.map(Number) : [Number(value)];
  // Track while dragging; save once the user lets go.
  const [draft, setDraft] = useState(current);
  useEffect(() => setDraft(current), [JSON.stringify(current)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Slider
      label={props.label}
      min={props.min}
      max={props.max}
      step={props.step}
      value={draft}
      onValueChange={(next: number | readonly number[]) => setDraft(Array.isArray(next) ? [...next] : [next as number])}
      onValueCommitted={(next: number | readonly number[]) => {
        const list = Array.isArray(next) ? [...next] : [next as number];
        void write(props.range ? list : list[0]).then(fire);
      }}
      getAriaLabel={props.range ? (index: number) => `${props.label} ${index === 0 ? "minimum" : "maximum"}` : undefined}
    />
  );
}

export function KumoDatePicker({ nodeId, node, props, scope }: CatalogComponentProps<DatePickerProps>) {
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  const [open, setOpen] = useState(false);
  const selected = fromIsoDay(value);
  return (
    <div className="flex flex-col gap-1.5">
      {props.label && <Label>{props.label}</Label>}
      <Popover open={open} onOpenChange={setOpen}>
        <Popover.Trigger render={<Button icon={CalendarIcon} className="w-fit">{dayLabel(value) ?? props.placeholder}</Button>} />
        <Popover.Content className="p-2">
          <DatePicker
            mode="single"
            selected={selected}
            onChange={(date: Date | undefined) => {
              if (!date) return;
              setOpen(false);
              void change(isoDay(date), false);
            }}
          />
        </Popover.Content>
      </Popover>
    </div>
  );
}

export function KumoDateRangePicker({ nodeId, node, props, scope }: CatalogComponentProps<DateRangePickerProps>) {
  const start = useBound<unknown>(props.bindStart, nodeId, node, scope, "");
  const end = useBound<unknown>(props.bindEnd, nodeId, node, scope, "");
  const [open, setOpen] = useState(false);
  const label = start.value && end.value ? `${dayLabel(start.value)} – ${dayLabel(end.value)}` : "Pick dates";
  return (
    <div className="flex flex-col gap-1.5">
      {props.label && <Label>{props.label}</Label>}
      <Popover open={open} onOpenChange={setOpen}>
        <Popover.Trigger render={<Button icon={CalendarIcon} className="w-fit">{label}</Button>} />
        <Popover.Content className="p-0">
          <DateRangePicker
            variant={props.variant}
            onStartDateChange={(date: Date | null) => void start.write(date ? isoDay(date) : "", false)}
            onEndDateChange={(date: Date | null) => {
              void end.write(date ? isoDay(date) : "", false).then(() => {
                if (date) {
                  setOpen(false);
                  void end.fire();
                }
              });
            }}
          />
        </Popover.Content>
      </Popover>
    </div>
  );
}

export function KumoTagInput({ nodeId, node, props, scope }: CatalogComponentProps<TagInputProps>) {
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, []);
  return (
    <TagInput
      label={props.label}
      description={props.description}
      placeholder={props.placeholder}
      value={asList(value)}
      onValueChange={(next: string[]) => void change(next)}
    />
  );
}

export function KumoTextArea({ nodeId, node, props, scope }: CatalogComponentProps<TextAreaProps>) {
  const { value, write, fire } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  const isRoute = props.bind.startsWith("/route/");
  const [draft, setDraft] = useState(asString(value));
  useEffect(() => setDraft(asString(value)), [value]);
  return (
    <InputArea
      label={props.label}
      description={props.description}
      size={props.size}
      placeholder={props.placeholder}
      rows={props.rows}
      value={draft}
      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => {
        setDraft(event.target.value);
        if (!isRoute) void write(event.target.value);
      }}
      onBlur={() => {
        if (draft === asString(value) && !isRoute) return void fire();
        void write(draft, false).then(fire);
      }}
    />
  );
}

export function KumoSensitiveInput({ nodeId, node, props, scope }: CatalogComponentProps<SensitiveInputProps>) {
  const { value, write, fire } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  return (
    <SensitiveInput
      label={props.label}
      description={props.description}
      size={props.size}
      placeholder={props.placeholder}
      value={asString(value)}
      onValueChange={(next: string) => void write(next)}
      onKeyDown={(event: React.KeyboardEvent) => event.key === "Enter" && void fire()}
    />
  );
}

export function KumoPagination({ nodeId, node, props, scope }: CatalogComponentProps<PaginationProps>) {
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, 1);
  const page = Math.max(1, Number(value) || 1);
  const total = props.totalCount === undefined || props.totalCount === null ? undefined : Number(props.totalCount);
  return (
    <Pagination
      page={page}
      setPage={(next: number) => void change(next, false)}
      perPage={props.perPage}
      totalCount={total}
      hasNextPage={total === undefined ? isTruthy(props.hasMore) : undefined}
      controls={props.controls}
    />
  );
}
