export default function ChartCard({ title, description, children, empty = false, emptyMessage }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {empty ? (
        <div className="mt-6 grid min-h-56 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-6 text-center">
          <div>
            <p className="text-sm font-medium text-slate-700">Nothing to chart yet</p>
            <p className="mt-1 text-sm text-slate-500">
              {emptyMessage || "There are no records in this distribution."}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-5 h-64 min-w-0" role="img" aria-label={title}>
          {children}
        </div>
      )}
    </section>
  );
}
