import Link from "next/link";

import { PRACTICE_TEST_REGISTRY, SIMULATION_TEST_REGISTRY } from "@/data/testRegistry";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <header className="mb-10 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
          <p className="mb-3 inline-block rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold tracking-wide text-sky-800 uppercase">
            TOEFL iBT 2026
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">TOEFLprep</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            TOEFL iBT Reading and Listening practice and simulation platform powered by local ETS datasets.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <Link
            href="/practice"
            className="group rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Mode</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-900">Practice / Drill</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Choose a section, test set, and task type. Check answers and transcripts instantly with no time limit.
            </p>
            <p className="mt-4 text-sm font-semibold text-sky-700 group-hover:text-sky-800">Open Practice -&gt;</p>
          </Link>

          <Link
            href="/simulation"
            className="group rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Mode</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-900">Simulation</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Full Reading + Listening simulation flow with module progression and score reports.
            </p>
            <p className="mt-4 text-sm font-semibold text-sky-700 group-hover:text-sky-800">
              Open Simulation -&gt;
            </p>
          </Link>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Practice Test Sets (pt1-pt2)</h3>
          <p className="mt-2 text-sm text-slate-600">These sets are available only in Practice mode.</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PRACTICE_TEST_REGISTRY.map((testItem) => (
              <div key={testItem.id} className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-900">{testItem.label}</p>
                <p className="mt-1 text-xs text-slate-500">
                  ID: {testItem.id.toUpperCase()} • Reading {testItem.reading.length} • Listening {testItem.listening.length}
                </p>
                <div className="mt-3 flex gap-2">
                  <Link
                    href={`/practice?test=${testItem.id}`}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Open in Practice
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Simulation Test Sets (t1-t5)</h3>
          <p className="mt-2 text-sm text-slate-600">These sets are available only in Simulation mode.</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SIMULATION_TEST_REGISTRY.map((testItem) => (
              <div key={testItem.id} className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-900">{testItem.label}</p>
                <p className="mt-1 text-xs text-slate-500">
                  ID: {testItem.id.toUpperCase()} • Reading {testItem.reading.length} • Listening {testItem.listening.length}
                </p>
                <div className="mt-3 flex gap-2">
                  <Link
                    href={`/simulation?test=${testItem.id}`}
                    className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
                  >
                    Open in Simulation
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Data Coverage</h3>
          <p className="mt-2 text-sm text-slate-600">
            Active dataset includes 7 test sets (pt1, pt2, t1-t5) for Reading and Listening with 0 broken audio links.
          </p>
        </section>
      </div>
    </main>
  );
}
