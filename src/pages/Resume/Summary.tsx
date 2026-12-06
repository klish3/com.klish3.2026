export const Summary = () => {
  return (
    <section aria-labelledby="summary-heading" className="space-y-4">
      <h2
        id="summary-heading"
        className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400"
      >
        Summary
      </h2>
      <div className="space-y-3 text-base leading-relaxed text-stone-700 dark:text-stone-300">
        <p>
          Full-stack Technical Lead with 6+ years at esure Group (Ageas UK),
          leading engineering for the Digital Claims estate: around 21 services
          across React front ends, NestJS BFFs, Java/Spring Boot services, and
          AWS serverless and Kubernetes infrastructure. These power online First
          Notification of Loss (FNOL), the Claims Dashboard in My Account, and
          the Document Generation platform used by claim handlers.
        </p>
        <p>
          Recent delivery includes the controlled 5-service go-live of the
          rebuilt Motor Claims journey with Save &amp; Edit, moving the Claims
          Dashboard from an iframe to a Vite Module Federation micro-front-end
          on React 19, embedding security remediation and automated patching
          across the estate, establishing 24×7 Important Business Service
          operational resilience, and identifying an ~85% cost saving on a
          Google Maps API component.
        </p>
        <p>
          In 2023 I founded and continue to lead esure&apos;s Front-End Guild,
          setting front-end standards, architecture contracts and the roadmap
          across product teams. I hire, onboard and grow engineers—including
          through a Developer → Engineer programme I designed—and introduce
          AI-assisted engineering with GitHub Copilot workflows and agentic-AI
          skills. Previously Lead Software Engineer at Absa (Barclays Africa),
          with an earlier background in design and art direction.
        </p>
      </div>
    </section>
  );
};
