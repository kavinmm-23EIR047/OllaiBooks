import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Mp4Muxer, VideoEncoder, VideoFrame } from '@napi-rs/webcodecs';

const width = 1920;
const height = 1080;
const fps = 30;
const durationSeconds = 16;
const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');
const logo = await loadImage(join(process.cwd(), 'assets', 'brand', 'olaibooks-mark.png'));

// Keep the render code shared with the browser preview so revisions only need one edit.
const source = readFileSync(join(process.cwd(), 'promo-video.html'), 'utf8');
const start = source.indexOf("const blue = '#1476ff'");
const end = source.indexOf('let previewStart');
if (start < 0 || end < 0) throw new Error('Could not locate the shared promo renderer.');
const sharedRenderer = source.slice(start, end).replace(/\s*const logo = new Image\(\);\s*logo\.src = 'assets\/brand\/olaibooks-mark\.png';/, '');
const rendererFactory = new Function('ctx', 'canvas', 'logo', 'W', 'H', `${sharedRenderer}; return { render };`);
const { render } = rendererFactory(ctx, canvas, logo, width, height);

const outputPath = join(process.cwd(), 'olaibooks-ai-promo.mp4');
const posterPath = join(process.cwd(), 'olaibooks-ai-promo-poster.png');
const muxer = new Mp4Muxer({ fastStart: true });
muxer.addVideoTrack({ codec: 'avc1.42001E', width, height });

let encodedFrames = 0;
const encoder = new VideoEncoder({
  output: (chunk, metadata) => muxer.addVideoChunk(chunk, metadata),
  error: error => { throw error; },
});
encoder.configure({
  codec: 'avc1.42001E',
  width,
  height,
  bitrate: 8_000_000,
  framerate: fps,
  hardwareAcceleration: 'prefer-software',
});

for (let frameIndex = 0; frameIndex < durationSeconds * fps; frameIndex++) {
  const seconds = frameIndex / fps;
  render(seconds);
  if (frameIndex === 0) writeFileSync(posterPath, canvas.toBuffer('image/png'));
  const frame = new VideoFrame(canvas, {
    timestamp: Math.round(seconds * 1_000_000),
    duration: Math.round(1_000_000 / fps),
  });
  encoder.encode(frame, { keyFrame: frameIndex % (fps * 2) === 0 });
  frame.close();
  encodedFrames++;
  if (frameIndex % fps === 0) console.log(`Rendered ${seconds.toFixed(0)}s / ${durationSeconds}s`);
  if (frameIndex % (fps * 2) === fps * 2 - 1) await encoder.flush();
}

await encoder.flush();
encoder.close();
writeFileSync(outputPath, muxer.finalize());
muxer.close();
console.log(`Wrote ${outputPath}`);
console.log(`Frames: ${encodedFrames}; size: ${width}x${height}; fps: ${fps}; duration: ${durationSeconds}s`);
