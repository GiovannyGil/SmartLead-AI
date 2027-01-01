import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BusinessCategoryDto } from '@smartlead/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { normalizeText } from '../../common/utils/normalization';
import type { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

function slugify(name: string): string {
  return normalizeText(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(includeInactive = false): Promise<BusinessCategoryDto[]> {
    const categories = await this.prisma.businessCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          select: { id: true, name: true, slug: true },
          orderBy: { name: 'asc' },
        },
        _count: { select: { businesses: true } },
      },
      orderBy: [{ name: 'asc' }],
    });
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      isActive: category.isActive,
      parentId: category.parentId,
      parent: category.parent,
      children: category.children,
      businessesCount: category._count.businesses,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    }));
  }

  async create(
    actorId: string,
    dto: CreateCategoryDto,
  ): Promise<BusinessCategoryDto> {
    const slug = dto.slug?.trim() || slugify(dto.name);
    if (!slug) {
      throw new BadRequestException('No se pudo derivar un slug válido');
    }
    await this.ensureSlugAvailable(slug);
    if (dto.parentId) {
      await this.ensureParentExists(dto.parentId);
    }
    const category = await this.prisma.businessCategory.create({
      data: {
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() || null,
        parentId: dto.parentId || null,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.log(actorId, 'category.created', 'BusinessCategory', category.id, {
      name: category.name,
      slug: category.slug,
    });
    return this.toDto(category);
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<BusinessCategoryDto> {
    const current = await this.prisma.businessCategory.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException('Categoría no encontrada');
    }
    if (dto.slug && dto.slug !== current.slug) {
      await this.ensureSlugAvailable(dto.slug, id);
    }
    if (dto.parentId !== undefined) {
      if (dto.parentId === id) {
        throw new BadRequestException('Una categoría no puede ser su propio padre');
      }
      if (dto.parentId) {
        await this.ensureParentExists(dto.parentId);
        const descendant = await this.isDescendant(id, dto.parentId);
        if (descendant) {
          throw new BadRequestException(
            'No se puede asignar una subcategoría como padre',
          );
        }
      }
    }
    const category = await this.prisma.businessCategory.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.audit.log(actorId, 'category.updated', 'BusinessCategory', id, {
      fields: Object.keys(dto),
    });
    return this.toDto(category);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const category = await this.prisma.businessCategory.findUnique({
      where: { id },
      include: { _count: { select: { businesses: true, children: true } } },
    });
    if (!category) {
      throw new NotFoundException('Categoría no encontrada');
    }
    if (category._count.businesses > 0) {
      throw new ConflictException(
        'No se puede eliminar una categoría con negocios asociados. Reasígnalos primero.',
      );
    }
    if (category._count.children > 0) {
      throw new ConflictException(
        'No se puede eliminar una categoría con subcategorías. Elimína las primero.',
      );
    }
    await this.prisma.businessCategory.delete({ where: { id } });
    await this.audit.log(actorId, 'category.deleted', 'BusinessCategory', id, {
      name: category.name,
    });
    return { ok: true };
  }

  async existsActive(id: string): Promise<boolean> {
    const category = await this.prisma.businessCategory.findUnique({
      where: { id },
      select: { isActive: true },
    });
    return Boolean(category?.isActive);
  }

  private async ensureSlugAvailable(slug: string, excludeId?: string): Promise<void> {
    const existing = await this.prisma.businessCategory.findUnique({ where: { slug } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(`Ya existe una categoría con slug "${slug}"`);
    }
  }

  private async ensureParentExists(parentId: string): Promise<void> {
    const parent = await this.prisma.businessCategory.findUnique({
      where: { id: parentId },
    });
    if (!parent) {
      throw new BadRequestException('La categoría padre no existe');
    }
  }

  private async isDescendant(ancestorId: string, candidateId: string): Promise<boolean> {
    let current: string | null = candidateId;
    for (let depth = 0; depth < 20 && current; depth += 1) {
      const node: { id: string; parentId: string | null } | null =
        await this.prisma.businessCategory.findUnique({
          where: { id: current },
          select: { id: true, parentId: true },
        });
      if (!node) return false;
      if (node.parentId === ancestorId) return true;
      current = node.parentId;
    }
    return false;
  }

  private toDto(category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    isActive: boolean;
    parentId: string | null;
    createdAt?: Date;
    updatedAt?: Date;
  }): BusinessCategoryDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      isActive: category.isActive,
      parentId: category.parentId,
      createdAt: category.createdAt?.toISOString(),
      updatedAt: category.updatedAt?.toISOString(),
    };
  }
}
