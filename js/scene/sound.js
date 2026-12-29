/**
 * Quiet sounds made with the Web Audio API, without files. Off until setSoundEnabled(true), which must
 * happen after a click or key press: browsers block sound before that.
 */
const NOISE_SECONDS = 4;
const VOLUME = { wind: 0.05, motor: 0.07, pickup: 0.09 };
const RESPONSE_SECONDS = 0.12; // How fast the motor follows the rover's speed

let context = null;
let motor = null;
let motorSpeed = 0;
let isEnabled = false;
let isPaused = false;

function createNoise() {
    const buffer = context.createBuffer(1, NOISE_SECONDS * context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    source.start();
    return source;
}

function createOscillator(options) {
    const oscillator = new OscillatorNode(context, options);
    oscillator.start();
    return oscillator;
}

/** Low noise that slowly swells and changes its pitch. */
function createWind(noise) {
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 260, Q: 0.6 });
    const volume = new GainNode(context, { gain: VOLUME.wind });
    noise.connect(filter).connect(volume).connect(context.destination);
    createOscillator({ frequency: 0.07 }).connect(new GainNode(context, { gain: 110 })).connect(filter.frequency);
    createOscillator({ frequency: 0.11 }).connect(new GainNode(context, { gain: VOLUME.wind * 0.5 })).connect(volume.gain);
}

/** A hum with a little noise. Silent until the rover moves. */
function createMotor(noise) {
    const oscillator = createOscillator({ type: 'sawtooth', frequency: 48 });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 260 });
    const volume = new GainNode(context, { gain: 0 });
    oscillator.connect(filter);
    noise.connect(new GainNode(context, { gain: 0.35 })).connect(filter);
    filter.connect(volume).connect(context.destination);
    return { frequency: oscillator.frequency, volume: volume.gain };
}

function updateContext() {
    if (isEnabled && !context) {
        context = new AudioContext();
        const noise = createNoise();
        createWind(noise);
        motor = createMotor(noise);
    }
    if (isEnabled && !isPaused) context.resume();
    else context?.suspend();
}

export function setSoundEnabled(value) {
    isEnabled = value;
    updateContext();
}

/** Silences everything for a while, without changing the player's choice. */
export function setSoundPaused(value) {
    isPaused = value;
    updateContext();
}

/** @param {number} speed 0 when parked, 1 at the usual driving speed. */
export function setMotorSpeed(speed) {
    if (context?.state !== 'running' || speed === motorSpeed) return;
    motorSpeed = speed;
    const loudness = Math.min(speed, 1.5);
    motor.volume.setTargetAtTime(loudness * VOLUME.motor, context.currentTime, RESPONSE_SECONDS);
    motor.frequency.setTargetAtTime(42 + loudness * 26, context.currentTime, RESPONSE_SECONDS);
}

export function playPickupSound() {
    if (context?.state !== 'running') return;
    const now = context.currentTime;
    const volume = new GainNode(context, { gain: 0 });
    volume.gain.linearRampToValueAtTime(VOLUME.pickup, now + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    const tone = new OscillatorNode(context, { frequency: 660 });
    tone.frequency.exponentialRampToValueAtTime(990, now + 0.12);
    tone.connect(volume).connect(context.destination);
    tone.start(now);
    tone.stop(now + 0.6);
}
