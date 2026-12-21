import { container, h2Class, section } from './styles';

interface Props {
  title: string;
  questions: { question: string; answer: string }[];
}

export const Faq = ({ title, questions }: Props) => (
  <section aria-labelledby="preguntas-title" className={`${container} grid gap-8 ${section} lg:grid-cols-[1fr_1.7fr]`}>
    <h2 id="preguntas-title" className={h2Class}>{title}</h2>
    <div className="border-b border-border-strong">
      {questions.map((faq) => (
        <details key={faq.question} className="border-t border-border-strong">
          <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3 text-[17px] font-semibold">
            <span>{faq.question}</span>
            <svg className="public-chevron shrink-0 text-text-2" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <p className="m-0 max-w-[65ch] pb-5 text-[16px] leading-relaxed text-text-2">{faq.answer}</p>
        </details>
      ))}
    </div>
  </section>
);
