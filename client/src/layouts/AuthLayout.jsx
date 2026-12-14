import { LifeBuoy } from "lucide-react";

export default function AuthLayout({ children, eyebrow, title, description }) {
  return (
    <main className="grid min-h-screen bg-workspace lg:grid-cols-[minmax(0,1fr)_480px]">
      <aside className="hidden flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/10">
            <LifeBuoy size={22} />
          </span>
          <span className="text-lg font-semibold tracking-tight">OpsDesk</span>
        </div>
        <div className="max-w-xl pb-10">
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-slate-300">IT operations workspace</p>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight">
            Reliable operations start with clear ownership.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">
            Coordinate incident response and change reviews in one secure workspace.
          </p>
        </div>
        <p className="text-xs text-slate-400">OpsDesk · Secure access</p>
      </aside>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <span className="text-lg font-semibold text-navy-900">OpsDesk</span>
          </div>
          <p className="text-sm font-semibold text-indigo-700">{eyebrow}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{title}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}
