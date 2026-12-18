import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { CategoryDto, MaterialDto } from '@atelier-zero/shared-types';
import {
  categorySchema,
  categoryUpdateSchema,
  materialSchema,
  materialUpdateSchema,
} from '@atelier-zero/shared-validation';
import { Public, Roles } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { StorageService, type UploadFolder, type UploadResult } from '../../common/services/storage.service';
import { CatalogService } from './catalog.service';

type CategoryCreate = { name: string; slug?: string; description?: string | null; imageUrl?: string | null; sortOrder?: number };
type MaterialCreate = { name: string; slug?: string; priceModifier: number; description?: string | null; swatch?: string | null; finishType?: string | null };

@Public()
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  categories(): Promise<CategoryDto[]> {
    return this.catalog.listCategories(true);
  }

  @Get('materials')
  materials(): Promise<MaterialDto[]> {
    return this.catalog.listMaterials(true);
  }
}

@Roles('ADMIN')
@Controller('admin')
export class AdminCatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly storage: StorageService,
  ) {}

  @Get('categories')
  listCategories(): Promise<CategoryDto[]> {
    return this.catalog.listCategories(false);
  }

  @Post('categories')
  createCategory(@Body(zodPipe(categorySchema)) input: CategoryCreate): Promise<CategoryDto> {
    return this.catalog.createCategory(input);
  }

  @Patch('categories/:id')
  updateCategory(@Param('id') id: string, @Body(zodPipe(categoryUpdateSchema)) input: Parameters<CatalogService['updateCategory']>[1]): Promise<CategoryDto> {
    return this.catalog.updateCategory(id, input);
  }

  @Delete('categories/:id')
  deleteCategory(@Param('id') id: string): Promise<{ success: boolean }> {
    return this.catalog.deleteCategory(id);
  }

  @Get('materials')
  listMaterials(): Promise<MaterialDto[]> {
    return this.catalog.listMaterials(false);
  }

  @Post('materials')
  createMaterial(@Body(zodPipe(materialSchema)) input: MaterialCreate): Promise<MaterialDto> {
    return this.catalog.createMaterial(input);
  }

  @Patch('materials/:id')
  updateMaterial(@Param('id') id: string, @Body(zodPipe(materialUpdateSchema)) input: Parameters<CatalogService['updateMaterial']>[1]): Promise<MaterialDto> {
    return this.catalog.updateMaterial(id, input);
  }

  @Delete('materials/:id')
  deleteMaterial(@Param('id') id: string): Promise<{ success: boolean }> {
    return this.catalog.deleteMaterial(id);
  }

  @Post('uploads')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Query('folder') folderQuery?: string,
  ): Promise<UploadResult> {
    if (!file) throw new BadRequestException('Attach a file in the "file" field.');
    const folder: UploadFolder = folderQuery === 'models' || folderQuery === 'documents' ? folderQuery : 'images';
    const name = file.originalname.toLowerCase();
    if (folder === 'models' && !/\.(glb|gltf|bin)$/.test(name)) {
      throw new BadRequestException('3D models must be .glb, .gltf or .bin files.');
    }
    if (folder === 'images' && !/\.(png|jpe?g|webp|avif|svg|ktx2)$/.test(name)) {
      throw new BadRequestException('Images must be PNG, JPG, WebP, AVIF, SVG or KTX2 files.');
    }
    if (folder === 'documents' && !/\.(pdf)$/.test(name)) {
      throw new BadRequestException('Documents must be PDF files.');
    }
    return this.storage.upload(file, folder);
  }
}
