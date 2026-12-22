import { cn } from "@/lib/utils";

/**
 * Placeholders shown the moment a navigation starts, shaped like the page that is coming so the
 * layout does not jump when it arrives. Each loading.tsx picks the variant that matches its page.
 */

function Bar({ className }: { className?: string }) {
  return <div className={cn("skeleton h-3 rounded-full", className)} />;
}

function Header({ actions = true, sub = false }: { actions?: boolean; sub?: boolean }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div className="space-y-2.5">
        {sub ? <Bar className="h-2.5 w-28" /> : null}
        <div className="skeleton h-8 w-56 rounded-full" />
      </div>
      {actions ? <div className="skeleton h-9 w-32 rounded-full" /> : null}
    </div>
  );
}

function Panel({ className, children }: { className?: string; children?: React.ReactNode }) {
  return <div className={cn("card bg-surface p-5", className)}>{children}</div>;
}

function Lines({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="skeleton size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Bar className={i % 2 ? "w-2/3" : "w-4/5"} />
            <Bar className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Tabs({ count = 4 }: { count?: number }) {
  return (
    <div className="mb-4 flex w-fit gap-1 rounded-full bg-surface p-1">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn("h-8 rounded-full", i === 0 ? "skeleton w-20" : "w-16")} />
      ))}
    </div>
  );
}

function Busy({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-label="Loading" role="status">
      {children}
    </div>
  );
}

/** Home and overview pages: greeting, a row of numbers, then cards. */
export function DashboardSkeleton() {
  return (
    <Busy>
      <Header sub />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Panel key={i} className="space-y-4 px-5 py-4">
            <Bar className="w-24" />
            <div className="skeleton h-7 w-14 rounded-xl" />
          </Panel>
        ))}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <Panel className="space-y-4">
            <Bar className="w-32" />
            <div className="skeleton h-14 rounded-2xl" />
          </Panel>
          <Panel className="space-y-4">
            <Bar className="w-28" />
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="skeleton h-20 rounded-2xl" />
              <div className="skeleton h-20 rounded-2xl" />
            </div>
          </Panel>
        </div>
        <Panel className="space-y-4">
          <Bar className="w-20" />
          <Lines rows={3} />
        </Panel>
      </div>
    </Busy>
  );
}

/** Events, people, teams, chapters, the registry: tabs or a search bar over a grid of cards. */
export function GridSkeleton({ search = false, tabs = true }: { search?: boolean; tabs?: boolean }) {
  return (
    <Busy>
      <Header />
      {tabs ? <Tabs count={search ? 2 : 5} /> : null}
      {search ? <div className="skeleton mb-4 h-10 rounded-full" /> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Panel key={i} className="space-y-3.5 px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="skeleton size-10 shrink-0 rounded-2xl" />
              <div className="flex-1 space-y-2">
                <Bar className="w-3/4" />
                <Bar className="h-2.5 w-1/2" />
              </div>
            </div>
            <div className="flex gap-1.5">
              <div className="skeleton h-5 w-16 rounded-full" />
              <div className="skeleton h-5 w-20 rounded-full" />
            </div>
          </Panel>
        ))}
      </div>
    </Busy>
  );
}

/** A branch's Home: greeting, one big tile beside four small ones, then the lists. */
export function HomeSkeleton() {
  return (
    <Busy>
      <Header sub actions={false} />
      <div className="mb-8 grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        <div className="skeleton min-h-56 rounded-[var(--radius-card)]" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton min-h-[8.75rem] rounded-[var(--radius-card)]" />
          ))}
        </div>
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
        {[4, 3].map((rows) => (
          <div key={rows}>
            <Bar className="mb-4 w-24" />
            <Panel>
              <Lines rows={rows} />
            </Panel>
          </div>
        ))}
      </div>
    </Busy>
  );
}

/** The task board: three columns of cards. */
export function BoardSkeleton() {
  return (
    <Busy>
      <Header sub />
      <div className="mb-4 flex gap-2">
        <div className="skeleton h-9 w-36 rounded-full" />
        <div className="skeleton h-9 w-28 rounded-full" />
        <div className="skeleton hidden h-9 w-44 rounded-full sm:block" />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {[3, 2, 2].map((n, c) => (
          <div key={c} className="card space-y-2.5 bg-surface p-2.5">
            <Bar className="mx-1.5 my-2 w-20" />
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="space-y-2.5 rounded-2xl bg-raised/60 px-3.5 py-3">
                <Bar className="w-4/5" />
                <div className="flex gap-1.5">
                  <div className="skeleton h-5 w-14 rounded-full" />
                  <div className="skeleton h-5 w-20 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Busy>
  );
}

/** Tables and queues: one card of rows. */
export function ListSkeleton({ tabs = false }: { tabs?: boolean }) {
  return (
    <Busy>
      <Header />
      {tabs ? <Tabs count={4} /> : null}
      <Panel className="p-0">
        <div className="flex gap-6 border-b border-line px-5 py-3.5">
          <Bar className="h-2.5 w-24" />
          <Bar className="h-2.5 w-20" />
          <Bar className="hidden h-2.5 w-28 sm:block" />
        </div>
        <div className="px-5 py-4">
          <Lines rows={6} />
        </div>
      </Panel>
    </Busy>
  );
}

/** One event, team, chapter or person: a wide column of cards beside a narrow one. */
export function DetailSkeleton() {
  return (
    <Busy>
      <Header sub />
      <div className="grid gap-3 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <Panel className="space-y-3">
            <Bar className="w-1/3" />
            <Bar className="w-full" />
            <Bar className="w-5/6" />
            <Bar className="w-2/3" />
          </Panel>
          <Panel className="space-y-4">
            <Bar className="w-28" />
            <Lines rows={3} />
          </Panel>
        </div>
        <Panel className="space-y-4">
          <Bar className="w-24" />
          <Lines rows={4} />
        </Panel>
      </div>
    </Busy>
  );
}

/** Settings, profile and request forms: labelled fields in a card. */
export function FormSkeleton() {
  return (
    <Busy>
      <Header actions={false} />
      <div className="grid gap-3 lg:grid-cols-[1fr_22rem]">
        <Panel className="space-y-5">
          <Bar className="w-28" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-2">
              {[0, 1].map((j) => (
                <div key={j} className="space-y-2">
                  <Bar className="h-2.5 w-20" />
                  <div className="skeleton h-10 rounded-[var(--radius-control)]" />
                </div>
              ))}
            </div>
          ))}
          <div className="flex justify-end">
            <div className="skeleton h-9 w-28 rounded-full" />
          </div>
        </Panel>
        <Panel className="space-y-4">
          <Bar className="w-24" />
          <Lines rows={3} />
        </Panel>
      </div>
    </Busy>
  );
}
