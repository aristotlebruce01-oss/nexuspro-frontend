import React from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import { NewsArticle } from '../types/betting';

interface FootballNewsSectionProps {
  articles: NewsArticle[];
  onSelectArticle: (article: NewsArticle) => void;
}

export const FootballNewsSection: React.FC<FootballNewsSectionProps> = ({
  articles,
  onSelectArticle,
}) => {
  if (articles.length === 0) return null;

  return (
    <section aria-label="Football news" className="space-y-3">
      <div className="flex items-center gap-2">
        <Newspaper className="h-4.5 w-4.5 text-[#006B8F] dark:text-[#38BDF8]" />
        <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          Football news
        </h2>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          via BBC Sport
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y divide-slate-200/80 dark:border-white/10 dark:bg-[#121824] dark:divide-white/8">
        {articles.map((article) => (
          <button
            key={article.id}
            type="button"
            onClick={() => onSelectArticle(article)}
            className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                {article.headline}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {article.timeAgo}
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>
    </section>
  );
};
