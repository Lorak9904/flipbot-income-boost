import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { ItemImage } from "@/types/item";
import { Image, Trash, Upload, Loader2, WandSparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { v4 as uuidv4 } from "uuid";
import { prepareListingPhoto, uploadListingPhoto } from '@/lib/api/listing-photos';
import { ImagePreview } from "./ImagePreview";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { imageUploaderTranslations } from "@/utils/translations/image-uploader-translations";

interface ImageUploaderProps {
  images: ItemImage[];
  onChange: (images: ItemImage[]) => void;
  isDisabled?: boolean;
  language?: string;
  compactGallery?: boolean;
  onEnhanceImage?: (image: ItemImage) => void;
  enhancingImageId?: string | null;
}

/**
 * ImageUploader component that keeps images persistent by
 * 1. Uploading each file to R2 and replacing the temporary blob URL
 *    with the permanent public URL as soon as the upload finishes.
 * 2. Never revoking the URL for images that have already been uploaded.
 * 3. Ensuring the parent receives the *final* list – including the new images –
 *    so that a page change can re‑hydrate the same data.
 */
const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onChange,
  isDisabled = false,
  language = 'en',
  compactGallery = false,
  onEnhanceImage,
  enhancingImageId = null,
}) => {
  const { toast } = useToast();
  const copy = imageUploaderTranslations[language === 'pl' ? 'pl' : 'en'];
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const imagesRef = useRef<ItemImage[]>(images);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  const syncUpdate = (next: ItemImage[]) => {
    imagesRef.current = next;
    onChange(next);
  };

  // Clean up temporary URLs on unmount
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((img) => {
        try {
          if (img.preview && img.preview.startsWith('blob:')) {
            URL.revokeObjectURL(img.preview);
          }
          if (!img.isUploaded && img.url && img.url.startsWith('blob:')) {
            URL.revokeObjectURL(img.url);
          }
        } catch {
          // Blob URLs may already have been revoked by a prior state update.
        }
      });
    };
  }, []);

  // ────────────────────────────────────────────────────────────────────────────
  // File → ItemImage[] helper (validation + preparation + compression)
  // ────────────────────────────────────────────────────────────────────────────
  const processAndUploadFiles = async (fileList: FileList) => {
    const files = Array.from(fileList);

    // Validate type & size first (synchronously)
    // Note: Size check is pre-compression, actual uploads will be smaller
    const validFiles = files.filter((file) => {
      // Check MIME type OR file extension (HEIC files often have empty MIME type)
      const fileName = file.name.toLowerCase();
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif', '.bmp', '.svg'];
      const hasImageExtension = imageExtensions.some(ext => fileName.endsWith(ext));
      const hasImageMimeType = file.type.startsWith("image/");
      
      if (!hasImageMimeType && !hasImageExtension) {
        toast({
          title: "Invalid file type",
          description: `${file.name} is not a supported image format`,
          variant: "destructive",
        });
        return false;
      }
      if (file.size > 25 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: `${file.name} exceeds 25 MB (will be compressed before upload)`,
          variant: "destructive",
        });
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    // 10-image hard-limit check
    if (images.length + validFiles.length > 10) {
      toast({
        title: "Too many images",
        description: "You can only upload up to 10 images",
        variant: "destructive",
      });
      return;
    }

    // First, create placeholder images with original files for immediate feedback
    const placeholderImages: ItemImage[] = validFiles.map((file) => {
      const blobUrl = URL.createObjectURL(file);
      return {
        id: uuidv4(),
        url: blobUrl,
        preview: blobUrl,
        file,
        isUploaded: false,
        isCompressing: true,  // Show "Compressing..." state
        isUploading: false,
        progress: 0,
      };
    });

    // Add placeholders to grid immediately
    let updatedImages = [...images, ...placeholderImages];
    syncUpdate(updatedImages);

    try {
      // Convert and compress images in parallel (client-side, non-blocking)
      const compressedFiles = await Promise.all(
        placeholderImages.map(async (placeholder) => {
          const compressed = await prepareListingPhoto(placeholder.file!);
          return {
            id: placeholder.id,
            compressed,
          };
        })
      );

      // Update with compressed files and clear compression state
      updatedImages = imagesRef.current.map((img) => {
        const compressed = compressedFiles.find((cf) => cf.id === img.id);
        if (!compressed) return img;

        // Revoke old blob URL and create new one for compressed file
        if (img.url && img.url.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(img.url);
          } catch {
            // Blob URLs may already have been revoked by a prior state update.
          }
        }

        const blobUrl = URL.createObjectURL(compressed.compressed);
        return {
          ...img,
          url: blobUrl,
          preview: blobUrl,
          file: compressed.compressed,
          isCompressing: false,  // Compression done
        };
      });
      syncUpdate(updatedImages);

      // Upload compressed images
      const imagesToUpload = updatedImages.filter((img) => 
        compressedFiles.some((cf) => cf.id === img.id)
      );
      await uploadImages(imagesToUpload);
    } catch (error) {
      // Clear compression state on error
      console.error("Compression error:", error);
      updatedImages = imagesRef.current.map((img) => 
        placeholderImages.some((ph) => ph.id === img.id)
          ? { ...img, isCompressing: false }
          : img
      );
      syncUpdate(updatedImages);
      
      toast({
        title: "Processing failed",
        description: "Failed to process images. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    await processAndUploadFiles(e.target.files);
    e.target.value = ""; // allow re-selecting same file later
  };

  const handleFileDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleFileDragLeave = () => setIsDragging(false);

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!e.dataTransfer.files?.length) return;
    await processAndUploadFiles(e.dataTransfer.files);
  };

  /**
   * Core uploader – replaces temporary blob URLs with the final CDN URL and
   * flips `isUploaded` to true so they survive navigation.
   */
  const uploadImages = async (newImages: ItemImage[]) => {
    setUploading(true);

    // Mark images as uploading - use imagesRef.current to get latest state
    let updatedImages = imagesRef.current.map((img) => {
      if (newImages.some((newImg) => newImg.id === img.id)) {
        return { ...img, isUploading: true };
      }
      return img;
    });
    syncUpdate(updatedImages);

    try {
      const uploads = await Promise.all(
        // Kick off presign + upload per image concurrently
        newImages.map(async (image) => {
          const publicUrl = await uploadListingPhoto(image.file!, pct => {
            const next = imagesRef.current.map((img) =>
              img.id === image.id
                ? { ...img, isUploading: true, progress: pct }
                : img
            );
            syncUpdate(next);
          });
          return { id: image.id, publicUrl };
        })
      );

      const uploadedMap = new Map(uploads.map((result) => [result.id, result]));

      updatedImages = updatedImages.map((img) => {
        const uploadResult = uploadedMap.get(img.id);
        if (!uploadResult) return img;

        // Clean up blob preview URL after successful upload
        if (img.preview && img.preview.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(img.preview);
          } catch {
            // Blob URLs may already have been revoked by a prior state update.
          }
        }

        // Replace with final CDN URL and clear blob preview
        return { 
          ...img, 
          url: uploadResult.publicUrl, 
          preview: uploadResult.publicUrl,  // Use CDN URL for preview too
          isUploaded: true, 
          isUploading: false, 
          progress: 100 
        };
      });

      syncUpdate(updatedImages);

      toast({
        title: copy.uploadSuccess,
      });
    } catch (error: unknown) {
      console.error("Upload error:", error);
      const errorMessage = error && typeof error === 'object' && 'response' in error 
        ? (error as { response?: { data?: { detail?: string } }; message?: string }).response?.data?.detail || (error as { message?: string }).message
        : 'Unknown error';
      toast({
        title: copy.uploadFailed,
        description: errorMessage,
        variant: "destructive",
      });
      
      // Reset uploading state on error
      updatedImages = updatedImages.map((img) => {
        if (newImages.some((newImg) => newImg.id === img.id)) {
          return { ...img, isUploading: false };
        }
        return img;
      });
      syncUpdate(updatedImages);
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (id: string) => {
    const remaining = images.filter((image) => image.id !== id);

    // Clean up any blob URLs we generated for images that were never uploaded
    images
      .filter((img) => img.id === id)
      .forEach((img) => {
        if (img.preview && img.preview.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(img.preview);
          } catch {
            // Blob URLs may already have been revoked by a prior state update.
          }
        }
        if (!img.isUploaded && img.url && img.url.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(img.url);
          } catch {
            // Blob URLs may already have been revoked by a prior state update.
          }
        }
      });

    syncUpdate(remaining);
  };

  // Drag and drop reordering handlers
  const handleDragStart = (e: React.DragEvent, imageId: string) => {
    setDraggedImageId(imageId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedImageId(null);
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    
    if (!draggedImageId) return;
    
    const draggedIndex = images.findIndex(img => img.id === draggedImageId);
    if (draggedIndex === -1 || draggedIndex === dropIndex) {
      setDraggedImageId(null);
      setDragOverIndex(null);
      return;
    }

    const reordered = [...images];
    const [draggedImage] = reordered.splice(draggedIndex, 1);
    reordered.splice(dropIndex, 0, draggedImage);
    
    syncUpdate(reordered);
    setDraggedImageId(null);
    setDragOverIndex(null);
  };

  const showCover = compactGallery && images.length === 1;

  return (
    <div className="w-full space-y-4">
      <div className={compactGallery ? (images.length > 1 ? "grid grid-cols-2 gap-3" : "grid gap-3") : "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"}>
        {images.map((image, index) => (
          <div 
            key={image.id} 
            className={`relative group ${dragOverIndex === index ? 'ring-2 ring-primary' : ''}`}
            draggable={!isDisabled && !image.isCompressing && !image.isUploading}
            onDragStart={(e) => handleDragStart(e, image.id)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            onDrop={(e) => handleDrop(e, index)}
          >
            <AspectRatio ratio={showCover ? 1.8 : 1} className="overflow-hidden rounded-lg bg-muted">
              <button
                type="button"
                data-photo-id={image.id}
                aria-label={copy.photoAlt(index + 1)}
                className="size-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-terracotta disabled:cursor-default"
                disabled={!image.url && !image.preview || image.isCompressing || image.isUploading}
                onClick={event => {
                  if (draggedImageId) return;
                  event.stopPropagation();
                  setPreviewIndex(index);
                  setPreviewOpen(true);
                }}
              >
              {(image.url || image.preview) ? (
                <img
                  src={image.url || image.preview}
                  alt={copy.photoAlt(index + 1)}
                  className={showCover ? "size-full bg-header object-contain pointer-events-none" : "size-full object-cover pointer-events-none"}
                  onError={() => console.error(`Failed to load image: ${image.url || image.preview}`)}
                />
              ) : (
                <div className="size-full bg-muted" />
              )}
              </button>
              {(image.isCompressing || image.isUploading || enhancingImageId === image.id) && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <div className="text-white text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                    <p className="text-xs">
                      {enhancingImageId === image.id
                        ? copy.enhancingPhoto
                        : image.isCompressing
                        ? copy.compressing
                        : typeof image.progress === 'number'
                          ? `${copy.uploading.replace('...', '')} ${image.progress}%`
                          : copy.uploading
                      }
                    </p>
                  </div>
                </div>
              )}
              {/* Enhanced image badge */}
              {image.enhanced && (
                <div className="absolute top-2 left-2 bg-preview text-inverse text-xs px-2 py-1 rounded">
                  {copy.enhanced}
                </div>
              )}
              {/* Image position indicator */}
              <div className="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                {index === 0 ? copy.cover : `#${index + 1}`}
              </div>
            </AspectRatio>
            {!isDisabled && !image.isCompressing && !image.isUploading && (
              <TooltipProvider delayDuration={150}>
                {onEnhanceImage && !image.enhanced && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="absolute bottom-2 right-2 h-11 w-11 border border-inverse/40 bg-preview text-inverse opacity-100 transition-opacity hover:bg-header hover:text-inverse md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                        aria-label={copy.enhancePhoto}
                        onClick={(event) => {
                          event.stopPropagation();
                          onEnhanceImage(image);
                        }}
                      >
                        <WandSparkles className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{copy.enhancePhoto}</TooltipContent>
                  </Tooltip>
                )}
              </TooltipProvider>
            )}
            {!isDisabled && !image.isCompressing && !image.isUploading && (
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute top-2 right-2 h-11 w-11 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                aria-label={copy.removePhoto}
                onClick={(e) => {
                  e.stopPropagation();
                  removeImage(image.id);
                }}
              >
                <Trash className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}

        {images.length < 10 && !isDisabled && (
          <div className="h-full">
            <input
              ref={fileInputRef}
              type="file"
              aria-label={copy.upload}
              multiple
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
              disabled={isDisabled || uploading}
            />
            <button
              type="button"
              className={`border-2 border-dashed rounded-lg flex items-center justify-center w-full h-full ${showCover ? "min-h-11 gap-2 px-3 py-2" : "min-h-[150px] flex-col p-4"} bg-input text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                isDragging
                  ? "border-primary bg-primary/10"
                  : "border-control hover:border-primary hover:bg-muted"
              }`}
              onDragOver={handleFileDragOver}
              onDragLeave={handleFileDragLeave}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              disabled={isDisabled || uploading}
            >
              <Upload className={showCover ? "size-4 text-muted-foreground" : "mb-2 size-8 text-muted-foreground"} />
              <span className="text-sm text-foreground">
                {uploading ? copy.uploading : showCover ? copy.addMore : copy.upload}
              </span>
              <span className={showCover ? "sr-only" : "text-xs text-muted-foreground mt-1"}>
                {copy.limit}
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center text-xs opacity-85 gap-1">
        <Image className="h-3 w-4" />
        {copy.count(images.length)}
      </div>

      {/* Image Preview Modal */}
      <ImagePreview
        images={images.map(img => img.url || img.preview || '')}
        initialIndex={previewIndex}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
      />
    </div>
  );
};

export default ImageUploader;
