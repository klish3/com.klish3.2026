const GROUPS = [
  {
    area: "Front end",
    skills:
      "React (16–19), TypeScript, Angular, Vite, Module Federation / micro-front-ends, MUI & design systems, accessibility, Core Web Vitals, CSP, Segment, Dynatrace RUM",
  },
  {
    area: "Back end & BFF",
    skills:
      "Node.js, NestJS, REST / Swagger, JWT / OAuth (Okta, PING, ForgeRock), Java 21, Spring Boot 3, Kafka, event-driven design",
  },
  {
    area: "Cloud & platform",
    skills:
      "AWS (EKS, Lambda, Step Functions, API Gateway, S3, CloudFront, Secrets Manager, CloudWatch Synthetics, CodeArtifact, Lex / Connect), Kubernetes, Helm, Terraform, Kong, NGINX ingress",
  },
  {
    area: "Security & resilience",
    skills:
      "Pen-test remediation, PII log obfuscation, per-app credentials, Dependabot, OpenRewrite / Moderne, PCI & 3DS2 / SCA, Prometheus, Grafana, Loki, Dynatrace, synthetic canaries, Kubernetes resilience testing, 24×7 IBS runbooks",
  },
  {
    area: "AI & quality",
    skills:
      "GitHub Copilot workflows, agentic-AI skills, GenAI summarisation, AI-driven development lifecycle, Playwright, GitHub Actions, Jenkins, Backstage",
  },
  {
    area: "Leadership & domain",
    skills:
      "Technical leadership, Front-End Guild governance, roadmap & capacity planning, hiring & onboarding, UK general insurance (motor & home), claims FNOL, document generation, FCA Consumer Duty",
  },
] as const;

export const Competencies = () => {
  return (
    <section aria-labelledby="skills-heading" className="space-y-4">
      <h2
        id="skills-heading"
        className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400"
      >
        Skills
      </h2>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        {GROUPS.map((group) => (
          <div key={group.area} className="space-y-1">
            <dt className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {group.area}
            </dt>
            <dd className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {group.skills}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
