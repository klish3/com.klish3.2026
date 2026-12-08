import React from "react";

import { Competencies, Header, Resume, Summary } from "../../pages/Resume";

export const Landing: React.FC = () => {
  return (
    <article className="mx-auto max-w-3xl space-y-12 py-12 md:py-16">
      <Header />
      <Summary />
      <Competencies />
      <Resume />
    </article>
  );
};
