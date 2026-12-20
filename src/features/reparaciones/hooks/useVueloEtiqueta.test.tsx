import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gsap from 'gsap';
import type { EstadoReparacion } from '../types';
import { useVueloEtiqueta } from './useVueloEtiqueta';

const rect = (left: number, top: number, width = 100, height = 60): DOMRect =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

const stubMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }));

/** The board in miniature: a card, and the strip with the stage it lands on. */
const Board = ({ onReady }: { onReady: (fly: ReturnType<typeof useVueloEtiqueta>) => void }) => {
  onReady(useVueloEtiqueta());
  return (
    <div>
      <article data-vuelo-origen="7" />
      <button type="button" data-fase="DIAGNOSTICO"><span data-fase-numero>3</span></button>
      <button type="button" data-fase="INGRESO"><span data-fase-numero>5</span></button>
    </div>
  );
};

const setup = ({ card = rect(100, 300), number = rect(40, 20, 30, 30) }: { card?: DOMRect | null; number?: DOMRect } = {}) => {
  let fly!: ReturnType<typeof useVueloEtiqueta>;
  const view = render(<Board onReady={(f) => { fly = f; }} />);
  const article = view.container.querySelector('article')!;
  if (card) vi.spyOn(article, 'getBoundingClientRect').mockReturnValue(card);
  view.container.querySelectorAll('[data-fase-numero]').forEach((el) => vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(number));
  const lanzar = (desde: EstadoReparacion, hacia: EstadoReparacion) => fly(7, desde, hacia)();
  return { ...view, lanzar };
};

const tags = () => document.body.querySelectorAll('[data-vuelo-etiqueta]');

describe('useVueloEtiqueta', () => {
  beforeEach(() => {
    stubMotion(false);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 1; });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('flies a tag in the colour of the new state from the card to the stage, then removes it', () => {
    const timeline = vi.spyOn(gsap, 'timeline');
    const { lanzar } = setup();

    lanzar('INGRESADO', 'EN_DIAGNOSTICO');

    const tag = tags()[0] as HTMLElement;
    expect(tags()).toHaveLength(1);
    expect(tag).toHaveAttribute('aria-hidden', 'true');
    expect(tag.style.pointerEvents).toBe('none');
    expect(tag.style.position).toBe('fixed');
    expect(tag.style.background).toBe('var(--st-diagnostico)');

    const flight = timeline.mock.results[0].value as gsap.core.Timeline;
    expect(flight.duration()).toBeLessThan(1);
    flight.progress(1, false);
    expect(tags()).toHaveLength(0);
  });

  it('only gives the number a bump when the repair stays in the same stage', () => {
    const { lanzar } = setup();

    lanzar('ESPERANDO_REPUESTO', 'EN_PROCESO');
    expect(tags()).toHaveLength(0);

    const timeline = vi.spyOn(gsap, 'timeline');
    lanzar('INGRESADO', 'INGRESADO');
    expect(timeline).toHaveBeenCalledTimes(1);
    expect(tags()).toHaveLength(0);
  });

  it.each([
    ['matchMedia is unavailable', () => vi.stubGlobal('matchMedia', undefined)],
    ['the user prefers reduced motion', () => stubMotion(true)],
  ])('does nothing when %s', (_case, arrange) => {
    arrange();
    const timeline = vi.spyOn(gsap, 'timeline');
    const { lanzar } = setup();

    lanzar('INGRESADO', 'EN_DIAGNOSTICO');

    expect(timeline).not.toHaveBeenCalled();
    expect(tags()).toHaveLength(0);
  });

  it.each([
    ['the card is not on the page', { card: null }],
    ['the card is off screen', { card: rect(100, 5000) }],
    ['the stage button is off screen', { number: rect(40, -200, 30, 30) }],
  ])('skips the flight when %s', (_case, options) => {
    const timeline = vi.spyOn(gsap, 'timeline');
    const { lanzar } = setup(options);

    lanzar('INGRESADO', 'EN_DIAGNOSTICO');

    expect(timeline).not.toHaveBeenCalled();
    expect(tags()).toHaveLength(0);
  });

  it('skips the flight when the stage is not on the page (list view)', () => {
    const timeline = vi.spyOn(gsap, 'timeline');
    const { lanzar, container } = setup();
    container.querySelector('[data-fase="DIAGNOSTICO"]')!.remove();

    lanzar('INGRESADO', 'EN_DIAGNOSTICO');

    expect(timeline).not.toHaveBeenCalled();
    expect(tags()).toHaveLength(0);
  });

  it('reads the card before the change and does not need it afterwards', () => {
    const timeline = vi.spyOn(gsap, 'timeline');
    let fly!: ReturnType<typeof useVueloEtiqueta>;
    const view = render(<Board onReady={(f) => { fly = f; }} />);
    const article = view.container.querySelector('article')!;
    vi.spyOn(article, 'getBoundingClientRect').mockReturnValue(rect(100, 300));
    view.container.querySelectorAll('[data-fase-numero]').forEach((el) => vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect(40, 20, 30, 30)));

    const volar = fly(7, 'INGRESADO', 'EN_DIAGNOSTICO');
    article.remove(); // the refetch removed the card
    volar();

    expect(timeline).toHaveBeenCalledTimes(1);
    expect(tags()).toHaveLength(1);
    (timeline.mock.results[0].value as gsap.core.Timeline).progress(1, false);
  });

  it('removes the tag if the board closes mid-flight', () => {
    const { lanzar, unmount } = setup();
    lanzar('INGRESADO', 'EN_DIAGNOSTICO');
    expect(tags()).toHaveLength(1);

    unmount();

    expect(tags()).toHaveLength(0);
  });
});
