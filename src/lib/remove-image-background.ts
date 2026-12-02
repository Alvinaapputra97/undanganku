"use client";

import type { Results, SelfieSegmentation as SelfieSegmentationInstance } from "@mediapipe/selfie_segmentation";

const mediapipeAssetsUrl = "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/";

let segmenterPromise: Promise<SelfieSegmentationInstance> | null = null;
let processingQueue = Promise.resolve();

async function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = import("@mediapipe/selfie_segmentation").then(async ({ SelfieSegmentation }) => {
      const segmenter = new SelfieSegmentation({
        locateFile: (file) => new URL(file, mediapipeAssetsUrl).toString(),
      });
      segmenter.setOptions({ modelSelection: 0 });
      await segmenter.initialize();
      return segmenter;
    }).catch((error: unknown) => {
      segmenterPromise = null;
      throw error;
    });
  }
  return segmenterPromise;
}

function getSegmentationMask(
  segmenter: SelfieSegmentationInstance,
  image: HTMLImageElement,
) {
  return new Promise<Results["segmentationMask"]>((resolve, reject) => {
    segmenter.onResults((results) => resolve(results.segmentationMask));
    void segmenter.send({ image }).catch(reject);
  });
}

async function removeBackground(file: File) {
  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();

    const segmenter = await getSegmenter();
    const segmentationMask = await getSegmentationMask(segmenter, image);
    const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const maskCanvas = document.createElement("canvas");
    const outputCanvas = document.createElement("canvas");
    maskCanvas.width = width;
    maskCanvas.height = height;
    outputCanvas.width = width;
    outputCanvas.height = height;

    const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
    const outputContext = outputCanvas.getContext("2d", { willReadFrequently: true });
    if (!maskContext || !outputContext) {
      throw new Error("Browser tidak dapat memproses gambar transparan.");
    }

    maskContext.drawImage(segmentationMask, 0, 0, width, height);
    outputContext.drawImage(image, 0, 0, width, height);
    const mask = maskContext.getImageData(0, 0, width, height).data;
    const output = outputContext.getImageData(0, 0, width, height);
    for (let index = 0; index < output.data.length; index += 4) {
      output.data[index + 3] = Math.round(output.data[index + 3] * (mask[index] ?? 0) / 255);
    }
    outputContext.putImageData(output, 0, 0);

    const transparentImage = await new Promise<Blob>((resolve, reject) => {
      outputCanvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gambar transparan gagal dibuat."));
      }, "image/webp", 0.9);
    });
    const name = file.name.replace(/\.[^.]+$/, "") || "foto";
    const extension = transparentImage.type === "image/webp" ? "webp" : "png";
    return new File([transparentImage], `${name}-tanpa-background.${extension}`, {
      type: transparentImage.type || "image/png",
    });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function removeImageBackground(file: File) {
  const result = processingQueue.then(() => removeBackground(file));
  processingQueue = result.then(() => undefined, () => undefined);
  return result;
}
