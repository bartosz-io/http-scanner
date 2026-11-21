import type { ImageRepository } from '../../interfaces/repositories/ImageRepository';
import { ImageService as ImageServiceInterface } from '../../interfaces/services/ImageService';
import { OgImageGenerator } from './OgImageGenerator';

export class ImageService implements ImageServiceInterface {
  private readonly imageGenerator: OgImageGenerator;

  constructor(private readonly images: Pick<ImageRepository, 'savePng'>) {
    this.imageGenerator = new OgImageGenerator();
  }

  async generateShareImage(hash: string, url: string, score: number): Promise<string | null> {
    try {
      const timestamp = Date.now();
      const imageKey = `${hash}_${timestamp}.png`;
      const domain = new URL(url).hostname;
      const scoreColor = score >= 80 ? '#4CAF50' : score >= 50 ? '#FFC107' : '#F44336';
      const scoreText = `${Math.round(score)}`;
      
      const imageBuffer = await this.imageGenerator.createImage(domain, scoreText, scoreColor);
      
      if (!imageBuffer) {
        console.error('[ImageService] Failed to create image buffer');
        throw new Error('Failed to generate image buffer');
      }
      
      await this.images.savePng(imageKey, imageBuffer);
      return imageKey;
    } catch (error) {
      console.error('[ImageService] Failed to generate share image:', error);
      return null;
    }
  }


}
