import { cloudinary, cloudinaryConfigured } from "../config/cloudinary.js";

export function uploadBuffer(file, folder = "pulseworks/documents") {
  if (!cloudinaryConfigured) throw new Error("Cloudinary is not configured. Add the Cloudinary environment variables.");
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder,
      resource_type: "raw",
      use_filename: true,
      unique_filename: true,
      filename_override: file.originalname
    }, (error, result) => error ? reject(error) : resolve(result));
    stream.end(file.buffer);
  });
}

export async function deleteCloudinaryFile(publicId, resourceType = "raw") {
  if (!cloudinaryConfigured || !publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}
