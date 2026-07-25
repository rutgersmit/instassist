import { CHANGELOG } from '../data/changelog';

const TYPE_STYLES = {
  new: { label: 'New', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' },
  improved: { label: 'Improved', className: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25' },
  fixed: { label: 'Fixed', className: 'bg-amber-500/15 text-amber-300 border-amber-500/25' },
};

export default function Changelog({ onBack }) {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight text-white/90">What&rsquo;s new</h2>
        <p className="text-sm text-white/50 mt-2">
          Everything that changed in InstAssist, newest first
        </p>
      </div>

      <div className="relative">
        {/* Timeline spine */}
        <div className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-indigo-500/40 via-purple-500/25 to-transparent" />

        <div className="space-y-8">
          {CHANGELOG.map((release, releaseIndex) => (
            <section key={release.id} className="relative pl-8">
              {/* Timeline dot — the newest release gets the gradient treatment */}
              <span
                className={`absolute left-0 top-1.5 w-[15px] h-[15px] rounded-full ring-4 ring-white/5 ${
                  releaseIndex === 0
                    ? 'bg-gradient-to-br from-indigo-400 to-pink-400 shadow-lg shadow-pink-500/30'
                    : 'bg-white/25'
                }`}
              />

              <div className="flex items-center gap-2 mb-3">
                <h3 className="text-sm font-semibold text-white/70">{release.date}</h3>
                {releaseIndex === 0 && (
                  <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-gradient-to-r from-indigo-500 to-pink-500 text-white">
                    Latest
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {release.changes.map((change) => {
                  const style = TYPE_STYLES[change.type] ?? TYPE_STYLES.improved;
                  return (
                    <article
                      key={change.title}
                      className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`shrink-0 mt-0.5 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-md border ${style.className}`}
                        >
                          {style.label}
                        </span>
                        <div>
                          <h4 className="text-sm font-semibold text-white/90">{change.title}</h4>
                          <p className="text-sm text-white/55 mt-1 leading-relaxed">{change.body}</p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      <button
        onClick={onBack}
        className="text-sm text-white/30 hover:text-white/60 transition-colors cursor-pointer"
      >
        &larr; Back to the tools
      </button>
    </div>
  );
}
