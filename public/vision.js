// The alien's eyes: CLIP turns a picture into an embedding (a list of numbers), running in the browser.
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2';

const MODEL = 'Xenova/clip-vit-base-patch32';
let ready;

export function loadVision(onProgress) {
  ready ??= Promise.all([
    AutoProcessor.from_pretrained(MODEL),
    CLIPVisionModelWithProjection.from_pretrained(MODEL, { progress_callback: onProgress }),
  ]).catch(e => { ready = undefined; throw e; }); // allow a retry after a failed download
  return ready;
}

export async function embed(canvas) {
  const [processor, model] = await loadVision();
  const image = await RawImage.read(canvas.toDataURL('image/jpeg', 0.9));
  const { image_embeds } = await model(await processor(image));
  return Array.from(image_embeds.data);
}
