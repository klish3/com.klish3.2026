const EDUCATION = [
  {
    institution: "University of the Arts London",
    qualification: "Digital Media Design",
    dates: "2011 – 2014",
  },
  {
    institution: "Open Window",
    qualification: "Diploma in Visual Communication",
    dates: "2008 – 2009",
  },
] as const;

export const Education = () => {
  return (
    <section aria-labelledby="education-heading" className="space-y-4">
      <h2
        id="education-heading"
        className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400"
      >
        Education
      </h2>
      <div className="space-y-3">
        {EDUCATION.map((item) => (
          <div
            key={item.institution}
            className="flex flex-wrap items-baseline justify-between gap-2"
          >
            <div>
              <h3 className="text-base font-medium text-stone-900 dark:text-stone-100">
                {item.institution}
              </h3>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {item.qualification}
              </p>
            </div>
            <span className="text-sm text-stone-500 dark:text-stone-400">
              {item.dates}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};
