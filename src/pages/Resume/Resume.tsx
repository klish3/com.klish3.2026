import React from "react";
import { Education } from "./Education";
import { Experience } from "./Experience";

export const Resume: React.FC = () => {
  return (
    <div className="space-y-12">
      <Experience />
      <Education />
    </div>
  );
};
