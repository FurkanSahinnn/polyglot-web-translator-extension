import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/shared/cn';

export interface TabItem<Id extends string> {
  id: Id;
  label: string;
}

interface TabsProps<Id extends string> {
  label: string;
  items: TabItem<Id>[];
  value: Id;
  onChange: (id: Id) => void;
}

const tabId = (id: string) => `tab-${id}`;
const panelId = (id: string) => `panel-${id}`;

/** Tab list for the header. Only the open tab is a tab stop; arrow keys move between them. */
export function Tabs<Id extends string>({ label, items, value, onChange }: TabsProps<Id>) {
  const list = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const index = items.findIndex(({ id }) => id === value);
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % items.length,
      ArrowLeft: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onChange(items[target].id);
    list.current?.querySelector<HTMLElement>(`#${tabId(items[target].id)}`)?.focus();
  };

  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1">
      {items.map(({ id, label: name }) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={tabId(id)}
          aria-selected={id === value}
          aria-controls={panelId(id)}
          tabIndex={id === value ? 0 : -1}
          onClick={() => onChange(id)}
          className={cn(
            'rounded-t-lg border-b-[3px] px-3 py-2 text-[13px] font-semibold transition-colors focus-visible:ring-inset focus-visible:ring-white focus-visible:ring-offset-0',
            id === value
              ? 'border-white text-white'
              : 'border-transparent text-white/85 hover:bg-white/10 hover:text-white'
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** All stay mounted, so a running translation, the search and the scroll position survive. */
export function TabPanel<Id extends string>({
  id,
  open,
  children
}: {
  id: Id;
  /** The tab that is showing. */
  open: Id;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={panelId(id)}
      aria-labelledby={tabId(id)}
      hidden={id !== open}
      className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3"
    >
      {children}
    </div>
  );
}
