interface Role {
  title: string;
  dates?: string;
  summary?: string;
  bullets: string[];
}

interface Employer {
  company: string;
  location?: string;
  roles: Role[];
}

const EMPLOYERS: Employer[] = [
  {
    company: "esure Group (Ageas UK)",
    location: "Reigate, UK",
    roles: [
      {
        title: "Technical Lead",
        dates: "Jul 2022 – Present",
        summary:
          "Technical lead for Digital Claims: around 21 services covering online claim reporting (FNOL), the customer Claims Dashboard and the Document Generation platform.",
        bullets: [
          "Led the 5-service go-live of the rebuilt Motor Claims journey with Save & Edit, using customer-based routing for a phased, controlled rollout with no impact on real customers.",
          "Delivered the Claims Dashboard as a Vite Module Federation micro-front-end on React 19 inside the self-serve customer portal.",
          "Built the Digital Claims BFF layer in NestJS from scratch: authentication, policy validation, address and vehicle lookups, fraud device recognition, chat and partner integrations.",
          "Delivered esure's first conversational interface for claimants, built on Amazon Lex and Connect.",
          "Founded and lead the Front-End Guild (2023 – present): front-end standards, the micro-front-end dependency contract, a shared theme library and an audit of the 22-app React estate.",
          "Made security part of normal delivery: pen-test remediation, a reusable NestJS log-obfuscation library rolled out to every BFF, per-app credentials, and automated patching with Dependabot and OpenRewrite.",
          "Set up operational resilience for an Important Business Service: a 24×7 support model, Kubernetes resilience testing, synthetic canaries, and Grafana, Prometheus and Dynatrace observability.",
          "Led the Claims Fulfilment team and took ownership of the Document Generation platform, including the PrizmDoc viewer deployment.",
          "Added customer-behaviour analytics with Segment and Satismeter to identify and fix claim-journey pain points.",
          "Traced a post-launch Google Maps cost spike and proposed a fix removing about 85% of that component's API spend.",
          "Hired senior and junior React developers, onboarded four in one month on individual upskilling plans, and created a Developer → Engineer programme.",
          "Introduced AI-assisted engineering: GitHub Copilot-generated tests and agentic-AI skills for the internal marketplace.",
        ],
      },
      {
        title: "Front End Technical Lead",
        dates: "Nov 2020 – Jul 2022",
        bullets: [
          "Built 3DS2 / Strong Customer Authentication (PSD2) into the payments middle-API for esure's 5-star rated insurance products, to a hard regulatory deadline.",
          "Closed a PCI card-data vulnerability in the payment iFrame.",
          "Built the personal-injury liability workflow (accept, deny, dispute and challenge) across Angular, NestJS and Java services.",
          "Moved JavaScript package publishing from npm to AWS CodeArtifact and supported the Jenkins front-end pipeline.",
          "Migrated the claims-injury services onto esure's newer cloud platform.",
          "Wrote a learning plan to retrain internal Angular developers as React developers.",
        ],
      },
      {
        title: "Full Stack Developer",
        dates: "Aug 2020 – Nov 2020",
        bullets: [
          "Stood up the new Direct Motor Angular application, including its quality gates.",
          "Built some of the team's first GitHub Actions and Jenkins pipelines.",
        ],
      },
    ],
  },
  {
    company: "Stena Group IT",
    location: "Netherlands",
    roles: [
      {
        title: "React Native Developer (Contract)",
        dates: "Feb 2023 – Jul 2023",
        bullets: [
          "Led development of a digital travel assistant application using React Native for Stena Line.",
          "Built a Backend for Frontend (BFF) using NestJS with RESTful APIs for front-end and back-end integration.",
          "Served as Security Champion, applying application security best practices and regular security reviews.",
          "Managed deployment and maintenance of the BFF on OpenShift with automated CI/CD pipelines.",
        ],
      },
    ],
  },
  {
    company: "Payen",
    location: "Guildford, Surrey",
    roles: [
      {
        title: "Senior Software Engineer",
        dates: "Jul 2019 – Apr 2020",
        bullets: [
          "Developed Angular applications using Angular Material and Bootstrap 4 for responsive user interfaces.",
          "Collaborated with UX/UI designers in Figma to translate designs into production front-end components.",
        ],
      },
    ],
  },
  {
    company: "Absa (Barclays Africa)",
    roles: [
      {
        title: "Lead Software Engineer",
        bullets: [
          "Led the Trade Loan application, whose first live transaction was presented at the World Economic Forum 2019.",
          "Helped roll out trade-finance platforms to Kenya and Mauritius.",
        ],
      },
    ],
  },
];

export const Experience = () => {
  return (
    <section aria-labelledby="experience-heading" className="space-y-8">
      <h2
        id="experience-heading"
        className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400"
      >
        Experience
      </h2>

      <div className="space-y-10">
        {EMPLOYERS.map((employer) => (
          <div key={employer.company} className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-200 pb-2 dark:border-stone-800">
              <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-50">
                {employer.company}
              </h3>
              {employer.location && (
                <span className="text-sm text-stone-500 dark:text-stone-400">
                  {employer.location}
                </span>
              )}
            </div>

            <div className="space-y-6">
              {employer.roles.map((role) => (
                <div
                  key={`${employer.company}-${role.title}`}
                  className="space-y-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-base font-medium text-stone-900 dark:text-stone-100">
                      {role.title}
                    </h4>
                    {role.dates && (
                      <span className="text-sm text-stone-500 dark:text-stone-400">
                        {role.dates}
                      </span>
                    )}
                  </div>
                  {role.summary && (
                    <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                      {role.summary}
                    </p>
                  )}
                  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                    {role.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
