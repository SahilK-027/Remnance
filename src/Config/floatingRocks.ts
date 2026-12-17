import type { FloatingRocksConfig } from '../Types/floatingRocks';

export const FLOATING_ROCKS = {
  sites: [
    {
      shape: 0,
      x: -176.3,
      y: 20.3,
      z: 166.3,
      scale: 8,
      yaw: 0.3,
      bobPeriod: 7.4,
      bobPhase: 0.4,
    }, // short hop off the north cliff's edge
    {
      shape: 1,
      x: -176.0,
      y: 20.5,
      z: 170.0,
      scale: 8,
      yaw: 1.9,
      bobPeriod: 9.1,
      bobPhase: 3.9,
    },
    {
      shape: 2,
      x: -173.5,
      y: 20.4,
      z: 173.1,
      scale: 8,
      yaw: 4.1,
      bobPeriod: 6.6,
      bobPhase: 1.7,
    },
    {
      shape: 3,
      x: -173.8,
      y: 20.6,
      z: 177.0,
      scale: 8,
      yaw: 2.6,
      bobPeriod: 8.3,
      bobPhase: 5.6,
    },
    {
      shape: 4,
      x: -171.2,
      y: 20.5,
      z: 180.1,
      scale: 8,
      yaw: 5.2,
      bobPeriod: 10.2,
      bobPhase: 2.6,
    },
    {
      shape: 0,
      x: -171.5,
      y: 20.7,
      z: 184.0,
      scale: 8,
      yaw: 3.4,
      bobPeriod: 7.0,
      bobPhase: 0.9,
    },
    {
      shape: 2,
      x: -169.1,
      y: 20.6,
      z: 187.1,
      scale: 8,
      yaw: 0.9,
      bobPeriod: 8.8,
      bobPhase: 4.8,
    },
    {
      shape: 4,
      x: -169.3,
      y: 20.8,
      z: 191.0,
      scale: 8,
      yaw: 2.2,
      bobPeriod: 9.6,
      bobPhase: 2.1,
    },
    {
      shape: 1,
      x: -167.6,
      y: 21.0,
      z: 194.3,
      scale: 8,
      yaw: 4.6,
      bobPeriod: 7.9,
      bobPhase: 3.3,
    }, // smallest rock, about a metre short of the spire's crown
  ],
  friction: 0.6,
  bobHeight: 0.2, // m each rock drifts up and down from its resting top
  bobSway: 2.7, // a second, slower drift this many times each rock's period, so the motion never repeats in step
  stone: {
    lightMid: 0.5, // texture brightness that maps to the middle of the cliff's rock colours
    lightGain: 1.5, // how far the texture's light and shade spread across the cliff's rock colours
  },
  moss: {
    greenFrom: 0.03, // green over red and blue where the texture's moss starts taking the ground paint
    greenTo: 0.09, // where it is fully ground paint
    shadeFrom: 0.38, // moss brightness that gets the dark paint
    shadeTo: 0.56, // moss brightness that gets the light paint
  },
  flightReach: 1.5, // m
  visitLift: 0.5, // m
} as const satisfies FloatingRocksConfig;
