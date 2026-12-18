import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CategoryDto, MaterialDto } from '@atelier-zero/shared-types';
import type { CategoryUpdateInput, MaterialUpdateInput } from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import { isPrismaError, slugify, toNumber } from '../../common/utils/helpers';

type CategoryInput = {
  name: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
};
type MaterialInput = {
  name: string;
  slug?: string;
  priceModifier?: number;
  description?: string | null;
  swatch?: string | null;
  finishType?: string | null;
};

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  // ── Categories ─────────────────────────────────────────────────────────────

  private mapCategory(category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    sortOrder: number;
    _count?: { products: number };
  }): CategoryDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      imageUrl: category.imageUrl,
      sortOrder: category.sortOrder,
      productCount: category._count?.products,
    };
  }

  async listCategories(publicOnly = true): Promise<CategoryDto[]> {
    const cacheKey = publicOnly ? 'catalog:categories' : '';
    if (cacheKey) {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached) as CategoryDto[];
    }
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            products: publicOnly ? { where: { product: { isArchived: false } } } : true,
          },
        },
      },
    });
    const result = categories.map((category) => this.mapCategory(category));
    if (cacheKey) await this.redis.set(cacheKey, JSON.stringify(result), 120);
    return result;
  }

  private async uniqueSlug(model: 'category' | 'material', desired: string, excludeId?: string): Promise<string> {
    const root = slugify(desired);
    let candidate = root;
    let counter = 2;
    for (;;) {
      const existing =
        model === 'category'
          ? await this.prisma.category.findFirst({ where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) } })
          : await this.prisma.material.findFirst({ where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) } });
      if (!existing) return candidate;
      candidate = `${root}-${counter++}`;
    }
  }

  async createCategory(input: CategoryInput): Promise<CategoryDto> {
    let slug: string;
    if (input.slug) {
      if (await this.prisma.category.findUnique({ where: { slug: input.slug } })) {
        throw new ConflictException('A category with this slug already exists.');
      }
      slug = input.slug;
    } else {
      slug = await this.uniqueSlug('category', input.name);
    }
    const category = await this.prisma.category.create({
      data: {
        name: input.name,
        slug,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
        sortOrder: input.sortOrder ?? 0,
      },
      include: { _count: { select: { products: true } } },
    });
    await this.invalidate();
    return this.mapCategory(category);
  }

  async updateCategory(id: string, input: CategoryUpdateInput): Promise<CategoryDto> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found.');
    if (input.slug && input.slug !== existing.slug) {
      if (await this.prisma.category.findUnique({ where: { slug: input.slug } })) {
        throw new ConflictException('A category with this slug already exists.');
      }
    }
    try {
      const category = await this.prisma.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        include: { _count: { select: { products: true } } },
      });
      await this.invalidate();
      return this.mapCategory(category);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw new ConflictException('A category with this slug already exists.');
      throw error;
    }
  }

  async deleteCategory(id: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found.');
    await this.prisma.category.delete({ where: { id } });
    await this.invalidate();
    return { success: true };
  }

  // ── Materials ──────────────────────────────────────────────────────────────

  private mapMaterial(material: {
    id: string;
    name: string;
    slug: string;
    priceModifier: Prisma.Decimal | number;
    description: string | null;
    swatch: string | null;
    finishType: string | null;
    _count?: { values: number };
  }): MaterialDto {
    return {
      id: material.id,
      name: material.name,
      slug: material.slug,
      priceModifier: toNumber(material.priceModifier),
      description: material.description,
      swatch: material.swatch,
      finishType: material.finishType,
      productCount: material._count?.values,
    };
  }

  async listMaterials(publicOnly = true): Promise<MaterialDto[]> {
    const cacheKey = publicOnly ? 'catalog:materials' : '';
    if (cacheKey) {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached) as MaterialDto[];
    }
    const materials = await this.prisma.material.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { values: true } } },
    });
    const result = materials.map((material) => this.mapMaterial(material));
    if (cacheKey) await this.redis.set(cacheKey, JSON.stringify(result), 120);
    return result;
  }

  async createMaterial(input: MaterialInput): Promise<MaterialDto> {
    const name = input.name.trim();
    if (await this.prisma.material.findUnique({ where: { name } })) {
      throw new ConflictException('A material with this name already exists.');
    }
    let slug: string;
    if (input.slug) {
      if (await this.prisma.material.findUnique({ where: { slug: input.slug } })) {
        throw new ConflictException('A material with this slug already exists.');
      }
      slug = input.slug;
    } else {
      slug = await this.uniqueSlug('material', name);
    }
    const material = await this.prisma.material.create({
      data: {
        name,
        slug,
        priceModifier: input.priceModifier ?? 0,
        description: input.description ?? null,
        swatch: input.swatch ?? null,
        finishType: input.finishType ?? null,
      },
      include: { _count: { select: { values: true } } },
    });
    await this.invalidate();
    return this.mapMaterial(material);
  }

  async updateMaterial(id: string, input: MaterialUpdateInput): Promise<MaterialDto> {
    const existing = await this.prisma.material.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Material not found.');
    try {
      const material = await this.prisma.material.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.priceModifier !== undefined ? { priceModifier: input.priceModifier } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.swatch !== undefined ? { swatch: input.swatch } : {}),
          ...(input.finishType !== undefined ? { finishType: input.finishType } : {}),
        },
        include: { _count: { select: { values: true } } },
      });
      await this.invalidate();
      return this.mapMaterial(material);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw new ConflictException('A material with this name or slug already exists.');
      throw error;
    }
  }

  async deleteMaterial(id: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.material.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Material not found.');
    await this.prisma.material.delete({ where: { id } });
    await this.invalidate();
    return { success: true };
  }

  async invalidate(): Promise<void> {
    await this.redis.delPattern('catalog:*');
  }

  async assertMaterialExists(id: string): Promise<void> {
    const material = await this.prisma.material.findUnique({ where: { id } });
    if (!material) throw new BadRequestException('Material not found.');
  }
}
