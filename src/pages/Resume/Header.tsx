export const Header = () => {
  return (
    <header className="space-y-4 border-b border-stone-200 pb-8 dark:border-stone-800">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50 sm:text-4xl">
          Tawanda Kanyangarara
        </h1>
        <p className="text-base font-medium text-stone-700 dark:text-stone-300">
          Technical Lead, Digital Claims · esure Group (Ageas UK)
        </p>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          React · TypeScript · NestJS · Java · AWS · Micro-Front-Ends ·
          Front-End Guild Lead · AI-Assisted Engineering
        </p>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600 dark:text-stone-400">
        <span>Guildford, Surrey, UK</span>
        <span aria-hidden="true">·</span>
        <a
          href="mailto:klish3@gmail.com"
          className="underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-900 dark:decoration-stone-700 dark:hover:text-stone-100"
        >
          klish3@gmail.com
        </a>
        <span aria-hidden="true">·</span>
        <a
          href="https://www.linkedin.com/in/tawandakli"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-900 dark:decoration-stone-700 dark:hover:text-stone-100"
        >
          linkedin.com/in/tawandakli
        </a>
        <span aria-hidden="true">·</span>
        <a
          href="https://www.github.com/klish3"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-900 dark:decoration-stone-700 dark:hover:text-stone-100"
        >
          github.com/klish3
        </a>
      </div>
    </header>
  );
};
