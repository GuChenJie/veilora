import type { ReactNode } from "react";

export default function ComponentCard({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mb-6 min-w-0 rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <h2 className="px-5 py-4 text-base font-semibold text-gray-800 sm:px-6 sm:py-5 dark:text-white/90">
        {title}
      </h2>
      <div className="grid min-w-0 gap-4 border-t border-gray-100 p-4 sm:p-6 dark:border-gray-800">
        {children}
      </div>
    </section>
  );
}
