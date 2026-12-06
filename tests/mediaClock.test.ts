import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { attachMediaClock, readMediaClock, type PlaybackClockState } from "../src/lib/mediaClock";

/**
 * Faux élément média : un EventTarget avec les propriétés lues par
 * l'horloge. Aucun DOM, aucun vrai média — on teste le CÂBLAGE des
 * événements (seeking immédiat, pause, ratechange, buffering, erreur), pas
 * le décodeur du navigateur (couvert par le banc média Playwright).
 */
class FakeMedia extends EventTarget {
  currentTime = 0;
  duration = 229;
  paused = true;
  ended = false;
  playbackRate = 1;
  readyState = 4;
  error: { code: number } | null = null;
  fire(type: string) {
    this.dispatchEvent(new Event(type));
  }
}

const frames: FrameRequestCallback[] = [];
const realRaf = globalThis.requestAnimationFrame;
const realCancel = globalThis.cancelAnimationFrame;

beforeEach(() => {
  frames.length = 0;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    frames.push(cb);
    return frames.length;
  }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = (() => {
    /* le tableau est vidé par les tests */
  }) as typeof cancelAnimationFrame;
});

afterEach(() => {
  globalThis.requestAnimationFrame = realRaf;
  globalThis.cancelAnimationFrame = realCancel;
});

function mount() {
  const media = new FakeMedia();
  const states: PlaybackClockState[] = [];
  const detach = attachMediaClock(media as unknown as HTMLMediaElement, (s) => states.push(s));
  return { media, states, detach, last: () => states[states.length - 1] };
}

describe("attachMediaClock", () => {
  test("émet un état initial sans attendre un événement", () => {
    const { states, last } = mount();
    expect(states.length).toBe(1);
    expect(last().time).toBe(0);
    expect(last().duration).toBe(229);
    expect(last().paused).toBe(true);
  });

  test("seeking émet IMMÉDIATEMENT le nouveau temps, même en pause", () => {
    const { media, states, last } = mount();
    states.length = 0;
    media.paused = true;
    media.currentTime = 93;
    media.fire("seeking");
    expect(last().time).toBe(93);
    expect(states.length).toBe(1);
  });

  test("seeked, timeupdate et ratechange sont tous pris en compte", () => {
    const { media, states, last } = mount();
    media.paused = false;
    media.currentTime = 59;
    media.fire("seeked");
    expect(last().time).toBe(59);

    media.currentTime = 60.5;
    media.fire("timeupdate");
    expect(last().time).toBe(60.5);

    media.playbackRate = 1.5;
    media.fire("ratechange");
    expect(last().rate).toBe(1.5);
    expect(last().time).toBe(60.5);
  });

  test("pause conserve le dernier temps (le segment reste affiché)", () => {
    const { media, last } = mount();
    media.paused = false;
    media.currentTime = 129;
    media.fire("play");
    media.paused = true;
    media.fire("pause");
    expect(last().paused).toBe(true);
    expect(last().time).toBe(129);
  });

  test("ended signale la fin sans remettre le temps à zéro", () => {
    const { media, last } = mount();
    media.currentTime = 229;
    media.ended = true;
    media.paused = true;
    media.fire("ended");
    expect(last().ended).toBe(true);
    expect(last().time).toBe(229);
  });

  test("waiting → buffering, playing → fin du buffering", () => {
    const { media, last } = mount();
    media.paused = false;
    media.fire("waiting");
    expect(last().buffering).toBe(true);
    media.currentTime = 12;
    media.fire("playing");
    expect(last().buffering).toBe(false);
    expect(last().time).toBe(12);
  });

  test("erreur média : code exposé, horloge arrêtée", () => {
    const { media, last } = mount();
    media.error = { code: 4 };
    media.fire("error");
    expect(last().errorCode).toBe(4);
  });

  test("temps et durée pathologiques sont bornés", () => {
    const { media, last } = mount();
    media.currentTime = Number.NaN;
    media.duration = Number.POSITIVE_INFINITY;
    media.fire("timeupdate");
    expect(last().time).toBe(0);
    expect(last().duration).toBe(0);
  });

  test("le détachement retire tous les écouteurs", () => {
    const { media, states, detach } = mount();
    detach();
    const before = states.length;
    media.currentTime = 42;
    media.fire("seeking");
    media.fire("timeupdate");
    expect(states.length).toBe(before);
  });

  test("readMediaClock lit l'état sans abonnement", () => {
    const media = new FakeMedia();
    media.currentTime = 144;
    media.paused = false;
    const state = readMediaClock(media as unknown as HTMLMediaElement);
    expect(state.time).toBe(144);
    expect(state.paused).toBe(false);
  });
});
